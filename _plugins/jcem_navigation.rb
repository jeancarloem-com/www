# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md
require "uri"
require "pathname"

module Jcem
  module Navigation
    def masthead_links(links)
      config = @context.registers[:site].config
      origin = URI.parse(config.fetch("url", ""))
      base = config["baseurl"].to_s.delete_suffix("/")
      paths = ["/mapa", "/sitemap.xml", "/feed.xml", "/recent-posts.json", "/feed.json",
               "/rss.xml", "/atom.xml", config.dig("jcem", "mapa", "path"), config.dig("feed", "path")]
      reserved = paths.compact.map { |path| "/#{path}".squeeze("/").downcase.delete_suffix("/") }
      Array(links).reject do |link|
        uri = URI.join("#{origin}#{base}/", link.fetch("url").strip)
        next false unless uri.host && uri.host.downcase.sub(/\Awww\./, "") == origin.host.to_s.downcase.sub(/\Awww\./, "")

        path = Pathname.new(URI::DEFAULT_PARSER.unescape(uri.path)).cleanpath.to_s.downcase
        reserved.include?(path) || reserved.include?(path.delete_prefix(base.downcase))
      rescue URI::Error, ArgumentError, KeyError
        true
      end
    end
  end
end

Liquid::Template.register_filter(Jcem::Navigation)
