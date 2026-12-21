# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md
require "nokogiri"
require "json"
require "base64"

root = ENV.fetch("JCEM_SITE_ROOT", "_site")
targets = %w[/mapa/ /feed.xml /recent-posts.json]
pages = 0
eligible = []
Dir.glob("#{root}/**/*.html").each do |file|
  doc = Nokogiri::HTML(File.binread(file))
  if doc.at_css(".masthead")
    links = doc.css(".masthead a").map { |a| a["href"] }
    abort "topo #{file}" unless (links & targets).empty?
    footer = doc.css("footer a,.page__footer a").map { |a| a["href"] }
    abort "rodape #{file}" unless (targets - footer).empty?
    pages += 1
  end
  doc.css('.archive__item-teaser img[src*="-cover.webp"]').each do |img|
    abort "variantes #{file}" if img["srcset"].to_s.split(",").length < 2 || img["sizes"].to_s.empty?
  end
  modules = doc.css('script[src*="sitemath.js"]')
  runtime = doc.css('meta[name="jcem-runtime"]')
  next if modules.empty? && runtime.empty?
  abort "duplicacao #{file}" unless modules.size == 1 && runtime.size == 1
  abort "runtime #{file}" unless Base64.strict_decode64(runtime.first["content"]) == File.binread("node_modules/@jeancarloem/sitemath/dist/sitemath.js")
  eligible << file
end
abort "demo #{eligible.inspect}" unless eligible.include?("#{root}/demo/index.html")
abort "paginas #{pages}" if pages < 5
abort "json" if JSON.parse(File.read(root + "/recent-posts.json")).empty?
abort "feed" if Nokogiri::XML(File.read(root + "/feed.xml")).xpath("//*[local-name()='entry']").empty?
abort "mapa" unless File.size?(root + "/mapa/index.html")
puts "navigation=#{pages} modules=#{eligible.inspect}"
