<!-- AI-PROCESSED -->
# RCF-JCEM-NAMESPACES-EDITORIAIS-001

Status: vigente.

Escopo: namespaces de topo, subnamespaces, título lógico, nome físico e URL pública de classes editoriais.

## Conceitos e autoridade

- Namespace editorial é identificador de classe anteposto ao título lógico, análogo a namespace da Wikipédia; não é diretório-fonte, categoria nem taxonomia ordinária.
- Todo namespace de topo DEVE terminar semanticamente em `:`. A configuração `content_namespaces` é a única autoridade do mapeamento entre chave, título, prefixo físico, segmento público e rota. [PENDENTE-CODIGO]
- Nome físico, namespace lógico, título e URL pública são representações distintas e deterministicamente conversíveis. Limitação de filesystem somente PODE alterar a representação física. [PENDENTE-CODIGO]
- Plugin ou adaptador DEVE consumir a configuração central; permalink individual, regra por artigo, substituição pública ad hoc ou inferência por conteúdo são proibidos. [PENDENTE-CODIGO]

## Topo e subnamespaces

- A URL canônica DEVE seguir `/p/<namespace>:<subnamespace-1>/.../<subnamespace-N>/<titulo-normalizado>/`, com profundidade `N` não limitada artificialmente. [PENDENTE-CODIGO]
- Subnamespace DEVE pertencer a um único namespace de topo, ser um segmento normalizado próprio e não receber `:`; sequência vazia, `.`, `..`, barra embutida, separador de sistema, segmento duplicado ou valor que altere a raiz DEVE falhar. [PENDENTE-CODIGO]
- Subnamespaces DEVEM ser declarados como lista ordenada em `content_subnamespaces` no front matter ou produzidos por adaptador especializado com evidência inequívoca. Quantidade de citações ou palavra isolada NÃO DEVEM criar subnamespace. [PENDENTE-CODIGO]
- Normalização DEVE usar Unicode determinístico, minúsculas, transliteração/slugificação vigente do projeto e rejeitar resultado vazio. A mesma entrada DEVE produzir a mesma URL em Windows, Linux, desenvolvimento, build e GitHub Pages. [PENDENTE-CODIGO]
- O nome físico PODE representar subnamespaces por diretórios portáveis. O segmento público do namespace de topo DEVE conservar literalmente `:`; `%3A`, hífen ou forma física NÃO DEVEM tornar-se canonical. [PENDENTE-CODIGO]

## Integração e publicação

- O plugin DEVE derivar URL e destino, limpar `permalink` concorrente, validar prefixo de título e contrato especializado e expor metadados de namespace/subnamespace ao artefato. [PENDENTE-CODIGO]
- Em filesystem incompatível com `:`, o destino local DEVE usar `physical_prefix`; em destino publicável compatível, o artefato DEVE materializar o segmento lógico literal. [PENDENTE-CODIGO]
- Redirecionamento ou canonical alternativo somente PODE existir por contrato explícito de migração; a rota lógica permanece autoridade. [PENDENTE-CODIGO]
- Nova classe editorial DEVE ser adicionada por configuração e sub-RCF própria quando possuir regras de negócio, sem condicional privada no núcleo do plugin. [PENDENTE-CODIGO]
- Servidor local em filesystem que materialize `physical_prefix` DEVE resolver a URL lógica recebida para o destino físico exclusivamente na camada de serviço de arquivos. Essa tradução não altera `document.url`, canonical, links, mapas, cards, feeds nem o artefato publicável. [PENDENTE-CODIGO]
- A resolução local DEVE usar os metadados centrais do namespace e o mesmo normalizador do build; substituição textual global, regra exclusiva de `bate-papo`, hardcode por slug ou tentativa de servir o diretório lógico inexistente são proibidos. [PENDENTE-CODIGO]

## Validação

- Testes DEVEM cobrir zero, um e múltiplos subnamespaces; profundidade arbitrária; Unicode; entrada inválida; prefixo físico; URL literal; destino Windows/Linux; canonical; idempotência e duas classes configuradas. [PENDENTE-CODIGO]
- Build local e publicável DEVEM produzir conteúdo e URL equivalentes, ressalvada somente a representação física documentada. [PENDENTE-CODIGO]
- Teste HTTP local DEVE solicitar a URL lógica com `:` e obter o documento materializado sob prefixo físico; a URL semântica retornada e a canonical permanecem literais e idênticas ao build publicável. [PENDENTE-CODIGO]
