# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md
require_relative "jekyll_compat"
require "jekyll"
require_relative "../_plugins/jcem_navigation"

site = Struct.new(:config).new({ "url" => "https://www.example.org", "baseurl" => "/blog",
                               "jcem" => { "mapa" => { "path" => "/indice/" } } })
links = %w[/ /doe/ https://other.example/mapa /mapa /indice/ /blog/mapa/?q=1 /feed.xml
           https://example.org/recent-posts.json#link //www.example.org/%6dapa/ /feed.json]
template = Liquid::Template.parse('{% assign nav = links | masthead_links %}{{ nav | map: "url" | join: "," }}')
result = template.render!({ "links" => links.map { |url| { "url" => url } } }, registers: { site: site })
raise result unless result == links.take(3).join(",")
puts "masthead_links=ok"
