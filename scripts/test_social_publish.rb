# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/jeancarloem-com/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. Contrato em RCFs/publicacao.md.

require "fileutils"
require "open3"
require "tmpdir"
require_relative "social_metadata"
require_relative "social_publish"
require_relative "social_integration"

# A rede simulada observa os pedidos efetivos do publicador e nunca constrói SocialAPI.
class SocialRecorder
  attr_reader :writes

  # Mantém históricos independentes por rede e por execução.
  def initialize(network)
    @network = network
    @writes = []
  end

  # Imita somente o contrato de resposta. Não presume que o provedor aceite um pedido real.
  def call(method, path, fields)
    if method == :get
      return { fields[:fields] => "FINISHED" } if %w[status status_code].include?(fields[:fields])
      profile = { "id" => "42", "username" => SocialPublisher::ACCOUNT.fetch(@network) }
      return @network == "x" ? { "data" => profile } : profile
    end
    raise "unexpected_method" unless method == :post
    @writes << [path, fields]
    response = { "id" => (100 + @writes.size).to_s }
    @network == "x" ? { "data" => response } : response
  end
end

# Cria duas versões de um artigo e uma renovação, sem tocar nas fontes editoriais reais.
def fixtures(root)
  origin = SocialMetadata::ORIGIN
  collector = File.expand_path("collect_published_posts.rb", __dir__)
  FileUtils.mkdir_p("#{root}/_posts")
  File.write("#{root}/_config.yml", "{}")
  %w[original alterado renovado].map.with_index do |phase, index|
    slug = index == 2 ? "observatorio-renovado" : "observatorio"
    path = "/p/#{slug}/"
    title = "[TESTE] Observatório de papel — #{phase}"
    source = "_posts/2026-01-01-#{slug}.md"
    summary = "A estrela fictícia mudou de cor na noite #{index + 1}."
    File.write("#{root}/#{source}", "---\ntitle: \"#{title}\"\ntags: [Órbita]\n---\n\n#{summary}\n")
    File.write("#{root}/files.txt", source)
    # A saída da simulação não pode alterar os outputs do workflow chamador.
    stdout, errors, status = Open3.capture3({ "GITHUB_OUTPUT" => nil }, RbConfig.ruby, collector,
                                           "--site-url", origin, "--files-file", "files.txt", chdir: root)
    raise errors unless status.success?
    post = JSON.parse(stdout).fetch(0)
    raise "falha na coleta" unless post.values_at("url", "title", "summary") == [origin + path, title, summary]
    folder = root + path
    FileUtils.mkdir_p(folder)
    wide, portrait = %w[wide portrait].map { |variant| "#{phase}-#{variant}.jpg" }
    # As imagens reais são descartadas com o diretório, inclusive quando uma asserção falha.
    code = <<~JS
      const sharp = require('sharp');
      const [wide, portrait, color] = process.argv.slice(1);
      Promise.all([[wide,1200,630],[portrait,1080,1350]].map(([file,w,h]) => {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">' +
          '<rect width="100%" height="100%" fill="#102343"/><circle cx="50%" cy="45%" r="180" fill="'+color+'"/>' +
          '<text x="50%" y="87%" text-anchor="middle" font-size="48" fill="white">TESTE • #{phase}</text></svg>';
        return sharp(Buffer.from(svg)).jpeg().toFile(file);
      })).catch(() => process.exit(1));
    JS
    raise "falha na capa" unless system("node", "-e", code, folder + wide, folder + portrait, %w[gold coral skyblue][index])
    File.write(folder + "index.html", <<~HTML)
      <!doctype html><html><head><link rel="canonical" href="#{origin + path}">
      <meta property="og:image" content="#{origin + path + wide}">
      <meta property="og:image" content="#{origin + path + portrait}"></head>
      <body><h1>#{title}</h1><p>#{summary}</p></body></html>
    HTML
    enriched = SocialMetadata.enrich(root, post)
    raise "ordem OG inválida" unless enriched.values_at("image", "image_portrait") == [origin + path + wide, origin + path + portrait]
    enriched
  end
end

# Verifica falhas fechadas, sem permitir que a própria asserção seja capturada como sucesso.
def expect_error(reason)
  yield
rescue RuntimeError => e
  raise unless e.message == reason
else
  raise "falha esperada: #{reason}"
end

# Confere os campos e endpoints enviados por cada rede nas três revisões temporárias.
def exercise(network, posts)
  api = SocialRecorder.new(network)
  publisher = SocialPublisher.new(network, api, account_id: "42")
  expect_error("unverified_account") { publisher.publish(posts.first) }
  publisher.verify_account!
  expect_error("invalid_url") { publisher.publish(posts.first.merge("url" => "https://example.org/")) }
  raise "envio indevido" unless api.writes.empty?
  ids = posts.map do |post|
    start = api.writes.length
    id = publisher.publish(post)
    calls = api.writes.drop(start)
    endpoint, fields = calls.first
    expected = { "facebook" => "42/photos", "instagram" => "42/media", "threads" => "42/threads", "x" => "tweets" }
    raise "destino inválido" unless endpoint == expected.fetch(network)
    text = fields.fetch(:caption) { fields.fetch(:text) }
    [post["title"], post["summary"], post["url"], "#Orbita"].each { |s| raise "texto incompleto" unless text.include?(s) }
    if network == "x"
      raise "limite X" if text.length > 280
    else
      image = fields[:image_url] || fields[:url]
      raise "capa incorreta" unless image == post.fetch(network == "instagram" ? "image_portrait" : "image")
    end
    if %w[threads instagram].include?(network)
      raise "contêiner inválido" unless calls.last == ["#{endpoint}_publish", { creation_id: (101 + start).to_s }]
    end
    raise "ID do post ausente" unless id == (100 + api.writes.size).to_s
    id
  end
  raise "ID duplicado" unless ids.uniq.size == posts.size

  wrong = ->(*) { { "id" => "42", "username" => "outra", "data" => { "username" => "outra" } } }
  expect_error("wrong_account") { SocialPublisher.new(network, wrong, account_id: "42").verify_account! }
  attempts = 0
  uncertain = lambda do |method, path, fields|
    return api.call(method, path, fields) if method == :get
    attempts += 1
    raise "response_lost"
  end
  other = SocialPublisher.new(network, uncertain, account_id: "42")
  other.verify_account!
  expect_error("response_lost") { other.publish(posts.first) }
  raise "mutação repetida" unless attempts == 1
  puts "simulacao=#{network} versoes=3 destinos_texto_link=ok chamadas_externas=0"
end

# Uma falha na leitura da mídia ainda exige exclusão do único ID criado.
def check_cleanup(post)
  removed = []
  api = lambda do |method, path, _fields = {}|
    case [method, path]
    when [:get, "me"] then { "username" => "jeancarloem", "id" => "42" }
    when [:get, "42/photos"] then { "data" => [{ "id" => "99", "name" => "Outra foto" }] }
    when [:post, "42/photos"] then { "id" => "100" }
    when [:get, "100"] then raise "read_failed"
    when [:delete, "100"]
      removed << path
      { "success" => true }
    else raise "unexpected_call"
    end
  end
  trial = SocialIntegration.new("facebook", api, "42")
  trial.preflight
  expect_error("invalid_phase") { trial.article("4") }
  expect_error("read_failed") { trial.cycle(post) }
  raise "exclusão imprecisa" unless removed == ["100"]
end

networks = ARGV.empty? ? SocialPublisher::ACCOUNT.keys : ARGV
FileUtils.mkdir_p("tmp")
temporary = Dir.mktmpdir("social-", File.realpath("tmp")) do |root|
  posts = fixtures(root)
  check_cleanup(posts.first) if networks.include?("facebook")
  networks.each { |network| exercise(network, posts) }
  root
end
raise "resíduos locais" if File.exist?(temporary)
puts "limpeza_local=ok"
