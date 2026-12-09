const FAIXAS_MUSICA = Array.from({ length: 20 }, (_, i) => `${i + 1}.mp3`);
const audioPlayer = new Audio();
audioPlayer.preload = "none";

let filaMusica = [];
let posFila = 0;
let idxMusica = 0;
let tocandoMusica = false;

function embaralharFila(manter = -1) {
  filaMusica = FAIXAS_MUSICA.map((_, i) => i);
  for (let i = filaMusica.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [filaMusica[i], filaMusica[j]] = [filaMusica[j], filaMusica[i]];
  }
  if (manter >= 0 && filaMusica.length > 1 && filaMusica[0] === manter) {
    const u = filaMusica.length - 1;
    [filaMusica[0], filaMusica[u]] = [filaMusica[u], filaMusica[0]];
  }
  posFila = 0;
  idxMusica = filaMusica[0] ?? 0;
}

function atualizarEstadoVinil() {
  const girando = tocandoMusica && !audioPlayer.paused;
  ["vinilLogin", "vinilTopo"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle("girando", girando);
  });
  const btn = document.getElementById("btnPlayPause");
  if (btn) btn.textContent = girando ? "❚❚" : "▶";
}

async function tocarIndice(idx) {
  idx = ((idx % FAIXAS_MUSICA.length) + FAIXAS_MUSICA.length) % FAIXAS_MUSICA.length;
  idxMusica = idx;
  audioPlayer.src = encodeURIComponent(FAIXAS_MUSICA[idx]);
  try {
    await audioPlayer.play();
    tocandoMusica = true;
    const elSync = document.getElementById("statusSync");
    if (elSync) elSync.textContent = `Tocando: ${FAIXAS_MUSICA[idx]}`;
  } catch {
    tocandoMusica = false;
  }
  atualizarEstadoVinil();
}

function iniciarMusicaAutomaticaPosLogin() {
  if (!filaMusica.length) embaralharFila(-1);
  tocarIndice(filaMusica[posFila] ?? idxMusica).catch(() => {});
}

async function alternarMusica() {
  if (!filaMusica.length) embaralharFila(-1);
  if (tocandoMusica && !audioPlayer.paused) {
    audioPlayer.pause();
    tocandoMusica = false;
    atualizarEstadoVinil();
    return;
  }
  if (audioPlayer.src && audioPlayer.paused && audioPlayer.currentTime > 0 && !audioPlayer.ended) {
    try {
      await audioPlayer.play();
      tocandoMusica = true;
      atualizarEstadoVinil();
      return;
    } catch {}
  }
  await tocarIndice(filaMusica[posFila] ?? idxMusica);
}

async function proximaMusica() {
  if (!filaMusica.length) embaralharFila(idxMusica);
  else {
    posFila++;
    if (posFila >= filaMusica.length) embaralharFila(idxMusica);
  }
  await tocarIndice(filaMusica[posFila] ?? 0);
}

async function voltarMusica() {
  if (!filaMusica.length) embaralharFila(idxMusica);
  else {
    posFila = (posFila - 1 + filaMusica.length) % filaMusica.length;
  }
  await tocarIndice(filaMusica[posFila] ?? 0);
}

audioPlayer.addEventListener("ended", proximaMusica);
audioPlayer.addEventListener("pause", atualizarEstadoVinil);
audioPlayer.addEventListener("play", atualizarEstadoVinil);
embaralharFila(-1);
