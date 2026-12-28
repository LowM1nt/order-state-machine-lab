import { test } from "node:test";
import assert from "node:assert/strict";
import {
  criarPedido,
  aplicarEvento,
  eventosPermitidos,
  ehTerminal,
  tempoPorEstado,
  ErroTransicao,
  ErroGuarda,
} from "../src/pedido.js";

function relogio(inicio = 0) {
  let t = inicio;
  return { agora: () => t, avancar: (ms) => { t += ms; } };
}

function pedidoPago() {
  const r = relogio();
  const p = criarPedido({ id: "PED-1", total: 150, agora: r.agora });
  aplicarEvento(p, "confirmar_pagamento", { valorPago: 150 });
  return { p, r };
}

test("pedido nasce aguardando pagamento, com registro de criação", () => {
  const p = criarPedido({ id: "PED-1", total: 150, agora: () => 1000 });
  assert.equal(p.estado, "aguardando_pagamento");
  assert.equal(p.historico.length, 1);
  assert.equal(p.historico[0].evento, "criar");
  assert.equal(p.historico[0].em, 1000);
});

test("caminho feliz completo até a entrega", () => {
  const { p } = pedidoPago();
  aplicarEvento(p, "iniciar_separacao");
  aplicarEvento(p, "despachar", { codigoRastreio: "BR123" });
  aplicarEvento(p, "entregar");
  assert.equal(p.estado, "entregue");
  assert.deepEqual(
    p.historico.map((h) => h.evento),
    ["criar", "confirmar_pagamento", "iniciar_separacao", "despachar", "entregar"],
  );
});

test("evento fora da tabela é recusado e lista os permitidos", () => {
  const { p } = pedidoPago();
  assert.throws(
    () => aplicarEvento(p, "entregar"),
    (erro) => {
      assert.ok(erro instanceof ErroTransicao);
      assert.deepEqual(erro.permitidos, ["iniciar_separacao", "cancelar"]);
      return true;
    },
  );
  assert.equal(p.estado, "pago");
});

test("confirmar pagamento duas vezes é recusado na segunda", () => {
  const { p } = pedidoPago();
  assert.throws(
    () => aplicarEvento(p, "confirmar_pagamento", { valorPago: 150 }),
    ErroTransicao,
  );
});

test("guarda recusa valor pago menor que o total, sem mudar o estado", () => {
  const p = criarPedido({ id: "PED-2", total: 150 });
  assert.throws(
    () => aplicarEvento(p, "confirmar_pagamento", { valorPago: 149.9 }),
    ErroGuarda,
  );
  assert.equal(p.estado, "aguardando_pagamento");
  assert.equal(p.historico.length, 1);
});

test("guarda exige valor pago informado", () => {
  const p = criarPedido({ id: "PED-3", total: 150 });
  assert.throws(() => aplicarEvento(p, "confirmar_pagamento"), ErroGuarda);
});

test("despachar exige código de rastreio", () => {
  const { p } = pedidoPago();
  aplicarEvento(p, "iniciar_separacao");
  assert.throws(() => aplicarEvento(p, "despachar", {}), ErroGuarda);
  aplicarEvento(p, "despachar", { codigoRastreio: "BR999" });
  assert.equal(p.estado, "enviado");
});

test("cancelar antes do pagamento vai para cancelado, estado terminal", () => {
  const p = criarPedido({ id: "PED-4", total: 80 });
  aplicarEvento(p, "cancelar", { quem: "cliente" });
  assert.equal(p.estado, "cancelado");
  assert.equal(ehTerminal(p), true);
  assert.deepEqual(eventosPermitidos(p.estado), []);
});

test("cancelar depois do pagamento vira reembolso, não cancelamento seco", () => {
  const { p } = pedidoPago();
  aplicarEvento(p, "cancelar", { quem: "cliente" });
  assert.equal(p.estado, "reembolsado");
});

test("pedido enviado não aceita cancelamento, só extravio com motivo", () => {
  const { p } = pedidoPago();
  aplicarEvento(p, "iniciar_separacao");
  aplicarEvento(p, "despachar", { codigoRastreio: "BR123" });
  assert.throws(() => aplicarEvento(p, "cancelar"), ErroTransicao);
  assert.throws(() => aplicarEvento(p, "registrar_extravio"), ErroGuarda);
  aplicarEvento(p, "registrar_extravio", { motivo: "pacote perdido na transportadora" });
  assert.equal(p.estado, "reembolsado");
});

test("reembolso após a entrega exige motivo e guarda quem pediu", () => {
  const { p } = pedidoPago();
  aplicarEvento(p, "iniciar_separacao");
  aplicarEvento(p, "despachar", { codigoRastreio: "BR123" });
  aplicarEvento(p, "entregar");
  assert.throws(() => aplicarEvento(p, "solicitar_reembolso"), ErroGuarda);
  const registro = aplicarEvento(p, "solicitar_reembolso", {
    motivo: "produto com defeito",
    quem: "cliente",
  });
  assert.equal(p.estado, "reembolsado");
  assert.equal(registro.quem, "cliente");
  assert.equal(registro.motivo, "produto com defeito");
});

test("pagamento expirado cancela o pedido", () => {
  const p = criarPedido({ id: "PED-5", total: 60 });
  aplicarEvento(p, "expirar_pagamento");
  assert.equal(p.estado, "cancelado");
});

test("histórico registra de, para e instante de cada transição", () => {
  const r = relogio(100);
  const p = criarPedido({ id: "PED-6", total: 10, agora: r.agora });
  r.avancar(50);
  aplicarEvento(p, "confirmar_pagamento", { valorPago: 10 });
  const ultimo = p.historico.at(-1);
  assert.equal(ultimo.de, "aguardando_pagamento");
  assert.equal(ultimo.para, "pago");
  assert.equal(ultimo.em, 150);
  assert.equal(p.atualizadoEm, 150);
});

test("tempo por estado soma as passagens com o relógio injetado", () => {
  const r = relogio(0);
  const p = criarPedido({ id: "PED-7", total: 10, agora: r.agora });
  r.avancar(1000);
  aplicarEvento(p, "confirmar_pagamento", { valorPago: 10 });
  r.avancar(2000);
  aplicarEvento(p, "iniciar_separacao");
  r.avancar(500);
  const tempos = tempoPorEstado(p, r.agora());
  assert.equal(tempos.aguardando_pagamento, 1000);
  assert.equal(tempos.pago, 2000);
  assert.equal(tempos.separando, 500);
});

test("criar pedido sem identificador ou sem total válido é recusado", () => {
  assert.throws(() => criarPedido({ total: 10 }), /identificador/);
  assert.throws(() => criarPedido({ id: "PED-8", total: 0 }), /total/);
});
