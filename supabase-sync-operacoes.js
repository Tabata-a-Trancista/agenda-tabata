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
    quantidade: parseInt(lerNumero(it.quantidade ?? 0, 0), 10) || 0,
    preco_unitario: lerNumero(it.precoUnitario, 0)
  }));

  try {
    await upsertRapido("agenda_estoque", linhasCompletas, "nome");
  } catch {
    const linhasBasicas = itens.map(it => ({
      nome: String(it.nome),
      quantidade: parseInt(lerNumero(it.quantidade ?? 0, 0), 10) || 0,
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
