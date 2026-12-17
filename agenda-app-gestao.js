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

function normalizarTipoMedidaSelect(val) {
  const bruto = String(val || "").trim().toLowerCase();
  if (bruto === "simples") return "simples";
  if (bruto === "desenhada" || bruto === "desenhado") return "desenhada";
  if (bruto === "variacao_unica" || bruto === "unica" || bruto === "única") return "variacao_unica";
  return "tamanho";
}

function ehTipoMedidaUnica(val) {
  const t = normalizarTipoMedidaSelect(val);
  return t === "variacao_unica" || t === "simples" || t === "desenhada";
}

function rotuloTipoMedida(val, variacaoFallback = "") {
  const t = normalizarTipoMedidaSelect(val);
  if (t === "simples") return "Simples";
  if (t === "desenhada") return "Desenhada";
  if (t === "variacao_unica") return variacaoFallback || "Único";
  return "Curto / Médio / Longo";
}

function atualizarCamposPorTipoMedidaSrv() {
  const selTipo = document.getElementById("srvTipoMedida");
  const blocoTam = document.getElementById("srvBlocoTamanhos");
  const blocoVar = document.getElementById("srvBlocoVariacaoUnica");
  const tituloVar = document.getElementById("srvTituloVariacaoUnica");
  const lblHoras = document.getElementById("srvLblHorasVariacao");
  const lblPreco = document.getElementById("srvLblPrecoVariacao");
  const inpVar = document.getElementById("srvVariacao");

  if (!selTipo || !blocoTam || !blocoVar) return;
  const tipo = normalizarTipoMedidaSelect(selTipo.value);
  const isUnica = ehTipoMedidaUnica(tipo);

  blocoTam.classList.toggle("oculto", isUnica);
  blocoVar.classList.toggle("oculto", !isUnica);

  if (isUnica) {
    const rotulo = tipo === "simples"
      ? "Simples"
      : (tipo === "desenhada" ? "Desenhada" : ((inpVar?.value || "").trim() || "Variação Única"));
    if (tituloVar) tituloVar.textContent = `Horas e Valor — ${rotulo}`;
    if (lblHoras) lblHoras.textContent = `Horas (${rotulo})`;
    if (lblPreco) lblPreco.textContent = `Valor ${rotulo} (R$)`;
    if (inpVar && !inpVar.value.trim() && (tipo === "simples" || tipo === "desenhada")) {
      inpVar.placeholder = `Ex: ${rotulo}`;
    }
  }
}

function limparFormServico() {
  garantirControlesMateriaisServico();
  document.getElementById("srvIdxEdicao").value = "-1";
  [
    "srvNome", "srvVariacao", "srvLimiteDiv",
    "srvCurtoHoras", "srvMedioHoras", "srvLongoHoras",
    "srvPrecoC", "srvPrecoM", "srvPrecoL",
    "srvVariacaoHoras", "srvPrecoVariacao",
    "srvObs", "srvMaterialBaseModelo"
  ].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  document.getElementById("srvCat").value = "Feminino";
  document.getElementById("srvTipoMedida").value = "tamanho";
  const selBase = document.getElementById("srvMaterialBaseTipo");
  if (selBase) selBase.value = "nenhum";
  const selAdd = document.getElementById("srvAceitaAdicionalTipo");
  if (selAdd) selAdd.value = "ambos";
  document.getElementById("btnSalvarSrv").textContent = "Salvar & Sincronizar";
  atualizarCamposPorTipoMedidaSrv();
}

function salvarServico() {
  garantirControlesMateriaisServico();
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

  const tipoMedida = normalizarTipoMedidaSelect(document.getElementById("srvTipoMedida").value);
  const isUnica = ehTipoMedidaUnica(tipoMedida);

  const varDigitada = document.getElementById("srvVariacao").value.trim();
  const variacaoPadrao = tipoMedida === "simples"
    ? "Simples"
    : (tipoMedida === "desenhada" ? "Desenhada" : "Sem Jumbo");
  const variacao = normalizarVariacaoNome(varDigitada || variacaoPadrao, nome);

  let curtoHoras;
  let medioHoras;
  let longoHoras;
  let precoCurto;
  let precoMedio;
  let precoLongo;

  if (isUnica) {
    const horasVar = lerDuracaoHoras(document.getElementById("srvVariacaoHoras")?.value, null, 2);
    const precoVar = lerNumero(document.getElementById("srvPrecoVariacao")?.value, 0);
    curtoHoras = horasVar;
    medioHoras = horasVar;
    longoHoras = horasVar;
    precoCurto = precoVar;
    precoMedio = precoVar;
    precoLongo = precoVar;
  } else {
    curtoHoras = lerDuracaoHoras(document.getElementById("srvCurtoHoras").value, null, 2);
    medioHoras = lerDuracaoHoras(document.getElementById("srvMedioHoras").value, null, curtoHoras);
    longoHoras = lerDuracaoHoras(document.getElementById("srvLongoHoras").value, null, medioHoras);
    precoCurto = lerNumero(document.getElementById("srvPrecoC").value, 0);
    precoMedio = lerNumero(document.getElementById("srvPrecoM").value, 0);
    precoLongo = lerNumero(document.getElementById("srvPrecoL").value, 0);
  }

  const materialBaseTipo = document.getElementById("srvMaterialBaseTipo")?.value || "nenhum";
  const materialBaseModelo = (document.getElementById("srvMaterialBaseModelo")?.value || "").trim();
  const aceitaAdicionalTipo = document.getElementById("srvAceitaAdicionalTipo")?.value || "ambos";
  const limiteDivisoes = document.getElementById("srvLimiteDiv").value.trim();
  const observacao = document.getElementById("srvObs").value.trim();

  const item = normalizarServicoRemoto({
    nome,
    categoria,
    variacao,
    tipo_medida: tipoMedida,
    materialBaseTipo,
    materialBaseModelo,
    aceitaAdicionalTipo,
    curtoHoras,
    medioHoras,
    longoHoras,
    precoCurto,
    precoMedio,
    precoLongo,
    permite_jumbo: aceitaAdicionalTipo !== "nenhum",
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
  garantirControlesMateriaisServico();
  const regras = obterRegrasMaterialServico(s);
  const tipo = normalizarTipoMedidaSelect(s.tipoMedida);

  document.getElementById("srvIdxEdicao").value = String(idx);
  document.getElementById("srvNome").value = s.nome;
  document.getElementById("srvCat").value = s.categoria || "Feminino";
  document.getElementById("srvVariacao").value = s.variacao || "Sem Jumbo";
  document.getElementById("srvTipoMedida").value = tipo;
  const selBase = document.getElementById("srvMaterialBaseTipo");
  if (selBase) selBase.value = regras.baseTipo;
  const inpMod = document.getElementById("srvMaterialBaseModelo");
  if (inpMod) inpMod.value = regras.baseModelo || "";
  const selAdd = document.getElementById("srvAceitaAdicionalTipo");
  if (selAdd) selAdd.value = regras.adicionalTipo;
  document.getElementById("srvLimiteDiv").value = s.limiteDivisoes || "";

  document.getElementById("srvCurtoHoras").value = String(s.curtoHoras ?? "");
  document.getElementById("srvMedioHoras").value = String(s.medioHoras ?? "");
  document.getElementById("srvLongoHoras").value = String(s.longoHoras ?? "");
  document.getElementById("srvPrecoC").value = String(s.precoCurto ?? "");
  document.getElementById("srvPrecoM").value = String(s.precoMedio ?? "");
  document.getElementById("srvPrecoL").value = String(s.precoLongo ?? "");

  const inpVarHoras = document.getElementById("srvVariacaoHoras");
  const inpVarPreco = document.getElementById("srvPrecoVariacao");
  if (inpVarHoras) inpVarHoras.value = String(s.medioHoras ?? s.curtoHoras ?? "");
  if (inpVarPreco) inpVarPreco.value = String(s.precoMedio ?? s.precoCurto ?? "");

  document.getElementById("srvObs").value = s.observacao || "";
  document.getElementById("btnSalvarSrv").textContent = "Salvar Edição";
  atualizarCamposPorTipoMedidaSrv();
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
  garantirControlesEstoqueDetalhado();
  document.getElementById("estIdxEdicao").value = "-1";
  ["estTipo", "estCor", "estTam"].forEach(id => document.getElementById(id).value = "");
  const selCat = document.getElementById("estCategoriaMat");
  if (selCat) selCat.value = "Jumbo";
  document.getElementById("estQtd").value = "1";
  document.getElementById("estPreco").value = "22";
  document.getElementById("btnSalvarEst").textContent = "Adicionar";
}

function salvarEstoque() {
  garantirControlesEstoqueDetalhado();
  const tipoModelo = document.getElementById("estTipo").value.trim();
  if (!tipoModelo) { alert("Informe o tipo / modelo do jumbo ou fibra."); return; }
  const categoriaMaterial = document.getElementById("estCategoriaMat")?.value || "Jumbo";
  const cor = document.getElementById("estCor").value.trim();
  const tamanho = document.getElementById("estTam").value.trim();
  const nome = [tipoModelo, cor, tamanho].filter(Boolean).join(" ");
  const qtdInformada = parseInt(lerNumero(document.getElementById("estQtd").value ?? 0, 0), 10) || 0;
  const precoInformado = lerValorInteligenteReais(document.getElementById("estPreco")) ?? 0;

  const idx = parseInt(document.getElementById("estIdxEdicao").value, 10);
  if (idx >= 0 && est.estoque[idx]) {
    const itemEditado = normalizarEstoqueRemoto({
      ...est.estoque[idx],
      nome,
      categoriaMaterial,
      tipoModelo,
      cor,
      tamanho,
      quantidade: qtdInformada,
      precoUnitario: precoInformado
    });
    if (itemEditado) est.estoque[idx] = itemEditado;
  } else {
    const existenteIdx = est.estoque.findIndex(it => {
      const nIt = normalizarEstoqueRemoto(it);
      return nIt && normTxt(nIt.nome) === normTxt(nome);
    });

    if (existenteIdx >= 0) {
      const atualNorm = normalizarEstoqueRemoto(est.estoque[existenteIdx]);
      const saldoAnterior = parseInt(lerNumero(atualNorm?.quantidade ?? 0, 0), 10) || 0;
      const novoSaldo = saldoAnterior + qtdInformada;
      est.estoque[existenteIdx] = normalizarEstoqueRemoto({
        ...atualNorm,
        nome,
        categoriaMaterial,
        tipoModelo,
        cor,
        tamanho,
        quantidade: novoSaldo,
        precoUnitario: precoInformado > 0 ? precoInformado : (atualNorm?.precoUnitario ?? 0)
      });
    } else {
      const itemNovo = normalizarEstoqueRemoto({
        nome,
        categoriaMaterial,
        tipoModelo,
        cor,
        tamanho,
        quantidade: qtdInformada,
        precoUnitario: precoInformado
      });
      if (itemNovo) est.estoque.push(itemNovo);
    }
  }

  limparFormEstoque();
  renderTudo();
  persistirTudo();
}

function editarEstoque(idx) {
  garantirControlesEstoqueDetalhado();
  const it = normalizarEstoqueRemoto(est.estoque[idx]);
  if (!it) return;
  const partes = it.nome.split(" ");
  document.getElementById("estIdxEdicao").value = String(idx);
  const selCat = document.getElementById("estCategoriaMat");
  if (selCat) selCat.value = it.categoriaMaterial || "Jumbo";
  document.getElementById("estTipo").value = it.tipoModelo || partes[0] || it.nome;
  document.getElementById("estCor").value = it.cor || partes[1] || "";
  document.getElementById("estTam").value = it.tamanho || partes[2] || "";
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
  garantirControlesMateriaisServico();
  garantirControlesEstoqueDetalhado();
  garantirBlocosMateriaisAgendamento();
  atualizarCamposPorTipoMedidaSrv();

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
    const linhaCabelo = r.cabeloInfo ? `Material: ${r.cabeloInfo}` : "Sem material";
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
          <div class="card-sub">${r.cabeloInfo ? `Material: ${r.cabeloInfo}` : "Sem material"}${r.concluidoEm ? ` • Feito em ${r.concluidoEm}` : ""}</div>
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
    const ehUnica = ehTipoMedidaUnica(s.tipoMedida);
    const detalheValores = ehUnica
      ? `${rotuloTipoMedida(s.tipoMedida, s.variacao)}: ${formatarHoras(s.medioHoras)} • R$ ${formatarMoedaBr(s.precoMedio)}`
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

  document.getElementById("listaEstoque").innerHTML = est.estoque.map((rawIt, i) => {
    const it = normalizarEstoqueRemoto(rawIt) || rawIt;
    const alertaNegativo = Number(it.quantidade) < 0
      ? ` • <strong style="color:#ff6b6b;">Saldo negativo (${it.quantidade} pct) — repor estoque</strong>`
      : "";
    return `
      <div class="card-item">
        <div class="card-topo">
          <div class="card-tit">${it.nome}</div>
          <div class="card-tit" style="color:${Number(it.quantidade) < 0 ? "#ff6b6b" : "var(--ouro-brilho)"};">${it.quantidade} pct</div>
        </div>
        <div class="card-sub">Categoria: ${it.categoriaMaterial || "Jumbo"} • Unitário: R$ ${formatarMoedaBr(it.precoUnitario)} • 50% Sinal: R$ ${formatarMoedaBr(it.precoUnitario * 0.5)} • Total: R$ ${formatarMoedaBr(it.quantidade * it.precoUnitario)}${alertaNegativo}</div>
        <div class="card-acoes">
          <button type="button" class="btn btn-sec btn-sm" onclick="editarEstoque(${i})">Editar</button>
          <button type="button" class="btn btn-del btn-sm" onclick="excluirEstoque(${i})">Remover</button>
        </div>
      </div>
    `;
  }).join("");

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
