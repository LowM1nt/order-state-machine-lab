import { criarPedido, aplicarEvento } from "../src/pedido.js";

const pedido = criarPedido({ id: "PED-1001", total: 249.9 });
console.log(`Pedido ${pedido.id} criado: ${pedido.estado}`);

// Despachar antes de pagar não existe na tabela de transições.
try {
  aplicarEvento(pedido, "despachar", { codigoRastreio: "BR123456789" });
} catch (erro) {
  console.log(`Recusado: ${erro.message} Permitidos: ${erro.permitidos.join(", ")}.`);
}

// Valor menor que o total não passa na guarda.
try {
  aplicarEvento(pedido, "confirmar_pagamento", { valorPago: 200 });
} catch (erro) {
  console.log(`Recusado: ${erro.message}`);
}

aplicarEvento(pedido, "confirmar_pagamento", { valorPago: 249.9, quem: "pagamento" });
aplicarEvento(pedido, "iniciar_separacao", { quem: "estoque" });
aplicarEvento(pedido, "despachar", { codigoRastreio: "BR123456789", quem: "expedicao" });

// Depois de enviado, cancelar não é mais uma opção.
try {
  aplicarEvento(pedido, "cancelar", { quem: "cliente" });
} catch (erro) {
  console.log(`Recusado: ${erro.message} Permitidos: ${erro.permitidos.join(", ")}.`);
}

aplicarEvento(pedido, "entregar", { quem: "transportadora" });
console.log(`Estado final: ${pedido.estado}`);
console.log(
  "Histórico:",
  pedido.historico.map((h) => `${h.evento} -> ${h.para}`).join(" | "),
);
