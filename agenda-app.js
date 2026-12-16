let valorPagoMinimoEdicao = 0;

function isoData(ano, mes0, dia) {
  return `${ano}-${String(mes0 + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function obterHojeIsoLocal() {
  const hoje = obterDataSistemaReal();
  return isoData(hoje.ano, hoje.mes0, hoje.dia);
}

function ehFolgaDomingo(ano, mes0, dia) {
  return false;
}

function hhmmParaMin(txt) {
  const m = /^(\d{2}):(\d{2})$/.exec((txt || "").trim());
  if (!m) return null;
  const h = parseInt(m[1], 10), min = parseInt(m[2], 10);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function minParaHhmm(total) {
  const m = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function calcularDuracaoComVirada(iniMin, fimMin, durPadraoMin) {
  if (iniMin === null || iniMin === undefined) return durPadraoMin;
  if (fimMin === null || fimMin === undefined) return durPadraoMin;
  if (fimMin > iniMin) return fimMin - iniMin;
  if (fimMin < iniMin) return (fimMin + 1440) - iniMin;
  return durPadraoMin > 0 ? durPadraoMin : 1440;
}

function mascaraHora(el, recalc) {
  let d = el.value.replace(/\D/g, "").slice(0, 4);
  if (d.length >= 2) {
    const hh = Math.min(23, parseInt(d.slice(0, 2), 10));
    d = String(hh).padStart(2, "0") + d.slice(2);
  }
  if (d.length === 4) {
    const mm = Math.min(59, parseInt(d.slice(2, 4), 10));
    d = d.slice(0, 2) + String(mm).padStart(2, "0");
  }
  el.value = d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
  if (recalc) aoMudarSelecaoAgendamento();
}

function formatarStringValorInteligente(raw) {
  let limpo = String(raw || "").replace(/[^0-9.,]/g, "");
  if (!limpo) return "";
  const ultimaVirg = limpo.lastIndexOf(",");
  const ultimoPonto = limpo.lastIndexOf(".");
  let sepDec = -1;

  if (ultimaVirg >= 0) {
    sepDec = ultimaVirg;
  } else if (ultimoPonto >= 0 && (limpo.length - ultimoPonto - 1) <= 2) {
    sepDec = ultimoPonto;
  }

  let parteIntStr = "";
  let parteDecStr = "";

  if (sepDec >= 0) {
    parteIntStr = limpo.slice(0, sepDec).replace(/[.,]/g, "");
    parteDecStr = limpo.slice(sepDec + 1).replace(/[.,]/g, "").slice(0, 2);
  } else {
    parteIntStr = limpo.replace(/[.,]/g, "");
  }

  if (!parteIntStr && sepDec >= 0) parteIntStr = "0";
  const parteIntFormatada = parteIntStr.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (sepDec >= 0) {
    return `${parteIntFormatada},${parteDecStr}`;
  }
  return parteIntFormatada;
}

function formatarEntradaValorInteligente(el) {
  if (!el) return;
  const formatado = formatarStringValorInteligente(el.value);
  if (formatado !== el.value) el.value = formatado;
}

function sanitizarCampoValorInteligente(el) {
  sinalEditadoManual = true;
  formatarEntradaValorInteligente(el);
}

function lerValorInteligenteReais(el) {
  const raw = (el?.value || "").trim();
  if (!raw) return null;
  const limpo = raw.replace(/[^0-9.,]/g, "");
  if (!limpo) return 0;

  const ultimaVirg = limpo.lastIndexOf(",");
  const ultimoPonto = limpo.lastIndexOf(".");
  let sepIdx = -1;

  if (ultimaVirg >= 0) {
    sepIdx = ultimaVirg;
  } else if (ultimoPonto >= 0 && (limpo.length - ultimoPonto - 1) <= 2) {
    sepIdx = ultimoPonto;
  }

  if (sepIdx >= 0) {
    const intPart = limpo.slice(0, sepIdx).replace(/[.,]/g, "");
    const decPart = limpo.slice(sepIdx + 1).replace(/[.,]/g, "").slice(0, 2).padEnd(2, "0");
    const n = parseFloat(`${intPart || "0"}.${decPart}`);
    return isNaN(n) ? 0 : Math.round(n * 100) / 100;
  }

  const intOnly = limpo.replace(/[.,]/g, "");
  const n = parseFloat(intOnly || "0");
  return isNaN(n) ? 0 : Math.round(n * 100) / 100;
}

function formatarMoedaBr(val) {
  const n = Number(val) || 0;
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function mascaraCpf(el) {
  let d = el.value.replace(/\D/g, "").slice(0, 11);
  let out = "";
  for (let i = 0; i < d.length; i++) {
    if (i === 3 || i === 6) out += ".";
    if (i === 9) out += "-";
    out += d[i];
  }
  el.value = out;
}

function mascaraTel(el) {
  let d = el.value.replace(/\D/g, "").slice(0, 11);
  if (!d.length) { el.value = ""; return; }
  let out = `(${d.slice(0, Math.min(2, d.length))}`;
  if (d.length > 2) out += `) ${d.slice(2, Math.min(7, d.length))}`;
  if (d.length > 7) out += `-${d.slice(7)}`;
  el.value = out;
}

function trocarAba(aba) {
  document.querySelectorAll(".aba").forEach(s => s.classList.add("oculto"));
  document.getElementById(`aba-${aba}`).classList.remove("oculto");
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("ativo"));
  document.getElementById(`nav-${aba}`).classList.add("ativo");
  renderTudo();
}

function setFiltroAgGenero(genero, pularAoMudar = false) {
  filtroAgGeneroAtual = genero;
  const bFem = document.getElementById("agFiltroFem");
  const bMasc = document.getElementById("agFiltroMasc");
  const bTodos = document.getElementById("agFiltroTodos");
  if (bFem) bFem.className = genero === "Feminino" ? "btn btn-sm" : "btn btn-sec btn-sm";
  if (bMasc) bMasc.className = genero === "Masculino" ? "btn btn-sm" : "btn btn-sec btn-sm";
  if (bTodos) bTodos.className = genero === "Todos" ? "btn btn-sm" : "btn btn-sec btn-sm";
  popularSelectsAg();
  if (!pularAoMudar) aoMudarSelecaoAgendamento();
}

function sincronizarControlesPorServico(srv, tamPreferido = null) {
  const selTam = document.getElementById("agTamanho");
  const selCab = document.getElementById("agCabelo");
  const selQtd = document.getElementById("agQtdPct");
  const avisoEl = document.getElementById("avisoServicoAg");

  if (!srv) {
    if (avisoEl) avisoEl.classList.add("oculto");
    return;
  }

  if (srv.tipoMedida === "variacao_unica") {
    const rotuloUnico = (srv.variacao && srv.variacao !== "Sem Jumbo" && srv.variacao !== "Com Jumbo")
      ? srv.variacao
      : "Tamanho Único";
    selTam.innerHTML = `<option value="Medio">${rotuloUnico}</option>`;
    selTam.value = "Medio";
    selTam.disabled = true;
  } else {
    const valorAtual = tamPreferido || selTam.value || "Medio";
    selTam.disabled = false;
    selTam.innerHTML = `
      <option value="Curto">Curto</option>
      <option value="Medio">Médio</option>
      <option value="Longo">Longo</option>
    `;
    selTam.value = ["Curto", "Medio", "Longo"].includes(valorAtual) ? valorAtual : "Medio";
  }

  const usaJumbo = servicoExigeJumbo(srv);
  if (!usaJumbo) {
    selCab.value = "-1";
    selCab.disabled = true;
    selQtd.value = "0";
    selQtd.disabled = true;
  } else {
    selCab.disabled = false;
    selQtd.disabled = false;
    if (parseInt(selQtd.value || "0", 10) <= 0) {
      selQtd.value = "1";
    }
  }

  const partesAviso = [];
  if (!usaJumbo) {
    partesAviso.push("Modelo Sem Jumbo: seleção de Jumbo/Pacotes bloqueada automaticamente");
  } else {
    partesAviso.push(`Modelo ${srv.variacao || "Com Jumbo"}: selecione o cabelo e quantidade de pacotes`);
  }
  if (srv.limiteDivisoes) partesAviso.push(`Limite: ${srv.limiteDivisoes}`);
  if (srv.observacao) partesAviso.push(srv.observacao);

  if (avisoEl) {
    if (partesAviso.length) {
      avisoEl.textContent = partesAviso.join(" • ");
      avisoEl.classList.remove("oculto");
    } else {
      avisoEl.textContent = "";
      avisoEl.classList.add("oculto");
    }
  }
}

function calcularResumoAgendamentoAtual(tamPreferido = null) {
  const idxReal = parseInt(document.getElementById("agTranca").value || "-1", 10);
  const srv = (idxReal >= 0 && est.servicos[idxReal]) ? est.servicos[idxReal] : null;
  sincronizarControlesPorServico(srv, tamPreferido);

  const usaJumbo = servicoExigeJumbo(srv);
  const tam = srv && srv.tipoMedida === "variacao_unica" ? "Medio" : document.getElementById("agTamanho").value;
  const dif = document.getElementById("agDif").value;
  const cabIdx = !usaJumbo ? -1 : parseInt(document.getElementById("agCabelo").value || "-1", 10);
  const qtdPct = !usaJumbo ? 0 : parseInt(document.getElementById("agQtdPct").value || "0", 10);

  let horasSel = tam === "Curto" ? 2 : (tam === "Longo" ? 6 : 4);
  let precoBase = 0;

  if (srv) {
    if (tam === "Curto") {
      horasSel = lerDuracaoHoras(srv.curtoHoras, srv.curtoMin, 2);
      precoBase = Number(srv.precoCurto) || 0;
    } else if (tam === "Longo") {
      horasSel = lerDuracaoHoras(srv.longoHoras, srv.longoMin, 6);
      precoBase = Number(srv.precoLongo) || 0;
    } else {
      horasSel = lerDuracaoHoras(srv.medioHoras, srv.medioMin, 4);
      precoBase = Number(srv.precoMedio) || 0;
    }
  }

  const dur = horasParaMinutos(horasSel);
  const adicionalDif = dif === "Dificil" ? 20 : 0;
  const precoJumbo = (cabIdx >= 0 && est.estoque[cabIdx] && qtdPct > 0)
    ? (Number(est.estoque[cabIdx].precoUnitario) || 0) * qtdPct
    : 0;

  const valorTotal = precoBase + adicionalDif + precoJumbo;
  const sinal50 = Math.round(valorTotal * 0.5 * 100) / 100;

  return { srv, usaJumbo, tam, dif, horasSel, dur, precoBase, adicionalDif, precoJumbo, valorTotal, sinal50 };
}

function garantirControlePagoIntegralmente() {
  const inputSinal = document.getElementById("agSinalPago");
  if (!inputSinal) return null;

  let painel = document.getElementById("agPagamentoExtraPainel");
  if (!painel) {
    painel = document.createElement("div");
    painel.id = "agPagamentoExtraPainel";
    painel.style.marginTop = "8px";
    painel.style.padding = "8px 10px";
    painel.style.borderRadius = "8px";
    painel.style.border = "1px solid rgba(212, 175, 55, 0.35)";
    painel.style.background = "rgba(212, 175, 55, 0.05)";

    const linhaResumo = document.createElement("div");
    linhaResumo.id = "agResumoPagamentoDetalhe";
    linhaResumo.style.fontSize = "0.85em";
    linhaResumo.style.color = "var(--ouro-brilho, #d4af37)";
    linhaResumo.style.fontWeight = "600";
    linhaResumo.style.marginBottom = "8px";

    const linhaExtra = document.createElement("div");
    linhaExtra.style.display = "flex";
    linhaExtra.style.flexWrap = "wrap";
    linhaExtra.style.gap = "8px";
    linhaExtra.style.alignItems = "center";

    const inputExtra = document.createElement("input");
    inputExtra.type = "text";
    inputExtra.id = "agValorExtraPago";
    inputExtra.placeholder = "Adicionar pago (ex: 50 ou 60)";
    inputExtra.style.flex = "1 1 160px";
    inputExtra.addEventListener("input", () => {
      formatarEntradaValorInteligente(inputExtra);
      atualizarResumoPagamentoAoVivo();
    });

    const btnAddExtra = document.createElement("button");
    btnAddExtra.type = "button";
    btnAddExtra.className = "btn btn-ok btn-sm";
    btnAddExtra.textContent = "+ Somar ao Pago";
    btnAddExtra.addEventListener("click", () => {
      aplicarValorExtraPago();
    });

    const wrap = document.createElement("label");
    wrap.id = "agPagoIntegralmenteWrap";
    wrap.style.display = "flex";
    wrap.style.alignItems = "center";
    wrap.style.gap = "6px";
    wrap.style.cursor = "pointer";
    wrap.style.color = "var(--ouro-brilho, #d4af37)";
    wrap.style.fontWeight = "600";
    wrap.style.fontSize = "0.88em";

    const chk = document.createElement("input");
    chk.type = "checkbox";
    chk.id = "agPagoIntegralmente";
    chk.addEventListener("change", () => {
      aoMudarPagoIntegralmente();
    });

    const txt = document.createElement("span");
    txt.textContent = "Pago integralmente (mantém na agenda)";

    wrap.appendChild(chk);
    wrap.appendChild(txt);

    linhaExtra.appendChild(inputExtra);
    linhaExtra.appendChild(btnAddExtra);
    linhaExtra.appendChild(wrap);

    painel.appendChild(linhaResumo);
    painel.appendChild(linhaExtra);
    inputSinal.insertAdjacentElement("afterend", painel);
  }
  return document.getElementById("agPagoIntegralmente");
}

function atualizarResumoPagamentoAoVivo() {
  garantirControlePagoIntegralmente();
  const lbl = document.getElementById("agResumoPagamentoDetalhe");
  const inputSinal = document.getElementById("agSinalPago");
  const inputExtra = document.getElementById("agValorExtraPago");
  const chk = document.getElementById("agPagoIntegralmente");
  if (!lbl || !inputSinal) return;

  const info = calcularResumoAgendamentoAtual();
  const regEmEdicao = (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) ? est.registros[idxEdicaoAg] : null;
  const totalBase = info.valorTotal > 0 ? info.valorTotal : (Number(regEmEdicao?.valorTotal) || 0);
  const pagoAtualCampo = lerValorInteligenteReais(inputSinal);
  const pagoAtual = pagoAtualCampo === null ? 0 : pagoAtualCampo;
  const extraDigitado = inputExtra ? (lerValorInteligenteReais(inputExtra) || 0) : 0;

  const pagoEfetivoBase = (idxEdicaoAg >= 0 && valorPagoMinimoEdicao > 0)
    ? Math.max(valorPagoMinimoEdicao, pagoAtual)
    : pagoAtual;

  const pagoProjetado = (chk && chk.checked)
    ? totalBase
    : Math.min(totalBase > 0 ? totalBase : (pagoEfetivoBase + extraDigitado), Math.max(0, Math.round((pagoEfetivoBase + extraDigitado) * 100) / 100));

  const faltaReceber = Math.max(0, Math.round((totalBase - pagoProjetado) * 100) / 100);
  lbl.textContent = `Total: R$ ${formatarMoedaBr(totalBase)} • Já pago: R$ ${formatarMoedaBr(pagoProjetado)} • Falta receber: R$ ${formatarMoedaBr(faltaReceber)}`;
}

function aplicarValorExtraPago() {
  garantirControlePagoIntegralmente();
  const inputSinal = document.getElementById("agSinalPago");
  const inputExtra = document.getElementById("agValorExtraPago");
  const chk = document.getElementById("agPagoIntegralmente");
  if (!inputSinal || !inputExtra) return;

  const extra = lerValorInteligenteReais(inputExtra) || 0;
  if (extra <= 0) {
    alert("Informe quanto a cliente pagou a mais (ex.: 20, 30, 50 ou 60).");
    return;
  }

  const info = calcularResumoAgendamentoAtual();
  const regEmEdicao = (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) ? est.registros[idxEdicaoAg] : null;
  const totalBase = info.valorTotal > 0 ? info.valorTotal : (Number(regEmEdicao?.valorTotal) || 0);
  const pagoAtual = lerValorInteligenteReais(inputSinal) || 0;
  const baseSoma = (idxEdicaoAg >= 0 && valorPagoMinimoEdicao > 0)
    ? Math.max(valorPagoMinimoEdicao, pagoAtual)
    : pagoAtual;

  let novoPago = Math.round((baseSoma + extra) * 100) / 100;

  if (totalBase > 0 && novoPago >= totalBase) {
    novoPago = totalBase;
    if (chk) chk.checked = true;
  } else if (chk) {
    chk.checked = false;
  }

  if (idxEdicaoAg >= 0 && novoPago > valorPagoMinimoEdicao) {
    valorPagoMinimoEdicao = novoPago;
  }

  sinalEditadoManual = true;
  inputSinal.value = formatarMoedaBr(novoPago);
  inputExtra.value = "";
  atualizarResumoPagamentoAoVivo();
}

function aoMudarPagoIntegralmente() {
  const chk = garantirControlePagoIntegralmente();
  const inputSinal = document.getElementById("agSinalPago");
  const info = calcularResumoAgendamentoAtual();
  const regEmEdicao = (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) ? est.registros[idxEdicaoAg] : null;
  const totalRef = info.valorTotal > 0 ? info.valorTotal : (Number(regEmEdicao?.valorTotal) || 0);

  if (chk && chk.checked) {
    sinalEditadoManual = true;
    if (inputSinal) {
      inputSinal.value = formatarMoedaBr(totalRef);
    }
  } else if (inputSinal) {
    const sinalPadrao = regEmEdicao
      ? Math.max(
          valorPagoMinimoEdicao,
          Math.min(totalRef > 0 ? totalRef : 999999, Number(regEmEdicao.valorSinalPago) || Math.round(totalRef * 0.5 * 100) / 100)
        )
      : info.sinal50;
    sinalEditadoManual = true;
    inputSinal.value = formatarMoedaBr(sinalPadrao);
  }
  aoMudarSelecaoAgendamento();
}

function aoMudarSelecaoAgendamento() {
  const info = calcularResumoAgendamentoAtual();
  const chk = garantirControlePagoIntegralmente();
  const ini = hhmmParaMin(document.getElementById("agHoraIni").value);
  if (!terminoEditadoManual && ini !== null) {
    document.getElementById("agHoraFim").value = minParaHhmm(ini + info.dur);
  }

  const lblRes = document.getElementById("resumoCalculoAg");
  if (lblRes) {
    lblRes.textContent = `${formatarHoras(info.horasSel)} • Total: R$ ${formatarMoedaBr(info.valorTotal)} • 50%: R$ ${formatarMoedaBr(info.sinal50)}`;
  }

  const inputSinal = document.getElementById("agSinalPago");
  if (inputSinal) {
    if (chk && chk.checked) {
      inputSinal.value = formatarMoedaBr(info.valorTotal);
    } else if (!sinalEditadoManual) {
      inputSinal.value = formatarMoedaBr(info.sinal50);
    }
  }
  atualizarResumoPagamentoAoVivo();
}

function aplicarSinal50TotalAutomatico() {
  const info = calcularResumoAgendamentoAtual();
  if (idxEdicaoAg >= 0 && valorPagoMinimoEdicao > info.sinal50) {
    alert(`Não é permitido diminuir o valor já pago (R$ ${formatarMoedaBr(valorPagoMinimoEdicao)}). Você pode apenas somar mais valor.`);
    return;
  }
  const chk = garantirControlePagoIntegralmente();
  if (chk) chk.checked = false;
  sinalEditadoManual = false;
  document.getElementById("agSinalPago").value = formatarMoedaBr(info.sinal50);
  aoMudarSelecaoAgendamento();
}

function aoEditarTerminoManual(el) {
  terminoEditadoManual = true;
  let d = el.value.replace(/\D/g, "").slice(0, 4);
  if (d.length >= 2) {
    const hh = Math.min(23, parseInt(d.slice(0, 2), 10));
    d = String(hh).padStart(2, "0") + d.slice(2);
  }
  if (d.length === 4) {
    const mm = Math.min(59, parseInt(d.slice(2, 4), 10));
    d = d.slice(0, 2) + String(mm).padStart(2, "0");
  }
  el.value = d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
}

function abrirFormNovoAg() {
  const dataIso = isoData(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const dInfo = est.diasInfo[dataIso] || { fechado: false, obs: "" };
  if (ehDiaPassadoNoMes(est.anoAtual, est.mesSelecionado, est.diaSelecionado)) {
    alert("Este dia já passou e está fechado automaticamente para novos agendamentos.");
    return;
  }
  if (ehFolgaDomingo(est.anoAtual, est.mesSelecionado, est.diaSelecionado)) {
    alert("Domingo é folga.");
    return;
  }
  if (dInfo.fechado) {
    if (!confirm("Este dia está marcado como fechado. Deseja reabrir para agendar agora?")) return;
    est.diasInfo[dataIso] = { ...dInfo, fechado: false };
    persistirTudo();
    renderTudo();
  }
  idxEdicaoAg = -1;
  valorPagoMinimoEdicao = 0;
  terminoEditadoManual = false;
  sinalEditadoManual = false;
  document.getElementById("tituloFormAg").textContent = "Novo Agendamento";
  setFiltroAgGenero(filtroAgGeneroAtual || "Feminino", true);
  const chk = garantirControlePagoIntegralmente();
  if (chk) chk.checked = false;
  const inputExtra = document.getElementById("agValorExtraPago");
  if (inputExtra) inputExtra.value = "";
  document.getElementById("agHoraIni").value = "09:00";
  document.getElementById("agTamanho").value = "Medio";
  document.getElementById("agDif").value = "Medio";
  document.getElementById("agQtdPct").value = "1";
  document.getElementById("agObsItem").value = "";
  aoMudarSelecaoAgendamento();
  document.getElementById("formAg").classList.remove("oculto");
}

function fecharFormAg() {
  idxEdicaoAg = -1;
  valorPagoMinimoEdicao = 0;
  terminoEditadoManual = false;
  sinalEditadoManual = false;
  const chk = document.getElementById("agPagoIntegralmente");
  if (chk) chk.checked = false;
  const inputExtra = document.getElementById("agValorExtraPago");
  if (inputExtra) inputExtra.value = "";
  document.getElementById("formAg").classList.add("oculto");
}

function popularSelectsAg(indiceAlvo = -1) {
  const selSrv = document.getElementById("agTranca");
  const filtrados = est.servicos
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => filtroAgGeneroAtual === "Todos" || (s.categoria || "Feminino") === filtroAgGeneroAtual);

  selSrv.innerHTML = filtrados.length
    ? filtrados.map(({ s, i }) => {
        const rotuloTamPreco = `${formatarHoras(s.medioHoras)} • R$ ${formatarMoedaBr(s.precoMedio)}`;
        return `<option value="${i}">${s.nome} — ${s.variacao || "Padrão"} (${s.categoria} • ${rotuloTamPreco})</option>`;
      }).join("")
    : `<option value="-1">Nenhum serviço em ${filtroAgGeneroAtual}</option>`;

  if (indiceAlvo >= 0 && filtrados.some(({ i }) => i === indiceAlvo)) {
    selSrv.value = String(indiceAlvo);
  } else if (filtrados.length > 0) {
    selSrv.value = String(filtrados[0].i);
  } else {
    selSrv.value = "-1";
  }

  est.clientes = deduplicarClientes(est.clientes);
  const selCli = document.getElementById("agCliente");
  selCli.innerHTML = est.clientes.map((c, i) => `<option value="${i}">${c.nome}</option>`).join("");

  const selCab = document.getElementById("agCabelo");
  selCab.innerHTML = `<option value="-1">Sem cabelo</option>` +
    est.estoque.map((item, i) => `<option value="${i}">${item.nome} (R$ ${item.precoUnitario})</option>`).join("");
}

function confirmarAgendamento() {
  const hIniStr = document.getElementById("agHoraIni").value;
  const ini = hhmmParaMin(hIniStr);
  if (ini === null) {
    alert("Informe a hora inicial válida (HH:MM).");
    return;
  }

  const info = calcularResumoAgendamentoAtual();
  const chk = garantirControlePagoIntegralmente();
  let pagoIntegral = Boolean(chk && chk.checked);

  let dur = info.dur;
  const fimInformado = hhmmParaMin(document.getElementById("agHoraFim").value);
  let fim = ini + dur;
  if (fimInformado !== null) {
    fim = fimInformado;
    dur = calcularDuracaoComVirada(ini, fimInformado, info.dur);
  }

  const anteriorEdit = (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) ? est.registros[idxEdicaoAg] : null;
  const dataAg = anteriorEdit?.data || isoData(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const horaIniFmt = minParaHhmm(ini);
  const conflitoMesmoHorario = est.registros.some((r, idx) => {
    if (idx === idxEdicaoAg || r.concluido) return false;
    return r.data === dataAg && r.horaInicio === horaIniFmt;
  });
  if (conflitoMesmoHorario) {
    alert("Já existe um agendamento nesse mesmo dia e horário.");
    return;
  }

  const cli = est.clientes[parseInt(document.getElementById("agCliente").value || "0", 10)];
  const cabIdx = !info.usaJumbo ? -1 : parseInt(document.getElementById("agCabelo").value || "-1", 10);
  const qtdPct = !info.usaJumbo ? 0 : parseInt(document.getElementById("agQtdPct").value || "0", 10);
  const lidoCampo = lerValorInteligenteReais(document.getElementById("agSinalPago"));
  const inputExtra = document.getElementById("agValorExtraPago");
  const extraDigitado = inputExtra ? (lerValorInteligenteReais(inputExtra) || 0) : 0;

  if (extraDigitado < 0) {
    alert("Não é permitido diminuir o valor já pago na agenda.");
    return;
  }

  const valorTotalFinal = info.valorTotal > 0 ? info.valorTotal : (Number(anteriorEdit?.valorTotal) || 0);
  let pagoFinal = lidoCampo === null ? info.sinal50 : lidoCampo;

  if (idxEdicaoAg >= 0 && valorPagoMinimoEdicao > 0 && pagoFinal < valorPagoMinimoEdicao) {
    alert(`Não é permitido diminuir o valor já pago (R$ ${formatarMoedaBr(valorPagoMinimoEdicao)}). O valor mínimo já registrado foi mantido.`);
    pagoFinal = valorPagoMinimoEdicao;
  }

  if (extraDigitado > 0) {
    pagoFinal = Math.round((pagoFinal + extraDigitado) * 100) / 100;
  }

  if (pagoIntegral) {
    pagoFinal = valorTotalFinal;
  } else if (valorTotalFinal > 0 && pagoFinal >= valorTotalFinal) {
    pagoFinal = valorTotalFinal;
    pagoIntegral = true;
  }

  const obsItemVal = (document.getElementById("agObsItem").value || "").trim();

  const descTam = info.srv && info.srv.tipoMedida === "variacao_unica"
    ? (info.srv.variacao || "Único")
    : `${info.tam}${info.srv && info.srv.variacao ? ` • ${info.srv.variacao}` : ""}`;

  const reg = {
    data: dataAg,
    horaInicio: horaIniFmt,
    horaTermino: minParaHhmm(fim),
    duracaoMin: dur,
    folgaMin: 60,
    bloqueioDia: false,
    concluido: false,
    servico: `${info.srv ? info.srv.nome : "Trança"} (${descTam})`,
    cliente: cli ? cli.nome : "Cliente",
    cabeloInfo: (cabIdx >= 0 && est.estoque[cabIdx] && qtdPct > 0) ? `${est.estoque[cabIdx].nome} (${qtdPct} pct)` : "",
    observacaoItem: obsItemVal,
    dificuldadeCabelo: info.dif,
    valorTotal: valorTotalFinal,
    valorSinalPago: pagoFinal,
    sinalPago: pagoFinal > 0,
    pagoIntegralmente: pagoIntegral,
    origem: "AGENDA_WEB"
  };

  if (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) {
    est.registros[idxEdicaoAg] = { ...est.registros[idxEdicaoAg], ...reg };
  } else {
    est.registros.push(reg);
  }

  fecharFormAg();
  renderTudo();
  persistirTudo();
}

function interpretarServicoSalvo(textoServico) {
  const raw = (textoServico || "").trim();
  const matchParen = /^(.+?)\s*\(([^)]+)\)\s*$/.exec(raw);
  const nomeParte = matchParen ? matchParen[1].trim() : raw;
  const detalheParte = matchParen ? matchParen[2].trim() : "";

  let tam = "Medio";
  if (/\bcurto\b/i.test(detalheParte)) tam = "Curto";
  else if (/\blongo\b/i.test(detalheParte)) tam = "Longo";
  else if (/\bmed[ií]o\b/i.test(detalheParte)) tam = "Medio";

  const partesDet = detalheParte.split("•").map(p => p.trim()).filter(Boolean);
  const variacaoParte = partesDet.length > 1
    ? partesDet.slice(1).join(" • ")
    : (/\b(curto|medio|médio|longo)\b/i.test(detalheParte) ? "" : detalheParte);

  let idxSrv = est.servicos.findIndex(s =>
    normTxt(s.nome) === normTxt(nomeParte) &&
    (!variacaoParte || normTxt(s.variacao || "") === normTxt(variacaoParte))
  );
  if (idxSrv < 0) {
    idxSrv = est.servicos.findIndex(s => normTxt(s.nome) === normTxt(nomeParte));
  }
  if (idxSrv < 0 && nomeParte) {
    idxSrv = est.servicos.findIndex(s => normTxt(s.nome).includes(normTxt(nomeParte)) || normTxt(nomeParte).includes(normTxt(s.nome)));
  }

  const srv = idxSrv >= 0 ? est.servicos[idxSrv] : null;
  return { idxSrv, srv, tam };
}

function editarAg(idx) {
  const r = est.registros[idx];
  if (!r) return;
  idxEdicaoAg = idx;
  terminoEditadoManual = true;
  sinalEditadoManual = true;
  document.getElementById("tituloFormAg").textContent = "Editar Agendamento";

  const { idxSrv, srv, tam } = interpretarServicoSalvo(r.servico);
  const categoriaSrv = srv?.categoria || filtroAgGeneroAtual || "Feminino";
  setFiltroAgGenero(categoriaSrv, true);

  if (idxSrv >= 0) {
    document.getElementById("agTranca").value = String(idxSrv);
  }

  sincronizarControlesPorServico(srv, tam);
  document.getElementById("agTamanho").value = tam;
  document.getElementById("agHoraIni").value = r.horaInicio;
  document.getElementById("agHoraFim").value = r.horaTermino || "";
  document.getElementById("agDif").value = r.dificuldadeCabelo || "Medio";
  document.getElementById("agObsItem").value = r.observacaoItem || "";

  if (srv && servicoExigeJumbo(srv) && r.cabeloInfo) {
    const matchPct = /\((\d+)\s*pct\)/i.test(r.cabeloInfo);
    const qtdPct = matchPct ? parseInt(matchPct[1], 10) : 1;
    const nomeCab = r.cabeloInfo.replace(/\s*\(\d+\s*pct\)\s*$/i, "").trim();
    const posCab = est.estoque.findIndex(it => normTxt(it.nome) === normTxt(nomeCab) || normTxt(it.nome).includes(normTxt(nomeCab)));
    if (posCab >= 0) {
      document.getElementById("agCabelo").value = String(posCab);
    }
    document.getElementById("agQtdPct").value = String(qtdPct > 0 ? qtdPct : 1);
  }

  const chk = garantirControlePagoIntegralmente();
  const inputExtra = document.getElementById("agValorExtraPago");
  if (inputExtra) inputExtra.value = "";

  const totalReg = Number(r.valorTotal) || 0;
  const sinalReg = Number(r.valorSinalPago) || (r.sinalPago ? Math.round(totalReg * 0.5 * 100) / 100 : 0);
  const estaPagoIntegral = Boolean(r.pagoIntegralmente || (totalReg > 0 && sinalReg >= totalReg));
  valorPagoMinimoEdicao = estaPagoIntegral ? totalReg : sinalReg;

  if (chk) chk.checked = estaPagoIntegral;

  const valorCampo = estaPagoIntegral ? totalReg : sinalReg;
  document.getElementById("agSinalPago").value = formatarMoedaBr(valorCampo);

  const posCli = est.clientes.findIndex(c => normTxt(c.nome) === normTxt(r.cliente));
  if (posCli >= 0) document.getElementById("agCliente").value = String(posCli);

  const infoCalc = calcularResumoAgendamentoAtual(tam);
  const lblRes = document.getElementById("resumoCalculoAg");
  if (lblRes) {
    lblRes.textContent = `${formatarHoras(infoCalc.horasSel)} • Total: R$ ${formatarMoedaBr(infoCalc.valorTotal)} • 50%: R$ ${formatarMoedaBr(infoCalc.sinal50)}`;
  }
  atualizarResumoPagamentoAoVivo();
  document.getElementById("formAg").classList.remove("oculto");
}

function registroEstaPagoIntegralmenteAtivo(r) {
  if (!r || r.concluido) return false;
  if (r.pagoIntegralmente) return true;
  const total = Number(r.valorTotal) || 0;
  const pago = Number(r.valorSinalPago) || 0;
  return total > 0 && pago >= total;
}

function obterValorRecebidoRegistro(r) {
  if (!r) return 0;
  const total = Number(r.valorTotal) || 0;
  if (r.concluido || registroEstaPagoIntegralmenteAtivo(r)) return total;
  const sinalInformado = Number(r.valorSinalPago) || 0;
  if (sinalInformado > 0) return Math.min(total > 0 ? total : sinalInformado, sinalInformado);
  if (r.sinalPago) return Math.round(total * 0.5 * 100) / 100;
  return 0;
}

function obterRestanteReceberRegistro(r) {
  if (!r || r.concluido || registroEstaPagoIntegralmenteAtivo(r)) return 0;
  const total = Number(r.valorTotal) || 0;
  const recebido = obterValorRecebidoRegistro(r);
  return Math.max(0, Math.round((total - recebido) * 100) / 100);
}

function moverRegistroParaFeitos(item, motivoAutomatico = "") {
  if (!item) return;
  if (!Array.isArray(est.feitosHistorico)) est.feitosHistorico = [];

  const chaveItem = typeof gerarChaveUnicaFeito === "function"
    ? gerarChaveUnicaFeito(item)
    : `${item.data}::${item.horaInicio}::${normTxt(item.cliente)}::${normTxt(item.servico)}`;

  const jaExiste = est.feitosHistorico.some(f =>
    (chaveItem && typeof gerarChaveUnicaFeito === "function" && gerarChaveUnicaFeito(f) === chaveItem) ||
    (item.paymentId && f.paymentId && item.paymentId === f.paymentId) ||
    (f.data === item.data && f.horaInicio === item.horaInicio && normTxt(f.cliente) === normTxt(item.cliente) && f.servico === item.servico)
  );

  if (!jaExiste) {
    const agoraStr = new Date().toLocaleString("pt-BR");
    const totalVal = Number(item.valorTotal) || 0;
    const jaPagoAntes = obterValorRecebidoRegistro(item);
    const restanteNaConclusao = obterRestanteReceberRegistro(item);
    const novoFeito = {
      ...item,
      chaveUnica: chaveItem,
      concluido: true,
      pagoIntegralmente: true,
      valorPagoAntesConclusao: jaPagoAntes,
      valorRestanteRecebidoNaConclusao: restanteNaConclusao,
      valorPagoTotal: totalVal,
      concluidoEm: motivoAutomatico ? `${agoraStr} (${motivoAutomatico})` : agoraStr
    };
    est.feitosHistorico.unshift(novoFeito);

    if (typeof enviarFeitoUnicoParaSupabase === "function") {
      enviarFeitoUnicoParaSupabase(novoFeito).then(() => {
        if (typeof enviarSupabase === "function") enviarSupabase();
      }).catch(() => {});
    }
  }
}

function concluirAgendamentosDiasPassados() {
  if (!Array.isArray(est.registros) || !est.registros.length) return false;
  const hojeIso = obterHojeIsoLocal();
  const removidos = [];
  const restantes = [];

  est.registros.forEach(item => {
    if (!item) return;
    if (item.data && item.data < hojeIso) {
      moverRegistroParaFeitos(item, "concluído ao virar o dia");
      removidos.push(item);
    } else {
      restantes.push(item);
    }
  });

  if (!removidos.length) return false;

  est.registros = restantes;
  try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
  persistirTudo();
  removidos.forEach(item => {
    removerAgendamentoNoSupabase(item).catch(() => {});
  });
  return true;
}

async function concluirAg(idx) {
  const item = est.registros[idx];
  if (!item) return;
  moverRegistroParaFeitos(item);
  est.registros.splice(idx, 1);
  renderTudo();
  try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
  persistirTudo();
  await removerAgendamentoNoSupabase(item);
}

function excluirHistoricoFeito(idx) {
  if (!Array.isArray(est.feitosHistorico) || !est.feitosHistorico[idx]) return;
  const removido = est.feitosHistorico[idx];
  est.feitosHistorico.splice(idx, 1);
  renderTudo();
  try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
  if (typeof removerFeitoNoSupabase === "function") {
    removerFeitoNoSupabase(removido).then(() => {
      if (typeof enviarSupabase === "function") enviarSupabase();
    }).catch(() => {});
  }
}

function limparHistoricoFeitos() {
  if (!Array.isArray(est.feitosHistorico) || !est.feitosHistorico.length) return;
  if (!confirm("Excluir todo o histórico de cabelos feitos?")) return;
  est.feitosHistorico = [];
  renderTudo();
  try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
  if (typeof limparFeitosNoSupabase === "function") {
    limparFeitosNoSupabase().then(() => {
      if (typeof enviarSupabase === "function") enviarSupabase();
    }).catch(() => {});
  }
}

async function removerAgendamentoNoSupabase(item) {
  if (!item) return;
  try {
    if (item.id !== undefined && item.id !== null && !isNaN(Number(item.id))) {
      await fetch(`${SUPABASE_URL}/rest/v1/agenda_agendamentos?id=eq.${encodeURIComponent(Number(item.id))}`, {
        method: "DELETE",
        headers: headersSupa()
      });
    }
    if (item.paymentId) {
      await fetch(`${SUPABASE_URL}/rest/v1/agenda_agendamentos?cliente=ilike.*${encodeURIComponent(item.paymentId)}*`, {
        method: "DELETE",
        headers: headersSupa()
      });
    }
    if (item.data && item.horaInicio) {
      await fetch(`${SUPABASE_URL}/rest/v1/agenda_agendamentos?data=eq.${encodeURIComponent(item.data)}&hora_inicio=eq.${encodeURIComponent(item.horaInicio)}`, {
        method: "DELETE",
        headers: headersSupa()
      });
    }
    if (typeof salvarEstadoSemAgendamentosFantasma === "function") {
      await salvarEstadoSemAgendamentosFantasma();
    }
  } catch {}
}

async function excluirAg(idx) {
  if (!confirm("Remover agendamento?")) return;
  const removido = est.registros[idx];
  est.registros.splice(idx, 1);
  renderTudo();
  try {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est));
  } catch {}
  await removerAgendamentoNoSupabase(removido);
}

function alternarFecharDia() {
  if (ehFolgaDomingo(est.anoAtual, est.mesSelecionado, est.diaSelecionado)) return;
  if (ehDiaPassadoNoMes(est.anoAtual, est.mesSelecionado, est.diaSelecionado)) {
    alert("Dias anteriores ao dia atual do mês já ficam fechados automaticamente.");
    return;
  }
  const dIso = isoData(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const atual = est.diasInfo[dIso] || { fechado: false, obs: "" };
  est.diasInfo[dIso] = { ...atual, fechado: !atual.fechado };
  renderTudo();
  persistirTudo();
}

function salvarObsDia() {
  const dIso = isoData(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const atual = est.diasInfo[dIso] || { fechado: false, obs: "" };
  est.diasInfo[dIso] = { ...atual, obs: document.getElementById("agObs").value };
  persistirTudo();
  alert("Observação geral do dia salva!");
}

function limparFormCliente() {
  document.getElementById("cliIdxEdicao").value = "-1";
  ["cliNome", "cliCpf", "cliTel", "cliEnd", "cliPref"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("btnSalvarCli").textContent = "Adicionar";
}

function salvarCliente() {
  const nome = document.getElementById("cliNome").value.trim();
  if (!nome) { alert("Informe o nome."); return; }
  const item = {
    nome,
    cpf: document.getElementById("cliCpf").value.trim(),
    telefone: document.getElementById("cliTel").value.trim(),
    endereco: document.getElementById("cliEnd").value.trim(),
    preferencia: document.getElementById("cliPref").value.trim()
  };
  const idx = parseInt(document.getElementById("cliIdxEdicao").value, 10);
  if (idx >= 0 && est.clientes[idx]) {
    est.clientes[idx] = item;
  } else {
    const cpfNovo = soDigitos(item.cpf);
    const existenteIdx = est.clientes.findIndex(c => {
      const cpfExist = soDigitos(c.cpf);
      if (cpfNovo && cpfExist) return cpfNovo === cpfExist;
      return normTxt(c.nome) === normTxt(nome);
    });
    if (existenteIdx >= 0) {
      est.clientes[existenteIdx] = { ...est.clientes[existenteIdx], ...item };
    } else {
      est.clientes.push(item);
    }
  }
  est.clientes = deduplicarClientes(est.clientes);
  limparFormCliente();
  renderTudo();
  persistirTudo();
}

function editarCliente(idx) {
  const c = est.clientes[idx];
  if (!c) return;
  document.getElementById("cliIdxEdicao").value = String(idx);
  document.getElementById("cliNome").value = c.nome;
  document.getElementById("cliCpf").value = c.cpf || "";
  document.getElementById("cliTel").value = c.telefone || "";
  document.getElementById("cliEnd").value = c.endereco || "";
  document.getElementById("cliPref").value = c.preferencia || "";
  document.getElementById("btnSalvarCli").textContent = "Salvar Edição";
}

async function removerClienteNoSupabase(cliente) {
  if (!cliente?.nome) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/agenda_clientes?nome=eq.${encodeURIComponent(cliente.nome)}`, {
      method: "DELETE",
      headers: headersSupa()
    });
  } catch {}
}

function excluirCliente(idx) {
  if (!confirm("Excluir cliente?")) return;
  const removido = est.clientes[idx];
  est.clientes.splice(idx, 1);
  est.clientes = deduplicarClientes(est.clientes);
  renderTudo();
  persistirTudo();
  removerClienteNoSupabase(removido);
}

function setFiltroSrv(cat) {
  filtroSrvAtual = cat;
  document.getElementById("filtroTodos").className = cat === "Todos" ? "btn btn-sm" : "btn btn-sec btn-sm";
  document.getElementById("filtroFem").className = cat === "Feminino" ? "btn btn-sm" : "btn btn-sec btn-sm";
  document.getElementById("filtroMasc").className = cat === "Masculino" ? "btn btn-sm" : "btn btn-sec btn-sm";
  renderTudo();
}

function limparFormServico() {
  document.getElementById("srvIdxEdicao").value = "-1";
  ["srvNome", "srvVariacao", "srvLimiteDiv", "srvCurtoHoras", "srvMedioHoras", "srvLongoHoras", "srvPrecoC", "srvPrecoM", "srvPrecoL", "srvObs"].forEach(id => {
    document.getElementById(id).value = "";
  });
  document.getElementById("srvCat").value = "Feminino";
  document.getElementById("srvTipoMedida").value = "tamanho";
  document.getElementById("btnSalvarSrv").textContent = "Salvar & Sincronizar";
}

function salvarServico() {
  const nome = document.getElementById("srvNome").value.trim();
  if (!nome) { alert("Informe o nome do serviço."); return; }
  const categoria = document.getElementById("srvCat").value;
  if (categoria === "Masculino" && SERVICOS_BLOQUEADOS_MASCULINO.has(normTxt(nome))) {
    alert("Este serviço não está disponível no masculino.");
    return;
  }
  if (normTxt(nome) === "french curl" && categoria !== "Feminino") {
    alert("French Curl é exclusivo para o feminino.");
    return;
  }

  const curtoHoras = lerDuracaoHoras(document.getElementById("srvCurtoHoras").value, null, 2);
  const medioHoras = lerDuracaoHoras(document.getElementById("srvMedioHoras").value, null, curtoHoras);
  const longoHoras = lerDuracaoHoras(document.getElementById("srvLongoHoras").value, null, medioHoras);

  const variacao = normalizarVariacaoNome(document.getElementById("srvVariacao").value || "Sem Jumbo", nome);
  const tipoMedida = document.getElementById("srvTipoMedida").value || "tamanho";
  const limiteDivisoes = document.getElementById("srvLimiteDiv").value.trim();
  const observacao = document.getElementById("srvObs").value.trim();

  const item = normalizarServicoRemoto({
    nome,
    categoria,
    variacao,
    tipo_medida: tipoMedida,
    curtoHoras,
    medioHoras,
    longoHoras,
    precoCurto: lerNumero(document.getElementById("srvPrecoC").value, 0),
    precoMedio: lerNumero(document.getElementById("srvPrecoM").value, 0),
    precoLongo: lerNumero(document.getElementById("srvPrecoL").value, 0),
    permite_jumbo: !(normTxt(variacao).includes("sem jumbo") || normTxt(variacao).includes("sem adicional")),
    limite_divisoes: limiteDivisoes,
    observacao,
    ativo: true
  });

  if (!item) return;

  const idx = parseInt(document.getElementById("srvIdxEdicao").value, 10);
  if (idx >= 0 && est.servicos[idx]) est.servicos[idx] = item;
  else est.servicos.push(item);
  limparFormServico();
  renderTudo();
  persistirTudo();
}

function editarServico(idx) {
  const s = est.servicos[idx];
  if (!s) return;
  document.getElementById("srvIdxEdicao").value = String(idx);
  document.getElementById("srvNome").value = s.nome;
  document.getElementById("srvCat").value = s.categoria || "Feminino";
  document.getElementById("srvVariacao").value = s.variacao || "Sem Jumbo";
  document.getElementById("srvTipoMedida").value = s.tipoMedida || "tamanho";
  document.getElementById("srvLimiteDiv").value = s.limiteDivisoes || "";
  document.getElementById("srvCurtoHoras").value = String(s.curtoHoras ?? "");
  document.getElementById("srvMedioHoras").value = String(s.medioHoras ?? "");
  document.getElementById("srvLongoHoras").value = String(s.longoHoras ?? "");
  document.getElementById("srvPrecoC").value = String(s.precoCurto ?? "");
  document.getElementById("srvPrecoM").value = String(s.precoMedio ?? "");
  document.getElementById("srvPrecoL").value = String(s.precoLongo ?? "");
  document.getElementById("srvObs").value = s.observacao || "";
  document.getElementById("btnSalvarSrv").textContent = "Salvar Edição";
}

async function removerServicoNoSupabase(srv) {
  if (!srv?.nome) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/agenda_servicos?nome=eq.${encodeURIComponent(srv.nome)}&categoria=eq.${encodeURIComponent(srv.categoria || "Feminino")}&variacao=eq.${encodeURIComponent(srv.variacao || "Sem Jumbo")}`, {
      method: "DELETE",
      headers: headersSupa()
    });
  } catch {}
}

function excluirServico(idx) {
  if (!confirm("Remover serviço?")) return;
  const removido = est.servicos[idx];
  est.servicos.splice(idx, 1);
  renderTudo();
  persistirTudo();
  removerServicoNoSupabase(removido);
}

function limparFormEstoque() {
  document.getElementById("estIdxEdicao").value = "-1";
  ["estTipo", "estCor", "estTam"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("estQtd").value = "1";
  document.getElementById("estPreco").value = "22";
  document.getElementById("btnSalvarEst").textContent = "Adicionar";
}

function salvarEstoque() {
  const tipo = document.getElementById("estTipo").value.trim();
  if (!tipo) { alert("Informe o tipo do cabelo."); return; }
  const cor = document.getElementById("estCor").value.trim();
  const tam = document.getElementById("estTam").value.trim();
  const nome = [tipo, cor, tam].filter(Boolean).join(" ");
  const item = {
    nome,
    quantidade: Math.max(0, parseInt(document.getElementById("estQtd").value || "0", 10)),
    precoUnitario: Math.max(0, parseInt(document.getElementById("estPreco").value || "0", 10))
  };
  const idx = parseInt(document.getElementById("estIdxEdicao").value, 10);
  if (idx >= 0 && est.estoque[idx]) est.estoque[idx] = item;
  else est.estoque.push(item);
  limparFormEstoque();
  renderTudo();
  persistirTudo();
}

function editarEstoque(idx) {
  const it = est.estoque[idx];
  if (!it) return;
  const partes = it.nome.split(" ");
  document.getElementById("estIdxEdicao").value = String(idx);
  document.getElementById("estTipo").value = partes[0] || it.nome;
  document.getElementById("estCor").value = partes[1] || "";
  document.getElementById("estTam").value = partes[2] || "";
  document.getElementById("estQtd").value = it.quantidade;
  document.getElementById("estPreco").value = it.precoUnitario;
  document.getElementById("btnSalvarEst").textContent = "Salvar Edição";
}

async function removerEstoqueNoSupabase(item) {
  if (!item?.nome) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/agenda_estoque?nome=eq.${encodeURIComponent(item.nome)}`, {
      method: "DELETE",
      headers: headersSupa()
    });
  } catch {}
}

function excluirEstoque(idx) {
  if (!confirm("Excluir item do estoque?")) return;
  const removido = est.estoque[idx];
  est.estoque.splice(idx, 1);
  renderTudo();
  persistirTudo();
  removerEstoqueNoSupabase(removido);
}

function calcularTotalSinaisRegistrados() {
  const sinaisPendentes = est.registros
    .filter(r => !r.concluido && !registroEstaPagoIntegralmenteAtivo(r))
    .reduce((acc, r) => acc + obterValorRecebidoRegistro(r), 0);
  return Math.round(sinaisPendentes * 100) / 100;
}

function calcularTotalRecebidoEmCaixa() {
  const ativosRecebidos = est.registros.reduce((acc, r) => acc + obterValorRecebidoRegistro(r), 0);
  const feitosRecebidos = (est.feitosHistorico || []).reduce((acc, r) => {
    const total = Number(r.valorTotal) || 0;
    const jaPagoAntes = Number(r.valorPagoAntesConclusao);
    const restanteNaConclusao = Number(r.valorRestanteRecebidoNaConclusao);
    if (!isNaN(jaPagoAntes) && !isNaN(restanteNaConclusao) && (jaPagoAntes + restanteNaConclusao > 0)) {
      return acc + Math.min(total || (jaPagoAntes + restanteNaConclusao), jaPagoAntes + restanteNaConclusao);
    }
    return acc + total;
  }, 0);
  return Math.round((ativosRecebidos + feitosRecebidos) * 100) / 100;
}

function calcularRestanteQueFaltaReceber() {
  const restanteAtivos = est.registros.reduce((acc, r) => acc + obterRestanteReceberRegistro(r), 0);
  return Math.round(restanteAtivos * 100) / 100;
}

function calcularSaldoCaixa() {
  const baseRecebida = calcularTotalRecebidoEmCaixa();
  return Math.round((baseRecebida + (Number(est.ajusteCaixa) || 0)) * 100) / 100;
}

function movimentarCaixa(sinal) {
  const elMov = document.getElementById("caixaMovValor");
  const val = lerValorInteligenteReais(elMov);
  if (!val || val <= 0) { alert("Informe um valor maior que zero."); return; }
  est.ajusteCaixa = Math.round(((Number(est.ajusteCaixa) || 0) + (sinal * val)) * 100) / 100;
  elMov.value = "";
  document.getElementById("caixaMovDesc").value = "";
  renderTudo();
  persistirTudo();
}

function definirSaldoCaixa() {
  const elDef = document.getElementById("caixaDefinirValor");
  const lido = lerValorInteligenteReais(elDef);
  const alvo = lido === null ? 0 : lido;
  const baseRecebida = calcularTotalRecebidoEmCaixa();
  est.ajusteCaixa = Math.round((alvo - baseRecebida) * 100) / 100;
  renderTudo();
  persistirTudo();
}

function encerrarZerarCaixa() {
  if (!confirm("Encerrar e zerar o saldo do caixa atual?")) return;
  const baseRecebida = calcularTotalRecebidoEmCaixa();
  est.ajusteCaixa = -baseRecebida;
  renderTudo();
  persistirTudo();
}

function atualizarBlocoVisualRestanteCaixa(restanteFalta) {
  const elSaldo = document.getElementById("caixaSaldoAtual");
  if (!elSaldo) return;

  let elRestante = document.getElementById("caixaRestanteReceber");
  if (!elRestante) {
    const paiSaldo = elSaldo.parentElement;
    const containerPai = paiSaldo ? paiSaldo.parentElement : null;
    if (paiSaldo && containerPai) {
      const box = document.createElement("div");
      box.id = "caixaRestanteBox";
      box.className = paiSaldo.className || "";
      box.style.border = "1px solid var(--ouro-brilho, #d4af37)";
      box.style.borderRadius = "10px";
      box.style.padding = "10px 12px";
      box.style.marginTop = "8px";
      box.style.background = "rgba(212, 175, 55, 0.08)";

      const rotulo = document.createElement("div");
      rotulo.textContent = "Restante a Receber";
      rotulo.style.color = "var(--ouro-brilho, #d4af37)";
      rotulo.style.fontWeight = "600";
      rotulo.style.fontSize = "0.9em";

      const valorEl = document.createElement("div");
      valorEl.id = "caixaRestanteReceber";
      valorEl.style.color = "var(--ouro-brilho, #d4af37)";
      valorEl.style.fontWeight = "700";
      valorEl.style.fontSize = "1.15em";
      valorEl.style.marginTop = "2px";

      box.appendChild(rotulo);
      box.appendChild(valorEl);
      paiSaldo.insertAdjacentElement("afterend", box);
      elRestante = valorEl;
    }
  }

  if (elRestante) {
    elRestante.textContent = `R$ ${formatarMoedaBr(restanteFalta)}`;
  }
}

function copiarBackup() {
  navigator.clipboard?.writeText(JSON.stringify(est, null, 2));
  alert("JSON copiado!");
}

function selecionarMesDia(mesIdx, diaNum) {
  est.mesSelecionado = mesIdx;
  est.diaSelecionado = diaNum;
  fecharFormAg();
  renderTudo();
  persistirTudo();
}

function renderTudo() {
  const hojeReal = obterDataSistemaReal();
  est.anoAtual = hojeReal.ano;
  est.clientes = deduplicarClientes(est.clientes);
  est.registros = mesclarAgendamentosSemDuplicar(est.registros, []);
  concluirAgendamentosDiasPassados();

  document.getElementById("anoCalendarioBadge").textContent = String(est.anoAtual);
  document.getElementById("nomeMesExtenso").textContent = MESES_EXTENSO[est.mesSelecionado] || "Dezembro";
  document.getElementById("credNovoUser").value = est.credenciais.usuario || "Tábata";

  document.getElementById("gridMeses").innerHTML = MESES_CURTOS.map((m, i) =>
    `<button type="button" class="btn-mes ${i === est.mesSelecionado ? "ativo" : ""}" onclick="selecionarMesDia(${i}, 1)">${m}</button>`
  ).join("");

  const primeiroSem = new Date(est.anoAtual, est.mesSelecionado, 1).getDay();
  const totalDias = new Date(est.anoAtual, est.mesSelecionado + 1, 0).getDate();
  est.diaSelecionado = Math.min(Math.max(1, est.diaSelecionado), totalDias);

  let htmlDias = SEMANA.map((d, i) => `<div class="dia-sem ${i === 0 ? "dom" : ""}">${d}</div>`).join("");
  for (let i = 0; i < primeiroSem; i++) htmlDias += `<div class="btn-dia vazio"></div>`;

  for (let d = 1; d <= totalDias; d++) {
    const dIso = isoData(est.anoAtual, est.mesSelecionado, d);
    const info = est.diasInfo[dIso] || { fechado: false, obs: "" };
    const diaPassado = ehDiaPassadoNoMes(est.anoAtual, est.mesSelecionado, d);
    const bloq = ehFolgaDomingo(est.anoAtual, est.mesSelecionado, d) || Boolean(info.fechado) || diaPassado;
    const ags = est.registros.filter(r => r.data === dIso && !r.concluido);
    const rotuloBloq = diaPassado ? "Encerrado" : "Folga";
    const tag = bloq ? `<span class="dia-tag">${rotuloBloq}</span>` : (ags.length ? `<span class="dia-tag">${ags[0].horaInicio}</span>` : "");
    htmlDias += `<button type="button" class="btn-dia ${d === est.diaSelecionado ? "sel" : ""} ${bloq ? "folga" : ""}" onclick="selecionarMesDia(${est.mesSelecionado}, ${d})">
      <span class="dia-num">${d}</span>${tag}
    </button>`;
  }
  document.getElementById("gridDias").innerHTML = htmlDias;

  const dSelIso = isoData(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const semSel = new Date(est.anoAtual, est.mesSelecionado, est.diaSelecionado).getDay();
  const infoSel = est.diasInfo[dSelIso] || { fechado: false, obs: "" };
  const domSel = ehFolgaDomingo(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const diaPassadoSel = ehDiaPassadoNoMes(est.anoAtual, est.mesSelecionado, est.diaSelecionado);

  document.getElementById("tituloDia").textContent = `${SEMANA[semSel]}, ${String(est.diaSelecionado).padStart(2, "0")}/${String(est.mesSelecionado + 1).padStart(2, "0")}/${est.anoAtual}`;
  document.getElementById("agObs").value = infoSel.obs || "";

  const btnFechar = document.getElementById("btnFecharDia");
  const btnNovo = document.getElementById("btnNovoAg");
  btnFechar.disabled = domSel || diaPassadoSel;
  btnFechar.textContent = domSel ? "Domingo" : (diaPassadoSel ? "Dia Passado" : (infoSel.fechado ? "Reabrir Dia" : "Fechar Dia"));
  btnNovo.disabled = domSel || diaPassadoSel;

  const agsDia = est.registros
    .map((r, idx) => ({ ...r, _idx: idx }))
    .filter(r => r.data === dSelIso && !r.concluido);

  document.getElementById("listaAgDia").innerHTML = agsDia.length ? agsDia.map(r => {
    const sinal = obterValorRecebidoRegistro(r);
    const faltaItem = obterRestanteReceberRegistro(r);
    const pagoIntegralAtivo = registroEstaPagoIntegralmenteAtivo(r);
    const statusPag = pagoIntegralAtivo
      ? " • Pago integralmente (no caixa)"
      : ` • Falta: R$ ${formatarMoedaBr(faltaItem)}`;
    const linhaCabelo = r.cabeloInfo ? `Cabelo: ${r.cabeloInfo}` : "Sem cabelo";
    const obsEspecificaHtml = r.observacaoItem
      ? `<div class="obs-cabelo-box"><strong>Obs. deste cabelo:</strong> ${r.observacaoItem}</div>`
      : "";
    return `
      <div class="card-item">
        <div class="card-topo">
          <div class="card-tit">${r.horaInicio}–${r.horaTermino || ""} • ${r.cliente}</div>
          <div class="card-tit" style="color:var(--ouro-brilho);">R$ ${formatarMoedaBr(r.valorTotal)}</div>
        </div>
        <div class="card-sub">${r.servico} • Pago: R$ ${formatarMoedaBr(sinal)}${statusPag} • Dif: ${r.dificuldadeCabelo || "Medio"}</div>
        <div class="card-sub">${linhaCabelo}</div>
        ${obsEspecificaHtml}
        <div class="card-acoes">
          <button type="button" class="btn btn-ok btn-sm" onclick="concluirAg(${r._idx})">Concluir</button>
          <button type="button" class="btn btn-sec btn-sm" onclick="editarAg(${r._idx})">Editar</button>
          <button type="button" class="btn btn-del btn-sm" onclick="excluirAg(${r._idx})">Remover</button>
        </div>
      </div>
    `;
  }).join("") : `<div class="card-sub">Nenhum agendamento para este dia.</div>`;

  const todosRegistrosFinanceiros = [...est.registros, ...(est.feitosHistorico || [])];
  const prefixoMes = `${est.anoAtual}-${String(est.mesSelecionado + 1).padStart(2, "0")}`;
  const fatMes = todosRegistrosFinanceiros.filter(r => r.data.startsWith(prefixoMes)).reduce((a, b) => a + (Number(b.valorTotal) || 0), 0);
  const minOcup = agsDia.reduce((a, b) => a + (Number(b.duracaoMin) || 120) + (Number(b.folgaMin) || 60), 0);
  document.getElementById("resFatMes").textContent = `R$ ${formatarMoedaBr(fatMes)}`;
  document.getElementById("resQtdDia").textContent = String(agsDia.length);
  document.getElementById("resHorasLivres").textContent = `${Math.max(0, Math.floor((600 - minOcup) / 60))}h`;

  const listaFeitosEl = document.getElementById("listaFeitos");
  if (listaFeitosEl) {
    const feitosArr = Array.isArray(est.feitosHistorico) ? est.feitosHistorico : [];
    listaFeitosEl.innerHTML = feitosArr.length ? feitosArr.map((r, i) => {
      const sinal = r.valorSinalPago ?? (r.sinalPago ? Math.round((r.valorTotal || 0) * 0.5) : 0);
      const obsFeitoHtml = r.observacaoItem
        ? `<div class="obs-cabelo-box"><strong>Obs. deste cabelo:</strong> ${r.observacaoItem}</div>`
        : "";
      return `
        <div class="card-item feito">
          <div class="card-topo">
            <div class="card-tit">${r.data} • ${r.horaInicio}–${r.horaTermino || ""} • ${r.cliente}</div>
            <div class="card-tit" style="color:var(--ouro-brilho);">R$ ${formatarMoedaBr(r.valorTotal)}</div>
          </div>
          <div class="card-sub">${r.servico} • Sinal: R$ ${formatarMoedaBr(sinal)} • Concluído e pago integralmente</div>
          <div class="card-sub">${r.cabeloInfo ? `Cabelo: ${r.cabeloInfo}` : "Sem cabelo"}${r.concluidoEm ? ` • Feito em ${r.concluidoEm}` : ""}</div>
          ${obsFeitoHtml}
          <div class="card-acoes">
            <button type="button" class="btn btn-del btn-sm" onclick="excluirHistoricoFeito(${i})">Excluir do Histórico</button>
          </div>
        </div>
      `;
    }).join("") : `<div class="card-sub">Nenhum cabelo feito no histórico.</div>`;
  }

  document.getElementById("listaClientes").innerHTML = est.clientes.map((c, i) => `
    <div class="card-item">
      <div class="card-tit">${c.nome}</div>
      <div class="card-sub">CPF: ${c.cpf || "---"} • Tel: ${c.telefone || "---"}</div>
      <div class="card-sub">End: ${c.endereco || "---"} • Pref: ${c.preferencia || "---"}</div>
      <div class="card-acoes">
        <button type="button" class="btn btn-sec btn-sm" onclick="editarCliente(${i})">Editar</button>
        <button type="button" class="btn btn-del btn-sm" onclick="excluirCliente(${i})">Remover</button>
      </div>
    </div>
  `).join("");

  const servicosFiltrados = est.servicos
    .map((s, idx) => ({ ...s, _idx: idx }))
    .filter(s => {
      const cat = s.categoria || "Feminino";
      if (cat === "Masculino" && SERVICOS_BLOQUEADOS_MASCULINO.has(normTxt(s.nome))) return false;
      if (normTxt(s.nome) === "french curl" && cat !== "Feminino") return false;
      return filtroSrvAtual === "Todos" || cat === filtroSrvAtual;
    });

  document.getElementById("listaServicos").innerHTML = servicosFiltrados.length ? servicosFiltrados.map(s => {
    const detalheValores = s.tipoMedida === "variacao_unica"
      ? `${s.variacao || "Único"}: ${formatarHoras(s.medioHoras)} • R$ ${formatarMoedaBr(s.precoMedio)}`
      : `Curto: ${formatarHoras(s.curtoHoras)} (R$ ${formatarMoedaBr(s.precoCurto)}) • Médio: ${formatarHoras(s.medioHoras)} (R$ ${formatarMoedaBr(s.precoMedio)}) • Longo: ${formatarHoras(s.longoHoras)} (R$ ${formatarMoedaBr(s.precoLongo)})`;

    const obsExtra = [s.limiteDivisoes, s.observacao].filter(Boolean).join(" • ");

    return `
      <div class="card-item">
        <div class="card-topo">
          <div class="card-tit">${s.nome} • <span style="color:var(--ouro-brilho);">${s.variacao || "Sem Jumbo"}</span></div>
          <span class="badge-ouro">${s.categoria || "Feminino"}</span>
        </div>
        <div class="card-sub">${detalheValores}</div>
        ${obsExtra ? `<div class="aviso-obs">${obsExtra}</div>` : ""}
        <div class="card-acoes">
          <button type="button" class="btn btn-sec btn-sm" onclick="editarServico(${s._idx})">Editar</button>
          <button type="button" class="btn btn-del btn-sm" onclick="excluirServico(${s._idx})">Remover</button>
        </div>
      </div>
    `;
  }).join("") : `<div class="card-sub">Nenhum serviço encontrado no Supabase para este filtro.</div>`;

  document.getElementById("listaEstoque").innerHTML = est.estoque.map((it, i) => `
    <div class="card-item">
      <div class="card-topo">
        <div class="card-tit">${it.nome}</div>
        <div class="card-tit" style="color:var(--ouro-brilho);">${it.quantidade} pct</div>
      </div>
      <div class="card-sub">Unitário: R$ ${it.precoUnitario},00 • 50% Sinal: R$ ${formatarMoedaBr(it.precoUnitario * 0.5)} • Total: R$ ${formatarMoedaBr(it.quantidade * it.precoUnitario)}</div>
      <div class="card-acoes">
        <button type="button" class="btn btn-sec btn-sm" onclick="editarEstoque(${i})">Editar</button>
        <button type="button" class="btn btn-del btn-sm" onclick="excluirEstoque(${i})">Remover</button>
      </div>
    </div>
  `).join("");

  const saldoCaixa = calcularSaldoCaixa();
  const totalSinais = calcularTotalSinaisRegistrados();
  const restanteFalta = calcularRestanteQueFaltaReceber();
  document.getElementById("caixaSaldoAtual").textContent = `R$ ${formatarMoedaBr(saldoCaixa)}`;
  document.getElementById("caixaSinaisTotal").textContent = `R$ ${formatarMoedaBr(totalSinais)}`;
  atualizarBlocoVisualRestanteCaixa(restanteFalta);
  const inputDefSaldo = document.getElementById("caixaDefinirValor");
  if (inputDefSaldo && document.activeElement !== inputDefSaldo) {
    inputDefSaldo.value = formatarMoedaBr(saldoCaixa);
  }
}
