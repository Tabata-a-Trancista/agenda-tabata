const SUPABASE_URL = "https://fhgaezrrhddiydtqqoar.supabase.co";
const SUPABASE_KEY = "sb_publishable_pvG6ItIdzc6uY3ZZ3z1hNA_eGECB_Ku";
const CHAVE_LOCAL = "agenda_tabata_mobile_state_v14";
const CHAVE_AUTH_SUPABASE = "agenda_tabata_supabase_auth_v1";
const EMAIL_ADMIN_SUPABASE = "tabataaretha91@gmail.com";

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

  const qtdBruta = parseInt(lerNumero(it.quantidade ?? 0, 0), 10);

  return {
    id: it.id ?? null,
    nome,
    categoriaMaterial,
    tipoModelo: tipoModelo || nome,
    cor,
    tamanho,
    quantidade: isNaN(qtdBruta) ? 0 : qtdBruta,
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

function normalizarAceitaAdicionalTipo(rawAdicional, materialBaseTipo = "nenhum", variacao = "", nomeServico = "") {
  const n = normTxt(rawAdicional || "");
  if (n === "ambos" || n === "jumbo_ou_fibra" || n === "todos") return "ambos";
  if (n === "fibra") return "fibra";
  if (n === "jumbo") return "jumbo";
  if (n === "nenhum" || n === "nao" || n === "bloqueado") return "nenhum";

  const combinado = normTxt(`${variacao} ${nomeServico}`);
  if (combinado.includes("entrelac") && combinado.includes("fibra")) {
    return "fibra";
  }
  return "ambos";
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
    variacao,
    nome
  );

  const permiteJumbo = s.permite_jumbo !== undefined
    ? Boolean(s.permite_jumbo)
    : (s.permiteJumbo !== undefined ? Boolean(s.permiteJumbo) : true);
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
      usuario: EMAIL_ADMIN_SUPABASE,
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

let sessaoSupabaseAuth = (() => {
  try {
    const raw = localStorage.getItem(CHAVE_AUTH_SUPABASE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.access_token ? parsed : null;
  } catch {
    return null;
  }
})();

function salvarSessaoSupabaseAuth(sessao) {
  sessaoSupabaseAuth = sessao && sessao.access_token ? sessao : null;
  try {
    if (sessaoSupabaseAuth) {
      localStorage.setItem(CHAVE_AUTH_SUPABASE, JSON.stringify(sessaoSupabaseAuth));
    } else {
      localStorage.removeItem(CHAVE_AUTH_SUPABASE);
    }
  } catch {}
}

function obterTokenAtivoSupabase() {
  if (!sessaoSupabaseAuth || !sessaoSupabaseAuth.access_token) return "";
  const exp = Number(sessaoSupabaseAuth.expires_at || 0);
  const agoraSeg = Math.floor(Date.now() / 1000);
  if (exp && agoraSeg >= exp - 30) return "";
  return sessaoSupabaseAuth.access_token;
}

async function renovarSessaoSupabaseAuth() {
  if (!sessaoSupabaseAuth || !sessaoSupabaseAuth.refresh_token) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY
      },
      body: JSON.stringify({ refresh_token: sessaoSupabaseAuth.refresh_token })
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data || !data.access_token) return false;
    salvarSessaoSupabaseAuth({
      access_token: data.access_token,
      refresh_token: data.refresh_token || sessaoSupabaseAuth.refresh_token,
      expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600)),
      email: data.user?.email || EMAIL_ADMIN_SUPABASE
    });
    return true;
  } catch {
    return false;
  }
}

async function restaurarSessaoSupabaseAuth() {
  if (!sessaoSupabaseAuth) {
    autenticadoNestaSessao = false;
    return false;
  }
  let token = obterTokenAtivoSupabase();
  if (!token) {
    const renovou = await renovarSessaoSupabaseAuth();
    token = renovou ? obterTokenAtivoSupabase() : "";
  }
  if (!token) {
    salvarSessaoSupabaseAuth(null);
    autenticadoNestaSessao = false;
    return false;
  }
  autenticadoNestaSessao = true;
  return true;
}

function headersSupa(extra = {}) {
  const token = obterTokenAtivoSupabase();
  const headers = {
    "Content-Type": "application/json",
    "apikey": SUPABASE_KEY,
    ...extra
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  } else if (typeof SUPABASE_KEY === "string" && SUPABASE_KEY.startsWith("eyJ")) {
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
  return { ok: true, cred: { usuario: EMAIL_ADMIN_SUPABASE, senha: "" } };
}

async function salvarCredencialNoBanco(novoU, novaS) {
  const emailAlvo = (novoU || "").includes("@") ? novoU.trim() : EMAIL_ADMIN_SUPABASE;
  const token = obterTokenAtivoSupabase();
  if (!token) {
    throw new Error("Sessão Supabase Auth não encontrada.");
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_KEY,
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({ email: emailAlvo, password: novaS })
  });
  if (!res.ok) {
    const errTxt = await res.text().catch(() => "");
    throw new Error(`Auth HTTP ${res.status}: ${errTxt}`);
  }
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
      uInput.value = sessaoSupabaseAuth?.email || EMAIL_ADMIN_SUPABASE;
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
    const emailLogin = u.includes("@") ? u : EMAIL_ADMIN_SUPABASE;
    if (!s) {
      erro.textContent = "Informe a senha.";
      erro.classList.remove("oculto");
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY
      },
      body: JSON.stringify({ email: emailLogin, password: s })
    });
    clearTimeout(timeout);

    if (!res.ok) {
      erro.textContent = "E-mail/usuário ou senha inválidos.";
      erro.classList.remove("oculto");
      return;
    }

    const data = await res.json();
    salvarSessaoSupabaseAuth({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600)),
      email: data.user?.email || emailLogin
    });

    est.credenciais = { usuario: data.user?.email || emailLogin, senha: "" };
    try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}

    autenticadoNestaSessao = true;
    erro.classList.add("oculto");
    document.getElementById("loginPass").value = "";
    aplicarTelaLogin();
    if (typeof iniciarMusicaAutomaticaPosLogin === "function") iniciarMusicaAutomaticaPosLogin();
    if (typeof baixarSupabase === "function") baixarSupabase().catch(() => {});
  } catch {
    erro.textContent = "Não foi possível autenticar no Supabase. Verifique a conexão.";
    erro.classList.remove("oculto");
  } finally {
    if (btnEntrar) btnEntrar.disabled = false;
  }
}

function sairParaLogin() {
  const token = obterTokenAtivoSupabase();
  autenticadoNestaSessao = false;
  salvarSessaoSupabaseAuth(null);
  if (typeof audioPlayer !== "undefined") audioPlayer.pause();
  if (typeof tocandoMusica !== "undefined") tocandoMusica = false;
  aplicarTelaLogin();
  if (token) {
    fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${token}`
      }
    }).catch(() => {});
  }
}

async function salvarNovaCredencial() {
  const novoU = document.getElementById("credNovoUser").value.trim();
  const novaS = document.getElementById("credNovaSenha").value.trim();
  if (!novoU || !novaS) {
    alert("Preencha o novo e-mail/usuário e a nova senha.");
    return;
  }
  try {
    await salvarCredencialNoBanco(novoU, novaS);
    const emailSalvo = novoU.includes("@") ? novoU : EMAIL_ADMIN_SUPABASE;
    est.credenciais = { usuario: emailSalvo, senha: "" };
    if (sessaoSupabaseAuth) {
      salvarSessaoSupabaseAuth({ ...sessaoSupabaseAuth, email: emailSalvo });
    }
    document.getElementById("credNovaSenha").value = "";
    try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(est)); } catch {}
    alert("E-mail e senha atualizados no Supabase Auth!");
  } catch {
    alert("Não foi possível atualizar no Supabase Auth. Verifique se você está logado.");
  }
}
