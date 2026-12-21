---
layout: single
title: Laboratório de leitura
description: Veja como fórmulas, trechos de código e calculadoras funcionam juntos.
permalink: /demo/
share: false
toc: false
author_profile: false
---

## O dobro de um número

Para encontrar o dobro, multiplique por dois. Por exemplo, \(2 \times 3 = 6\){: data-jcem-tts-text="duas vezes três é igual a seis."}

Altere o número e saia do campo para ver o resultado. O cálculo acontece neste navegador. Se a calculadora não abrir, use a fórmula acima.

~~~sitemath
field valor: number = { label: "Número", value: 2 };
on.change([valor], () => { notify.info(valor * 2); });
~~~

## Como escrever o cálculo

Em JavaScript, o asterisco indica multiplicação.

~~~js
const dobro = numero => numero * 2;
~~~

[Voltar às publicações](/)
