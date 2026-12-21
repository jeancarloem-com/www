# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/jeancarloem-com/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. Contrato em RCFs/publicacao.md.

require "json"
require "nokogiri"
require "uri"

# Enriquece só os posts elegíveis, após o build comum ou agendado.
module SocialMetadata
  ORIGIN = "https://www.jeancarloem.com"

  # Resolve apenas arquivos públicos do domínio do blog e recusa travessia de diretórios.
  def self.local_file(root, url)
    uri = URI.parse(url)
    raise "URL fora do blog" unless uri.origin == ORIGIN && !uri.userinfo
    relative = URI::DEFAULT_PARSER.unescape(uri.path).delete_prefix("/")
    raise "Caminho inválido" if relative.match?(%r{(^/|\\|^[a-zA-Z]:|(?:^|/)\.\.?(/|$))})
    if Gem.win_platform? && relative.include?(":")
      require_relative "jekyll_compat"
      require "jekyll"
      require_relative "../_plugins/jcem_content_namespaces"
      config = YAML.safe_load_file("_config.yml", aliases: true)
      relative = Jcem::ContentNamespaces.physical_request_path(relative, config, destination: root)
      raise "Namespace inválido" if relative.include?(":")
    end
    relative += "index.html" if relative.end_with?("/")
    path = File.realpath(relative, root)
    raise "Arquivo fora do build" unless path.start_with?(File.realpath(root) + "/") && File.file?(path)
    path
  end

  # O plugin já aplicou contexto, overrides e ordem wide/retrato. Mantém o fallback legado sem OG.
  def self.enrich(root, post)
    html = Nokogiri::HTML.parse(File.binread(local_file(root, post.fetch("url"))), nil, "UTF-8")
    canonical = html.at_css('head link[rel="canonical"]')&.[]("href")
    raise "Canonical divergente" if canonical && canonical != post["url"]
    images = html.css('head meta[property="og:image"]').map { |tag| tag["content"] }.compact.uniq
    return post if images.empty?

    images.each { |url| local_file(root, url) }
    post.merge("image" => images.first, "image_portrait" => images[1])
  end
end

if $PROGRAM_NAME == __FILE__
  posts = JSON.parse(ENV.fetch("POSTS_JSON"))
  result = posts.map { |post| SocialMetadata.enrich("_site", post) }
  File.open(ENV.fetch("GITHUB_OUTPUT"), "a") { |out| out.puts "posts_json=#{JSON.generate(result)}" }
end
