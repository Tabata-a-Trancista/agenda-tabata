function atualizarRelogio() {
  const agora = new Date();
  const anoReal = agora.getFullYear();
  if (est.anoAtual !== anoReal) {
    est.anoAtual = anoReal;
    persistirTudo();
    if (autenticadoNestaSessao && typeof renderTudo === "function") renderTudo();
  }
  document.getElementById("relogio").textContent =
    `${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}:${String(agora.getSeconds()).padStart(2, "0")}`;
}

atualizarRelogio();
setInterval(atualizarRelogio, 1000);
setInterval(() => {
  if (autenticadoNestaSessao && document.getElementById("formAg").classList.contains("oculto") && !syncEmAndamento) {
    baixarSupabase();
  }
}, 30000);

aplicarTelaLogin();
buscarCredencialNoBanco().then(() => baixarSupabase()).catch(() => {});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
