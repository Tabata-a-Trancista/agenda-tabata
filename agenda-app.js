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

function obterRegrasMaterialServico(srv, textoServicoSalvo = "", cabeloInfoSalvo = "") {
  if (!srv && !textoServicoSalvo && !cabeloInfoSalvo) {
    return { baseTipo: "nenhum", baseModelo: "", adicionalTipo: "ambos", temInclusoPorServico: false };
  }
  const baseTipoRaw = srv
    ? (typeof normalizarMaterialBaseTipo === "function"
      ? normalizarMaterialBaseTipo(srv.materialBaseTipo ?? srv.material_base_tipo, srv.variacao, srv.nome)
      : (servicoExigeJumbo(srv) ? "jumbo" : "nenhum"))
    : "nenhum";

  let baseTipo = baseTipoRaw;
  const textoCombinado = `${srv?.nome || ""} ${srv?.variacao || ""} ${textoServicoSalvo || ""} ${cabeloInfoSalvo || ""}`;
  if (baseTipo === "nenhum") {
    if (/\b(inclus[oa]\s*(de\s*)?fibra|com\s*fibra|fibra\s*inclus[oa])\b/i.test(textoCombinado)) {
      baseTipo = "fibra";
    } else if (/\b(inclus[oa]\s*(de\s*)?jumbo|com\s*jumbo|jumbo\s*inclus[oa])\b/i.test(textoCombinado)) {
      baseTipo = "jumbo";
    }
  }

  const baseModelo = String(srv?.materialBaseModelo ?? srv?.material_base_modelo ?? "").trim();
  const adicionalTipo = srv && typeof normalizarAceitaAdicionalTipo === "function"
    ? normalizarAceitaAdicionalTipo(srv.aceitaAdicionalTipo ?? srv.aceita_adicional_tipo, baseTipo, srv.variacao, srv.nome)
    : "ambos";

  return {
    baseTipo,
    baseModelo,
    adicionalTipo,
    temInclusoPorServico: baseTipo === "jumbo" || baseTipo === "fibra"
  };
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

function obterItensEstoqueNormalizados() {
  return (Array.isArray(est.estoque) ? est.estoque : [])
    .map((raw, idx) => {
      const it = normalizarEstoqueRemoto(raw);
      if (!it) return null;
      const partes = String(it.nome || "").trim().split(/\s+/).filter(Boolean);
      return {
        idx,
        it,
        categoria: it.categoriaMaterial || "Jumbo",
        modelo: (it.tipoModelo || partes[0] || it.nome || "Padrão").trim(),
        cor: (it.cor || partes[1] || "Padrão").trim(),
        tamanho: (it.tamanho || partes.slice(2).join(" ") || "Tamanho Único").trim(),
        precoUnitario: Number(it.precoUnitario) || 0,
        quantidade: Number(it.quantidade) || 0
      };
    })
    .filter(Boolean);
}

function popularSelectComFallback(selectEl, valoresCadastrados, fallbacksPadrao, valorPreferido = "") {
  if (!selectEl) return;
  const limposCad = Array.from(new Set((valoresCadastrados || []).map(v => String(v || "").trim()).filter(Boolean)));
  const opcoesFinais = limposCad.length
    ? limposCad
    : Array.from(new Set((fallbacksPadrao || []).map(v => String(v || "").trim()).filter(Boolean)));

  selectEl.innerHTML = opcoesFinais.length
    ? opcoesFinais.map(v => `<option value="${v}">${v}</option>`).join("")
    : `<option value="Padrão">Padrão</option>`;

  if (valorPreferido) {
    const matchExato = opcoesFinais.find(o => normTxt(o) === normTxt(valorPreferido));
    if (matchExato) {
      selectEl.value = matchExato;
      return;
    }
    const optExtra = document.createElement("option");
    optExtra.value = valorPreferido;
    optExtra.textContent = valorPreferido;
    selectEl.appendChild(optExtra);
    selectEl.value = valorPreferido;
  }
}

function montarNomeMaterialComposto(categoria, modelo, cor, tamanho) {
  const catTxt = String(categoria || "Jumbo").trim();
  const modTxt = String(modelo || "").trim();
  const corTxt = String(cor || "").trim();
  const tamTxt = String(tamanho || "").trim();

  const baseNome = modTxt || catTxt;
  const jaTemCat = normTxt(baseNome).startsWith(normTxt(catTxt));
  const prefixo = jaTemCat ? baseNome : `${catTxt} ${baseNome}`;
  const partes = [prefixo];
  if (corTxt && normTxt(corTxt) !== normTxt("padrão") && !normTxt(prefixo).includes(normTxt(corTxt))) {
    partes.push(corTxt);
  }
  if (tamTxt && normTxt(tamTxt) !== normTxt("tamanho único") && !normTxt(prefixo).includes(normTxt(tamTxt))) {
    partes.push(tamTxt);
  }
  return partes.join(" ").replace(/\s+/g, " ").trim();
}

function resolverItemEstoqueNaCascata(categoria, modelo, cor, tamanho) {
  const itens = obterItensEstoqueNormalizados();
  const doCat = itens.filter(x => normTxt(x.categoria) === normTxt(categoria));
  const nomeMontado = montarNomeMaterialComposto(categoria, modelo, cor, tamanho);

  const matchExatoCampos = doCat.find(x =>
    normTxt(x.modelo) === normTxt(modelo) &&
    normTxt(x.cor) === normTxt(cor) &&
    normTxt(x.tamanho) === normTxt(tamanho)
  );
  if (matchExatoCampos) {
    return {
      idx: matchExatoCampos.idx,
      it: matchExatoCampos.it,
      nome: matchExatoCampos.it.nome,
      categoriaMaterial: matchExatoCampos.categoria,
      precoUnitario: Number(matchExatoCampos.precoUnitario) || 0,
      quantidade: Number(matchExatoCampos.quantidade) || 0,
      cadastradoNoEstoque: true
    };
  }

  const matchPorNome = doCat.find(x =>
    normTxt(x.it.nome) === normTxt(nomeMontado) ||
    (modelo && normTxt(x.it.nome).includes(normTxt(modelo)) && (!cor || normTxt(x.it.nome).includes(normTxt(cor))))
  );
  if (matchPorNome) {
    return {
      idx: matchPorNome.idx,
      it: matchPorNome.it,
      nome: matchPorNome.it.nome,
      categoriaMaterial: matchPorNome.categoria,
      precoUnitario: Number(matchPorNome.precoUnitario) || 0,
      quantidade: Number(matchPorNome.quantidade) || 0,
      cadastradoNoEstoque: true
    };
  }

  return {
    idx: -1,
    it: null,
    nome: nomeMontado,
    categoriaMaterial: categoria || "Jumbo",
    precoUnitario: 0,
    quantidade: 0,
    cadastradoNoEstoque: false
  };
}

function atualizarCascataEstoque(prefixoOrEl, alvo = null) {
  const isBase = prefixoOrEl === "base";
  const selCat = isBase ? document.getElementById("agBaseCat") : prefixoOrEl.querySelector(".ag-extra-cat");
  const selMod = isBase ? document.getElementById("agBaseMod") : prefixoOrEl.querySelector(".ag-extra-mod");
  const selCor = isBase ? document.getElementById("agBaseCor") : prefixoOrEl.querySelector(".ag-extra-cor");
  const selTam = isBase ? document.getElementById("agBaseTam") : prefixoOrEl.querySelector(".ag-extra-tam");
  const hidIdx = isBase ? document.getElementById("agBaseItemIdx") : prefixoOrEl.querySelector(".ag-extra-item-idx");
  const lblPreco = isBase ? document.getElementById("agBasePrecoInfo") : prefixoOrEl.querySelector(".ag-extra-preco-info");

  if (!selCat || !selMod || !selCor || !selTam || !hidIdx) return;

  const itens = obterItensEstoqueNormalizados();
  const cat = selCat.value || "Jumbo";
  const doCat = itens.filter(x => normTxt(x.categoria) === normTxt(cat));

  const fallbacksModelo = cat === "Fibra"
    ? ["Fibra Ondulada", "Fibra Cacheada", "Fibra Lisa", "French Curl", "Orgânica"]
    : ["Jumbo Tradicional", "Super X", "Jumbo Box Braids", "Jumbo Twist"];
  const fallbacksCor = ["Preto", "Castanho", "Loiro", "Mel", "Roxo", "Amarelo", "Ruivo", "Colorido"];
  const fallbacksTam = ["Tamanho Único", "60cm", "70cm", "80cm", "400g"];

  popularSelectComFallback(selMod, doCat.map(x => x.modelo), fallbacksModelo, alvo?.modelo || selMod.value);
  const modAtual = selMod.value || fallbacksModelo[0];
  const doMod = doCat.filter(x => normTxt(x.modelo) === normTxt(modAtual));

  popularSelectComFallback(selCor, doMod.map(x => x.cor), fallbacksCor, alvo?.cor || selCor.value);
  const corAtual = selCor.value || fallbacksCor[0];
  const doCor = doMod.filter(x => normTxt(x.cor) === normTxt(corAtual));

  popularSelectComFallback(selTam, doCor.map(x => x.tamanho), fallbacksTam, alvo?.tamanho || selTam.value);
  const tamAtual = selTam.value || fallbacksTam[0];

  const resolvido = resolverItemEstoqueNaCascata(cat, modAtual, corAtual, tamAtual);
  hidIdx.value = String(resolvido.idx);

  if (lblPreco) {
    if (isBase) {
      if (resolvido.cadastradoNoEstoque) {
        lblPreco.textContent = `Incluso (preço embutido) • ${resolvido.nome} • ${resolvido.quantidade} pct disp.`;
      } else {
        lblPreco.textContent = `Incluso (preço embutido) • ${resolvido.nome} • Sem cadastro no estoque (baixa negativa ao concluir)`;
      }
    } else {
      if (resolvido.cadastradoNoEstoque) {
        lblPreco.textContent = `Adicional: R$ ${formatarMoedaBr(resolvido.precoUnitario)} / pct • ${resolvido.nome} • ${resolvido.quantidade} disp.`;
      } else {
        lblPreco.textContent = `Adicional: ${resolvido.nome} • Sem cadastro no estoque (baixa negativa ao concluir)`;
      }
    }
  }
}

function atualizarVisibilidadeCamposBaseAvulso() {
  const selModo = document.getElementById("agBaseModo");
  const boxCascata = document.getElementById("agBaseCascataBox");
  const hidIdx = document.getElementById("agBaseItemIdx");
  if (!selModo || !boxCascata) return;

  if (selModo.value === "incluir") {
    boxCascata.classList.remove("oculto");
    boxCascata.style.display = "grid";
    atualizarCascataEstoque("base");
  } else {
    boxCascata.classList.add("oculto");
    boxCascata.style.display = "none";
    if (hidIdx) hidIdx.value = "-1";
  }
}

function garantirBlocosMateriaisAgendamento() {
  const selCab = document.getElementById("agCabelo");
  const selQtd = document.getElementById("agQtdPct");

  if (!document.getElementById("agBlocoMaterialBase") && selCab && selQtd) {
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
      <div id="agAvisoInclusoPendente" class="oculto" style="display:none;font-size:0.8em;color:#f59e0b;font-weight:700;margin-bottom:6px;padding:6px 8px;border-radius:6px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);"></div>
      <div id="agInfoModeloBase" style="font-size:0.8em;opacity:0.88;margin-bottom:6px;"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <select id="agBaseModo" style="flex:2 1 180px;">
          <option value="nenhum">Sem material base incluso</option>
          <option value="incluir">Incluso / Selecionar Jumbo ou Fibra</option>
        </select>
        <input type="number" id="agBaseQtd" min="1" value="1" style="width:82px;" onchange="aoMudarSelecaoAgendamento()" oninput="aoMudarSelecaoAgendamento()">
        <span style="font-size:0.82em;">pct (incluso)</span>
      </div>
      <input type="hidden" id="agBaseItemIdx" value="-1">
      <div id="agBaseCascataBox" class="oculto" style="display:none;grid-template-columns:repeat(auto-fit, minmax(125px, 1fr));gap:6px;margin-top:8px;">
        <select id="agBaseCat"><option value="Jumbo">Jumbo</option><option value="Fibra">Fibra</option></select>
        <select id="agBaseMod"></select>
        <select id="agBaseCor"></select>
        <select id="agBaseTam"></select>
        <div id="agBasePrecoInfo" style="grid-column:1 / -1;font-size:0.8em;color:var(--ouro-brilho, #d4af37);font-weight:600;"></div>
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

  const selModo = document.getElementById("agBaseModo");
  if (selModo && !selModo.dataset.listenerBound) {
    selModo.dataset.listenerBound = "1";
    selModo.addEventListener("change", () => {
      atualizarVisibilidadeCamposBaseAvulso();
      aoMudarSelecaoAgendamento();
    });
    ["agBaseCat", "agBaseMod", "agBaseCor", "agBaseTam"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("change", () => {
          atualizarCascataEstoque("base");
          aoMudarSelecaoAgendamento();
        });
      }
    });
  }
}

function popularOpcoesMaterialBaseSelect(regras, itemSelecionadoNome = "", itemSelecionadoCat = "Jumbo", forcarInclusoSemItem = false) {
  garantirBlocosMateriaisAgendamento();
  const selModo = document.getElementById("agBaseModo");
  const selCat = document.getElementById("agBaseCat");
  const avisoPend = document.getElementById("agAvisoInclusoPendente");
  if (!selModo || !selCat) return;

  const catPadrao = itemSelecionadoCat === "Fibra"
    ? "Fibra"
    : (regras?.baseTipo === "fibra" ? "Fibra" : "Jumbo");

  if (itemSelecionadoNome) {
    const itens = obterItensEstoqueNormalizados();
    const match = itens.find(x =>
      normTxt(x.it.nome) === normTxt(itemSelecionadoNome) ||
      normTxt(x.it.nome).includes(normTxt(itemSelecionadoNome))
    );
    selModo.value = "incluir";
    selCat.value = match ? match.categoria : catPadrao;
    atualizarVisibilidadeCamposBaseAvulso();
    if (match) {
      atualizarCascataEstoque("base", match);
    } else {
      const partes = String(itemSelecionadoNome).trim().split(/\s+/).filter(Boolean);
      atualizarCascataEstoque("base", {
        categoria: catPadrao,
        modelo: partes[0] || itemSelecionadoNome,
        cor: partes[1] || "Preto",
        tamanho: partes.slice(2).join(" ") || "Tamanho Único"
      });
    }
    if (avisoPend) {
      avisoPend.classList.add("oculto");
      avisoPend.style.display = "none";
    }
    return;
  }

  if (forcarInclusoSemItem || regras?.temInclusoPorServico) {
    selModo.value = "incluir";
    selCat.value = catPadrao;
    atualizarVisibilidadeCamposBaseAvulso();
    if (avisoPend) {
      const rotuloTipo = catPadrao === "Fibra" ? "Incluso Fibra" : "Incluso Jumbo";
      avisoPend.textContent = `Atenção: este cabelo entrou como "${rotuloTipo}" (sem cor/modelo pré-definido). Selecione aqui qual ${catPadrao.toLowerCase()} será usado na hora (preço já incluso).`;
      avisoPend.classList.remove("oculto");
      avisoPend.style.display = "block";
    }
    return;
  }

  if (selModo.value !== "incluir") {
    selCat.value = catPadrao;
    if (avisoPend) {
      avisoPend.classList.add("oculto");
      avisoPend.style.display = "none";
    }
  }
  atualizarVisibilidadeCamposBaseAvulso();
}

function adicionarLinhaMaterialExtra(itemNomePre = "", qtdPre = 1, catPre = "Jumbo") {
  garantirBlocosMateriaisAgendamento();
  const container = document.getElementById("agListaExtrasContainer");
  if (!container) return;

  const linha = document.createElement("div");
  linha.className = "ag-extra-linha";
  linha.style.display = "grid";
  linha.style.gridTemplateColumns = "repeat(auto-fit, minmax(115px, 1fr))";
  linha.style.gap = "6px";
  linha.style.alignItems = "center";
  linha.style.padding = "8px";
  linha.style.borderRadius = "6px";
  linha.style.background = "rgba(255,255,255,0.03)";

  linha.innerHTML = `
    <input type="hidden" class="ag-extra-item-idx" value="-1">
    <select class="ag-extra-cat">
      <option value="Jumbo">Jumbo</option>
      <option value="Fibra">Fibra</option>
    </select>
    <select class="ag-extra-mod"></select>
    <select class="ag-extra-cor"></select>
    <select class="ag-extra-tam"></select>
    <div style="display:flex;gap:6px;align-items:center;">
      <input type="number" class="ag-extra-qtd" min="1" value="${Math.max(1, parseInt(qtdPre || 1, 10))}" style="width:70px;">
      <button type="button" class="btn btn-del btn-sm ag-extra-rem">X</button>
    </div>
    <div class="ag-extra-preco-info" style="grid-column:1 / -1;font-size:0.8em;color:var(--ouro-brilho, #d4af37);font-weight:600;"></div>
  `;

  const selCat = linha.querySelector(".ag-extra-cat");
  const inpQtd = linha.querySelector(".ag-extra-qtd");
  const btnRem = linha.querySelector(".ag-extra-rem");

  selCat.value = catPre === "Fibra" ? "Fibra" : "Jumbo";

  let alvo = null;
  if (itemNomePre) {
    const itens = obterItensEstoqueNormalizados();
    const match = itens.find(x =>
      normTxt(x.it.nome) === normTxt(itemNomePre) ||
      normTxt(x.it.nome).includes(normTxt(itemNomePre))
    ) || null;
    if (match) {
      selCat.value = match.categoria;
      alvo = match;
    } else {
      const partes = String(itemNomePre).trim().split(/\s+/).filter(Boolean);
      alvo = {
        categoria: catPre === "Fibra" ? "Fibra" : "Jumbo",
        modelo: partes[0] || itemNomePre,
        cor: partes[1] || "Preto",
        tamanho: partes.slice(2).join(" ") || "Tamanho Único"
      };
    }
  }

  linha.querySelectorAll(".ag-extra-cat, .ag-extra-mod, .ag-extra-cor, .ag-extra-tam").forEach(el => {
    el.addEventListener("change", () => {
      atualizarCascataEstoque(linha);
      aoMudarSelecaoAgendamento();
    });
  });
  inpQtd.addEventListener("input", () => aoMudarSelecaoAgendamento());
  inpQtd.addEventListener("change", () => aoMudarSelecaoAgendamento());
  btnRem.onclick = () => {
    linha.remove();
    aoMudarSelecaoAgendamento();
  };

  container.appendChild(linha);
  atualizarCascataEstoque(linha, alvo);
  aoMudarSelecaoAgendamento();
}

function obterServicoSelecionadoAtual() {
  const idxReal = parseInt(document.getElementById("agTranca")?.value || "-1", 10);
  return (idxReal >= 0 && est.servicos[idxReal]) ? est.servicos[idxReal] : null;
}

function lerMateriaisSelecionadosNoFormulario() {
  garantirBlocosMateriaisAgendamento();
  const selModo = document.getElementById("agBaseModo");
  const inpBaseQtd = document.getElementById("agBaseQtd");

  let materialBase = null;
  if (selModo && selModo.value === "incluir") {
    const catB = document.getElementById("agBaseCat")?.value || "Jumbo";
    const modB = document.getElementById("agBaseMod")?.value || "";
    const corB = document.getElementById("agBaseCor")?.value || "";
    const tamB = document.getElementById("agBaseTam")?.value || "Tamanho Único";
    const qtdB = Math.max(1, parseInt(inpBaseQtd?.value || "1", 10) || 1);

    const resB = resolverItemEstoqueNaCascata(catB, modB, corB, tamB);
    if (resB && resB.nome) {
      materialBase = {
        nome: resB.nome,
        categoriaMaterial: resB.categoriaMaterial || catB,
        quantidade: qtdB,
        precoUnitario: 0
      };
    }
  }

  const adicionais = [];
  let precoAdicionalTotal = 0;
  document.querySelectorAll("#agListaExtrasContainer .ag-extra-linha").forEach(linha => {
    const catE = linha.querySelector(".ag-extra-cat")?.value || "Jumbo";
    const modE = linha.querySelector(".ag-extra-mod")?.value || "";
    const corE = linha.querySelector(".ag-extra-cor")?.value || "";
    const tamE = linha.querySelector(".ag-extra-tam")?.value || "Tamanho Único";
    const qtdE = Math.max(1, parseInt(linha.querySelector(".ag-extra-qtd")?.value || "1", 10) || 1);

    const resE = resolverItemEstoqueNaCascata(catE, modE, corE, tamE);
    if (resE && resE.nome) {
      const unit = Number(resE.precoUnitario) || 0;
      precoAdicionalTotal += unit * qtdE;
      adicionais.push({
        nome: resE.nome,
        categoriaMaterial: resE.categoriaMaterial || catE,
        quantidade: qtdE,
        precoUnitario: unit
      });
    }
  });

  return {
    materialBase,
    adicionais,
    precoAdicionalTotal: Math.round(precoAdicionalTotal * 100) / 100
  };
}

function sincronizarControlesPorServico(srv, tamPreferido = null, textoServicoSalvo = "", cabeloInfoSalvo = "", manterBaseAtual = false) {
  garantirBlocosMateriaisAgendamento();
  const selTam = document.getElementById("agTamanho");
  const avisoEl = document.getElementById("avisoServicoAg");
  const baseBox = document.getElementById("agBlocoMaterialBase");
  const addBox = document.getElementById("agBlocoMaterialAdicional");
  const btnAddExtra = document.getElementById("btnAddMaterialExtra");
  const avisoAddEl = document.getElementById("agAvisoAdicionalBloqueado");
  const infoBaseEl = document.getElementById("agInfoModeloBase");

  if (!srv && !textoServicoSalvo && !cabeloInfoSalvo) {
    if (avisoEl) avisoEl.classList.add("oculto");
    if (baseBox) baseBox.classList.remove("oculto");
    if (addBox) addBox.classList.remove("oculto");
    if (btnAddExtra) btnAddExtra.disabled = false;
    return;
  }

  const textoRef = `${srv?.variacao || ""} ${textoServicoSalvo || ""}`;
  const ehModoUnico = Boolean(
    (srv && (srv.tipoMedida === "variacao_unica" || srv.tipoMedida === "simples" || srv.tipoMedida === "desenhada")) ||
    /\b(tamanho\s*[uú]nico|varia[cç][aã]o\s*[uú]nica|simples|desenhada?)\b/i.test(textoRef) && !/\b(curto|m[eé]dio|longo)\b/i.test(textoRef)
  );

  if (ehModoUnico) {
    const rotuloUnico = (srv?.variacao && srv.variacao !== "Sem Jumbo" && srv.variacao !== "Com Jumbo")
      ? srv.variacao
      : (/desenhada?/i.test(textoRef) ? "Desenhada" : (/simples/i.test(textoRef) ? "Simples" : "Tamanho Único"));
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

  const regras = obterRegrasMaterialServico(srv, textoServicoSalvo, cabeloInfoSalvo);

  if (baseBox) {
    baseBox.classList.remove("oculto");
    if (!manterBaseAtual) {
      popularOpcoesMaterialBaseSelect(regras, "", regras.baseTipo === "fibra" ? "Fibra" : "Jumbo", regras.temInclusoPorServico);
    }
    if (infoBaseEl) {
      if (!regras.temInclusoPorServico) {
        infoBaseEl.textContent = "Cabelo sem material incluso • Você pode incluir (cortesia/incluso) ou adicionar pago à parte (baixa só ao concluir).";
      } else {
        const tipoLbl = regras.baseTipo === "fibra" ? "Incluso Fibra (preço embutido)" : "Incluso Jumbo (preço embutido)";
        const modeloLbl = regras.baseModelo
          ? ` • Referência: ${regras.baseModelo} • Edite cor/modelo/tamanho na hora (baixa só ao concluir)`
          : " • Edite cor/modelo/tamanho na hora (baixa só ao concluir)";
        infoBaseEl.textContent = `${tipoLbl}${modeloLbl}`;
      }
    }
  }

  if (addBox) {
    addBox.classList.remove("oculto");
    if (btnAddExtra) btnAddExtra.disabled = false;
    if (avisoAddEl) {
      const hintFicha = regras.adicionalTipo === "nenhum"
        ? "Adicional pago à parte disponível manualmente (baixa só ao concluir)."
        : `Adicional pago à parte (${regras.adicionalTipo === "ambos" ? "Jumbo ou Fibra" : (regras.adicionalTipo === "fibra" ? "Fibra" : "Jumbo")}) — altera o total e dá baixa só ao concluir.`;
      avisoAddEl.textContent = hintFicha;
    }
  }

  const partesAviso = [];
  if (regras.temInclusoPorServico) {
    partesAviso.push(regras.baseTipo === "fibra" ? "Aviso: Cabelo Incluso Fibra" : "Aviso: Cabelo Incluso Jumbo");
  }
  if (srv?.limiteDivisoes) partesAviso.push(`Limite: ${srv.limiteDivisoes}`);
  if (srv?.observacao) partesAviso.push(srv.observacao);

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

function calcularResumoAgendamentoAtual(tamPreferido = null, manterBaseAtual = false) {
  const srv = obterServicoSelecionadoAtual();
  const regEmEdicao = (idxEdicaoAg >= 0 && est.registros[idxEdicaoAg]) ? est.registros[idxEdicaoAg] : null;
  sincronizarControlesPorServico(
    srv,
    tamPreferido,
    regEmEdicao?.servico || "",
    regEmEdicao?.cabeloInfo || "",
    manterBaseAtual
  );

  const regras = obterRegrasMaterialServico(srv, regEmEdicao?.servico || "", regEmEdicao?.cabeloInfo || "");
  const ehUnico = Boolean(srv && (srv.tipoMedida === "variacao_unica" || srv.tipoMedida === "simples" || srv.tipoMedida === "desenhada"));
  const tam = ehUnico ? "Medio" : document.getElementById("agTamanho").value;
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
  } else if (regEmEdicao && Number(regEmEdicao.valorTotal) > 0) {
    const extraAnt = Number(regEmEdicao.valorAdicionalMaterial) || 0;
    const difAnt = (regEmEdicao.dificuldadeCabelo || "Medio") === "Dificil" ? 20 : 0;
    precoBase = Math.max(0, (Number(regEmEdicao.valorTotal) || 0) - extraAnt - difAnt);
  }

  const dur = horasParaMinutos(horasSel);
  const adicionalDif = dif === "Dificil" ? 20 : 0;
  const mats = lerMateriaisSelecionadosNoFormulario();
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
