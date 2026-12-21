# Editar a Home e publicar exemplos

Abra [a configuração da capa](../_data/home.yml) para editar a Home e [a demonstração](../_pages/demo.md) para experimentar os três renderizadores. Trabalhe na fonte. O Jekyll substitui a saída a cada build. Use Node 24, Ruby do projeto e as dependências travadas. Rode `npm run dev` para conferir o resultado.

## O que o leitor encontra

~~~text
       Janela larga                         Janela estreita
┌─────────────────────────────┐           ┌──────────────────┐
│ foto + camadas do destaque  │           │ foto proporcional│
├─────────────────────────────┤           │ título e setas   │
│ título     ← 1 / 3 →        │           ├──────────────────┤
├────────┬──────────┬─────────┤           │ artigo recente   │
│ artigo │ artigo   │ artigo  │           │ artigo recente   │
├────────┼──────────┴─────────┤           ├──────────────────┤
│ seção  │ tema A   │ tema B  │           │ seção            │
│ fixa   │          │ tema C  │           │ tema A           │
├────────┴──────────┴─────────┤           │ tema B           │
│ projetos     ← 1 / 2 →      │           │ projetos →       │
└─────────────────────────────┘           └──────────────────┘
~~~

O destaque apresenta a curadoria. A lista seguinte conserva os cartões recentes, seis por página conforme `paginate` em [configuração geral](../_config.yml). São duas fileiras de três quando o espaço permite. Depois o leitor pode explorar categorias ou conhecer os projetos.

~~~yaml
featured:
  - /p/5-verdades-de-genesis-27/
  - /p/como-identificar-falacias/
hero:
  transition: roll-up
  interval: 8000
  controls: top
project_limit: 3
projects:
  - title: DSLens
    summary: Consulte dados em JSON, XML e YAML com seletores.
    url: https://dslens.jcem.pro/
    icon: search
~~~

| Onde editar | Como escolher |
|---|---|
| `featured` | Lista de links internos dos destaques. Use duas URLs distintas de posts publicados com `featured_image_style: wide` e `header.image`. O mais recente elegível já entra por data. Caminho inválido, repetido ou igual ao mais recente não ocupa vaga. Se faltar um, haverá menos quadros. |
| `hero.transition` | Opcional. `fade-in` revela a imagem. `roll-up` entra por baixo e `roll-down` por cima. Valores desconhecidos usam o efeito simples. |
| `hero.interval` | Opcional. Zero ou ausência deixam o leitor avançar. Use inteiros de 5000 a 120000 milissegundos para trocar automaticamente. Fora desses limites o timer fica desligado. A preferência por movimento reduzido desativa o início automático e as animações. |
| `hero.controls` | Opcional. `bottom` ou ausência posicionam os botões depois do quadro. `top` os põe antes. `hidden` revela os controles com foco ou ponteiro nos dispositivos com mouse. Em telas de toque eles ficam visíveis. |
| `projects` | Para cada projeto, use título, resumo, URL oficial e nome de ícone Font Awesome sem o prefixo fa-. Use somente endereços verificados. `unavailable: true` preserva o cartão sem oferecer link quebrado. Sem esse campo o link fica ativo. |
| `project_limit` | Defina um inteiro positivo. O catálogo atual usa três por grupo. Ausente ou inválido, mostra um por vez. Em telas pequenas deslize os cartões do grupo na horizontal. As setas mudam o grupo sem sair da página. |

Cada quadro contém a figura completa, inclusive os padrões laterais, texto e ação quando configurados. Uma única figura não recebe setas. Use Tab para chegar aos botões, Enter para ativar e setas para trocar. Passar o ponteiro suspende o tempo. Navegar manualmente interrompe a rotação. A opção Iniciar a retoma.

## Reutilização

Na página que recebe os componentes, inclua `showcase: true` no cabeçalho YAML. O layout home já carrega os estilos e o módulo. Estes exemplos Liquid da pasta de includes funcionam separados ou combinados.

~~~liquid
{% raw %}
{% include jcem/bento.html categories=site.categories %}
{% include jcem/showcase.html items=site.data.home.projects kind="projects" label="Ferramentas" limit=3 %}
{% capture painel %}{% include jcem/bento.html categories=site.categories %}{% endcapture %}
{% include jcem/split.html title="Leia por assunto" content=painel %}
{% include jcem/home-hero.html %}
{% endraw %}
~~~

O Bento recebe os pares categoria e lista de posts. Cada assunto usa sua publicação mais recente. A divisão fixa o título em janelas largas e altas e empilha título e conteúdo no espaço reduzido. Para mudar as cores em um trecho, sobrescreva `--showcase-accent` e `--showcase-panel` em sua classe `.jcem-showcase` ou `.jcem-bento`. Prefira os valores do tema e confira os dois modos. As imagens de largura comum usam a proporção real e as panorâmicas mantêm a extensão lateral. Veja o [guia de composição](MODO-DE-USO-COVER-E-HERO.md).

A apresentação usa CSS, grade, rolagem nativa e um controlador TypeScript. [Splide](https://splidejs.com/guides/options/) e [Embla](https://www.embla-carousel.com/) oferecem controle de carrosséis, mas aqui o estado necessário se resume ao grupo, à ordem e ao timer. Manter a mesma figura estática evita duplicar o carregamento. Os ícones de categoria representam a função dos projetos, sem reivindicar marcas oficiais. O catálogo local evita consultar seis sites no navegador. Confira as origens antes de reativar qualquer link.

## Fórmulas e código

Use barras com parênteses para uma expressão no parágrafo. Para uma equação destacada, deixe a linha inteira livre. O exemplo tem dois modos e um trecho literal.

~~~markdown
O quadrado de três é \(3^2=9\).

\[a^2+b^2=c^2\]

Escreva literalmente `\(x\)` para explicar a notação.
~~~

O Temml gera MathML no build, sem JavaScript de matemática no cliente. Em falha, o texto TeX continua visível. Use a [descrição falada](MODO-DE-USO-LEITURA-ACESSIVEL-E-TTS.md) quando o significado depende do contexto. Os controles de ampliação continuam nos blocos.

Para realçar código, copie a cerca e troque `js` por uma linguagem do [renderizador](../scripts/render_examples.mjs), por exemplo `python`, `ts`, `json`, `html` ou `css`. Para texto sem cor use `text`. Linguagem desconhecida, erro e blocos acima de 65.536 unidades UTF-16 conservam o código simples. Speed-highlight recebe apenas a gramática selecionada no build. Rouge continua como dependência do Jekyll e para suas tags explícitas. O conversor Markdown não realça duas vezes.

```markdown
~~~js
const dobro = numero => numero * 2;
~~~
```

## Calculadora em uma página autorizada

Use o exemplo completo em [demo.md](../_pages/demo.md). Para HTML, o equivalente é:

~~~html
<script type="text/x-sitemath">
field valor: number = { label: "Número", value: 2 };
on.change([valor], () => { notify.info(valor * 2); });
</script>
~~~

O mantenedor revisa o programa e registra seu SHA-256 em [sitemath.yml](../_data/sitemath.yml), na lista do caminho relativo, sem barra inicial. Calcule sobre o texto interno em UTF-8 com quebras LF, sem espaços nas pontas, sem as cercas ou tags. Mudar uma letra exige nova revisão. Sem autorização, permanece o exemplo estático. Uma página já autorizada pode emitir o evento `jcem:content` com propagação a partir de um novo `pre[data-jcem-program]` com o mesmo programa em Base64. O navegador verifica a lista antes de montar.

O pacote oficial `@jeancarloem/sitemath` 0.0.2, fixado no lockfile, inclui o runtime JavaScript e oferece uma opção WebAssembly. A demonstração usa JavaScript isolado e dispensa o download do módulo WebAssembly. O blog admite até oito montagens, 16 campos por programa, 4.096 unidades de código, profundidade 14, 160 nós e orçamento de 100 iterações. Laços e chamadas não aprovadas ficam fora. O campo de texto aceita até 256 caracteres. Cada quadro usa origem isolada, sem permissão para rede ou envio de formulário. Falha de montagem após cinco segundos descarta o quadro e conserva o texto. Essa espera não interrompe uma execução síncrona. Não use o componente para dados sensíveis.

## Outras configurações

- Em [navegação](../_data/navigation.yml), adicione título e URL para páginas comuns. Mapa, RSS e JSON ficam no rodapé. Trocar o rótulo não os insere no topo.
- Para alterar meios, redes e pagamentos, siga [Doações](doacoes.md). A largura dos cartões depende do espaço interno e o QR preserva a proporção.
- Para tabelas, consulte a [decisão de impressão](MODO-DE-USO-IMPRESSAO-IEEE.md). As treze tabelas atuais permanecem nativas.
- Confira primeiro `npm run package:site` e depois `npm run check:responsive` com `JCEM_SITE_ROOT=tmp/product`. A matriz usa um servidor local e bloqueia rede externa.
