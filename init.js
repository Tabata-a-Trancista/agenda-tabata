function inicializarControlesNovosMateriais() {
  if (typeof garantirControlesMateriaisServico === "function") {
    garantirControlesMateriaisServico();
  }
  if (typeof garantirControlesEstoqueDetalhado === "function") {
    garantirControlesEstoqueDetalhado();
  }
  if (typeof garantirBlocosMateriaisAgendamento === "function") {
    garantirBlocosMateriaisAgendamento();
  }
}

function atualizarRelogio() {
  const agora = new Date();
  const anoReal = agora.getFullYear();
  if (est.anoAtual !== anoReal) {
    est.anoAtual = anoReal;
    persistirTudo();
    if (autenticadoNestaSessao && typeof renderTudo === "function") renderTudo();
  }
  const elRelogio = document.getElementById("relogio");
  if (elRelogio) {
    elRelogio.textContent =
      `${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}:${String(agora.getSeconds()).padStart(2, "0")}`;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", inicializarControlesNovosMateriais);
} else {
  inicializarControlesNovosMateriais();
}

atualizarRelogio();
setInterval(atualizarRelogio, 1000);
setInterval(() => {
  const formAgEl = document.getElementById("formAg");
  const formFechado = !formAgEl || formAgEl.classList.contains("oculto");
  if (autenticadoNestaSessao && formFechado && !syncEmAndamento) {
    baixarSupabase().then(() => {
      if (typeof renderTudo === "function") renderTudo();
    }).catch(() => {});
  }
}, 30000);

if (typeof salvarSessaoSupabaseAuth === "function") {
  salvarSessaoSupabaseAuth(null);
}
autenticadoNestaSessao = false;
aplicarTelaLogin();

const iniciarSessao = typeof restaurarSessaoSupabaseAuth === "function"
  ? restaurarSessaoSupabaseAuth()
  : Promise.resolve(false);

iniciarSessao
  .then((logado) => {
    aplicarTelaLogin();
    if (logado && typeof baixarSupabase === "function") {
      return baixarSupabase();
    }
    return null;
  })
  .then(() => {
    inicializarControlesNovosMateriais();
    if (autenticadoNestaSessao && typeof renderTudo === "function") {
      renderTudo();
    }
  })
  .catch(() => {
    inicializarControlesNovosMateriais();
  });

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
