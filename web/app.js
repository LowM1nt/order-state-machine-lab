// Mesma lógica de src/pedido.js, adaptada para rodar direto no navegador.
const TRANSICOES = {
  aguardando_pagamento: { confirmar_pagamento: "pago", cancelar: "cancelado", expirar_pagamento: "cancelado" },
  pago: { iniciar_separacao: "separando", cancelar: "reembolsado" },
  separando: { despachar: "enviado", cancelar: "reembolsado" },
  enviado: { entregar: "entregue", registrar_extravio: "reembolsado" },
  entregue: { solicitar_reembolso: "reembolsado" },
  cancelado: {},
  reembolsado: {},
};
const ROTULOS = {
  aguardando_pagamento: "aguardando pagamento",
  pago: "pago",
  separando: "separando",
  enviado: "enviado",
  entregue: "entregue",
  cancelado: "cancelado",
  reembolsado: "reembolsado",
  confirmar_pagamento: "confirmar pagamento",
  cancelar: "cancelar",
  expirar_pagamento: "expirar pagamento",
  iniciar_separacao: "iniciar separação",
  despachar: "despachar",
  entregar: "entregar",
  registrar_extravio: "registrar extravio",
  solicitar_reembolso: "solicitar reembolso",
};
const EVENTOS = [
  "confirmar_pagamento", "iniciar_separacao", "despachar", "entregar",
  "cancelar", "expirar_pagamento", "registrar_extravio", "solicitar_reembolso",
];
const TOTAL = 249.9;

let estado = "aguardando_pagamento";
let aceitas = 0;
let recusadas = 0;

const elEstado = document.getElementById("estado");
const elPermitidos = document.getElementById("permitidos");
const elEstados = document.getElementById("estados");
const elAcoes = document.getElementById("acoes");
const elLog = document.getElementById("log");
const elResumo = document.getElementById("resumo");
const elValor = document.getElementById("valor");
const elRastreio = document.getElementById("rastreio");

function registrar(texto, ok) {
  const linha = document.createElement("div");
  linha.className = "linha-log " + (ok ? "ok" : "bloqueada");
  linha.innerHTML = '<span class="ponto"></span>';
  linha.appendChild(document.createTextNode(texto));
  elLog.prepend(linha);
}

function desenhar() {
  elEstado.innerHTML = '<span class="ponto"></span> ' + ROTULOS[estado];
  const permitidos = Object.keys(TRANSICOES[estado]);
  elPermitidos.textContent = permitidos.length
    ? permitidos.map((e) => ROTULOS[e]).join(", ")
    : "nenhum, estado final";
  elEstados.innerHTML = "";
  for (const nome of Object.keys(TRANSICOES)) {
    const no = document.createElement("span");
    no.className = "estado-no" + (nome === estado ? " ativo" : "")
      + (Object.keys(TRANSICOES[nome]).length === 0 ? " terminal" : "");
    no.textContent = ROTULOS[nome];
    elEstados.appendChild(no);
  }
  elResumo.innerHTML = "Transições aceitas: <strong>" + aceitas
    + "</strong>. Recusadas pela tabela ou pela guarda: <strong>" + recusadas + "</strong>.";
}

function guarda(evento) {
  if (evento === "confirmar_pagamento") {
    const valor = Number(elValor.value);
    if (!elValor.value || Number.isNaN(valor)) return "Informe o valor pago para confirmar o pagamento.";
    if (valor < TOTAL) return "Valor pago menor que o total do pedido (R$ 249,90).";
  }
  if (evento === "despachar" && !elRastreio.value.trim()) {
    return "Informe o código de rastreio para despachar o pedido.";
  }
  return null;
}

function aplicar(evento) {
  const proximo = TRANSICOES[estado][evento];
  if (!proximo) {
    recusadas++;
    const permitidos = Object.keys(TRANSICOES[estado]);
    registrar(
      "Recusado: \"" + ROTULOS[evento] + "\" não é aceito em \"" + ROTULOS[estado] + "\". "
      + (permitidos.length
        ? "Permitidos agora: " + permitidos.map((e) => ROTULOS[e]).join(", ") + "."
        : "Este é um estado final."),
      false,
    );
    desenhar();
    return;
  }
  const problema = guarda(evento);
  if (problema) {
    recusadas++;
    registrar("Recusado pela guarda: " + problema, false);
    desenhar();
    return;
  }
  registrar(ROTULOS[evento] + ": " + ROTULOS[estado] + " para " + ROTULOS[proximo] + ".", true);
  estado = proximo;
  aceitas++;
  desenhar();
}

for (const evento of EVENTOS) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = evento === "confirmar_pagamento" ? "primario" : "secundario";
  botao.textContent = ROTULOS[evento];
  botao.addEventListener("click", () => aplicar(evento));
  elAcoes.appendChild(botao);
}
const reiniciar = document.createElement("button");
reiniciar.type = "button";
reiniciar.className = "secundario";
reiniciar.textContent = "Reiniciar";
reiniciar.addEventListener("click", () => {
  estado = "aguardando_pagamento";
  aceitas = 0;
  recusadas = 0;
  elLog.innerHTML = "";
  desenhar();
});
elAcoes.appendChild(reiniciar);

desenhar();
