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
  if (typeof renderTudo === "function") renderTudo();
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

function obterRegrasMaterialServico(srv) {
  if (!srv) {
    return { baseTipo: "nenhum", baseModelo: "", adicionalTipo: "ambos" };
  }
  const baseTipo = typeof normalizarMaterialBaseTipo === "function"
    ? normalizarMaterialBaseTipo(srv.materialBaseTipo ?? srv.material_base_tipo, srv.variacao, srv.nome)
    : (servicoExigeJumbo(srv) ? "jumbo" : "nenhum");
  const baseModelo = String(srv.materialBaseModelo ?? srv.material_base_modelo ?? "").trim();
  const adicionalTipo = typeof normalizarAceitaAdicionalTipo === "function"
    ? normalizarAceitaAdicionalTipo(srv.aceitaAdicionalTipo ?? srv.aceita_adicional_tipo, baseTipo, srv.variacao, srv.nome)
    : "ambos";
  return { baseTipo, baseModelo, adicionalTipo };
}

function garantirControlesMateriaisServico() {
  const inputVar = document.getElementById("srvVariacao");
  if (!inputVar) return;
  if (!document.getElementById("srvMaterialBaseTipo")) {
    const wrap = document.createElement("div");
    wrap.id = "srvRegrasMaterialBox";
    wrap.style.display = "grid";
    wrap.style.gridTemplateColumns = "repeat(auto-fit, minmax(170px, 1fr))";
    wrap.style.gap = "8px";
    wrap.style.marginTop = "8px";

    wrap.innerHTML = `
      <div>
        <label style="display:block;font-size:0.82em;margin-bottom:3px;">Material Base (Incluso no valor)</label>
        <select id="srvMaterialBaseTipo">
          <option value="nenhum">Nenhum (Sem material incluso)</option>
          <option value="jumbo">Jumbo (Incluso no valor)</option>
          <option value="fibra">Fibra (Inclusa no valor)</option>
        </select>
      </div>
      <div>
        <label style="display:block;font-size:0.82em;margin-bottom:3px;">Modelo da Fibra/Jumbo (opcional)</label>
        <input type="text" id="srvMaterialBaseModelo" placeholder="Ex: Ondulada, French Curl (cor livre)">
      </div>
      <div>
        <label style="display:block;font-size:0.82em;margin-bottom:3px;">Adicional no Agendamento</label>
        <select id="srvAceitaAdicionalTipo">
          <option value="ambos">Aceita Jumbo ou Fibra adicional</option>
          <option value="jumbo">Aceita Jumbo adicional</option>
          <option value="fibra">Aceita Fibra adicional</option>
          <option value="nenhum">Não aceita adicional</option>
        </select>
      </div>
    `;
    inputVar.insertAdjacentElement("afterend", wrap);
  }
}

function garantirControlesEstoqueDetalhado() {
  const inputTipo = document.getElementById("estTipo");
  if (!inputTipo) return;
  if (!document.getElementById("estCategoriaMat")) {
    const selCat = document.createElement("select");
    selCat.id = "estCategoriaMat";
    selCat.style.marginBottom = "6px";
    selCat.innerHTML = `
      <option value="Jumbo">Categoria: Jumbo</option>
      <option value="Fibra">Categoria: Fibra</option>
    `;
    inputTipo.insertAdjacentElement("beforebegin", selCat);
    inputTipo.placeholder = "Tipo / Modelo (ex: Jumbo Tradicional, Super X, Fibra Ondulada)";
  }
  const inputCor = document.getElementById("estCor");
  if (inputCor && !inputCor.placeholder.includes("Cor")) {
    inputCor.placeholder = "Cor (ex: Preto #1, Castanho #4, Verde)";
  }
  const inputTam = document.getElementById("estTam");
  if (inputTam && !inputTam.placeholder.includes("Tamanho")) {
    inputTam.placeholder = "Tamanho / Gramatura (ex: 60cm, 400g)";
  }
}

function atualizarVisibilidadeCamposBaseAvulso() {
  const selBase = document.getElementById("agBaseItemIdx");
  const boxAvulso = document.getElementById("agBaseAvulsoBox");
  if (!selBase || !boxAvulso) return;
  if (selBase.value === "novo") {
    boxAvulso.classList.remove("oculto");
    boxAvulso.style.display = "grid";
  } else {
    boxAvulso.classList.add("oculto");
    boxAvulso.style.display = "none";
  }
}

function garantirBlocosMateriaisAgendamento() {
  const selCab = document.getElementById("agCabelo");
  const selQtd = document.getElementById("agQtdPct");
  const baseBoxExistente = document.getElementById("agBlocoMaterialBase");

  if (baseBoxExistente && !document.getElementById("agBaseAvulsoBox")) {
    const avulsoDiv = document.createElement("div");
    avulsoDiv.id = "agBaseAvulsoBox";
    avulsoDiv.className = "oculto";
    avulsoDiv.style.display = "none";
    avulsoDiv.style.gridTemplateColumns = "repeat(auto-fit, minmax(140px, 1fr))";
    avulsoDiv.style.gap = "6px";
    avulsoDiv.style.marginTop = "8px";
    avulsoDiv.innerHTML = `
      <select id="agBaseAvulsoCat" onchange="aoMudarSelecaoAgendamento()">
        <option value="Jumbo">Jumbo</option>
        <option value="Fibra">Fibra</option>
      </select>
      <input type="text" id="agBaseAvulsoNome" placeholder="Modelo / Cor / Tam (ex: Fibra Ondulada Amarela)" oninput="aoMudarSelecaoAgendamento()">
    `;
    baseBoxExistente.appendChild(avulsoDiv);
  }

  if (!selCab || !selQtd) return;

  if (!document.getElementById("agBlocoMaterialBase")) {
    const paiCab = selCab.closest(".campo, .form-grupo, div") || selCab.parentElement;
    const baseBox = document.createElement("div");
    baseBox.id = "agBlocoMaterialBase";
    baseBox.style.marginTop = "10px";
    baseBox.style.padding = "10px";
    baseBox.style.borderRadius = "8px";
    baseBox.style.border = "1px solid rgba(212, 175, 55, 0.35)";
    baseBox.style.background = "rgba(212, 175, 55, 0.05)";
    baseBox.innerHTML = `
      <div style="font-weight:700;font-size:0.88em;color:var(--ouro-brilho, #d4af37);margin-bottom:6px;">
        Material Base do Cabelo (Incluso no valor • Baixa ao concluir)
      </div>
      <div id="agInfoModeloBase" style="font-size:0.8em;opacity:0.88;margin-bottom:6px;"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <select id="agBaseItemIdx" style="flex:2 1 180px;">
          <option value="-1">Sem material base incluso</option>
          <option value="novo">+ Digitar / Incluir Jumbo ou Fibra na hora</option>
        </select>
        <input type="number" id="agBaseQtd" min="1" value="1" style="width:82px;" onchange="aoMudarSelecaoAgendamento()" oninput="aoMudarSelecaoAgendamento()">
        <span style="font-size:0.82em;">pct (incluso)</span>
      </div>
      <div id="agBaseAvulsoBox" class="oculto" style="display:none;grid-template-columns:repeat(auto-fit, minmax(140px, 1fr));gap:6px;margin-top:8px;">
        <select id="agBaseAvulsoCat" onchange="aoMudarSelecaoAgendamento()">
          <option value="Jumbo">Jumbo</option>
          <option value="Fibra">Fibra</option>
        </select>
        <input type="text" id="agBaseAvulsoNome" placeholder="Modelo / Cor / Tam (ex: Fibra Ondulada Amarela)" oninput="aoMudarSelecaoAgendamento()">
      </div>
    `;

    const addBox = document.createElement("div");
    addBox.id = "agBlocoMaterialAdicional";
    addBox.style.marginTop = "10px";
    addBox.style.padding = "10px";
    addBox.style.borderRadius = "8px";
    addBox.style.border = "1px solid rgba(255,255,255,0.14)";
    addBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
        <div style="font-weight:700;font-size:0.88em;">Adicional de Jumbo / Fibra (Pago à parte • Baixa ao concluir)</div>
        <button type="button" id="btnAddMaterialExtra" class="btn btn-sec btn-sm" onclick="adicionarLinhaMaterialExtra()">+ Adicionar Extra</button>
      </div>
      <div id="agListaExtrasContainer" style="display:flex;flex-direction:column;gap:6px;"></div>
      <div id="agAvisoAdicionalBloqueado" style="font-size:0.8em;opacity:0.75;margin-top:4px;"></div>
    `;

    const alvoInsercao = paiCab || selQtd.parentElement;
    alvoInsercao.insertAdjacentElement("afterend", baseBox);
    baseBox.insertAdjacentElement("afterend", addBox);

    if (paiCab) paiCab.style.display = "none";
    const paiQtd = selQtd.closest(".campo, .form-grupo, div");
    if (paiQtd && paiQtd !== paiCab) paiQtd.style.display = "none";
  }

  const selBase = document.getElementById("agBaseItemIdx");
  if (selBase && !selBase.dataset.listenerBound) {
    selBase.dataset.listenerBound = "1";
    selBase.addEventListener("change", () => {
      atualizarVisibilidadeCamposBaseAvulso();
      aoMudarSelecaoAgendamento();
    });
  }
}

function popularOpcoesMaterialBaseSelect(regras, itemSelecionadoNome = "", itemSelecionadoCat = "Jumbo") {
  garantirBlocosMateriaisAgendamento();
  const selBase = document.getElementById("agBaseItemIdx");
  if (!selBase) return;

  const todosItens = est.estoque
    .map((it, idx) => ({ it: normalizarEstoqueRemoto(it), idx }))
    .filter(x => x.it);

  const alvoCategoria = regras?.baseTipo === "fibra" ? "Fibra" : (regras?.baseTipo === "jumbo" ? "Jumbo" : "");
  const ordenados = alvoCategoria
    ? [
        ...todosItens.filter(x => x.it.categoriaMaterial === alvoCategoria),
        ...todosItens.filter(x => x.it.categoriaMaterial !== alvoCategoria)
      ]
    : todosItens;

  const valorAnterior = selBase.value;
  selBase.innerHTML =
    `<option value="-1">Sem material base incluso</option>` +
    `<option value="novo">+ Digitar / Incluir Jumbo ou Fibra na hora</option>` +
    ordenados.map(({ it, idx }) => {
      const catTag = it.categoriaMaterial ? `[${it.categoriaMaterial}] ` : "";
      return `<option value="${idx}">${catTag}${it.nome} (${it.quantidade} pct disp.)</option>`;
    }).join("");

  if (itemSelecionadoNome) {
    const match = ordenados.find(x =>
      normTxt(x.it.nome) === normTxt(itemSelecionadoNome) ||
      normTxt(x.it.nome).includes(normTxt(itemSelecionadoNome))
    );
    if (match) {
      selBase.value = String(match.idx);
      atualizarVisibilidadeCamposBaseAvulso();
      return;
    }
    selBase.value = "novo";
    const inpAvulsoNome = document.getElementById("agBaseAvulsoNome");
    const selAvulsoCat = document.getElementById("agBaseAvulsoCat");
    if (inpAvulsoNome) inpAvulsoNome.value = itemSelecionadoNome;
    if (selAvulsoCat) selAvulsoCat.value = itemSelecionadoCat === "Fibra" ? "Fibra" : "Jumbo";
    atualizarVisibilidadeCamposBaseAvulso();
    return;
  }

  if (valorAnterior && Array.from(selBase.options).some(o => o.value === valorAnterior)) {
    selBase.value = valorAnterior;
  } else {
    selBase.value = "-1";
  }
  atualizarVisibilidadeCamposBaseAvulso();
}

function adicionarLinhaMaterialExtra(itemNomePre = "", qtdPre = 1, catPre = "Jumbo", precoPre = 22) {
  garantirBlocosMateriaisAgendamento();
  const container = document.getElementById("agListaExtrasContainer");
  if (!container) return;

  const todosItens = est.estoque
    .map((it, idx) => ({ it: normalizarEstoqueRemoto(it), idx }))
    .filter(x => x.it);

  const linha = document.createElement("div");
  linha.className = "ag-extra-linha";
  linha.style.display = "flex";
  linha.style.gap = "6px";
  linha.style.alignItems = "center";
  linha.style.flexWrap = "wrap";
  linha.style.padding = "6px";
  linha.style.borderRadius = "6px";
  linha.style.background = "rgba(255,255,255,0.03)";

  const sel = document.createElement("select");
  sel.className = "ag-extra-item";
  sel.style.flex = "2 1 170px";
  sel.innerHTML =
    `<option value="-1">Escolha o adicional...</option>` +
    `<option value="novo">+ Digitar / Incluir Jumbo ou Fibra na hora</option>` +
    todosItens.map(({ it, idx }) =>
      `<option value="${idx}">[${it.categoriaMaterial}] ${it.nome} (+R$ ${formatarMoedaBr(it.precoUnitario)} • ${it.quantidade} disp.)</option>`
    ).join("");

  const inpQtd = document.createElement("input");
  inpQtd.type = "number";
  inpQtd.className = "ag-extra-qtd";
  inpQtd.min = "1";
  inpQtd.value = String(Math.max(1, parseInt(qtdPre || 1, 10)));
  inpQtd.style.width = "74px";

  const btnRem = document.createElement("button");
  btnRem.type = "button";
  btnRem.className = "btn btn-del btn-sm";
  btnRem.textContent = "X";
  btnRem.onclick = () => {
    linha.remove();
    aoMudarSelecaoAgendamento();
  };

  const avulsoWrap = document.createElement("div");
  avulsoWrap.className = "ag-extra-avulso-box oculto";
  avulsoWrap.style.display = "none";
  avulsoWrap.style.gap = "6px";
  avulsoWrap.style.flexWrap = "wrap";
  avulsoWrap.style.width = "100%";
  avulsoWrap.style.marginTop = "4px";

  const selCatAv = document.createElement("select");
  selCatAv.className = "ag-extra-avulso-cat";
  selCatAv.style.flex = "1 1 110px";
  selCatAv.innerHTML = `
    <option value="Jumbo">Jumbo</option>
    <option value="Fibra">Fibra</option>
  `;
  selCatAv.value = catPre === "Fibra" ? "Fibra" : "Jumbo";

  const inpNomeAv = document.createElement("input");
  inpNomeAv.type = "text";
  inpNomeAv.className = "ag-extra-avulso-nome";
  inpNomeAv.placeholder = "Modelo / Cor / Tam (ex: Fibra Ondulada Amarela)";
  inpNomeAv.style.flex = "2 1 160px";

  const inpPrecoAv = document.createElement("input");
  inpPrecoAv.type = "text";
  inpPrecoAv.inputMode = "decimal";
  inpPrecoAv.className = "ag-extra-avulso-preco";
  inpPrecoAv.placeholder = "Unit. R$ (ex: 22)";
  inpPrecoAv.value = formatarMoedaBr(precoPre ?? 22);
  inpPrecoAv.style.width = "105px";

  avulsoWrap.appendChild(selCatAv);
  avulsoWrap.appendChild(inpNomeAv);
  avulsoWrap.appendChild(inpPrecoAv);

  const atualizarAvulsoLinha = () => {
    if (sel.value === "novo") {
      avulsoWrap.classList.remove("oculto");
      avulsoWrap.style.display = "flex";
    } else {
      avulsoWrap.classList.add("oculto");
      avulsoWrap.style.display = "none";
    }
  };

  if (itemNomePre) {
    const achado = todosItens.find(x =>
      normTxt(x.it.nome) === normTxt(itemNomePre) ||
      normTxt(x.it.nome).includes(normTxt(itemNomePre))
    );
    if (achado) {
      sel.value = String(achado.idx);
    } else {
      sel.value = "novo";
      inpNomeAv.value = itemNomePre;
      selCatAv.value = catPre === "Fibra" ? "Fibra" : "Jumbo";
      inpPrecoAv.value = formatarMoedaBr(precoPre ?? 0);
    }
  }
  atualizarAvulsoLinha();

  sel.addEventListener("change", () => {
    atualizarAvulsoLinha();
    aoMudarSelecaoAgendamento();
  });
  inpQtd.addEventListener("input", () => aoMudarSelecaoAgendamento());
  inpQtd.addEventListener("change", () => aoMudarSelecaoAgendamento());
  selCatAv.addEventListener("change", () => aoMudarSelecaoAgendamento());
  inpNomeAv.addEventListener("input", () => aoMudarSelecaoAgendamento());
  inpPrecoAv.addEventListener("input", () => {
    formatarEntradaValorInteligente(inpPrecoAv);
    aoMudarSelecaoAgendamento();
  });

  linha.appendChild(sel);
  linha.appendChild(inpQtd);
  linha.appendChild(btnRem);
  linha.appendChild(avulsoWrap);
  container.appendChild(linha);
  aoMudarSelecaoAgendamento();
}

function obterServicoSelecionadoAtual() {
  const idxReal = parseInt(document.getElementById("agTranca")?.value || "-1", 10);
  return (idxReal >= 0 && est.servicos[idxReal]) ? est.servicos[idxReal] : null;
}

function lerMateriaisSelecionadosNoFormulario(regras) {
  garantirBlocosMateriaisAgendamento();
  const baseBox = document.getElementById("agBlocoMaterialBase");
  const selBase = document.getElementById("agBaseItemIdx");
  const inpBaseQtd = document.getElementById("agBaseQtd");

  let materialBase = null;
  if (baseBox && !baseBox.classList.contains("oculto") && selBase) {
    const valB = selBase.value;
    const qtdB = Math.max(1, parseInt(inpBaseQtd?.value || "1", 10) || 1);

    if (valB === "novo") {
      const catAv = document.getElementById("agBaseAvulsoCat")?.value || (regras?.baseTipo === "fibra" ? "Fibra" : "Jumbo");
      const nomeAv = (document.getElementById("agBaseAvulsoNome")?.value || "").trim();
      if (nomeAv) {
        materialBase = {
          nome: nomeAv,
          categoriaMaterial: catAv,
          quantidade: qtdB,
          precoUnitario: 0
        };
      }
    } else {
      const idxB = parseInt(valB || "-1", 10);
      const itB = idxB >= 0 ? normalizarEstoqueRemoto(est.estoque[idxB]) : null;
      if (itB) {
        materialBase = {
          nome: itB.nome,
          categoriaMaterial: itB.categoriaMaterial,
          quantidade: qtdB,
          precoUnitario: 0
        };
      }
    }
  }

  const adicionais = [];
  let precoAdicionalTotal = 0;
  document.querySelectorAll("#agListaExtrasContainer .ag-extra-linha").forEach(linha => {
    const selE = linha.querySelector(".ag-extra-item");
    const inpE = linha.querySelector(".ag-extra-qtd");
    const valE = selE?.value || "-1";
    const qtdE = Math.max(1, parseInt(inpE?.value || "1", 10) || 1);

    if (valE === "novo") {
      const catAv = linha.querySelector(".ag-extra-avulso-cat")?.value || "Jumbo";
      const nomeAv = (linha.querySelector(".ag-extra-avulso-nome")?.value || "").trim();
      const inpPrecoAv = linha.querySelector(".ag-extra-avulso-preco");
      const unitAv = inpPrecoAv ? (lerValorInteligenteReais(inpPrecoAv) || 0) : 0;
      if (nomeAv) {
        precoAdicionalTotal += unitAv * qtdE;
        adicionais.push({
          nome: nomeAv,
          categoriaMaterial: catAv,
          quantidade: qtdE,
          precoUnitario: unitAv
        });
      }
    } else {
      const idxE = parseInt(valE, 10);
      const itE = idxE >= 0 ? normalizarEstoqueRemoto(est.estoque[idxE]) : null;
      if (itE) {
        const unit = Number(itE.precoUnitario) || 0;
        precoAdicionalTotal += unit * qtdE;
        adicionais.push({
          nome: itE.nome,
          categoriaMaterial: itE.categoriaMaterial,
          quantidade: qtdE,
          precoUnitario: unit
        });
      }
    }
  });

  return {
    materialBase,
    adicionais,
    precoAdicionalTotal: Math.round(precoAdicionalTotal * 100) / 100
  };
}

function sincronizarControlesPorServico(srv, tamPreferido = null) {
  garantirBlocosMateriaisAgendamento();
  const selTam = document.getElementById("agTamanho");
  const avisoEl = document.getElementById("avisoServicoAg");
  const baseBox = document.getElementById("agBlocoMaterialBase");
  const addBox = document.getElementById("agBlocoMaterialAdicional");
  const btnAddExtra = document.getElementById("btnAddMaterialExtra");
  const avisoAddEl = document.getElementById("agAvisoAdicionalBloqueado");
  const infoBaseEl = document.getElementById("agInfoModeloBase");

  if (!srv) {
    if (avisoEl) avisoEl.classList.add("oculto");
    if (baseBox) baseBox.classList.remove("oculto");
    if (addBox) addBox.classList.remove("oculto");
    if (btnAddExtra) btnAddExtra.disabled = false;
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

  const regras = obterRegrasMaterialServico(srv);

  if (baseBox) {
    baseBox.classList.remove("oculto");
    popularOpcoesMaterialBaseSelect(regras);
    if (infoBaseEl) {
      if (regras.baseTipo === "nenhum") {
        infoBaseEl.textContent = "Ficha marcada sem material incluso • Você pode incluir Jumbo/Fibra na hora (baixa só ao concluir).";
      } else {
        const tipoLbl = regras.baseTipo === "fibra" ? "Fibra inclusa" : "Jumbo incluso";
        const modeloLbl = regras.baseModelo
          ? ` • Modelo sugerido: ${regras.baseModelo} (baixa só ao concluir)`
          : " • Baixa automática só ao concluir";
        infoBaseEl.textContent = `${tipoLbl}${modeloLbl}`;
      }
    }
  }

  if (addBox) {
    addBox.classList.remove("oculto");
    if (btnAddExtra) btnAddExtra.disabled = false;
    if (avisoAddEl) {
      const hintFicha = regras.adicionalTipo === "nenhum"
        ? "Ficha marcada sem adicional padrão (liberado manualmente; baixa só ao concluir)."
        : `Sugestão da ficha: ${regras.adicionalTipo === "ambos" ? "Jumbo ou Fibra" : (regras.adicionalTipo === "fibra" ? "Fibra" : "Jumbo")} (baixa só ao concluir).`;
      avisoAddEl.textContent = hintFicha;
    }
  }

  const partesAviso = [];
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
  const srv = obterServicoSelecionadoAtual();
  sincronizarControlesPorServico(srv, tamPreferido);

  const regras = obterRegrasMaterialServico(srv);
  const tam = srv && srv.tipoMedida === "variacao_unica" ? "Medio" : document.getElementById("agTamanho").value;
  const dif = document.getElementById("agDif").value;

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
  const mats = lerMateriaisSelecionadosNoFormulario(regras);
  const precoJumbo = mats.precoAdicionalTotal;

  const valorTotal = precoBase + adicionalDif + precoJumbo;
  const sinal50 = Math.round(valorTotal * 0.5 * 100) / 100;

  return {
    srv,
    regras,
    mats,
    tam,
    dif,
    horasSel,
    dur,
    precoBase,
    adicionalDif,
    precoJumbo,
    valorTotal,
    sinal50
  };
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
    partes.push(`Base (${mats.materialBase.categoriaMaterial}): ${mats.materialBase.nome} (${mats.materialBase.quantidade} pct)`);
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

function limparCamposAvulsosBase() {
  const inpAvulsoNome = document.getElementById("agBaseAvulsoNome");
  const selAvulsoCat = document.getElementById("agBaseAvulsoCat");
  const boxAvulso = document.getElementById("agBaseAvulsoBox");
  if (inpAvulsoNome) inpAvulsoNome.value = "";
  if (selAvulsoCat) selAvulsoCat.value = "Jumbo";
  if (boxAvulso) {
    boxAvulso.classList.add("oculto");
    boxAvulso.style.display = "none";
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
  const selBase = document.getElementById("agBaseItemIdx");
  if (selBase) selBase.value = "-1";
  const inpBaseQtd = document.getElementById("agBaseQtd");
  if (inpBaseQtd) inpBaseQtd.value = "1";
  document.getElementById("agHoraIni").value = "09:00";
  document.getElementById("agTamanho").value = "Medio";
  document.getElementById("agDif").value = "Medio";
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

  const descTam = info.srv && info.srv.tipoMedida === "variacao_unica"
    ? (info.srv.variacao || "Único")
    : `${info.tam}${info.srv && info.srv.variacao ? ` • ${info.srv.variacao}` : ""}`;

  const cabeloResumoTxt = montarTextoCabeloResumo(info.mats);

  const reg = {
    data: dataAg,
    horaInicio: horaIniFmt,
    horaTermino: minParaHhmm(fim),
    duracaoMin: dur,
    folgaMin: 60,
    bloqueioDia: false,
    concluido: false,
    estoqueBaixadoNaConclusao: false,
    servico: `${info.srv ? info.srv.nome : "Trança"} (${descTam})`,
    cliente: cli ? cli.nome : "Cliente",
    cabeloInfo: cabeloResumoTxt,
    materialBaseSelecionado: info.mats.materialBase,
    materiaisAdicionais: info.mats.adicionais,
    materiaisBaixados: consumosPlanejados,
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

  sincronizarControlesPorServico(srv, tam);
  document.getElementById("agTamanho").value = tam;
  document.getElementById("agHoraIni").value = r.horaInicio;
  document.getElementById("agHoraFim").value = r.horaTermino || "";
  document.getElementById("agDif").value = r.dificuldadeCabelo || "Medio";
  document.getElementById("agObsItem").value = r.observacaoItem || "";

  const regras = obterRegrasMaterialServico(srv);
  const listaExtrasEl = document.getElementById("agListaExtrasContainer");
  if (listaExtrasEl) listaExtrasEl.innerHTML = "";
  limparCamposAvulsosBase();

  const baseSel = r.materialBaseSelecionado;
  popularOpcoesMaterialBaseSelect(regras, baseSel?.nome || "", baseSel?.categoriaMaterial || "Jumbo");
  const inpBaseQtd = document.getElementById("agBaseQtd");
  if (inpBaseQtd) inpBaseQtd.value = String(Math.max(1, parseInt(baseSel?.quantidade || 1, 10) || 1));

  if (Array.isArray(r.materiaisAdicionais) && r.materiaisAdicionais.length) {
    r.materiaisAdicionais.forEach(ad => {
      adicionarLinhaMaterialExtra(ad.nome, ad.quantidade, ad.categoriaMaterial || "Jumbo", ad.precoUnitario ?? 0);
    });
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
