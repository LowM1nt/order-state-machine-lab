# Laboratório de Máquina de Estados de Pedido

Projeto pessoal de estudo sobre máquina de estados aplicada ao ciclo de vida de um pedido: o estado atual decide quais eventos são aceitos, em vez de verificações espalhadas pelo código.

Demonstração interativa: https://lowm1nt.github.io/order-state-machine-lab/

## O que faz

- Tabela única de transições: `aguardando_pagamento`, `pago`, `separando`, `enviado`, `entregue`, `cancelado` e `reembolsado`.
- Evento fora da tabela é recusado com a lista dos eventos que o estado atual aceita. Confirmar o pagamento duas vezes, despachar antes de pagar e cancelar depois de enviado são recusados sem mudar nada.
- Guardas conferem os dados antes da transição: valor pago maior ou igual ao total, código de rastreio para despachar, motivo para reembolso e extravio.
- Cancelar antes do pagamento vai para `cancelado`; cancelar depois do pagamento vai para `reembolsado`, porque o dinheiro precisa voltar.
- Histórico completo de cada transição aceita, com evento, origem, destino, instante, quem fez e motivo.
- Tempo gasto em cada estado, calculado a partir do histórico.
- Relógio injetável, para os testes não dependerem de tempo real.

## Como rodar

Requer Node.js 18 ou mais novo. Não há dependências externas.

```bash
npm test          # 15 testes com o runner nativo do Node
npm run exemplo   # caminho feliz, recusas da tabela e da guarda
```

A demonstração visual fica em `web/` (HTML, CSS e JavaScript puros, mesma lógica de `src/pedido.js`) e é publicada no GitHub Pages a partir da branch `gh-pages`.

## Estrutura

- `src/pedido.js`: lógica pura (tabela de transições, guardas, histórico, tempo por estado).
- `tests/pedido.test.js`: testes do caminho feliz, das recusas e das guardas.
- `examples/uso.js`: exemplo executável no terminal.
- `web/`: demonstração interativa no padrão visual dos meus projetos pessoais.

## O que foi aprendido

- Quando a regra de negócio é "depende do estado atual", uma tabela de transições deixa o comportamento inteiro visível em um lugar só, e o erro passa a ensinar o caminho certo ao listar os eventos permitidos.
- Separar recusa de transição (evento não existe neste estado) de recusa de guarda (evento existe, dados não passam) facilita tanto a mensagem para quem chama quanto o teste de cada caso.
- O mesmo evento pode levar a destinos diferentes conforme o estado: cancelar antes do pagamento encerra o pedido, cancelar depois gera reembolso. A tabela expressa isso sem nenhum `if` extra.
