# FT-121 — Integração do blog

Origem em [solicitação](../../requests/FT-121/prompt.md), mantenedor no Codex, 21/12/2026 UTC. Base de trabalho dev 7cd5c996f4, main 93cb85f750. Origin sitiojeancarloem/www redireciona para jeancarloem-com/www. Fontes individuais com autoria, datas e listas integrais de aceite. Treze abertas, zero fechadas, comentários, subtarefas ou bloqueios formais. [Histórico de edições](../../requests/FT-121/revisions.json) de #7–9. Anexos pelo UUID original com extensão PNG. Índice de recusas ausente.

## Plano cumulativo

1. **1/4 Inventário e conciliação.** Conferir fontes e hashes, comparar produto, gates e evidências anteriores. Histórico de entrega não equivale a validação atual.
2. **2/4 Validação da base e contratos.** Reparar verificações do contrato existente sem mudança pública. Separar FT normativa e implementação por issue. Corrigir rastreabilidade via agent:rcf:trace. Base normativa em 7cd5c996f4, sem supor aprovação humana. Conservar integralmente as regras prévias e especializar módulos existentes para restringir leituras.
3. **3/4 Execução após autorização posterior à norma.** Em paralelo somente conjuntos disjuntos. Geometria antes da composição Hero e Home. Isolar a tipografia para medir seu efeito na geometria. Impressão e TTS antes de avaliar tabelas. Detecção compartilhada para os três renderizadores, com falha local. Guias e exemplos por entrega. Reavaliar a revisão oficial do SiteMath ao final.
4. **4/4 Integração.** Lint, check:ts, check, gates dos domínios, build:prod, matriz de tela, impressão e acessibilidade. Comparar históricos antes da convergência, exigir sistema funcional e comprovar URLs e artefatos. Usar release e publish oficiais, patch por recurso validado, minor com patch zero apenas após aceite integral. Sem encerramento de issue por associação textual.

| Origem | Norma → código | Frente | Evidência inicial |
|---|---|---|---|
| [#1](../../requests/FT-121/issue-1.json) | [FT-122](FT-122.md) → [FT-123](FT-123.md) | SiteMath | Nenhum carregador do blog. @jeancarloem/sitemath 0.0.1 no npm aponta para 067eb9c, distinto da main b409fcf. Recomparar detectMarkdown, detectHtml, parse e mount antes de integrar. |
| [#2](../../requests/FT-121/issue-2.json) | [FT-124](FT-124.md) → [FT-125](FT-125.md) | Doações | _pages/doe.html e ativos já entregues pelas FTs 107–111. Referência existente em _pages/anuncie-uber.html, apesar da grafia /anune/uber na issue. |
| [#3](../../requests/FT-121/issue-3.json) | [FT-126](FT-126.md) → [FT-127](FT-127.md) | Tabelas IEEE | src/jcem-print-ieee/styles/ieee.css trata limites e painéis, sem grade editorial suficiente. Anexo mostra linhas densas em duas colunas. |
| [#4](../../requests/FT-121/issue-4.json) | [FT-128](FT-128.md) → [FT-129](FT-129.md) | Alinhamento do título | A captura de salvacao-importa-ser-perfeito mostra recuo na barra. A cobertura de COVER comum não comprova todos os modos Hero. |
| [#5](../../requests/FT-121/issue-5.json) | [FT-130](FT-130.md) → [FT-131](FT-131.md) | Escala tipográfica | As referências InfoMoney e Estadão usam colunas e densidades distintas do artigo com capa. A captura não determina tamanho CSS. |
| [#6](../../requests/FT-121/issue-6.json) | [FT-132](FT-132.md) → [FT-133](FT-133.md) | Navegação institucional | _data/navigation.yml fornece os três destinos ao loop de _includes/masthead.html. _includes/footer/jcem-region.html já os contém. |
| [#7](../../requests/FT-121/issue-7.json) | [FT-134](FT-134.md) → [FT-135](FT-135.md) | Hero e slideshow | _plugins/jcem_cover_contract.rb, cover-layout e testes de COVER são a base. Oito anexos, dois idênticos. Localworker disponível por MCP. |
| [#8](../../requests/FT-121/issue-8.json) | [FT-136](FT-136.md) → [FT-137](FT-137.md) | Home modular | index.html usa home/grid. A edição de #8 enumera seis URLs e o aceite cita três projetos. Preservar seis cadastros com três visíveis por vez e paginação. |
| [#9](../../requests/FT-121/issue-9.json) | [FT-138](FT-138.md) → [FT-139](FT-139.md) | Guia de uso | docs contém guias especializados sem cobertura de todos os parâmetros. README e scripts/test_documentation.rb são os pontos de integração. |
| [#10](../../requests/FT-121/issue-10.json) | [FT-140](FT-140.md) → [FT-141](FT-141.md) | Leitura autoral | _plugins/jcem_zz_accessible_reading.rb já normaliza tabelas e alt. Não há contrato integrado para substituir a fala dos três tipos. |
| [#11](../../requests/FT-121/issue-11.json) | [FT-142](FT-142.md) → [FT-143](FT-143.md) | Temml | _plugins/jcem_math.rb protege código e chama scripts/render_math.mjs. KaTeX no pacote e em _includes/head/custom.html. |
| [#12](../../requests/FT-121/issue-12.json) | [FT-144](FT-144.md) → [FT-145](FT-145.md) | Speed-highlight | _config.yml seleciona Rouge. Compartilhar detecção com #1 e #11 sem executar exemplos. |
| [#13](../../requests/FT-121/issue-13.json) | [FT-146](FT-146.md) → [FT-147](FT-147.md) | Avaliação de Tabulator | HTML semântico e normalização acessível já alimentam fala e impressão. Adoção condicional à avaliação editorial por tabela. |

## TODO na raiz

Blob 33a81d54d6abb50d792c1590d2d82346da80c583. Equalizer perene. Preservar as marcações sem inferir aprovação. A norma superior de estado prevalece sobre o caminho legado do adaptador local. Os registros de .ia.rules/continue.ia incluem resultados remotos ausentes em state/continue.ia.

- L9–158 documentação e migração TTS, L159–347 IEEE móvel e revisão reverencial, L348–527 largura total, L528–679 OG, acessibilidade, revisão e upstream. Manter regressão por check:documentation, check:accessibility, check:print, check:editorial-policy, check:social-images e check:ai-review. Sem novo envio upstream.
- L680–690 resiliência, FTs 104–105. Revalidar verified-process e alternativas locais. L691–807 FTs 107–111. Verificar PIX, cripto, PayPal, retorno, iconização, cópia, QR e temas com testes de doações e #2. GitHub Actions confirmou success em 47875293732 e 47875703496 sobre 2fb624c565. Localworker 7fc4ba31-7670-446c-bab6-18a3a7f1f365 em leitura.
- L808–824 FT-102. Fixtures EGW independentes. Integração real depende de raiz e consulta explícitas. Manter draft e biblioteca intactos.
- L825–fim FTs 117–120. Deploy 47871495176 confirmado sobre 573c4bd3f9, correção 9a9cb6fd75 posterior. Verificar oferta, contrato, seis downloads, QR, WhatsApp e preservação dos dados. FT-116 ainda depende dos gates globais.

## Linha de base

Lint (3 scripts) e check:ts (3 projetos) aprovados. No Windows Ruby bloqueado no sandbox, execução no host passou no build:prod e falhou no check:assets L85. Configuração e catálogo têm 12 chaves desde df477896a0, teste exige 11. Agent:rcf falhou em RCF.md L14. Não aprovar release com esses resultados.

## Execução 3/4

Após 129cbd4a5f, check, build:prod, testes de impressão e COVER passaram. Gate RCF após 308e1fcfb8 com 730 registros, 506 sincronizados e 224 pendentes. As 13 FTs normativas pares foram atendidas nesse commit. [Autorização posterior](../../requests/FT-121/autorizacao.md) para as treze implementações ímpares. Valem as dependências do estado canônico. Manifesto SHA256SUMS atualizado sobre fontes textuais LF.

## Continuação das capas de #7 e do TODO L528–679

O desenvolvedor rejeitou a duplicação com faixas na amostra de Doações (SHA-256 959cfaa397eed3aac47eb3dd1a1afcac05a202011112754b1b50b9b68f03428e), determinou a recriação generativa fiel ao novo formato e pediu norma e automação econômica. As larguras de ensaio não limitam a página. A revisão de arte usa o contrato vigente de extensão e autorização específica.

- FT-148, normativa, depende de FT-134. 1/2 delimitar o conflito com a composição desfocada vigente no gerador. 2/2 complementar RCF de carregamento, validar e enviar antes da autorização do código. Preservar modos do Hero, originais e overlays.
- FT-149, código, depende de FT-148. 1/2 após autorização integrar o catálogo de matrizes e a inspeção local ao único gerador, incluindo endereços antigos. 2/2 comparar imagens, rejeitar fonte obsoleta e alteração de versão sem revisão, verificar metadados, repetição sem escrita, build e publicação. Não chamar IA nos testes ou no build.

FT-148 concluída em 80b2ba89e0, agent:rcf OK (732 entradas). Aprovação humana posterior nesta conversa para FT-149 — “Sim, implementar a automação conforme o contrato”. Em execução a etapa 1/2. As implementações ímpares de FT-123 a FT-147 seguem a autorização registrada após 308e1fcfb8.
