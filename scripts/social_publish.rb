# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/jeancarloem-com/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. Contrato em RCFs/publicacao.md.

require "json"
require "net/http"
require "time"
require "uri"

# Cliente das APIs oficiais. O host é fixo, sem redirecionamentos, eco de corpos ou retry de escrita.
class SocialAPI
  HOSTS = { "facebook" => "graph.facebook.com", "instagram" => "graph.facebook.com",
            "threads" => "graph.threads.net", "x" => "api.x.com" }.freeze

  # Recebe somente a credencial da rede selecionada pelo workflow.
  def initialize(network, token)
    raise "missing_config" if token.to_s.empty?
    @network = network
    @host = HOSTS.fetch(network)
    @version = { "threads" => "v1.0", "x" => "2" }.fetch(network, ENV.fetch("META_GRAPH_VERSION", "v24.0"))
    raise "invalid_version" unless @version.match?(/\A(?:v\d+\.0|2)\z/)
    @token = token
  end

  # Devolve JSON limitado e sanitiza falhas inclusive quando o servidor repete a entrada.
  def call(method, path, fields = {})
    raise "invalid_path" unless path.match?(%r{\A[a-zA-Z0-9_/]+\z})
    uri = URI::HTTPS.build(host: @host, path: "/#{@version}/#{path}")
    uri.query = URI.encode_www_form(fields) if method == :get
    request = { get: Net::HTTP::Get, post: Net::HTTP::Post, delete: Net::HTTP::Delete }.fetch(method).new(uri)
    request["Authorization"] = "Bearer #{@token}"
    if method == :post
      if @network == "x"
        request["Content-Type"] = "application/json"
        request.body = JSON.generate(fields)
      else
        request.set_form_data(fields)
      end
    end

    body = +""
    Net::HTTP.start(@host, 443, use_ssl: true, open_timeout: 10, read_timeout: 30, write_timeout: 15) do |http|
      http.max_retries = 0
      http.request(request) do |response|
        response.read_body do |chunk|
          body << chunk
          raise "response_too_large" if body.bytesize > 1_048_576
        end
        unless response.is_a?(Net::HTTPSuccess)
          error = (JSON.parse(body).fetch("error", {}) rescue {})
          codes = error.is_a?(Hash) ? error.values_at("code", "error_subcode").grep(Integer) : []
          raise (["http", response.code] + codes).join("_")
        end
      end
    end
    result = JSON.parse(body)
    raise "invalid_response" unless result.is_a?(Hash) && !result.key?("error")
    result
  end
end

# Um publicador por destino. Apenas IDs validados e URLs públicas entram na evidência.
class SocialPublisher
  attr_reader :photo_post_id
  ACCOUNT = { "facebook" => "jeancarloem", "instagram" => "jeancarlo.em",
              "threads" => "jeancarlo.em", "x" => "jeancarloem" }.freeze

  # Injeção de transporte permite validar os pedidos sem ler segredos nem abrir a rede.
  def initialize(network, api, account_id: nil, fallback: nil)
    @network, @api, @account_id, @fallback = network, api, account_id, fallback
  end

  # Confere o próprio perfil antes de qualquer escrita, inclusive o vínculo da Página.
  def verify_account!
    endpoint = case @network
               when "instagram" then id!(@account_id)
               when "x" then "users/me"
               else "me"
               end
    result = @api.call(:get, endpoint, @network == "x" ? {} : { fields: "id,username" })
    profile = @network == "x" ? result.fetch("data") : result
    raise "wrong_account" unless profile["username"].to_s.downcase == ACCOUNT.fetch(@network)
    owner = id!(profile["id"])
    raise "wrong_id" if %w[facebook instagram].include?(@network) && owner != @account_id
    @owner = owner
  end

  # Seleciona a variante publicada e produz o corpo completo sem remover o link.
  def payload(post)
    link = public_url!(post.fetch("url"))
    title = post.fetch("title").strip
    raise "missing_title" if title.empty?
    tags = Array(post["hashtags"]).map { |tag| "##{tag}" }.join(" ")
    summary = post["summary"].to_s.strip
    image = post["image"]
    if @network == "instagram"
      image = post["image_portrait"] || image
      image = @fallback if image.to_s.empty?
    end
    public_url!(image) unless image.to_s.empty?
    parts = [title, summary, link, tags].reject(&:empty?)
    limit = { "x" => 280, "threads" => 500 }.fetch(@network, 2200)
    text = parts.join("\n\n")
    if text.length > limit
      suffix = "\n\n#{link}"
      raise "url_too_long" if suffix.length >= limit - 1
      text = [title, summary].join("\n\n")[0, limit - suffix.length - 1].rstrip + "…" + suffix
    end
    [text, image]
  end

  # Uma única tentativa de publicação. A resposta do contêiner não comprova publicação.
  def publish(post)
    raise "unverified_account" unless @owner
    text, image = payload(post)
    case @network
    when "facebook"
      if image.to_s.empty?
        result = @api.call(:post, "#{@owner}/feed", message: text, link: post.fetch("url"))
        return id!(result["id"], composite: true)
      end
      result = @api.call(:post, "#{@owner}/photos", url: image, caption: text)
      @photo_post_id = result["post_id"] if /\A\d+(?:_\d+)?\z/.match?(result["post_id"].to_s)
    when "x"
      result = @api.call(:post, "tweets", text: text).fetch("data")
    when "instagram", "threads"
      raise "missing_image" if image.to_s.empty?
      ig = @network == "instagram"
      edge = ig ? "media" : "threads"
      fields = ig ? { caption: text } : { media_type: "IMAGE", text: text }
      created = @api.call(:post, "#{@owner}/#{edge}", fields.merge(image_url: image))
      container = id!(created["id"])
      await_media(container, ig ? "status_code" : "status")
      result = @api.call(:post, "#{@owner}/#{edge}_publish", creation_id: container)
    end
    id!(result["id"])
  end

  private

  # Restringe as entradas manuais ao domínio público, sem usuário, credencial ou parâmetros.
  def public_url!(value)
    uri = URI.parse(value)
    raise "invalid_url" unless uri.is_a?(URI::HTTPS) && uri.host == "www.jeancarloem.com" &&
                               uri.port == 443 && !uri.userinfo && !uri.query && !uri.fragment && uri.path.start_with?("/")
    value
  end

  # IDs de itens publicados no feed podem conter o prefixo da página.
  def id!(value, composite: false)
    raise "invalid_id" unless value.is_a?(String) && (composite ? /\A\d+(?:_\d+)?\z/ : /\A\d+\z/).match?(value)
    value
  end

  # Apenas consultas de processamento se repetem. Falha ou prazo esgotado impede a publicação.
  def await_media(container, field)
    [0, 2, 4, 8, 15, 30].each do |delay|
      sleep delay if delay.positive?
      status = @api.call(:get, container, fields: field)[field]
      return if status == "FINISHED"
      raise "media_failed" unless status == "IN_PROGRESS"
    end
    raise "media_timeout"
  end
end

if $PROGRAM_NAME == __FILE__
  begin
    network = ARGV.fetch(0)
    posts = JSON.parse(ENV.fetch("POSTS_JSON"))
    raise "invalid_posts" unless posts.is_a?(Array) && !posts.empty?
    api = SocialAPI.new(network, ENV["SOCIAL_TOKEN"])
    publisher = SocialPublisher.new(network, api, account_id: ENV["SOCIAL_ID"], fallback: ENV["INSTAGRAM_FALLBACK_IMAGE_URL"])
    publisher.verify_account!
    posts.each do |post|
      id = publisher.publish(post)
      record = { platform: network, status: "published", id: id, url: post.fetch("url"), finished_at: Time.now.utc.iso8601 }
      File.open("social-state/#{network}.jsonl", "a") { |f| f.puts JSON.generate(record) }
      puts JSON.generate(record)
    end
  rescue StandardError => e
    # Exceções de bibliotecas podem conter dados de requisição. Não imprimir seus detalhes.
    code = e.instance_of?(RuntimeError) && /\A[a-z0-9_]+\z/.match?(e.message) ? e.message : e.class.name
    abort "social=failed reason=#{code}"
  end
end
