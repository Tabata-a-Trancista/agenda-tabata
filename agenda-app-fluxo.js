function obterSlotsHorarioAgenda() {
  const slots = [];
  for (let m = 8 * 60; m <= 18 * 60; m += 30) {
    slots.push(minParaHhmm(m));
  }
  return slots;
}

function normalizarSlotHorario08a18(txt) {
  const min = hhmmParaMin(txt);
  if (min === null) return "08:00";
  const clamped = Math.max(8 * 60, Math.min(18 * 60, min));
  const arredondado = Math.round((clamped - 8 * 60) / 30) * 30 + 8 * 60;
  return minParaHhmm(Math.max(8 * 60, Math.min(18 * 60, arredondado)));
}

function garantirSelectSlotsHorario08a18(valorPreferido = "08:00") {
  const inputIni = document.getElementById("agHoraIni");
  if (!inputIni) return null;

  let selIni = document.getElementById("agHoraIniSlot");
  const slots = obterSlotsHorarioAgenda();

  if (!selIni) {
    selIni = document.createElement("select");
    selIni.id = "agHoraIniSlot";
    selIni.innerHTML = slots.map(h => `<option value="${h}">${h}</option>`).join("");
    selIni.addEventListener("change", () => {
      inputIni.value = selIni.value;
      terminoEditadoManual = false;
      aoMudarSelecaoAgendamento();
    });
    inputIni.insertAdjacentElement("afterend", selIni);
    inputIni.style.display = "none";
  }

  const slotVal = normalizarSlotHorario08a18(valorPreferido || inputIni.value || "08:00");
  selIni.value = slotVal;
  inputIni.value = slotVal;
  return selIni;
}

function obterInicioMinimoDiaPorMadrugada(dataIso) {
  const prevDate = new Date(`${dataIso}T12:00:00`);
  if (isNaN(prevDate.getTime())) return 8 * 60;
  prevDate.setDate(prevDate.getDate() - 1);
  const dataAnteriorIso = isoData(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate());

  let minLiberado = 8 * 60;
  (Array.isArray(est.registros) ? est.registros : []).forEach(r => {
    if (!r || r.concluido || r.data !== dataAnteriorIso) return;
    const fimMin = hhmmParaMin(r.horaTermino);
    if (fimMin === null) return;
    if (fimMin >= 120 && fimMin <= 240) {
      const liberacaoMadrugada = fimMin + 6 * 60;
      if (liberacaoMadrugada > minLiberado) {
        minLiberado = liberacaoMadrugada;
      }
    }
  });

  return Math.max(8 * 60, Math.min(10 * 60, minLiberado));
}

function consolidarConsumoMateriais(mats) {
  const mapa = new Map();
  const lista = [];
  if (mats?.materialBase && mats.materialBase.nome && mats.materialBase.quantidade > 0) {
    lista.push({ ...mats.materialBase });
  }
  if (Array.isArray(mats?.adicionais)) {
    mats.adicionais.forEach(a => {
      if (a && a.nome && a.quantidade > 0) lista.push({ ...a });
    });
  }
  lista.forEach(m => {
    const k = normTxt(m.nome);
    const ant = mapa.get(k);
    if (!ant) {
      mapa.set(k, {
        nome: m.nome,
        categoriaMaterial: m.categoriaMaterial || "Jumbo",
        quantidade: Number(m.quantidade) || 0,
        precoUnitario: Number(m.precoUnitario) || 0
      });
    } else {
      ant.quantidade += Number(m.quantidade) || 0;
      if (!ant.precoUnitario && m.precoUnitario) ant.precoUnitario = Number(m.precoUnitario) || 0;
    }
  });
  return Array.from(mapa.values());
}

function obterConsumosPlanejadosRegistro(item) {
  if (!item) return [];
  if (Array.isArray(item.materiaisBaixados) && item.materiaisBaixados.length) {
    return item.materiaisBaixados;
  }
  return consolidarConsumoMateriais({
    materialBase: item.materialBaseSelecionado || null,
    adicionais: Array.isArray(item.materiaisAdicionais) ? item.materiaisAdicionais : []
  });
}

function aplicarAjusteEstoque(consumosNovos, consumosAnteriores = []) {
  const deltaPorNome = new Map();
  const metaPorNome = new Map();

  (Array.isArray(consumosAnteriores) ? consumosAnteriores : []).forEach(ant => {
    if (!ant || !ant.nome) return;
    const k = normTxt(ant.nome);
    deltaPorNome.set(k, (deltaPorNome.get(k) || 0) - (Number(ant.quantidade) || 0));
    if (!metaPorNome.has(k)) {
      metaPorNome.set(k, {
        nomeOriginal: ant.nome,
        categoriaMaterial: ant.categoriaMaterial || "Jumbo",
        precoUnitario: Number(ant.precoUnitario) || 0
      });
    }
  });

  (Array.isArray(consumosNovos) ? consumosNovos : []).forEach(nov => {
    if (!nov || !nov.nome) return;
    const k = normTxt(nov.nome);
    deltaPorNome.set(k, (deltaPorNome.get(k) || 0) + (Number(nov.quantidade) || 0));
    metaPorNome.set(k, {
      nomeOriginal: nov.nome,
      categoriaMaterial: nov.categoriaMaterial || "Jumbo",
      precoUnitario: Number(nov.precoUnitario) || 0
    });
  });

  const avisosNegativos = [];

  deltaPorNome.forEach((delta, k) => {
    if (delta === 0) return;
    const idxEst = est.estoque.findIndex(it => normTxt(it.nome) === k);
    if (idxEst >= 0) {
      const atual = parseInt(lerNumero(est.estoque[idxEst].quantidade ?? 0, 0), 10) || 0;
      const novoSaldo = atual - delta;
      est.estoque[idxEst].quantidade = novoSaldo;
      if (novoSaldo < 0) {
        avisosNegativos.push(`${est.estoque[idxEst].nome}: saldo agora em ${novoSaldo} pct (lembrar de repor no estoque)`);
      }
    } else if (delta > 0) {
      const meta = metaPorNome.get(k) || { nomeOriginal: k, categoriaMaterial: "Jumbo", precoUnitario: 0 };
      const itemNovo = normalizarEstoqueRemoto({
        nome: meta.nomeOriginal,
        categoriaMaterial: meta.categoriaMaterial,
        quantidade: -delta,
        precoUnitario: meta.precoUnitario
      });
      if (itemNovo) {
        est.estoque.push(itemNovo);
        avisosNegativos.push(`${itemNovo.nome}: criado com saldo ${itemNovo.quantidade} pct para reposição`);
      }
    }
  });

  return { ok: true, avisosNegativos };
}

function montarTextoCabeloResumo(mats) {
  const partes = [];
  if (mats.materialBase && mats.materialBase.nome) {
    partes.push(`Incluso (${mats.materialBase.categoriaMaterial}): ${mats.materialBase.nome} (${mats.materialBase.quantidade} pct)`);
  }
  if (mats.adicionais && mats.adicionais.length) {
    const extrasTxt = mats.adicionais.map(a => `${a.nome} (${a.quantidade} pct)`).join(", ");
    partes.push(`Adicional: ${extrasTxt}`);
  }
  return partes.join(" | ");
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

  const info = calcularResumoAgendamentoAtual(null, true);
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

  const info = calcularResumoAgendamentoAtual(null, true);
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
  const info = calcularResumoAgendamentoAtual(null, true);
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
  aoMudarSelecaoAgendamento(true);
}

function aoMudarSelecaoAgendamento(manterBaseAtual = false) {
  const info = calcularResumoAgendamentoAtual(null, manterBaseAtual);
  const chk = garantirControlePagoIntegralmente();
  const selSlot = garantirSelectSlotsHorario08a18(document.getElementById("agHoraIni").value);
  const ini = hhmmParaMin(selSlot ? selSlot.value : document.getElementById("agHoraIni").value);

  if (!terminoEditadoManual && ini !== null) {
    const fimBruto = ini + info.dur;
    const limiteMadrugada = 28 * 60;
    const fimAjustado = Math.min(fimBruto, limiteMadrugada);
    document.getElementById("agHoraFim").value = minParaHhmm(fimAjustado);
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
  const info = calcularResumoAgendamentoAtual(null, true);
  if (idxEdicaoAg >= 0 && valorPagoMinimoEdicao > info.sinal50) {
    alert(`Não é permitido diminuir o valor já pago (R$ ${formatarMoedaBr(valorPagoMinimoEdicao)}). Você pode apenas somar mais valor.`);
    return;
  }
  const chk = garantirControlePagoIntegralmente();
  if (chk) chk.checked = false;
  sinalEditadoManual = false;
  document.getElementById("agSinalPago").value = formatarMoedaBr(info.sinal50);
  aoMudarSelecaoAgendamento(true);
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

function limparCamposAvulsosBase() {
  const selModo = document.getElementById("agBaseModo");
  const boxCascata = document.getElementById("agBaseCascataBox");
  const hidIdx = document.getElementById("agBaseItemIdx");
  const avisoPend = document.getElementById("agAvisoInclusoPendente");
  if (selModo) selModo.value = "nenhum";
  if (hidIdx) hidIdx.value = "-1";
  if (boxCascata) {
    boxCascata.classList.add("oculto");
    boxCascata.style.display = "none";
  }
  if (avisoPend) {
    avisoPend.classList.add("oculto");
    avisoPend.style.display = "none";
  }
}

function abrirFormNovoAg() {
  garantirBlocosMateriaisAgendamento();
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
    if (typeof renderTudo === "function") renderTudo();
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
  const listaExtras = document.getElementById("agListaExtrasContainer");
  if (listaExtras) listaExtras.innerHTML = "";
  limparCamposAvulsosBase();
  const inpBaseQtd = document.getElementById("agBaseQtd");
  if (inpBaseQtd) inpBaseQtd.value = "1";

  const minInicioDia = obterInicioMinimoDiaPorMadrugada(dataIso);
  const horaPadrao = normalizarSlotHorario08a18(minParaHhmm(minInicioDia));
  garantirSelectSlotsHorario08a18(horaPadrao);
  document.getElementById("agHoraIni").value = horaPadrao;
  document.getElementById("agTamanho").value = "Medio";
  document.getElementById("agDif").value = "Medio";
  document.getElementById("agObsItem").value = "";
  aoMudarSelecaoAgendamento(false);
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
  const listaExtras = document.getElementById("agListaExtrasContainer");
  if (listaExtras) listaExtras.innerHTML = "";
  limparCamposAvulsosBase();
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
}

function confirmarAgendamento() {
  const selSlot = garantirSelectSlotsHorario08a18(document.getElementById("agHoraIni").value);
  const hIniStr = selSlot ? selSlot.value : normalizarSlotHorario08a18(document.getElementById("agHoraIni").value);
  const ini = hhmmParaMin(hIniStr);
  if (ini === null || ini < 8 * 60 || ini > 18 * 60) {
    alert("Horário inicial permitido das 08:00 às 18:00 (de 30 em 30 min).");
    return;
  }

  const info = calcularResumoAgendamentoAtual(null, true);
  const chk = garantirControlePagoIntegralmente();
  let pagoIntegral = Boolean(chk && chk.checked);

  let dur = info.dur;
  const fimInformado = hhmmParaMin(document.getElementById("agHoraFim").value);
  let fimMinAbs = ini + dur;
  if (fimInformado !== null) {
    fimMinAbs = fimInformado < ini ? fimInformado + 1440 : fimInformado;
    dur = calcularDuracaoComVirada(ini, fimInformado, info.dur);
  }

  const limiteMadrugadaMin = 28 * 60;
  if (fimMinAbs > limiteMadrugadaMin) {
    alert("O término não pode ultrapassar 04:00 da madrugada.");
    return;
  }

  const anteriorEdit = (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) ? est.registros[idxEdicaoAg] : null;
  const dataAg = anteriorEdit?.data || isoData(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const minInicioPermitido = obterInicioMinimoDiaPorMadrugada(dataAg);
  if (ini < minInicioPermitido) {
    alert(`Por descanso da madrugada anterior, o primeiro horário disponível neste dia é ${minParaHhmm(minInicioPermitido)}.`);
    return;
  }

  const horaIniFmt = minParaHhmm(ini);
  const folgaPadrao = 60;
  const novoFimComFolga = fimMinAbs + folgaPadrao;

  const conflitoHorario = est.registros.some((r, idx) => {
    if (idx === idxEdicaoAg || r.concluido || r.data !== dataAg) return false;
    const rIni = hhmmParaMin(r.horaInicio);
    if (rIni === null) return false;
    const rDur = Number(r.duracaoMin) || 120;
    const rFolga = Number(r.folgaMin) || 60;
    const rFimComFolga = rIni + rDur + rFolga;
    return ini < rFimComFolga && novoFimComFolga > rIni;
  });
  if (conflitoHorario) {
    alert("Conflito de horário ou intervalo de descanso de 1h com outro agendamento deste dia.");
    return;
  }

  const consumosPlanejados = consolidarConsumoMateriais(info.mats);
  const cli = est.clientes[parseInt(document.getElementById("agCliente").value || "0", 10)];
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
  const ehUnico = Boolean(info.srv && (info.srv.tipoMedida === "variacao_unica" || info.srv.tipoMedida === "simples" || info.srv.tipoMedida === "desenhada"));
  const descTam = ehUnico
    ? (info.srv.variacao || "Único")
    : `${info.tam}${info.srv && info.srv.variacao ? ` • ${info.srv.variacao}` : ""}`;
  const cabeloResumoTxt = montarTextoCabeloResumo(info.mats);

  const reg = {
    data: dataAg,
    horaInicio: horaIniFmt,
    horaTermino: minParaHhmm(fimMinAbs),
    duracaoMin: dur,
    folgaMin: folgaPadrao,
    bloqueioDia: false,
    concluido: false,
    estoqueBaixadoNaConclusao: false,
    servico: `${info.srv ? info.srv.nome : (anteriorEdit?.servico || "Trança")} (${descTam})`,
    cliente: cli ? cli.nome : "Cliente",
    cabeloInfo: cabeloResumoTxt,
    materialBaseSelecionado: info.mats.materialBase,
    materiaisAdicionais: info.mats.adicionais,
    valorAdicionalMaterial: info.precoJumbo,
    materiaisBaixados: consumosPlanejados,
    observacaoItem: obsItemVal,
    dificuldadeCabelo: info.dif,
    valorTotal: valorTotalFinal,
    valorSinalPago: pagoFinal,
    sinalPago: pagoFinal > 0,
    pagoIntegralmente: pagoIntegral,
    origem: anteriorEdit?.origem || "AGENDA_WEB"
  };

  if (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) {
    est.registros[idxEdicaoAg] = { ...est.registros[idxEdicaoAg], ...reg };
  } else {
    est.registros.push(reg);
  }

  fecharFormAg();
  if (typeof renderTudo === "function") renderTudo();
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
  garantirBlocosMateriaisAgendamento();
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

  sincronizarControlesPorServico(srv, tam, r.servico || "", r.cabeloInfo || "", true);
  document.getElementById("agTamanho").value = tam;
  garantirSelectSlotsHorario08a18(r.horaInicio);
  document.getElementById("agHoraIni").value = r.horaInicio;
  document.getElementById("agHoraFim").value = r.horaTermino || "";
  document.getElementById("agDif").value = r.dificuldadeCabelo || "Medio";
  document.getElementById("agObsItem").value = r.observacaoItem || "";

  const regras = obterRegrasMaterialServico(srv, r.servico || "", r.cabeloInfo || "");
  const listaExtrasEl = document.getElementById("agListaExtrasContainer");
  if (listaExtrasEl) listaExtrasEl.innerHTML = "";
  limparCamposAvulsosBase();

  const baseSel = r.materialBaseSelecionado;
  popularOpcoesMaterialBaseSelect(
    regras,
    baseSel?.nome || "",
    baseSel?.categoriaMaterial || (regras.baseTipo === "fibra" ? "Fibra" : "Jumbo"),
    regras.temInclusoPorServico
  );
  const inpBaseQtd = document.getElementById("agBaseQtd");
  if (inpBaseQtd) inpBaseQtd.value = String(Math.max(1, parseInt(baseSel?.quantidade || 1, 10) || 1));

  if (Array.isArray(r.materiaisAdicionais) && r.materiaisAdicionais.length) {
    r.materiaisAdicionais.forEach(ad => {
      adicionarLinhaMaterialExtra(ad.nome, ad.quantidade, ad.categoriaMaterial || "Jumbo");
    });
  }

  const chk = garantirControlePagoIntegralmente();
  const inputExtra = document.getElementById("agValorExtraPago");
  if (inputExtra) inputExtra.value = "";

  const infoCalc = calcularResumoAgendamentoAtual(tam, true);
  const totalReg = infoCalc.valorTotal > 0 ? infoCalc.valorTotal : (Number(r.valorTotal) || 0);
  const sinalReg = Number(r.valorSinalPago) || (r.sinalPago ? Math.round(totalReg * 0.5 * 100) / 100 : 0);
  const estaPagoIntegral = Boolean(r.pagoIntegralmente || (totalReg > 0 && sinalReg >= totalReg));
  valorPagoMinimoEdicao = estaPagoIntegral ? totalReg : sinalReg;

  if (chk) chk.checked = estaPagoIntegral;

  const valorCampo = estaPagoIntegral ? totalReg : sinalReg;
  document.getElementById("agSinalPago").value = formatarMoedaBr(valorCampo);

  const posCli = est.clientes.findIndex(c => normTxt(c.nome) === normTxt(r.cliente));
  if (posCli >= 0) document.getElementById("agCliente").value = String(posCli);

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
  if (!item) return { ok: true, avisosNegativos: [] };
  if (!Array.isArray(est.feitosHistorico)) est.feitosHistorico = [];

  const chaveItem = typeof gerarChaveUnicaFeito === "function"
    ? gerarChaveUnicaFeito(item)
    : `${item.data}::${item.horaInicio}::${normTxt(item.cliente)}::${normTxt(item.servico)}`;

  const jaExiste = est.feitosHistorico.some(f =>
    (chaveItem && typeof gerarChaveUnicaFeito === "function" && gerarChaveUnicaFeito(f) === chaveItem) ||
    (item.paymentId && f.paymentId && item.paymentId === f.paymentId) ||
    (f.data === item.data && f.horaInicio === item.horaInicio && normTxt(f.cliente) === normTxt(item.cliente) && f.servico === item.servico)
  );

  let avisosNegativos = [];
  if (!item.estoqueBaixadoNaConclusao) {
    const consumosConclusao = obterConsumosPlanejadosRegistro(item);
    const resEst = aplicarAjusteEstoque(consumosConclusao, []);
    avisosNegativos = resEst?.avisosNegativos || [];
    item.estoqueBaixadoNaConclusao = true;
  }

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
      estoqueBaixadoNaConclusao: true,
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

  return { ok: true, avisosNegativos };
}

function concluirAgendamentosDiasPassados() {
  if (!Array.isArray(est.registros) || !est.registros.length) return false;
  const hojeIso = obterHojeIsoLocal();
  const removidos = [];
  const restantes = [];
  const todosAvisos = [];

  est.registros.forEach(item => {
    if (!item) return;
    if (item.data && item.data < hojeIso) {
      const resMov = moverRegistroParaFeitos(item, "concluído ao virar o dia");
      if (resMov?.avisosNegativos?.length) {
        todosAvisos.push(...resMov.avisosNegativos);
      }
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
  if (todosAvisos.length) {
    setTimeout(() => {
      alert(`Agendamentos do dia anterior concluídos! Aviso de estoque:\n- ${todosAvisos.join("\n- ")}`);
    }, 100);
  }
  return true;
}

async function concluirAg(idx) {
  const item = est.registros[idx];
  if (!item) return;
  const resMov = moverRegistroParaFeitos(item);
  est.registros.splice(idx, 1);
  if (typeof renderTudo === "function") renderTudo();
  try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
  persistirTudo();
  await removerAgendamentoNoSupabase(item);

  if (resMov?.avisosNegativos && resMov.avisosNegativos.length) {
    alert(`Atendimento concluído e baixa no estoque aplicada! Aviso:\n- ${resMov.avisosNegativos.join("\n- ")}`);
  }
}

function excluirHistoricoFeito(idx) {
  if (!Array.isArray(est.feitosHistorico) || !est.feitosHistorico[idx]) return;
  const removido = est.feitosHistorico[idx];
  est.feitosHistorico.splice(idx, 1);
  if (typeof renderTudo === "function") renderTudo();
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
  if (typeof renderTudo === "function") renderTudo();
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
  if (!confirm("Remover este agendamento?")) return;
  const removido = est.registros[idx];
  if (removido?.estoqueBaixadoNaConclusao) {
    const consumos = obterConsumosPlanejadosRegistro(removido);
    if (consumos.length) {
      aplicarAjusteEstoque([], consumos);
    }
  }
  est.registros.splice(idx, 1);
  if (typeof renderTudo === "function") renderTudo();
  try {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est));
  } catch {}
  persistirTudo();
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
  if (typeof renderTudo === "function") renderTudo();
  persistirTudo();
}

function salvarObsDia() {
  const dIso = isoData(est.anoAtual, est.mesSelecionado, est.diaSelecionado);
  const atual = est.diasInfo[dIso] || { fechado: false, obs: "" };
  est.diasInfo[dIso] = { ...atual, obs: document.getElementById("agObs").value };
  persistirTudo();
  alert("Observação geral do dia salva!");
}
