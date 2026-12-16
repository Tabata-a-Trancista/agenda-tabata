const SUPABASE_URL = "https://fhgaezrrhddiydtqqoar.supabase.co";
const SUPABASE_KEY = "sb_publishable_pvG6ItIdzc6uY3ZZ3z1hNA_eGECB_Ku";
const CHAVE_LOCAL = "agenda_tabata_mobile_state_v14";

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_EXTENSO = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];

const SERVICOS_BLOQUEADOS_MASCULINO = new Set([
  "gipsy braids",
  "goddess braids",
  "lemonade",
  "entrelacamento com fibra",
  "entrelace",
  "crochet braids com fibra",
  "crochet braids",
  "french curl",
  "faux locks"
]);

function obterDataSistemaReal() {
  const agora = new Date();
  return {
    ano: agora.getFullYear(),
    mes0: agora.getMonth(),
    dia: agora.getDate()
  };
}

function obterChaveAnoMesAtual() {
  const h = obterDataSistemaReal();
  return `${h.ano}-${String(h.mes0 + 1).padStart(2, "0")}`;
}

function ehDataISOValida(dataStr) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(dataStr || "").trim());
}

function ehDiaPassadoNoMes(ano, mes0, dia) {
  const hoje = obterDataSistemaReal();
  return ano === hoje.ano && mes0 === hoje.mes0 && dia < hoje.dia;
}

function normTxt(s) {
  return (s || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function soDigitos(s) {
  return String(s || "").replace(/\D+/g, "").trim();
}

function extrairNomeLimpoCliente(rawCliente) {
  return String(rawCliente || "")
    .replace(/\s*\[PIX\s+[^\]]+\]\s*/gi, " ")
    .replace(/\s*\(\s*\(?\d{2}\)?\s*\d{4,5}-?\d{4}\s*\)\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extrairPixIdCliente(rawCliente) {
  const m = /\[PIX\s+([^\]]+)\]/i.exec(String(rawCliente || ""));
  return m ? String(m[1] || "").trim() : "";
}

function gerarChaveUnicaFeito(item) {
  if (!item || typeof item !== "object") return "";
  if (item.chaveUnica || item.chave_unica) {
    return String(item.chaveUnica || item.chave_unica).trim();
  }
  const pix = String(item.paymentId || item.payment_id || "").trim();
  if (pix) return `pix:${pix}`;
  const data = String(item.data || "").trim();
  const hora = String(item.horaInicio || item.hora_inicio || "").slice(0, 5).trim();
  const cli = normTxt(extrairNomeLimpoCliente(item.cliente || ""));
  const srv = normTxt(item.servico || "");
  return `feito:${data}::${hora}::${cli}::${srv}`;
}

function deduplicarClientes(lista) {
  if (!Array.isArray(lista)) return [];
  const mapa = new Map();
  lista.forEach(c => {
    if (!c || typeof c !== "object") return;
    const nomeLimpo = extrairNomeLimpoCliente(c.nome || "");
    const cpfLimpo = soDigitos(c.cpf || "");
    const telLimpo = soDigitos(c.telefone || "");
    if (!nomeLimpo && !cpfLimpo && !telLimpo) return;

    const chave = cpfLimpo
      ? `cpf:${cpfLimpo}`
      : (telLimpo ? `tel:${telLimpo}` : `nome:${normTxt(nomeLimpo)}`);

    const anterior = mapa.get(chave);
    if (!anterior) {
      mapa.set(chave, {
        nome: nomeLimpo || "Cliente",
        cpf: String(c.cpf || "").trim(),
        telefone: String(c.telefone || "").trim(),
        endereco: String(c.endereco || "").trim(),
        preferencia: String(c.preferencia || "").trim()
      });
    } else {
      mapa.set(chave, {
        nome: anterior.nome || nomeLimpo || "Cliente",
        cpf: anterior.cpf || String(c.cpf || "").trim(),
        telefone: anterior.telefone || String(c.telefone || "").trim(),
        endereco: anterior.endereco || String(c.endereco || "").trim(),
        preferencia: anterior.preferencia || String(c.preferencia || "").trim()
      });
    }
  });
  return Array.from(mapa.values());
}

function lerNumero(val, fallback = 0) {
  if (val === undefined || val === null || val === "") return fallback;
  const limpo = String(val).replace(/[^\d,.-]/g, "").replace(",", ".");
  const n = parseFloat(limpo);
  return isNaN(n) ? fallback : n;
}

function lerDuracaoHoras(rawHoras, rawMin, fallbackHoras) {
  if (rawHoras !== undefined && rawHoras !== null && String(rawHoras).trim() !== "") {
    const h = lerNumero(rawHoras, NaN);
    if (!isNaN(h) && h > 0) return Math.round(h * 100) / 100;
  }
  if (rawMin !== undefined && rawMin !== null && String(rawMin).trim() !== "") {
    const m = lerNumero(rawMin, NaN);
    if (!isNaN(m) && m > 0) return Math.round((m / 60) * 100) / 100;
  }
  return fallbackHoras;
}

function horasParaMinutos(horas) {
  return Math.round((Number(horas) || 0) * 60);
}

function formatarHoras(horas) {
  const h = Number(horas) || 0;
  const totalMin = Math.round(h * 60);
  if (totalMin > 0 && totalMin < 60) return `${totalMin}min`;
  const str = h.toFixed(2).replace(/\.?0+$/, "").replace(".", "h");
  return str.includes("h") ? str : `${str}h`;
}

function normalizarCategoriaMaterial(rawCat, nomeItem = "") {
  const n = normTxt(`${rawCat || ""} ${nomeItem || ""}`);
  if (n.includes("fibra") || n.includes("biofibra") || n.includes("organ") || n.includes("crochet") || n.includes("french curl") || n.includes("cache")) {
    return "Fibra";
  }
  if (n.includes("jumbo") || n.includes("super x") || n.includes("marley") || n.includes("kanekalon")) {
    return "Jumbo";
  }
  return normTxt(rawCat).includes("fibr") ? "Fibra" : "Jumbo";
}

function normalizarEstoqueRemoto(it) {
  if (!it || typeof it !== "object") return null;
  const tipoModelo = String(it.tipoModelo ?? it.tipo_modelo ?? it.modelo ?? "").trim();
  const cor = String(it.cor ?? "").trim();
  const tamanho = String(it.tamanho ?? it.comprimento ?? "").trim();
  const categoriaMaterial = normalizarCategoriaMaterial(
    it.categoriaMaterial ?? it.categoria_material ?? it.categoria ?? it.tipo,
    it.nome || tipoModelo
  );

  let nome = String(it.nome || "").trim();
  if (!nome) {
    nome = [tipoModelo || categoriaMaterial, cor, tamanho].filter(Boolean).join(" ").trim();
  }
  if (!nome) return null;

  return {
    id: it.id ?? null,
    nome,
    categoriaMaterial,
    tipoModelo: tipoModelo || nome,
    cor,
    tamanho,
    quantidade: Math.max(0, parseInt(it.quantidade ?? 0, 10) || 0),
    precoUnitario: lerNumero(it.precoUnitario ?? it.preco_unitario ?? it.preco, 0)
  };
}

function normalizarVariacaoNome(variacaoRaw, servicoNome) {
  const limpo = String(variacaoRaw || "").trim();
  const n = normTxt(limpo);
  if (!limpo || n === "s/jumbo" || n === "s/ adicional/jumbo" || n === "sem adicional de jumbo" || n === "sem jumbo") {
    return "Sem Jumbo";
  }
  if (n === "c/jumbo" || n === "c/ adicional/jumbo" || n === "com adicional de jumbo" || n === "com jumbo") {
    return "Com Jumbo";
  }
  if (normTxt(servicoNome) === "ponytail" && n.includes("jumbo")) {
    return "Somente Jumbo";
  }
  return limpo;
}

function normalizarMaterialBaseTipo(rawTipo, variacao = "", nomeServico = "") {
  const n = normTxt(rawTipo || "");
  if (n === "fibra") return "fibra";
  if (n === "jumbo") return "jumbo";
  if (n === "nenhum" || n === "sem" || n === "none") return "nenhum";

  const combinado = normTxt(`${variacao} ${nomeServico}`);
  if (combinado.includes("fibra") || combinado.includes("french curl") || combinado.includes("crochet") || combinado.includes("entrelac")) {
    return "fibra";
  }
  if (combinado.includes("com jumbo") || combinado.includes("somente jumbo") || combinado.includes("jumbo")) {
    return "jumbo";
  }
  return "nenhum";
}

function normalizarAceitaAdicionalTipo(rawAdicional, materialBaseTipo = "nenhum", variacao = "") {
  const n = normTxt(rawAdicional || "");
  if (n === "ambos" || n === "jumbo_ou_fibra" || n === "todos") return "ambos";
  if (n === "fibra") return "fibra";
  if (n === "jumbo") return "jumbo";
  if (n === "nenhum" || n === "nao" || n === "bloqueado") return "nenhum";

  const vNorm = normTxt(variacao);
  if (vNorm.includes("sem jumbo") || vNorm.includes("sem adicional")) return "nenhum";
  if (materialBaseTipo === "fibra") return "fibra";
  if (materialBaseTipo === "jumbo") return "jumbo";
  return "nenhum";
}

function servicoExigeJumbo(srv) {
  if (!srv) return false;
  if (srv.permiteJumbo === false) return false;
  const baseTipo = normalizarMaterialBaseTipo(srv.materialBaseTipo ?? srv.material_base_tipo, srv.variacao, srv.nome);
  if (baseTipo === "jumbo" || baseTipo === "fibra") return true;
  const v = normTxt(srv.variacao || "");
  if (v.includes("sem jumbo") || v.includes("sem adicional")) return false;
  if (v.includes("com jumbo") || v.includes("somente jumbo") || v.includes("jumbo")) return true;
  return false;
}

function normalizarServicoRemoto(s) {
  if (!s || typeof s !== "object") return null;
  if (s.ativo === false) return null;

  const nome = String(s.nome || s.servico || s.titulo || "").trim();
  if (!nome) return null;

  const catRaw = normTxt(s.categoria || s.genero || s.tipo || "feminino");
  const categoria = catRaw.includes("masc") ? "Masculino" : "Feminino";

  const nomeNorm = normTxt(nome);
  if (categoria === "Masculino" && SERVICOS_BLOQUEADOS_MASCULINO.has(nomeNorm)) {
    return null;
  }
  if (nomeNorm === "french curl" && categoria !== "Feminino") {
    return null;
  }

  const variacao = normalizarVariacaoNome(s.variacao || s.opcao || "", nome);
  const tipoMedidaRaw = normTxt(s.tipo_medida || s.tipoMedida || "");
  const tipoMedida = (tipoMedidaRaw === "variacao_unica" || tipoMedidaRaw === "unica") ? "variacao_unica" : "tamanho";

  const curtoHoras = lerDuracaoHoras(
    s.curtoHoras ?? s.curto_horas ?? s.horas_curto ?? s.duracao_curto_horas ?? s.curto,
    s.curtoMin ?? s.curto_min ?? s.minutos_curto ?? s.duracao_curto,
    2
  );
  const medioHoras = lerDuracaoHoras(
    s.medioHoras ?? s.medio_horas ?? s.horas_medio ?? s.duracao_medio_horas ?? s.medio,
    s.medioMin ?? s.medio_min ?? s.minutos_medio ?? s.duracao_medio,
    curtoHoras
  );
  const longoHoras = lerDuracaoHoras(
    s.longoHoras ?? s.longo_horas ?? s.horas_longo ?? s.duracao_longo_horas ?? s.longo,
    s.longoMin ?? s.longo_min ?? s.minutos_longo ?? s.duracao_longo,
    medioHoras
  );

  const precoBaseGenerico = lerNumero(s.preco ?? s.valor ?? s.preco_base ?? s.valor_base, 0);
  const precoCurto = lerNumero(s.precoCurto ?? s.preco_curto ?? s.valor_curto ?? s.preco_c, precoBaseGenerico);
  const precoMedio = lerNumero(s.precoMedio ?? s.preco_medio ?? s.valor_medio ?? s.preco_m, precoCurto || precoBaseGenerico);
  const precoLongo = lerNumero(s.precoLongo ?? s.preco_longo ?? s.valor_longo ?? s.preco_l, precoMedio || precoCurto || precoBaseGenerico);

  const materialBaseTipo = normalizarMaterialBaseTipo(
    s.materialBaseTipo ?? s.material_base_tipo,
    variacao,
    nome
  );
  const materialBaseModelo = String(
    s.materialBaseModelo ?? s.material_base_modelo ?? ""
  ).trim();
  const aceitaAdicionalTipo = normalizarAceitaAdicionalTipo(
    s.aceitaAdicionalTipo ?? s.aceita_adicional_tipo,
    materialBaseTipo,
    variacao
  );

  const varNorm = normTxt(variacao);
  const permiteJumbo = materialBaseTipo !== "nenhum" || aceitaAdicionalTipo !== "nenhum"
    ? !(varNorm.includes("sem jumbo") || varNorm.includes("sem adicional")) && (s.permite_jumbo !== undefined ? Boolean(s.permite_jumbo) : (s.permiteJumbo !== undefined ? Boolean(s.permiteJumbo) : true))
    : false;
  const limiteDivisoes = String(s.limite_divisoes ?? s.limiteDivisoes ?? "").trim();
  const observacao = String(s.observacao ?? s.obs ?? "").trim();

  return {
    id: s.id ?? null,
    nome,
    categoria,
    variacao,
    tipoMedida,
    materialBaseTipo,
    materialBaseModelo,
    aceitaAdicionalTipo,
    curtoHoras,
    medioHoras,
    longoHoras,
    curtoMin: horasParaMinutos(curtoHoras),
    medioMin: horasParaMinutos(medioHoras),
    longoMin: horasParaMinutos(longoHoras),
    precoCurto,
    precoMedio,
    precoLongo,
    permiteJumbo,
    limiteDivisoes,
    observacao
  };
}

function chaveServico(item) {
  return `${normTxt(item.nome)}::${normTxt(item.categoria)}::${normTxt(item.variacao)}`;
}

function normalizarListaMateriaisAg(rawLista) {
  if (!Array.isArray(rawLista)) return [];
  return rawLista
    .map(m => {
      if (!m || typeof m !== "object") return null;
      const nome = String(m.nome || "").trim();
      const qtd = Math.max(0, parseInt(m.quantidade ?? m.qtd ?? 0, 10) || 0);
      if (!nome && qtd <= 0) return null;
      return {
        nome,
        categoriaMaterial: normalizarCategoriaMaterial(m.categoriaMaterial ?? m.categoria_material ?? m.categoria, nome),
        quantidade: qtd,
        precoUnitario: lerNumero(m.precoUnitario ?? m.preco_unitario, 0)
      };
    })
    .filter(Boolean);
}

function normalizarAgendamentoRemoto(r) {
  if (!r || typeof r !== "object") return null;
  const data = String(r.data || r.data_agendamento || "").trim();
  const horaInicio = String(r.horaInicio ?? r.hora_inicio ?? r.horario ?? "09:00").slice(0, 5);
  const horaTermino = String(r.horaTermino ?? r.hora_termino ?? "").slice(0, 5);
  const clienteRaw = String(r.cliente || r.cliente_nome || r.nome_cliente || "Cliente").trim();
  const cliente = extrairNomeLimpoCliente(clienteRaw) || "Cliente";
  const paymentId = String(r.paymentId || r.payment_id || extrairPixIdCliente(clienteRaw) || "").trim();
  const servico = String(r.servico || r.servico_nome || r.tranca || "Trança").trim();
  if (!data && !cliente && !servico) return null;

  const valorTotal = lerNumero(r.valorTotal ?? r.valor_total ?? r.valor, 0);
  const valorSinalPago = lerNumero(r.valorSinalPago ?? r.valor_sinal_pago ?? r.sinal_pago_valor ?? r.valorSinal ?? r.valor_sinal, 0);
  const sinalPago = r.sinalPago !== undefined ? Boolean(r.sinalPago) : (r.sinal_pago !== undefined ? Boolean(r.sinal_pago) : valorSinalPago > 0);
  const pagoIntegralmente = r.pagoIntegralmente !== undefined
    ? Boolean(r.pagoIntegralmente)
    : (r.pago_integralmente !== undefined ? Boolean(r.pago_integralmente) : (valorTotal > 0 && valorSinalPago >= valorTotal));
  const concluido = r.concluido !== undefined ? Boolean(r.concluido) : false;

  const materialBaseSelecionado = normalizarListaMateriaisAg(
    r.materialBaseSelecionado ?? r.material_base_selecionado
  )[0] || null;
  const materiaisAdicionais = normalizarListaMateriaisAg(
    r.materiaisAdicionais ?? r.materiais_adicionais
  );
  const materiaisBaixados = normalizarListaMateriaisAg(
    r.materiaisBaixados ?? r.materiais_baixados
  );

  const idLimpo = (r.id !== undefined && r.id !== null && String(r.id).trim() !== "" && !isNaN(Number(r.id)))
    ? Number(r.id)
    : null;

  return {
    id: idLimpo,
    data,
    horaInicio,
    horaTermino,
    duracaoMin: parseInt(r.duracaoMin ?? r.duracao_min ?? 120, 10) || 120,
    folgaMin: parseInt(r.folgaMin ?? r.folga_min ?? 60, 10) || 60,
    bloqueioDia: Boolean(r.bloqueioDia ?? r.bloqueio_dia ?? false),
    concluido,
    servico,
    cliente,
    paymentId,
    cabeloInfo: String(r.cabeloInfo ?? r.cabelo_info ?? r.cabelo ?? "").trim(),
    observacaoItem: String(r.observacaoItem ?? r.observacao_item ?? r.obs_cabelo ?? "").trim(),
    dificuldadeCabelo: String(r.dificuldadeCabelo ?? r.dificuldade_cabelo ?? r.dificuldade ?? "Medio").trim(),
    materialBaseSelecionado,
    materiaisAdicionais,
    materiaisBaixados,
    valorTotal,
    valorSinalPago,
    sinalPago,
    pagoIntegralmente,
    origem: String(r.origem || "SUPABASE").trim()
  };
}

function normalizarFeitoRemoto(f) {
  if (!f || typeof f !== "object") return null;
  const base = normalizarAgendamentoRemoto({ ...f, concluido: true, pagoIntegralmente: true });
  if (!base) return null;
  const valorTotal = lerNumero(f.valorTotal ?? f.valor_total ?? base.valorTotal, 0);
  const valorPagoAntesConclusao = lerNumero(
    f.valorPagoAntesConclusao ?? f.valor_pago_antes_conclusao ?? f.valorSinalPago ?? f.valor_sinal_pago,
    0
  );
  const valorRestanteRecebidoNaConclusao = lerNumero(
    f.valorRestanteRecebidoNaConclusao ?? f.valor_restante_recebido_na_conclusao,
    Math.max(0, Math.round((valorTotal - valorPagoAntesConclusao) * 100) / 100)
  );
  const valorPagoTotal = lerNumero(
    f.valorPagoTotal ?? f.valor_pago_total,
    valorTotal
  );
  const concluidoEm = String(f.concluidoEm ?? f.concluido_em ?? "").trim();
  const chaveUnica = gerarChaveUnicaFeito({ ...base, chaveUnica: f.chaveUnica ?? f.chave_unica });

  return {
    ...base,
    chaveUnica,
    concluido: true,
    pagoIntegralmente: true,
    valorTotal,
    valorPagoAntesConclusao,
    valorRestanteRecebidoNaConclusao,
    valorPagoTotal,
    concluidoEm
  };
}

function mesclarFeitosSemDuplicar(listaA, listaB) {
  const mapa = new Map();
  const todos = [...(Array.isArray(listaA) ? listaA : []), ...(Array.isArray(listaB) ? listaB : [])];

  todos.forEach(raw => {
    const item = normalizarFeitoRemoto(raw);
    if (!item) return;
    const chave = item.chaveUnica || gerarChaveUnicaFeito(item);
    const anterior = mapa.get(chave);
    if (!anterior) {
      mapa.set(chave, { ...item, chaveUnica: chave });
      return;
    }
    mapa.set(chave, {
      ...anterior,
      ...item,
      chaveUnica: chave,
      concluidoEm: item.concluidoEm || anterior.concluidoEm || "",
      observacaoItem: item.observacaoItem || anterior.observacaoItem || "",
      cabeloInfo: item.cabeloInfo || anterior.cabeloInfo || "",
      valorTotal: Math.max(Number(anterior.valorTotal || 0), Number(item.valorTotal || 0)),
      valorPagoTotal: Math.max(Number(anterior.valorPagoTotal || 0), Number(item.valorPagoTotal || 0))
    });
  });

  return Array.from(mapa.values());
}

function mesclarAgendamentosSemDuplicar(listaA, listaB) {
  const mapa = new Map();
  const todos = [...(Array.isArray(listaA) ? listaA : []), ...(Array.isArray(listaB) ? listaB : [])];

  todos.forEach(raw => {
    const item = normalizarAgendamentoRemoto(raw);
    if (!item) return;

    const pixKey = item.paymentId ? `pix:${item.paymentId}` : "";
    const slotKey = item.data && item.horaInicio ? `slot:${item.data}::${item.horaInicio}` : "";
    const chaveExistente = (pixKey && mapa.has(pixKey))
      ? pixKey
      : ((slotKey && mapa.has(slotKey)) ? slotKey : (pixKey || slotKey || `id:${item.id || Math.random()}`));

    const anterior = mapa.get(chaveExistente);
    if (!anterior) {
      mapa.set(chaveExistente, item);
      if (pixKey && slotKey && chaveExistente === pixKey && !mapa.has(slotKey)) {
        mapa.set(slotKey, item);
      }
      return;
    }

    const totalEscolhido = Math.max(Number(anterior.valorTotal || 0), Number(item.valorTotal || 0));
    const sinalEscolhido = Math.max(Number(anterior.valorSinalPago || 0), Number(item.valorSinalPago || 0));
    const servicoEscolhido = (item.servico && item.servico.length >= (anterior.servico || "").length)
      ? item.servico
      : anterior.servico;

    const mesclado = {
      ...anterior,
      ...item,
      id: item.id ?? anterior.id,
      cliente: item.cliente && item.cliente !== "Cliente" ? item.cliente : anterior.cliente,
      servico: servicoEscolhido,
      paymentId: item.paymentId || anterior.paymentId || "",
      valorTotal: totalEscolhido,
      valorSinalPago: sinalEscolhido,
      sinalPago: Boolean(anterior.sinalPago || item.sinalPago || sinalEscolhido > 0),
      pagoIntegralmente: Boolean(anterior.pagoIntegralmente || item.pagoIntegralmente || (totalEscolhido > 0 && sinalEscolhido >= totalEscolhido)),
      cabeloInfo: item.cabeloInfo || anterior.cabeloInfo || "",
      observacaoItem: item.observacaoItem || anterior.observacaoItem || "",
      dificuldadeCabelo: item.dificuldadeCabelo || anterior.dificuldadeCabelo || "Medio",
      materialBaseSelecionado: item.materialBaseSelecionado || anterior.materialBaseSelecionado || null,
      materiaisAdicionais: (item.materiaisAdicionais && item.materiaisAdicionais.length) ? item.materiaisAdicionais : (anterior.materiaisAdicionais || []),
      materiaisBaixados: (item.materiaisBaixados && item.materiaisBaixados.length) ? item.materiaisBaixados : (anterior.materiaisBaixados || []),
      concluido: anterior.concluido ?? item.concluido
    };

    mapa.set(chaveExistente, mesclado);
    if (pixKey) mapa.set(pixKey, mesclado);
    if (slotKey) mapa.set(slotKey, mesclado);
  });

  const unicos = [];
  const vistosObj = new Set();
  mapa.forEach(val => {
    if (!vistosObj.has(val)) {
      vistosObj.add(val);
      unicos.push(val);
    }
  });
  return unicos;
}

function sincronizarPeriodoCalendarioComSistema(estadoAlvo) {
  if (!estadoAlvo || typeof estadoAlvo !== "object") return estadoAlvo;
  const hoje = obterDataSistemaReal();
  const chaveAtual = obterChaveAnoMesAtual();

  const anoAnterior = Number(estadoAlvo.anoAtual);
  const mesAnterior = Number(estadoAlvo.mesSelecionado);
  const tinhaPeriodoAnterior = !isNaN(anoAnterior) && !isNaN(mesAnterior);
  const chaveAnterior = tinhaPeriodoAnterior
    ? `${anoAnterior}-${String(mesAnterior + 1).padStart(2, "0")}`
    : chaveAtual;

  if (chaveAnterior !== chaveAtual) {
    estadoAlvo.anoAtual = hoje.ano;
    estadoAlvo.mesSelecionado = hoje.mes0;
    estadoAlvo.diaSelecionado = hoje.dia;
  } else {
    estadoAlvo.anoAtual = hoje.ano;
    if (typeof estadoAlvo.mesSelecionado !== "number") {
      estadoAlvo.mesSelecionado = hoje.mes0;
    }
    if (typeof estadoAlvo.diaSelecionado !== "number") {
      estadoAlvo.diaSelecionado = hoje.dia;
    }
  }
  estadoAlvo.ultimoAnoMesSistema = chaveAtual;
  return estadoAlvo;
}

function estadoInicial() {
  const hoje = obterDataSistemaReal();
  return {
    anoAtual: hoje.ano,
    mesSelecionado: hoje.mes0,
    diaSelecionado: hoje.dia,
    ultimoAnoMesSistema: obterChaveAnoMesAtual(),
    ajusteCaixa: 0,
    credenciais: {
      usuario: "Tábata",
      senha: ""
    },
    diasInfo: {},
    servicos: [],
    clientes: [
      { nome: "Ana Souza", cpf: "123.456.789-01", telefone: "(13) 99111-2233", endereco: "Centro, Itanhaém", preferencia: "Box Braids castanho" }
    ],
    estoque: [],
    registros: [],
    feitosHistorico: []
  };
}

let est = (() => {
  const base = estadoInicial();
  try {
    const raw = localStorage.getItem(CHAVE_LOCAL);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const combinado = {
      ...base,
      ...parsed,
      clientes: deduplicarClientes(parsed.clientes),
      registros: mesclarAgendamentosSemDuplicar(parsed.registros, []),
      servicos: Array.isArray(parsed.servicos) ? parsed.servicos.map(normalizarServicoRemoto).filter(Boolean) : [],
      estoque: Array.isArray(parsed.estoque) ? parsed.estoque.map(normalizarEstoqueRemoto).filter(Boolean) : [],
      feitosHistorico: mesclarFeitosSemDuplicar(parsed.feitosHistorico, []),
      credenciais: {
        ...base.credenciais,
        ...(parsed.credenciais || {})
      }
    };
    return sincronizarPeriodoCalendarioComSistema(combinado);
  } catch {
    return base;
  }
})();

let autenticadoNestaSessao = false;
let filtroSrvAtual = "Todos";
let filtroAgGeneroAtual = "Feminino";
let idxEdicaoAg = -1;
let terminoEditadoManual = false;
let sinalEditadoManual = false;
let timerSyncBackground = null;
let syncEmAndamento = false;
let syncPendente = false;
let downloadEmAndamento = false;
let _intervaloAutoSync = null;
let _autoSyncRodando = false;

function headersSupa(extra = {}) {
  const headers = {
    "Content-Type": "application/json",
    "apikey": SUPABASE_KEY,
    ...extra
  };
  if (typeof SUPABASE_KEY === "string" && SUPABASE_KEY.startsWith("eyJ")) {
    headers["Authorization"] = `Bearer ${SUPABASE_KEY}`;
  }
  return headers;
}

async function upsertRapido(tabela, linha, onConflictCol = "") {
  const urlBase = `${SUPABASE_URL}/rest/v1/${tabela}`;
  const queryConflict = onConflictCol ? `?on_conflict=${encodeURIComponent(onConflictCol)}` : "";
  const res = await fetch(`${urlBase}${queryConflict}`, {
    method: "POST",
    headers: headersSupa({
      "Prefer": onConflictCol ? "resolution=merge-duplicates,return=minimal" : "return=minimal"
    }),
    body: JSON.stringify(linha)
  });
  if (res.ok || res.status === 409) return;
  const errTxt = await res.text().catch(() => "");
  if (
    errTxt.includes("23505") ||
    errTxt.includes("duplicate key") ||
    errTxt.includes("42P10") ||
    errTxt.includes("no unique or exclusion constraint")
  ) {
    return;
  }
  throw new Error(`${tabela} HTTP ${res.status}: ${errTxt}`);
}

async function buscarCredencialNoBanco() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_credenciais?id=eq.principal&select=id,usuario,senha`, {
      signal: controller.signal,
      headers: headersSupa()
    });
    clearTimeout(timeout);
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0]) {
        const cred = {
          usuario: String(rows[0].usuario || "").trim(),
          senha: String(rows[0].senha || "").trim()
        };
        if (cred.usuario || cred.senha) {
          est.credenciais = cred;
          try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
          const uInput = document.getElementById("loginUser");
          if (uInput && !uInput.value && cred.usuario) {
            uInput.value = cred.usuario;
          }
          return { ok: true, cred };
        }
      }
      return { ok: true, cred: null };
    }
    return { ok: false, status: res.status, cred: est.credenciais || null };
  } catch {
    clearTimeout(timeout);
    return { ok: false, status: 0, cred: est.credenciais || null };
  }
}

async function salvarCredencialNoBanco(novoU, novaS) {
  await upsertRapido(
    "agenda_credenciais",
    {
      id: "principal",
      usuario: novoU,
      senha: novaS
    },
    "id"
  );
}

function aplicarTelaLogin() {
  const telaLogin = document.getElementById("telaLogin");
  const appPrincipal = document.getElementById("appPrincipal");
  sincronizarPeriodoCalendarioComSistema(est);
  if (autenticadoNestaSessao) {
    telaLogin.classList.add("oculto");
    appPrincipal.classList.remove("oculto");
    if (typeof renderTudo === "function") renderTudo();
  } else {
    appPrincipal.classList.add("oculto");
    telaLogin.classList.remove("oculto");
    const uInput = document.getElementById("loginUser");
    if (uInput && !uInput.value) {
      uInput.value = est.credenciais.usuario || "Tábata";
    }
  }
  if (typeof atualizarEstadoVinil === "function") atualizarEstadoVinil();
}

async function efetuarLogin(ev) {
  ev.preventDefault();
  const u = (document.getElementById("loginUser").value || "").trim();
  const s = (document.getElementById("loginPass").value || "").trim();
  const erro = document.getElementById("loginErro");
  const btnEntrar = document.getElementById("btnEntrarLogin");

  erro.classList.add("oculto");
  if (btnEntrar) btnEntrar.disabled = true;

  try {
    let usuarioEsperado = String(est.credenciais.usuario || "").trim();
    let senhaEsperada = String(est.credenciais.senha || "").trim();

    const uLocalOk = Boolean(usuarioEsperado) && normTxt(u) === normTxt(usuarioEsperado);
    const sLocalOk = Boolean(senhaEsperada) && s === senhaEsperada;

    if (uLocalOk && sLocalOk) {
      autenticadoNestaSessao = true;
      erro.classList.add("oculto");
      document.getElementById("loginPass").value = "";
      aplicarTelaLogin();
      if (typeof iniciarMusicaAutomaticaPosLogin === "function") iniciarMusicaAutomaticaPosLogin();
      buscarCredencialNoBanco().then(() => baixarSupabase()).catch(() => {});
      return;
    }

    const resBanco = await buscarCredencialNoBanco();
    const credBanco = resBanco.cred;
    usuarioEsperado = String(credBanco?.usuario || usuarioEsperado || "").trim();
    senhaEsperada = String(credBanco?.senha || senhaEsperada || "").trim();

    if (!resBanco.ok && !senhaEsperada) {
      const detalhe = resBanco.status ? ` (Erro ${resBanco.status})` : "";
      erro.textContent = `Não foi possível consultar a senha no Supabase${detalhe}. Verifique a conexão e tente novamente.`;
      erro.classList.remove("oculto");
      return;
    }

    const uOk = normTxt(u) === normTxt(usuarioEsperado);
    const sOk = Boolean(senhaEsperada) && s === senhaEsperada;

    if (uOk && sOk) {
      est.credenciais = { usuario: usuarioEsperado, senha: senhaEsperada };
      try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
      autenticadoNestaSessao = true;
      erro.classList.add("oculto");
      document.getElementById("loginPass").value = "";
      aplicarTelaLogin();
      if (typeof iniciarMusicaAutomaticaPosLogin === "function") iniciarMusicaAutomaticaPosLogin();
      baixarSupabase();
    } else {
      erro.textContent = "Usuário ou senha inválidos.";
      erro.classList.remove("oculto");
    }
  } finally {
    if (btnEntrar) btnEntrar.disabled = false;
  }
}

function sairParaLogin() {
  autenticadoNestaSessao = false;
  if (typeof audioPlayer !== "undefined") audioPlayer.pause();
  if (typeof tocandoMusica !== "undefined") tocandoMusica = false;
  aplicarTelaLogin();
}

async function salvarNovaCredencial() {
  const novoU = document.getElementById("credNovoUser").value.trim();
  const novaS = document.getElementById("credNovaSenha").value.trim();
  if (!novoU || !novaS) {
    alert("Preencha o novo usuário e a nova senha.");
    return;
  }
  try {
    await salvarCredencialNoBanco(novoU, novaS);
    est.credenciais = { usuario: novoU, senha: novaS };
    document.getElementById("credNovaSenha").value = "";
    try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
    alert("Login e senha salvos na tabela agenda_credenciais do Supabase!");
  } catch {
    alert("Não foi possível salvar no Supabase. Verifique a tabela agenda_credenciais e as permissões.");
  }
}

async function sincronizarClienteUnicoNoBanco(cli) {
  const nomeLimpo = extrairNomeLimpoCliente(cli.nome || "");
  const cpfDig = soDigitos(cli.cpf || "");
  const telDig = soDigitos(cli.telefone || "");
  if (!nomeLimpo && !cpfDig && !telDig) return;

  const payload = {
    nome: nomeLimpo || "Cliente",
    cpf: String(cli.cpf || "").trim(),
    telefone: String(cli.telefone || "").trim(),
    endereco: String(cli.endereco || "").trim(),
    preferencia: String(cli.preferencia || "").trim()
  };

  try {
    const resAll = await fetch(`${SUPABASE_URL}/rest/v1/agenda_clientes?select=id,nome,cpf,telefone&limit=1000`, {
      headers: headersSupa()
    });
    if (resAll.ok) {
      const rows = await resAll.json();
      if (Array.isArray(rows)) {
        const match = rows.find(r => {
          const rCpf = soDigitos(r.cpf || "");
          const rTel = soDigitos(r.telefone || "");
          const rNome = normTxt(extrairNomeLimpoCliente(r.nome || ""));
          if (cpfDig && rCpf && cpfDig === rCpf) return true;
          if (!cpfDig && telDig && rTel && telDig === rTel) return true;
          if (!cpfDig && !telDig && nomeLimpo && rNome && normTxt(nomeLimpo) === rNome) return true;
          return false;
        });

        if (match && match.id !== undefined && match.id !== null) {
          await fetch(`${SUPABASE_URL}/rest/v1/agenda_clientes?id=eq.${encodeURIComponent(match.id)}`, {
            method: "PATCH",
            headers: headersSupa({ "Prefer": "return=minimal" }),
            body: JSON.stringify(payload)
          });
          return;
        }
      }
    }
  } catch {}

  await upsertRapido("agenda_clientes", payload);
}

async function enviarClientesParaSupabase() {
  const itens = deduplicarClientes(est.clientes);
  est.clientes = itens;
  if (!itens.length) return;
  for (const c of itens) {
    await sincronizarClienteUnicoNoBanco(c);
  }
}

async function enviarAgendamentosParaSupabase() {
  const itens = mesclarAgendamentosSemDuplicar(est.registros, [])
    .filter(r => r.data && ehDataISOValida(r.data) && r.cliente && !r.concluido);
  est.registros = itens;

  let existentesNoBanco = [];
  try {
    const resExist = await fetch(`${SUPABASE_URL}/rest/v1/agenda_agendamentos?select=id,data,hora_inicio,cliente,servico&limit=1000`, {
      headers: headersSupa()
    });
    if (resExist.ok) {
      const rows = await resExist.json();
      if (Array.isArray(rows)) existentesNoBanco = rows;
    }
  } catch {}

  const comId = [];
  const semId = [];

  itens.forEach(r => {
    const rotuloCliente = r.paymentId
      ? `${r.cliente} (${r.telefone || ""}) [PIX ${r.paymentId}]`.replace(/\s+\(\)\s+/, " ")
      : r.cliente;

    let idAlvo = (r.id !== undefined && r.id !== null && !isNaN(Number(r.id))) ? Number(r.id) : null;
    if (!idAlvo && existentesNoBanco.length) {
      const matchBanco = existentesNoBanco.find(b => {
        const bData = String(b.data || "").trim();
        const bHora = String(b.hora_inicio || "").slice(0, 5);
        const bPix = extrairPixIdCliente(b.cliente || "");
        const bCli = normTxt(extrairNomeLimpoCliente(b.cliente || ""));
        if (r.paymentId && bPix && r.paymentId === bPix) return true;
        if (bData === r.data && bHora === r.horaInicio && (!bCli || bCli === normTxt(r.cliente))) return true;
        return false;
      });
      if (matchBanco && matchBanco.id !== undefined && matchBanco.id !== null) {
        idAlvo = Number(matchBanco.id);
        r.id = idAlvo;
      }
    }

    const baseObj = {
      data: String(r.data),
      hora_inicio: String(r.horaInicio || "09:00"),
      hora_termino: String(r.horaTermino || ""),
      duracao_min: parseInt(r.duracaoMin || 120, 10),
      folga_min: parseInt(r.folgaMin || 60, 10),
      bloqueio_dia: Boolean(r.bloqueioDia),
      servico: String(r.servico || "Trança"),
      cliente: String(rotuloCliente).trim()
    };
    if (idAlvo !== null) {
      comId.push({ ...baseObj, id: idAlvo });
    } else {
      semId.push(baseObj);
    }
  });

  if (comId.length) {
    await upsertRapido("agenda_agendamentos", comId, "id");
  }
  if (semId.length) {
    await upsertRapido("agenda_agendamentos", semId);
  }
}

async function enviarEstoqueParaSupabase() {
  const itens = (est.estoque || [])
    .map(normalizarEstoqueRemoto)
    .filter(Boolean);
  if (!itens.length) return;

  const linhasCompletas = itens.map(it => ({
    nome: String(it.nome),
    categoria_material: String(it.categoriaMaterial || "Jumbo"),
    tipo_modelo: String(it.tipoModelo || it.nome),
    cor: String(it.cor || ""),
    tamanho: String(it.tamanho || ""),
    quantidade: Math.max(0, parseInt(it.quantidade || 0, 10)),
    preco_unitario: lerNumero(it.precoUnitario, 0)
  }));

  try {
    await upsertRapido("agenda_estoque", linhasCompletas, "nome");
  } catch {
    const linhasBasicas = itens.map(it => ({
      nome: String(it.nome),
      quantidade: Math.max(0, parseInt(it.quantidade || 0, 10)),
      preco_unitario: lerNumero(it.precoUnitario, 0)
    }));
    await upsertRapido("agenda_estoque", linhasBasicas, "nome");
  }
}

async function enviarDiasParaSupabase() {
  const entries = Object.entries(est.diasInfo || {}).filter(([data]) => ehDataISOValida(data));
  if (!entries.length) return;
  const linhas = entries.map(([data, info]) => ({
    data,
    fechado_manual: Boolean(info?.fechado),
    observacao: String(info?.obs || "")
  }));
  await upsertRapido("agenda_dias", linhas, "data");
}

async function enviarFeitoUnicoParaSupabase(item) {
  const normalizado = normalizarFeitoRemoto(item);
  if (!normalizado) return;
  const chave = normalizado.chaveUnica || gerarChaveUnicaFeito(normalizado);
  normalizado.chaveUnica = chave;

  const payload = {
    chave_unica: chave,
    data: String(normalizado.data || ""),
    hora_inicio: String(normalizado.horaInicio || ""),
    hora_termino: String(normalizado.horaTermino || ""),
    duracao_min: parseInt(normalizado.duracaoMin || 120, 10),
    folga_min: parseInt(normalizado.folgaMin || 60, 10),
    servico: String(normalizado.servico || ""),
    cliente: String(normalizado.cliente || ""),
    payment_id: String(normalizado.paymentId || ""),
    cabelo_info: String(normalizado.cabeloInfo || ""),
    observacao_item: String(normalizado.observacaoItem || ""),
    dificuldade_cabelo: String(normalizado.dificuldadeCabelo || "Medio"),
    valor_total: lerNumero(normalizado.valorTotal, 0),
    valor_sinal_pago: lerNumero(normalizado.valorSinalPago, 0),
    valor_pago_antes_conclusao: lerNumero(normalizado.valorPagoAntesConclusao, 0),
    valor_restante_recebido_na_conclusao: lerNumero(normalizado.valorRestanteRecebidoNaConclusao, 0),
    valor_pago_total: lerNumero(normalizado.valorPagoTotal, normalizado.valorTotal || 0),
    concluido_em: String(normalizado.concluidoEm || ""),
    origem: String(normalizado.origem || "AGENDA_WEB")
  };

  await upsertRapido("agenda_feitos", payload, "chave_unica");
}

async function enviarFeitosParaSupabase() {
  const feitosArr = mesclarFeitosSemDuplicar(est.feitosHistorico, []);
  est.feitosHistorico = feitosArr;
  if (!feitosArr.length) return;
  for (const item of feitosArr) {
    await enviarFeitoUnicoParaSupabase(item);
  }
}

async function removerFeitoNoSupabase(item) {
  if (!item) return;
  const chave = gerarChaveUnicaFeito(item);
  try {
    if (chave) {
      await fetch(`${SUPABASE_URL}/rest/v1/agenda_feitos?chave_unica=eq.${encodeURIComponent(chave)}`, {
        method: "DELETE",
        headers: headersSupa()
      });
    }
    if (item.data && item.horaInicio && item.cliente) {
      await fetch(
        `${SUPABASE_URL}/rest/v1/agenda_feitos?data=eq.${encodeURIComponent(item.data)}&hora_inicio=eq.${encodeURIComponent(item.horaInicio)}&cliente=eq.${encodeURIComponent(item.cliente)}`,
        {
          method: "DELETE",
          headers: headersSupa()
        }
      );
    }
  } catch {}
}

async function limparFeitosNoSupabase() {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/agenda_feitos?id=gt.0`, {
      method: "DELETE",
      headers: headersSupa()
    });
  } catch {}
}

async function buscarFeitosDiretoDoBanco() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_feitos?select=*&order=id.desc&limit=1000`, {
      headers: headersSupa()
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows)) {
        return {
          ok: true,
          itens: mesclarFeitosSemDuplicar(rows, [])
        };
      }
    }
  } catch {}
  return { ok: false, itens: [] };
}

async function salvarEstadoSemAgendamentosFantasma() {
  sincronizarPeriodoCalendarioComSistema(est);
  est.clientes = deduplicarClientes(est.clientes);
  est.registros = mesclarAgendamentosSemDuplicar(est.registros, []).filter(r => !r.concluido);
  const { feitosHistorico, credenciais, ...dadosSemFeitos } = est;
  await upsertRapido(
    "agenda_estado",
    {
      id: "principal",
      dados: dadosSemFeitos
    },
    "id"
  );
}

async function enviarSupabase() {
  if (syncEmAndamento) {
    syncPendente = true;
    return;
  }
  if (downloadEmAndamento) {
    syncPendente = true;
    return;
  }
  syncEmAndamento = true;
  try {
    await salvarEstadoSemAgendamentosFantasma();
    await Promise.allSettled([
      enviarClientesParaSupabase(),
      enviarAgendamentosParaSupabase(),
      enviarEstoqueParaSupabase(),
      enviarDiasParaSupabase(),
      enviarFeitosParaSupabase()
    ]);
    const elSync = document.getElementById("statusSync");
    if (elSync && (typeof tocandoMusica === "undefined" || !tocandoMusica)) {
      elSync.textContent = "Sincronizado com Supabase";
    }
  } catch {
    const elSync = document.getElementById("statusSync");
    if (elSync && (typeof tocandoMusica === "undefined" || !tocandoMusica)) {
      elSync.textContent = "Salvo localmente (offline)";
    }
  } finally {
    syncEmAndamento = false;
    if (syncPendente) {
      syncPendente = false;
      enviarSupabase();
    }
  }
}

async function buscarServicosDiretoDoBanco() {
  const mapa = new Map();

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_servicos?select=*&order=id.asc&limit=1000`, {
      headers: headersSupa()
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows)) {
        rows.forEach(r => {
          const item = normalizarServicoRemoto(r);
          if (item) mapa.set(chaveServico(item), item);
        });
      }
    }
  } catch {}

  try {
    const resEst = await fetch(`${SUPABASE_URL}/rest/v1/agenda_estado?id=eq.principal&select=dados`, {
      headers: headersSupa()
    });
    if (resEst.ok) {
      const rowsEst = await resEst.json();
      const dados = rowsEst?.[0]?.dados;
      const listas = [dados?.servicos, dados?.catalogo, dados?.servicosCatalogo];
      listas.forEach(lista => {
        if (Array.isArray(lista)) {
          lista.forEach(r => {
            const item = normalizarServicoRemoto(r);
            if (item) {
              const k = chaveServico(item);
              if (!mapa.has(k)) mapa.set(k, item);
            }
          });
        }
      });
    }
  } catch {}

  return Array.from(mapa.values());
}

async function buscarEstoqueDiretoDoBanco() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_estoque?select=*&order=id.asc&limit=1000`, {
      headers: headersSupa()
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.map(normalizarEstoqueRemoto).filter(Boolean);
      }
    }
  } catch {}
  return null;
}

async function buscarClientesDiretoDoBanco() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_clientes?select=*&order=id.asc&limit=1000`, {
      headers: headersSupa()
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        return deduplicarClientes(rows.map(r => ({
          nome: String(r.nome || "").trim(),
          cpf: r.cpf || "",
          telefone: r.telefone || "",
          endereco: r.endereco || "",
          preferencia: r.preferencia || ""
        })));
      }
    }
  } catch {}
  return null;
}

async function buscarAgendamentosDiretoDoBanco() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_agendamentos?select=*&order=id.asc&limit=1000`, {
      headers: headersSupa()
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows)) {
        return {
          ok: true,
          itens: rows.map(normalizarAgendamentoRemoto).filter(Boolean)
        };
      }
    }
  } catch {}
  return { ok: false, itens: [] };
}

async function buscarDiasDiretoDoBanco() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_dias?select=*&limit=1000`, {
      headers: headersSupa()
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const mapa = {};
        rows.forEach(r => {
          if (r.data && ehDataISOValida(r.data)) {
            mapa[r.data] = {
              fechado: Boolean(r.fechado_manual),
              obs: r.observacao || ""
            };
          }
        });
        return mapa;
      }
    }
  } catch {}
  return null;
}

async function puxarServicosAutomatico() {
  document.getElementById("statusSync").textContent = "Puxando serviços do Supabase...";
  const remotos = await buscarServicosDiretoDoBanco();
  if (remotos.length > 0) {
    est.servicos = remotos;
    try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
    if (autenticadoNestaSessao && typeof renderTudo === "function") renderTudo();
    document.getElementById("statusSync").textContent = `Serviços puxados (${remotos.length})`;
  } else {
    document.getElementById("statusSync").textContent = "Sem serviços cadastrados no Supabase";
  }
}

function jaEstaConcluidoNoHistorico(item) {
  const feitosArr = Array.isArray(est.feitosHistorico) ? est.feitosHistorico : [];
  if (!item || !feitosArr.length) return false;
  const chaveItem = gerarChaveUnicaFeito(item);
  return feitosArr.some(f =>
    (chaveItem && gerarChaveUnicaFeito(f) === chaveItem) ||
    (item.paymentId && f.paymentId && item.paymentId === f.paymentId) ||
    (f.data === item.data && f.horaInicio === item.horaInicio && normTxt(f.cliente) === normTxt(item.cliente) && f.servico === item.servico)
  );
}

function temMudancaVisualSignificativa(antes, depois) {
  const countFeitosA = (antes.feitosHistorico || []).length;
  const countFeitosB = (depois.feitosHistorico || []).length;
  if (countFeitosA !== countFeitosB) return true;

  const countAgA = (antes.registros || []).length;
  const countAgB = (depois.registros || []).length;
  if (countAgA !== countAgB) return true;

  if (Number(antes.ajusteCaixa || 0) !== Number(depois.ajusteCaixa || 0)) return true;

  const chavesFeitosA = (antes.feitosHistorico || []).map(gerarChaveUnicaFeito).sort().join("|");
  const chavesFeitosB = (depois.feitosHistorico || []).map(gerarChaveUnicaFeito).sort().join("|");
  if (chavesFeitosA !== chavesFeitosB) return true;

  const resumoAgA = (antes.registros || []).map(r => `${r.data}|${r.horaInicio}|${r.cliente}|${r.valorTotal}|${r.valorSinalPago}|${r.pagoIntegralmente}`).sort().join(";");
  const resumoAgB = (depois.registros || []).map(r => `${r.data}|${r.horaInicio}|${r.cliente}|${r.valorTotal}|${r.valorSinalPago}|${r.pagoIntegralmente}`).sort().join(";");
  return resumoAgA !== resumoAgB;
}

async function baixarSupabase() {
  if (downloadEmAndamento) return;
  downloadEmAndamento = true;
  try {
    const feitosLocais = mesclarFeitosSemDuplicar(est.feitosHistorico, []);
    const ativosLocaisAntes = Array.isArray(est.registros) ? est.registros.filter(r => !r.concluido) : [];
    const mesSelecionadoAnterior = est.mesSelecionado;
    const diaSelecionadoAnterior = est.diaSelecionado;
    const ultimoMesSistemaAnterior = est.ultimoAnoMesSistema;

    let registrosDoEstado = [];
    let clientesDoEstado = [];

    const res = await fetch(`${SUPABASE_URL}/rest/v1/agenda_estado?id=eq.principal&select=dados`, {
      headers: headersSupa()
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0] && rows[0].dados) {
        const base = estadoInicial();
        const rem = rows[0].dados;
        registrosDoEstado = Array.isArray(rem.registros)
          ? rem.registros.map(normalizarAgendamentoRemoto).filter(Boolean)
          : [];
        clientesDoEstado = deduplicarClientes(rem.clientes);

        est = {
          ...base,
          ...rem,
          clientes: clientesDoEstado.length ? clientesDoEstado : deduplicarClientes(est.clientes),
          servicos: Array.isArray(rem.servicos) ? rem.servicos.map(normalizarServicoRemoto).filter(Boolean) : est.servicos,
          estoque: Array.isArray(rem.estoque) ? rem.estoque.map(normalizarEstoqueRemoto).filter(Boolean) : est.estoque,
          feitosHistorico: feitosLocais,
          credenciais: {
            ...base.credenciais,
            ...(est.credenciais || {}),
            ...(rem.credenciais || {})
          }
        };

        const chaveAtual = obterChaveAnoMesAtual();
        if (ultimoMesSistemaAnterior === chaveAtual) {
          if (typeof mesSelecionadoAnterior === "number") est.mesSelecionado = mesSelecionadoAnterior;
          if (typeof diaSelecionadoAnterior === "number") est.diaSelecionado = diaSelecionadoAnterior;
        }
        sincronizarPeriodoCalendarioComSistema(est);
      }
    }

    const [remotos, estRem, cliRem, respAg, diasRem, respFeitos] = await Promise.all([
      buscarServicosDiretoDoBanco(),
      buscarEstoqueDiretoDoBanco(),
      buscarClientesDiretoDoBanco(),
      buscarAgendamentosDiretoDoBanco(),
      buscarDiasDiretoDoBanco(),
      buscarFeitosDiretoDoBanco()
    ]);

    if (remotos.length > 0) est.servicos = remotos;
    if (estRem) est.estoque = estRem;
    if (cliRem && cliRem.length > 0) {
      est.clientes = deduplicarClientes(cliRem);
    } else {
      est.clientes = deduplicarClientes(est.clientes);
    }

    if (respFeitos.ok) {
      est.feitosHistorico = mesclarFeitosSemDuplicar(respFeitos.itens, feitosLocais);
    } else {
      est.feitosHistorico = feitosLocais;
    }

    if (respAg.ok) {
      const tabelaAg = respAg.itens;
      const enriquecidos = mesclarAgendamentosSemDuplicar(registrosDoEstado, ativosLocaisAntes);
      est.registros = mesclarAgendamentosSemDuplicar(tabelaAg, [])
        .filter(itemBanco => !itemBanco.concluido && !jaEstaConcluidoNoHistorico(itemBanco))
        .map(itemBanco => {
          const matchLocal = enriquecidos.find(loc =>
            (itemBanco.paymentId && loc.paymentId && itemBanco.paymentId === loc.paymentId) ||
            (itemBanco.data && itemBanco.horaInicio && itemBanco.data === loc.data && itemBanco.horaInicio === loc.horaInicio)
          );
          if (!matchLocal) return itemBanco;
          return {
            ...itemBanco,
            valorTotal: Math.max(Number(itemBanco.valorTotal || 0), Number(matchLocal.valorTotal || 0)),
            valorSinalPago: Math.max(Number(itemBanco.valorSinalPago || 0), Number(matchLocal.valorSinalPago || 0)),
            sinalPago: Boolean(itemBanco.sinalPago || matchLocal.sinalPago),
            pagoIntegralmente: Boolean(itemBanco.pagoIntegralmente || matchLocal.pagoIntegralmente),
            observacaoItem: itemBanco.observacaoItem || matchLocal.observacaoItem || "",
            cabeloInfo: itemBanco.cabeloInfo || matchLocal.cabeloInfo || "",
            dificuldadeCabelo: itemBanco.dificuldadeCabelo || matchLocal.dificuldadeCabelo || "Medio",
            materialBaseSelecionado: itemBanco.materialBaseSelecionado || matchLocal.materialBaseSelecionado || null,
            materiaisAdicionais: (itemBanco.materiaisAdicionais && itemBanco.materiaisAdicionais.length) ? itemBanco.materiaisAdicionais : (matchLocal.materiaisAdicionais || []),
            materiaisBaixados: (itemBanco.materiaisBaixados && itemBanco.materiaisBaixados.length) ? itemBanco.materiaisBaixados : (matchLocal.materiaisBaixados || []),
            concluido: false
          };
        });
    } else {
      est.registros = mesclarAgendamentosSemDuplicar(registrosDoEstado, ativosLocaisAntes)
        .filter(r => !r.concluido && !jaEstaConcluidoNoHistorico(r));
    }

    if (typeof concluirAgendamentosDiasPassados === "function") {
      concluirAgendamentosDiasPassados();
    }

    if (diasRem) est.diasInfo = { ...(est.diasInfo || {}), ...diasRem };
    sincronizarPeriodoCalendarioComSistema(est);

    try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}

    const estadoPosDownload = {
      feitosHistorico: est.feitosHistorico,
      registros: est.registros,
      ajusteCaixa: est.ajusteCaixa
    };
    const estadoPreDownload = {
      feitosHistorico: feitosLocais,
      registros: ativosLocaisAntes,
      ajusteCaixa: est.ajusteCaixa
    };

    const formAgEl = document.getElementById("formAg");
    const formFechado = !formAgEl || formAgEl.classList.contains("oculto");
    if (autenticadoNestaSessao && formFechado && typeof renderTudo === "function" && temMudancaVisualSignificativa(estadoPreDownload, estadoPosDownload)) {
      renderTudo();
    }

    const elSync = document.getElementById("statusSync");
    if (elSync && (typeof tocandoMusica === "undefined" || !tocandoMusica)) {
      elSync.textContent = `Sincronizado (${est.servicos.length} variações)`;
    }
  } catch {
    const elSync = document.getElementById("statusSync");
    if (elSync && (typeof tocandoMusica === "undefined" || !tocandoMusica)) {
      elSync.textContent = "Modo local";
    }
  } finally {
    downloadEmAndamento = false;
    if (syncPendente && !syncEmAndamento) {
      syncPendente = false;
      enviarSupabase();
    }
  }
}

async function sincronizarAgora() {
  await baixarSupabase();
  await enviarSupabase();
}

function persistirTudo() {
  sincronizarPeriodoCalendarioComSistema(est);
  est.clientes = deduplicarClientes(est.clientes);
  est.registros = mesclarAgendamentosSemDuplicar(est.registros, []).filter(r => !r.concluido);
  try {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est));
  } catch {}
  if (timerSyncBackground) clearTimeout(timerSyncBackground);
  timerSyncBackground = setTimeout(() => {
    enviarSupabase();
  }, 200);
}

async function executarAutoSyncSilencioso() {
  if (_autoSyncRodando || syncEmAndamento || downloadEmAndamento) return;
  if (typeof autenticadoNestaSessao !== "undefined" && !autenticadoNestaSessao) return;
  const formAg = document.getElementById("formAg");
  if (formAg && !formAg.classList.contains("oculto")) return;

  sincronizarPeriodoCalendarioComSistema(est);

  _autoSyncRodando = true;
  try {
    await baixarSupabase();
  } finally {
    _autoSyncRodando = false;
  }
}

function iniciarSincronizacaoAutomaticaBidirecional(intervaloMs = 15000) {
  if (_intervaloAutoSync) clearInterval(_intervaloAutoSync);

  _intervaloAutoSync = setInterval(() => {
    executarAutoSyncSilencioso().catch(() => {});
  }, intervaloMs);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      executarAutoSyncSilencioso().catch(() => {});
    }
  });

  window.addEventListener("focus", () => {
    executarAutoSyncSilencioso().catch(() => {});
  });
}

(function ativarAutoSyncAoCarregar() {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => iniciarSincronizacaoAutomaticaBidirecional(15000));
  } else {
    iniciarSincronizacaoAutomaticaBidirecional(15000);
  }
})();
