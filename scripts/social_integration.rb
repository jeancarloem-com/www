# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/jeancarloem-com/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. Contrato em RCFs/publicacao.md.

require_relative "social_publish"

# Só aceita a série temporária deste ensaio. Nenhum ID externo pode ser excluído.
class SocialIntegration
  EDGES = { "facebook" => "photos", "instagram" => "media", "threads" => "threads" }.freeze
  FIELDS = { "facebook" => "name,images", "instagram" => "caption,media_type,media_url",
             "threads" => "text,media_type,media_url" }.freeze

  def initialize(network, api, account)
    @edge = EDGES.fetch(network)
    @network, @api = network, api
    @publisher = SocialPublisher.new(network, api, account_id: account)
  end

  # A verificação inicial só lê os dados necessários para identificar o destino e conferir a limpeza.
  def preflight
    @owner = @publisher.verify_account!
    puts "ensaio=#{@network} identidade=ok"
    pending = recent.any? do |item|
      item.values.any? { |v| v.to_s.include?("/ensaios/ensaio-og-151-") || v.to_s.include?("TESTE TEMPORÁRIO • Observatório de papel") }
    end
    raise "pending_test" if pending
    puts "ensaio=#{@network} lista=ok pendentes=0"
  end

  def recent
    field = FIELDS.fetch(@network).split(",").first
    params = { fields: "id,#{field}", limit: 25 }
    params[:type] = "uploaded" if @network == "facebook"
    @api.call(:get, "#{@owner}/#{@edge}", params).fetch("data")
  end

  # Origem pública fixa e sem credencial. Qualquer redirecionamento impede o teste.
  def article(phase)
    raise "invalid_phase" unless %w[1 2 3].include?(phase)
    url = "https://www.jeancarloem.com/ensaios/ensaio-og-151-#{phase}/"
    page = Net::HTTP.get_response(URI(url))
    raise "unavailable" unless page.code == "200"
    html = page.body.force_encoding("UTF-8")
    image = url + "cover.jpg"
    portrait = url + "portrait.jpg"
    raise "invalid_article" unless html.include?(%(<link rel="canonical" href="#{url}">)) &&
                                   html.include?(%(<meta property="og:image" content="#{image}">)) &&
                                   html.include?("TESTE TEMPORÁRIO")
    [image, portrait].each do |src|
      response = Net::HTTP.get_response(URI(src))
      raise "invalid_jpeg" unless response.code == "200" && response.content_type == "image/jpeg" &&
                                  response.body.start_with?("\xff\xd8".b)
    end
    title = html[%r{<title>(Observatório de papel • [^<]+)</title>}, 1]
    summary = html[%r{<meta property="og:description" content="([^"]+)">}, 1]
    raise "invalid_text" unless title && summary
    { "title" => "TESTE TEMPORÁRIO • #{title}", "summary" => summary, "url" => url,
      "image" => image, "image_portrait" => portrait }
  end

  # Consulta a mídia publicada, nunca o contêiner. As URLs assinadas ficam apenas na memória.
  def check_media(id, post)
    data = @api.call(:get, id, fields: FIELDS.fetch(@network))
    text = data.values_at("name", "caption", "text").compact.first.to_s
    picture = @network == "facebook" ? data.dig("images", 0, "source") : data["media_url"]
    raise "missing_picture" unless picture.to_s.start_with?("https://")
    raise "missing_text" unless post.values_at("title", "summary", "url").all? { |s| text.include?(s) }
    puts "ensaio=#{@network} id=#{id} texto=ok link=ok imagem=ok"
  end

  # No Facebook, o ID da publicação é diferente do ID da foto.
  def edit_facebook(post)
    feed = @publisher.photo_post_id
    raise "missing_post_id" unless feed
    feed = "#{@owner}_#{feed}" unless feed.include?("_")
    raise "wrong_page" unless feed.start_with?("#{@owner}_")
    message = @publisher.payload(post).first + "\n\nEdição de teste."
    @api.call(:post, feed, message: message)
    edited = @api.call(:get, feed, fields: "message")
    raise "edit_failed" unless edited["message"] == message
    puts "ensaio=facebook post=#{feed} edicao=ok"
  end

  # Aguarda a edição nativa no Instagram, confirmando a legenda no mesmo ID.
  def check_native_edit(id, post)
    32.times do
      sleep 6
      caption = @api.call(:get, id, fields: "caption")["caption"].to_s
      next unless caption.include?("EDITADO - ") && caption.include?(post.fetch("title"))
      check_media(id, post)
      puts "ensaio=instagram id=#{id} edicao_nativa=ok"
      return
    end
    raise "edit_timeout"
  end

  # O token de teste do Threads pode permitir publicação sem exclusão.
  # Só aceita a remoção assistida se a própria API comprovar a saída da lista.
  def remove_created(id)
    deleted = @api.call(:delete, id)
    raise "delete_unconfirmed" unless deleted["success"] == true || deleted["deleted_id"].to_s == id
    puts "ensaio=#{@network} removido=#{id}"
  rescue RuntimeError => e
    raise unless @network == "threads" && e.message == "http_403_10"
    puts "ensaio=threads exclusao_api=negada aguardando_exclusao_nativa=#{id}"
    seen = false
    32.times do
      if recent.any? { |item| item["id"] == id }
        seen = true
      elsif seen
        puts "ensaio=threads ausente_na_lista=#{id}"
        return
      end
      sleep 6
    end
    raise "manual_cleanup_required"
  end

  # Sempre tenta remover o objeto criado na própria chamada. Jamais repete uma mutação.
  def cycle(post, native_edit: false)
    raise "invalid_network" if native_edit && @network != "instagram"
    id = @publisher.publish(post)
    begin
      puts "ensaio=#{@network} publicado=#{id}"
      check_media(id, post)
      edit_facebook(post) if @network == "facebook"
      check_native_edit(id, post) if native_edit
    ensure
      remove_created(id)
      absent = [1, 3, 6, 12].any? do |delay|
        sleep delay
        recent.none? { |item| item["id"] == id }
      end
      raise "still_present" unless absent
      puts "ensaio=#{@network} ausente=#{id}"
    end
  end
end

if $PROGRAM_NAME == __FILE__
  $stdout.sync = true
  begin
    network = ARGV.fetch(0)
    trial = SocialIntegration.new(network, SocialAPI.new(network, ENV["SOCIAL_TOKEN"]), ENV["SOCIAL_ID"])
    trial.preflight
    if ENV.fetch("SOCIAL_MODE") == "cycle"
      phase = ENV.fetch("SOCIAL_PHASE")
      raise "one_at_a_time" if network == "threads" && phase == "all"
      phases = phase == "all" ? %w[1 2 3] : [phase == "edit" ? "2" : phase]
      phases.map { |v| trial.article(v) }.each { |post| trial.cycle(post, native_edit: phase == "edit") }
    end
  rescue StandardError => e
    code = e.instance_of?(RuntimeError) && /\A[a-z0-9_]+\z/.match?(e.message) ? e.message : e.class.name
    abort "ensaio=failed reason=#{code}"
  end
end
