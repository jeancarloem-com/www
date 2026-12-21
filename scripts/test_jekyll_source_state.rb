#!/usr/bin/env ruby
# frozen_string_literal: true
# JeanCarloEM — https://www.jeancarloem.com | https://github.com/sitiojeancarloem/www
# MPL-2.0 https://mozilla.org/MPL/2.0/ — sem garantia. RCFs/publicacao.md

require_relative "jekyll_source_state"
require "yaml"

ROOT = File.expand_path("..", __dir__)

# O Jekyll local também enxerga arquivos ignorados pelo Git.
# Validar a configuração antes do build, inclusive em checkout sem backups.
internal = %w[agents-governance-backups .ia.rules AGENTS.md agents.local.md INIT-REPO.md
              TODO.ia.md handoff.md RCF.md RCFs]
excluded = YAML.safe_load_file(File.join(ROOT, "_config.yml"), aliases: true).fetch("exclude")
missing = internal - excluded
raise "arquivos internos expostos pelo build: #{missing.join(', ')}" unless missing.empty?

raise "arquivo de publicacao entrou no estado de fonte" if JcemSourceState.include_path?(".jcem-publication.json")
raise "saida _site entrou no estado de fonte" if JcemSourceState.include_path?("_site/index.html")
raise "fonte real foi excluida" unless JcemSourceState.include_path?("assets/jcem/ts/site.ts")

files = JcemSourceState.files(ROOT)
raise "estado de fonte contem _site" if files.any? { |path| path.start_with?("_site/") }
raise "estado de fonte perdeu arquivos reais" unless files.include?("scripts/jekyll_build_manifest.rb")

puts "jekyll-source-state: ok (#{files.length} fontes; _site excluido)"
