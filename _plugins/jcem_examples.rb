# frozen_string_literal: true
# JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md
require "nokogiri"
require "json"
require "open3"
require "base64"
require "cgi"
require "jekyll"

module Jcem
  module Examples
    module_function

    # O payload Liquid já foi criado quando o conversor encontra blocos.
    # Vincular recursos ao HTML final evita poluir feeds, excerpts e outras páginas.
    def resources(document)
      return unless document.output_ext == ".html" && document.output.to_s.include?("</head>")

      base = CGI.escapeHTML(document.site.config["baseurl"].to_s.delete_suffix("/"))
      links = []
      if document.data["jcem_highlight"]
        links << %(<link rel="stylesheet" href="#{base}/assets/jcem/css/examples.css">)
      end
      if document.data["jcem_math"] && !document.output.include?("/assets/jcem/css/math.css")
        links << %(<link rel="stylesheet" href="#{base}/assets/jcem/css/math.css">)
      end
      if document.instance_variable_get(:@jcem_runtime)
        links << %(<meta name="jcem-programs" content="#{document.data['jcem_programs']}">)
        links << %(<meta name="jcem-runtime" content="#{document.instance_variable_get(:@jcem_runtime)}">)
        links << %(<script type="module" src="#{base}/assets/jcem/js/sitemath.js"></script>)
      end
      document.output = document.output.sub("</head>") { links.join + "</head>" } unless links.empty?
    end

    def render(document)
      html = document.content.to_s
      return unless document.output_ext == ".html" && html.match?(/<code\b|text\/x-sitemath/i)

      fragment = Nokogiri::HTML5.fragment(html)
      nodes = fragment.css('code[class*="language-"], script[type="text/x-sitemath"]').reject do |node|
        node.element_children.any? || node.ancestors.any? { |a| %w[code template samp].include?(a.name) || a["class"].to_s.split.include?("highlight") }
      end
      return if nodes.empty?

      allowed = Array(document.site.data.dig("sitemath", document.relative_path))
      items = nodes.map do |node|
        lang = node.name == "script" ? "sitemath" : node["class"][/\blanguage-([\w+-]+)/, 1]
        { language: lang, source: lang == "sitemath" ? node.text.strip : node.text, approved: allowed }
      end
      stdout, _, status = Open3.capture3("node", File.expand_path("../scripts/render_examples.mjs", __dir__),
                                         stdin_data: JSON.generate(items))
      results = status.success? ? JSON.parse(stdout) : []
      count = 0
      nodes.each_with_index do |node, index|
        result = results[index] || {}
        if result["tokens"]
          node.inner_html = result["tokens"].map do |text, kind|
            escaped = CGI.escapeHTML(text)
            kind.to_s.match?(/\A[a-z]+\z/) ? %(<span class="tok-#{kind}">#{escaped}</span>) : escaped
          end.join
          document.data["jcem_highlight"] = true
        elsif items[index][:language] == "sitemath"
          if node.name == "script"
            replacement = Nokogiri::XML::Node.new("pre", fragment.document)
            replacement.content = node.text
            node.replace(replacement)
            node = replacement
          end
          next unless result["program"] && count < 8
          count += 1
          target = node.parent.name == "pre" ? node.parent : node
          target["data-jcem-program"] = Base64.strict_encode64(items[index][:source])
        end
      end
      if count.positive?
        runtime = File.binread(File.expand_path("../node_modules/@jeancarloem/sitemath/dist/sitemath.js", __dir__))
        document.instance_variable_set(:@jcem_runtime, Base64.strict_encode64(runtime))
        document.data["jcem_programs"] = allowed.grep(/\A[a-f0-9]{64}\z/).join(" ")
      end
      document.content = fragment.to_html
    rescue JSON::ParserError, SystemCallError => e
      Jekyll.logger.warn "Exemplos:", e.message
    end
  end
end

Jekyll::Hooks.register [:pages, :documents], :post_convert do |document|
  Jcem::Examples.render(document)
end

Jekyll::Hooks.register [:pages, :documents], :post_render do |document|
  Jcem::Examples.resources(document)
end
