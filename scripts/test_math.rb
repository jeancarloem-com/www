# frozen_string_literal: true

require_relative "jekyll_compat"
require "jekyll"
require_relative "../_plugins/jcem_math"

def assert(condition, message)
  raise message unless condition
end

rendered = Jcem::Math.prepare(<<~MARKDOWN, "math-test.md")
  Formula em bloco:

  \\[a^2 + b^2 = c^2\\]

  Inline \\(x + y\\) preservado.

  Colchete editorial \\[algo\\] preservado.

  `\\(codigo\\)` preservado.

  ![\\begin{equation*} x=y \\end{equation*}](quicklatex.png "Rendered by QuickLaTeX.com")
MARKDOWN

assert(rendered.include?('class="jcem-math jcem-math--display"'), "Formula em bloco nao renderizada")
assert(rendered.include?('class="jcem-math jcem-math--inline"'), "Formula inline nao renderizada")
assert(rendered.include?("Colchete editorial \\[algo\\] preservado."), "Colchete editorial foi tratado como formula")
assert(rendered.include?("`\\(codigo\\)`"), "Codigo inline foi alterado")
assert(
  rendered.include?('![\\begin{equation*} x=y \\end{equation*}](quicklatex.png "Rendered by QuickLaTeX.com")'),
  "Imagem QuickLaTeX legada foi corrompida"
)

legacy = Jcem::Math.prepare("\\[latexpage\\]\n\\begin{equation}q=r^p\\end{equation}", "legacy.md")
assert(!legacy.include?("[latexpage]"), "Marcador latexpage nao foi removido")
assert(legacy.include?('class="jcem-math jcem-math--display"'), "Ambiente equation legado nao renderizado")

shortcode = Jcem::Math.prepare(
  'Antes \[latex\] \\begin{equation}x=y\\end{equation} \[/latex\] depois',
  "shortcode.md"
)
assert(shortcode.include?('class="jcem-math jcem-math--display"'), "Shortcode latex escapado nao renderizado")
assert(!shortcode.include?("[latex]"), "Shortcode latex escapado nao foi removido")

require "nokogiri"
assert(rendered.scan(/<math\b/).length == 2, "MathML ausente")
assert(Jcem::Math.prepare('<pre>\(x+y\)</pre>') == '<pre>\(x+y\)</pre>', "literal alterado")
assert(Jcem::Math.prepare('\(\comandoInexistente\)').include?("--fallback"), "fallback ausente")
assert(Jcem::Math.prepare('\(x\){: data-jcem-tts-text="xis"}').include?('data-jcem-tts-text="xis"'), "fala perdida")
counts = {}
Dir.glob("{_posts,_drafts,_scheduled}/**/*.md").each do |path|
  source = File.read(path)
  matches = Jcem::Math.collect_matches(source, Jcem::Math.collect_protected_ranges(source))
  next if matches.empty?
  fragment = Nokogiri::HTML5.fragment(Jcem::Math.prepare(source, path))
  formulas = fragment.css("[data-jcem-math]")
  assert(formulas.length == matches.length, "perda em #{path}")
  formulas.zip(matches).each do |node, match|
    assert(node.at_css("math") && !node.at_css("merror") &&
           node.key?("data-jcem-math-display") == match[:display], "#{path} #{match.inspect}")
  end
  counts[path] = matches.length
end
assert(counts.values.sum >= 101, counts.inspect)
puts "math_test=ok #{counts.inspect}"
