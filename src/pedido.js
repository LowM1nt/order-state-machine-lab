// Máquina de estados de um pedido.
//
// A ideia central: o estado atual decide quais eventos são aceitos.
// Em vez de espalhar verificações de "se o pedido já foi enviado, não
// pode cancelar" pelo código, todas as transições permitidas ficam em
// uma tabela única. Evento fora da tabela é recusado com a lista do
// que seria aceito, e guardas conferem os dados antes da transição
// (valor pago, código de rastreio, motivo do reembolso).
//
// Cada transição aceita entra no histórico com instante, evento, de,
// para, quem fez e motivo. O relógio é injetável para os testes não
// dependerem de tempo real.

export const ESTADOS = [
  "aguardando_pagamento",
  "pago",
  "separando",
  "enviado",
  "entregue",
  "cancelado",
  "reembolsado",
];

export const ESTADOS_TERMINAIS = ["cancelado", "reembolsado"];

// Tabela de transições: TRANSICOES[estado][evento] = próximo estado.
export const TRANSICOES = {
  aguardando_pagamento: {
    confirmar_pagamento: "pago",
    cancelar: "cancelado",
    expirar_pagamento: "cancelado",
  },
  pago: {
    iniciar_separacao: "separando",
    cancelar: "reembolsado",
  },
  separando: {
    despachar: "enviado",
    cancelar: "reembolsado",
  },
  enviado: {
    entregar: "entregue",
    registrar_extravio: "reembolsado",
  },
  entregue: {
    solicitar_reembolso: "reembolsado",
  },
  cancelado: {},
  reembolsado: {},
};

export class ErroTransicao extends Error {
  constructor(mensagem, { estado, evento, permitidos }) {
    super(mensagem);
    this.name = "ErroTransicao";
    this.estado = estado;
    this.evento = evento;
    this.permitidos = permitidos;
  }
}

export class ErroGuarda extends Error {
  constructor(mensagem, { estado, evento }) {
    super(mensagem);
    this.name = "ErroGuarda";
    this.estado = estado;
    this.evento = evento;
  }
}

const GUARDAS = {
  confirmar_pagamento(pedido, dados) {
    if (typeof dados.valorPago !== "number" || Number.isNaN(dados.valorPago)) {
      return "Informe o valor pago para confirmar o pagamento.";
    }
    if (dados.valorPago < pedido.total) {
      return `Valor pago (${dados.valorPago}) menor que o total do pedido (${pedido.total}).`;
    }
    return null;
  },
  despachar(pedido, dados) {
    if (!dados.codigoRastreio || !String(dados.codigoRastreio).trim()) {
      return "Informe o código de rastreio para despachar o pedido.";
    }
    return null;
  },
  solicitar_reembolso(pedido, dados) {
    if (!dados.motivo || !String(dados.motivo).trim()) {
      return "Informe o motivo para solicitar o reembolso.";
    }
    return null;
  },
  registrar_extravio(pedido, dados) {
    if (!dados.motivo || !String(dados.motivo).trim()) {
      return "Informe o motivo para registrar o extravio.";
    }
    return null;
  },
};

export function eventosPermitidos(estado) {
  return Object.keys(TRANSICOES[estado] ?? {});
}

export function criarPedido({ id, total, agora = () => Date.now() } = {}) {
  if (!id) throw new Error("Informe o identificador do pedido.");
  if (typeof total !== "number" || !(total > 0)) {
    throw new Error("Informe um total maior que zero.");
  }
  const criadoEm = agora();
  return {
    id,
    total,
    estado: "aguardando_pagamento",
    criadoEm,
    atualizadoEm: criadoEm,
    historico: [
      {
        evento: "criar",
        de: null,
        para: "aguardando_pagamento",
        em: criadoEm,
        quem: "sistema",
        motivo: null,
      },
    ],
    _agora: agora,
  };
}

// Aplica um evento. Devolve o registro da transição ou lança
// ErroTransicao (evento não aceito neste estado) ou ErroGuarda
// (evento aceito, mas os dados não passam na conferência).
// Nos dois erros o pedido fica exatamente como estava.
export function aplicarEvento(pedido, evento, dados = {}) {
  const permitidos = eventosPermitidos(pedido.estado);
  const proximo = TRANSICOES[pedido.estado]?.[evento];
  if (!proximo) {
    throw new ErroTransicao(
      `Evento "${evento}" não é aceito no estado "${pedido.estado}".`,
      { estado: pedido.estado, evento, permitidos },
    );
  }
  const problema = GUARDAS[evento]?.(pedido, dados);
  if (problema) {
    throw new ErroGuarda(problema, { estado: pedido.estado, evento });
  }
  const registro = {
    evento,
    de: pedido.estado,
    para: proximo,
    em: pedido._agora(),
    quem: dados.quem ?? "sistema",
    motivo: dados.motivo ?? null,
  };
  pedido.estado = proximo;
  pedido.atualizadoEm = registro.em;
  pedido.historico.push(registro);
  return registro;
}

export function ehTerminal(pedido) {
  return ESTADOS_TERMINAIS.includes(pedido.estado);
}

// Quanto tempo o pedido passou em cada estado, em milissegundos,
// somando passagens repetidas. O estado atual conta até `agora`.
export function tempoPorEstado(pedido, agora = pedido._agora()) {
  const tempos = {};
  for (let i = 0; i < pedido.historico.length; i++) {
    const entrada = pedido.historico[i];
    const fim = pedido.historico[i + 1]?.em ?? agora;
    tempos[entrada.para] = (tempos[entrada.para] ?? 0) + (fim - entrada.em);
  }
  return tempos;
}
