# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md
require_relative "jekyll_compat"
require "jekyll"
require "digest"
require_relative "../_plugins/jcem_examples"

program = 'field nome: text = { label: "Nome" }; on.change([nome], () => { notify.info(nome); });'
example = 'const x = "<img src=x>";'
site = Struct.new(:data).new({ "sitemath" => { "fixture" => [Digest::SHA256.hexdigest(program)] } })
doc = Struct.new(:content, :site, :relative_path, :output_ext, :data)
converter = Jekyll::Converters::Markdown.new(Jekyll.configuration("quiet" => true))
[0, 1, 3].each do |count|
  markup = converter.convert("~~~js\n#{example}\n~~~\n\n~~~unknown\n#{example}\n~~~\n\n" +
                             ("~~~sitemath\n#{program}\n~~~\n\n" * count))
  markup += '<script type="text/x-sitemath">field x: number = {label: "Outro"};</script>'
  page = doc.new(markup, site, "fixture", ".html", {})
  Jcem::Examples.render(page)
  result = Nokogiri::HTML5.fragment(page.content)
  raise page.content unless result.css("[data-jcem-program]").length == count
  raise unless !!page.instance_variable_get(:@jcem_runtime) == count.positive?
  raise page.content unless result.css("img, script").empty? && result.css("code .tok-kwd").length == 1
  raise unless result.css("code").take(2).all? { |node| node.text == "#{example}\n" }
end
puts "examples=ok zero=1 one=1 many=3"
