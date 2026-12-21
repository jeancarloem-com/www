# frozen_string_literal: true
# JeanCarloEM — https://www.jeancarloem.com | https://github.com/sitiojeancarloem/www
# MPL-2.0 https://mozilla.org/MPL/2.0/ — sem garantia. RCF: RCFs/carregamento-progressivo.md.

require_relative "jekyll_compat"
require "jekyll"
require "digest"
require_relative "../_plugins/jcem_asset_metadata"

ROOT = File.expand_path("..", __dir__)

def assert(condition, message)
  raise message unless condition
end

samples = {
  "assets/jcem/img/e-o-fim-da-rosca-ccbysanc-jcem.png" => "image/png",
  "assets/jcem/img/logo-animado.gif" => "image/gif",
  "assets/jcem/img/painel.svg" => "image/svg+xml"
}

samples.each do |relative, media_type|
  path = File.join(ROOT, relative)
  metadata = Jcem::AssetMetadata.build_metadata(path, "/#{relative}")

  assert(metadata["media_type"] == media_type, "media_type invalido para #{relative}")
  assert(metadata["width"].to_f.positive?, "width ausente para #{relative}")
  assert(metadata["height"].to_f.positive?, "height ausente para #{relative}")
  assert(metadata["aspect_ratio"].to_f.positive?, "aspect_ratio ausente para #{relative}")
  assert(metadata["orientation"].to_s != "", "orientation ausente para #{relative}")
end

normalized = Jcem::AssetMetadata.normalize_path("assets/jcem/img/painel.svg?x=1")
assert(normalized == "/assets/jcem/img/painel.svg", "normalizacao de caminho invalida")
wayback_path = Jcem::AssetMetadata.normalize_path(
  "/web/20201006232837im_/https://blog.jeancarloem.com/wp-content/uploads/2020/04/COVER.png"
)
assert(
  wayback_path.include?("https://blog.jeancarloem.com"),
  "normalizacao de caminho Wayback invalida"
)

declared = Jcem::AssetMetadata.build_declared_assets(
  "assets" => {
    "https://web.archive.org/web/20201006232837im_/https://blog.jeancarloem.com/wp-content/uploads/2020/04/COVER.png" => {
      "width" => 1200,
      "height" => 630
    }
  }
)
declared_site = Struct.new(:data).new({ "jcem_asset_metadata" => { "assets" => declared } })
declared_meta = Jcem::AssetMetadata.metadata_for(
  declared_site,
  "https://web.archive.org/web/20201006232837im_/https://blog.jeancarloem.com/wp-content/uploads/2020/04/COVER.png"
)
assert(declared_meta["width"] == 1200, "metadata declarado nao localizado por URL Wayback")
original_meta = Jcem::AssetMetadata.metadata_for(
  declared_site,
  "https://blog.jeancarloem.com/wp-content/uploads/2020/04/COVER.png"
)
assert(original_meta["height"] == 630, "metadata declarado nao localizado por URL original")
path_meta = Jcem::AssetMetadata.metadata_for(
  declared_site,
  "/wp-content/uploads/2020/04/COVER.png"
)
assert(path_meta["aspect_ratio_css"] == "1200 / 630", "metadata declarado nao localizado por caminho")

responsive_path = File.join(ROOT, "_data", "jcem_responsive_images.json")
responsive_data = JSON.parse(File.binread(responsive_path))
responsive_config = JSON.parse(File.binread(File.join(ROOT, "config", "responsive-images.json")))
# A chave publicada e o original podem diferir, como no Hero de Uber.
# Conferir o conjunto inteiro impede que uma troca ou duplicação passe pela contagem.
definitions = responsive_config.fetch("assets")
canonicals = definitions.map { |asset| asset.fetch("canonical") }
catalog = responsive_data.fetch("assets")
assert(canonicals.size >= 12, "perda de cobertura das doze imagens responsivas existentes")
assert(canonicals.uniq == canonicals, "chave canonica responsiva duplicada")
assert(canonicals.sort == catalog.keys.sort, "catalogo responsivo divergente da configuracao")
definitions.each do |definition|
  assert(!definition.fetch("source").include?("/responsive/"), "variante nao pode servir de origem")
  assert(definition.fetch("sourceSha256").match?(/\A[0-9a-f]{64}\z/), "hash declarado invalido")
  assert(definition.fetch("sourceBytes").positive?, "tamanho declarado invalido")
  assert(definition.fetch("sourceCommit").match?(/\A[0-9a-f]{40}\z/), "commit declarado invalido")
  entry = catalog.fetch(definition.fetch("canonical"))
  expected = definition.values_at("source", "sourceSha256", "sourceBytes", "sourceCommit")
  actual = entry.values_at("source", "source_sha256", "source_bytes", "source_commit")
  assert(actual == expected, "procedencia responsiva divergente para #{definition.fetch('id')}")
end
responsive_assets = {}
responsive_data.fetch("assets").each do |canonical, definition|
  first = definition.fetch("variants").first
  metadata = Jcem::AssetMetadata.build_declared_metadata(
    canonical,
    "width" => first.fetch("width"), "height" => first.fetch("height")
  )
  Jcem::AssetMetadata.asset_lookup_keys(canonical).each { |key| responsive_assets[key] = metadata }
end
Jcem::AssetMetadata.attach_responsive_variants!(responsive_assets, responsive_data)

responsive_data.fetch("assets").each do |canonical, definition|
  source = File.join(ROOT, definition.fetch("source"))
  source_hash = Digest::SHA256.file(source).hexdigest
  assert(definition.fetch("source_sha256") == source_hash, "hash de origem divergente para #{canonical}")
  assert(definition.fetch("source_bytes") == File.size(source), "tamanho de origem divergente para #{canonical}")
  assert(definition.fetch("source_commit").match?(/\A[0-9a-f]{40}\z/), "commit de origem invalido para #{canonical}")
  metadata = Jcem::AssetMetadata.metadata_for(
    Struct.new(:data).new({ "jcem_asset_metadata" => { "assets" => responsive_assets } }),
    canonical
  )
  variants = metadata.fetch("variants")
  assert(variants.size >= 2, "variantes insuficientes para #{canonical}")
  widths = variants.map { |variant| variant.fetch("width") }
  assert(widths == widths.sort.uniq, "larguras duplicadas ou fora de ordem para #{canonical}")
  variants.each do |variant|
    file = File.join(ROOT, variant.fetch("path").delete_prefix("/"))
    assert(File.file?(file) && File.size(file).positive?, "variante ausente para #{canonical}: #{file}")
    assert(File.size(file) == variant.fetch("byte_size"), "tamanho divergente para #{file}")
    measured = Jcem::AssetMetadata.build_metadata(file, variant.fetch("path"))
    assert(measured["width"] == variant["width"] && measured["height"] == variant["height"],
           "dimensoes responsivas divergentes para #{canonical}")
  end
  assert(metadata.fetch("srcset").include?("#{variants.first.fetch("width")}w"),
         "srcset ausente para #{canonical}")
end

puts "asset_metadata=ok"
