/* Insights, qualidade dos dados, importação e gestão de acessos */
(function () {
'use strict';
const S = window.PGP;
const { esc, fmtD, fmtM, fmtN, pct, ratio, tc, by, count, uniq, $, $$ } = S;
const card = (title, body, note) => `<div class="card"><h3>${esc(title)}</h3>${body}${note ? `<p class="note">${note}</p>` : ''}</div>`;

// ================= INSIGHTS =================
S.insights = (L) => {
  const out = []; const B = S.bench() || S.calcBench(L);
  const add = (nivel, titulo, evid, sug) => out.push({ nivel, titulo, evid, sug });
  const setor = [...by(L, p => p.setor || 'Não informado').entries()].map(([s, a]) => ({ s, a, e: S.exp(a), fb: S.etapasGrupo(a, S.FB), pend: ['g45', 'g90', 'aut45', 'aut90'].reduce((t, k) => t + S.etapa(a, k).faltantes, 0), desl: S.desl(a).length, n: a.length, ni: a.filter(p => p.integ).length }));
  // 1. reprovações
  const rep = setor.filter(r => r.e.rep > 0).sort((a, b) => b.e.rep - a.e.rep).slice(0, 3);
  if (rep.length) add('bad', 'Setores com maior volume de reprovações', rep.map(r => `<b>${esc(r.s)}</b>: ${r.e.rep} reprovação(ões) em ${r.e.dec} decisões (${pct(r.e.rep, r.e.dec, 0)})`).join('<br>') + `<br><span class="small muted">Média geral de reprovação: ${pct(B.taxaRep || 0, 1, 0)}.</span>`, 'Revisar com os gestores desses setores os motivos registrados e as etapas de integração (treinamento técnico e feedbacks) antes de concluir causas.');
  // 2. motivos de desligamento
  const dm = S.deslMotivos(L).slice(0, 3); const nd = S.desl(L).length;
  if (dm.length) add('warn', 'Motivos mais frequentes de desligamento', dm.map(r => `<b>${esc(r.l)}</b>: ${r.v} de ${nd} (${pct(r.v, nd, 0)})`).join('<br>'), dm[0] && /Pedido/.test(dm[0].l) ? 'Pedidos de desligamento são o motivo principal: vale aprofundar a entrevista de desligamento e cruzar com as respostas da pesquisa de integração.' : 'Acompanhar a evolução mensal desses motivos e cruzar com as avaliações de 45 dias.');
  // 3. avaliações atrasadas/não realizadas
  const ks = [['g45', 'Avaliação do gestor 45 dias'], ['g90', 'Avaliação do gestor 90 dias'], ['aut45', 'Autoavaliação 45 dias'], ['aut90', 'Autoavaliação 90 dias']];
  const pend = ks.map(([k, n]) => ({ n, r: S.etapa(L, k) })).filter(x => x.r.faltantes);
  if (pend.length) { const top = setor.filter(r => r.pend).sort((a, b) => b.pend - a.pend).slice(0, 4); add('bad', 'Avaliações atrasadas ou não realizadas', pend.map(x => `${esc(x.n)}: <b>${x.r.faltantes}</b> (${x.r.nao_realizado} não realizadas, ${x.r.sem_registro} sem registro, ${x.r.pendente_vencido} com prazo vencido)`).join('<br>') + (top.length ? `<br>Maior concentração: ${top.map(r => `${esc(r.s)} (${r.pend})`).join(', ')}.` : ''), 'Enviar aos gestores a lista nominal de pendências (Relatório de Avaliações) e combinar data de regularização.'); }
  // 4. feedbacks
  const fbLow = setor.filter(r => r.ni >= 3 && r.fb.esperadas && r.fb.taxa < (B.fb || 0) - .05).sort((a, b) => a.fb.taxa - b.fb.taxa);
  const fbG = S.etapasGrupo(L, S.FB);
  if (fbG.esperadas && (fbLow.length || fbG.taxa < .8)) add('warn', 'Cumprimento dos feedbacks iniciais', `Feedbacks de 1º, 3º e 7º dia realizados: <b>${pct(fbG.concluido, fbG.esperadas, 0)}</b> (${fbG.faltantes} pendentes).` + (fbLow.length ? `<br>Abaixo da média geral: ${fbLow.map(r => `${esc(r.s)} (${pct(r.fb.concluido, r.fb.esperadas, 0)})`).join(', ')}.` : ''), 'Reforçar com as lideranças desses setores o roteiro de feedbacks dos primeiros dias e o registro na planilha no mesmo dia.');
  // 5. percepção
  if (S.podeAuto()) { const div = L.flatMap(p => S.percepcaoDivergente(p).map(d => ({ p, ...d }))); if (div.length) add('info', 'Diferenças entre a percepção do colaborador e a avaliação do gestor', `${div.length} sinal(is) em ${uniq(div.map(d => d.p.id)).length} colaborador(es): ${uniq(div.map(d => d.p.setor)).map(esc).join(', ')}. Temas: ${uniq(div.map(d => d.tema)).join(', ')}.`, 'Usar esses casos como pauta de conversa de alinhamento entre gestor e colaborador; os sinais não indicam quem está certo.'); }
  // 6. adaptação
  const R = S.npsResps(L.filter(p => p.integ)); const q6 = S.npsDist(R, 5); const dif6 = q6.items.filter(x => x.att).reduce((a, x) => a + x.v, 0);
  const c8 = ['g45', 'g90'].map(k => { const d = S.concDist(L, k, 7); return { k, low: d.r['REGULAR'] + d.r['INSUFICIENTE'] + d.r['RUIM'], n: d.n }; });
  if (dif6 || c8.some(x => x.low)) add('warn', 'Dificuldades recorrentes de adaptação', `${dif6 ? `Pesquisa de integração: ${dif6} de ${q6.n} responderam "Com algumas dificuldades" sobre a adaptação.<br>` : ''}Critério "Adaptação e flexibilidade" com Regular/Insuficiente: ${c8.map(x => `${x.k === 'g45' ? '45 dias' : '90 dias'} ${x.low} de ${x.n}`).join(' · ')}.`, 'Acompanhar mais de perto os colaboradores sinalizados no 1º mês (feedback adicional ou padrinho de integração).');
  // 7. treinamento
  const ff = S.fortesFracos(L, 'g45'); const q4 = S.npsDist(R, 3), q3 = S.npsDist(R, 2);
  const t4 = q4.items.filter(x => x.l !== (S.NPS_ORD[3][0])).reduce((a, x) => a + x.v, 0); const t3 = q3.items.filter(x => x.att).reduce((a, x) => a + x.v, 0);
  if (ff.fracos.length || t3 || t4) add('info', 'Pontos que podem demandar treinamento', `${ff.fracos.length ? 'Critérios com mais Regular/Insuficiente aos 45 dias: ' + ff.fracos.map(x => `${esc(x.c)} (${pct(x.baixo, 1, 0)})`).join(', ') + '.<br>' : ''}${q4.n ? `Treinamento técnico avaliado abaixo de "Muito bom" por ${t4} de ${q4.n} respondentes.<br>` : ''}${q3.n ? `Materiais/EPIs recebidos parcialmente ou não recebidos: ${t3} de ${q3.n}.` : ''}`, 'Revisar o conteúdo do treinamento técnico setorial (POPs) e o checklist de entrega de materiais e EPIs no primeiro dia.');
  // 8. acompanhamento mais próximo
  const sinais = setor.map(r => { const s = []; if (r.e.dec >= 5 && r.e.taxaRep > (B.taxaRep || 0) + .05) s.push('reprovação acima da média'); if (r.ni >= 3 && r.fb.esperadas && r.fb.taxa < (B.fb || 0) - .05) s.push('feedbacks abaixo da média'); if (r.pend >= 3) s.push(`${r.pend} avaliações pendentes`); if (r.n >= 5 && r.desl / r.n > (B.desl || 0) + .05) s.push('desligamentos acima da média'); return { ...r, s }; }).filter(r => r.s.length >= 2).sort((a, b) => b.s.length - a.s.length);
  if (sinais.length) add('bad', 'Setores que pedem acompanhamento mais próximo', sinais.map(r => `<b>${esc(r.s)}</b>: ${r.s.join(', ')}`).join('<br>'), 'Agendar reunião de acompanhamento com a liderança desses setores, usando o Relatório Individual por Setor como pauta.');
  // 9. prazos
  const H = S.hoje(), lim = S.addDays(H, 15);
  const prox = L.filter(p => p.resultado === 'Em andamento' && ((p.fim45 >= H && p.fim45 <= lim) || (p.fim90 >= H && p.fim90 <= lim)));
  if (prox.length) add('info', 'Prazos de experiência nos próximos 15 dias', `${prox.length} colaborador(es): ${prox.slice(0, 8).map(p => `${esc(tc(p.nome))} (${esc(p.setor)})`).join(', ')}${prox.length > 8 ? '…' : ''}.`, 'Lembrar os gestores responsáveis de registrar a avaliação e a decisão antes do vencimento.');
  // 10. qualidade
  if (S.perfil === 'rh' && S.ds.issues && S.ds.issues.length) { const c = {}; S.ds.issues.forEach(i => c[i.tipo] = (c[i.tipo] || 0) + 1); add('info', 'Qualidade dos dados das planilhas', `${S.ds.issues.length} ponto(s) para conferência: ${Object.entries(c).map(([k, v]) => `${v} de ${({ vinculo: 'vínculo entre planilhas', vinculo_esperado: 'aprendizes/estagiários fora da Experiência', estrutura: 'estrutura', divergencia: 'divergência', cadastro: 'cadastro', duplicidade: 'duplicidade', prazo: 'prazo' })[k] || k}`).join(', ')}.`, 'Ver a página Qualidade dos dados e corrigir na planilha de origem antes da próxima importação.'); }
  return out;
};
S.pages.insights = {
  title: 'Insights de gestão', sub: 'Situações relevantes identificadas automaticamente a partir dos dados', filtros: true, report: 'insights',
  render(v) {
    const L = S.F(); const ins = S.insights(L);
    v.innerHTML = `<div class="card"><p class="small" style="margin:0">As análises abaixo usam apenas os dados das planilhas, dentro dos filtros aplicados. Elas apontam onde olhar — não atribuem causas nem responsabilidades. Os textos marcados como <b>Sugestão do sistema</b> são recomendações automáticas para avaliação da Gestão de Pessoas.</p></div>
      ${ins.length ? ins.map(i => `<div class="card ins ${i.nivel}"><h3>${esc(i.titulo)}</h3><div class="ev">${i.evid}</div><div class="sug"><b>Sugestão do sistema:</b> ${esc(i.sug)}</div></div>`).join('') : '<div class="empty">Nenhuma situação relevante identificada para o recorte.</div>'}`;
  }
};

// ================= QUALIDADE DOS DADOS =================
S.pages.qualidade = {
  title: 'Qualidade dos dados', sub: 'Vínculos entre planilhas, divergências e conferência dos totais', filtros: false, rh: true,
  render(v) {
    const ds = S.ds; const r = ds.resumo || {}; const vi = r.vinculo || {};
    const I = ds.pessoas.filter(p => p.integ); const calc = S.integ(I); const pn = r.painelPlanilha || {};
    const e26 = S.exp(ds.pessoas);
    const TIPOS = { vinculo: 'Vínculo entre planilhas', vinculo_esperado: 'Aprendiz/estagiário fora da Experiência', estrutura: 'Estrutura da planilha', divergencia: 'Divergência entre fontes', cadastro: 'Cadastro', duplicidade: 'Duplicidade', prazo: 'Prazo', arquivo: 'Arquivo' };
    v.innerHTML = `<div class="kpis">${S.kpi('Pessoas distintas', fmtN(r.pessoas))}${S.kpi('Na planilha de Experiência', fmtN(r.experiencia))}${S.kpi('Na planilha de Avaliações', fmtN(r.avaliacoes))}${S.kpi('Presentes nas duas', fmtN(r.vinculadas), `${vi.exato || 0} exatos · ${(vi.grafia || 0) + (vi.parcial || 0)} por grafia aproximada`, 'blue')}${S.kpi('Só na de Avaliações', fmtN(vi.semVinculo), 'mantidos separados')}${S.kpi('Pontos para conferência', fmtN((ds.issues || []).length), '', 'warn')}</div>
      ${card('Conferência com os totais das planilhas', `<div class="tbl-wrap"><table><thead><tr><th>Indicador</th><th class="n">Planilha</th><th class="n">Portal</th><th>Observação</th></tr></thead><tbody>
        <tr><td>Experiência — aprovados</td><td class="n">—</td><td class="n">${e26.apr}</td><td class="small">Confere com o Dashboard de cada arquivo (2026: 101).</td></tr>
        <tr><td>Experiência — reprovados</td><td class="n">—</td><td class="n">${e26.rep}</td><td class="small">2026: 57 · 2027: 3.</td></tr>
        <tr><td>Experiência — em andamento</td><td class="n">—</td><td class="n">${e26.and}</td><td class="small">Inclui admissões de out e nov/2026 (arquivo 2027) ainda sem resultado. O Dashboard 2027 soma valores do Histórico copiados de 2026 — ignorados pelo portal.</td></tr>
        <tr><td>Integração — total de colaboradores</td><td class="n">${fmtN(pn.total)}</td><td class="n">${calc.total}</td><td></td></tr>
        <tr><td>Integração — receberam todas as avaliações</td><td class="n">${fmtN(pn.todas)}</td><td class="n">${calc.completa}</td><td class="small" rowspan="2">Diferença causada pela fórmula da coluna Q da Plan1: a partir da linha ~76 ela procura o texto "PERFORMACE", mas as células estão escritas "PEFORMACE", e as avaliações de gestor realizadas deixam de ser contadas. O portal considera essas avaliações como realizadas.</td></tr>
        <tr><td>Integração — avaliações parciais</td><td class="n">${fmtN(pn.parciais)}</td><td class="n">${calc.parcial}</td></tr>
        <tr><td>Integração — nenhuma avaliação</td><td class="n">${fmtN(pn.nenhuma)}</td><td class="n">${calc.nenhuma}</td><td></td></tr>
        <tr><td>Integração — desligados</td><td class="n">${fmtN(pn.desligados)}</td><td class="n">${count(I, p => /DESLIGADO/.test(PGPParser.norm(p.integ.situacao)))}</td><td class="small">Desligamentos do portal (${S.desl(ds.pessoas).length}) também incluem reprovados da planilha de Experiência.</td></tr>
      </tbody></table></div>`, 'Os percentuais "PEFORMACE xx%" da Plan1 aparecem repetidos (26,47% / 25,71%) na maioria das linhas e por isso são tratados apenas como "avaliação realizada", sem uso do percentual.')}
      ${card('Fontes da base atual', `<div class="tbl-wrap"><table><thead><tr><th>Arquivo</th><th>Tipo</th><th class="n">Registros</th></tr></thead><tbody>${(ds.fontes || []).map(f => `<tr><td>${esc(f.arquivo)}</td><td>${f.tipo === 'experiencia' ? 'Período de Experiência' + (f.ano ? ' ' + f.ano : '') : 'Acompanhamento das Avaliações'}</td><td class="n">${fmtN(f.registros)}</td></tr>`).join('')}</tbody></table></div><p class="note">Base gerada em ${fmtD((ds.geradoEm || '').slice(0, 10))} · data de referência para prazos: ${fmtD(ds.referencia)}.</p>`)}
      <div class="card"><div class="ch"><h3>Pontos para conferência</h3><select class="inp" id="qTipo" style="max-width:300px"><option value="">Todos os tipos</option>${uniq((ds.issues || []).map(i => i.tipo)).map(t => `<option value="${t}">${esc(TIPOS[t] || t)}</option>`).join('')}</select></div><div id="tIss"></div></div>`;
    const draw = () => { const t = $('#qTipo').value; S.table($('#tIss'), [{ k: 'tipo', l: 'Tipo', f: i => `<span class="pill p-blue">${esc(TIPOS[i.tipo] || i.tipo)}</span>` }, { k: 'fonte', l: 'Fonte', f: i => `<span class="small">${esc(i.fonte)}</span>` }, { k: 'descricao', l: 'Descrição' }], (ds.issues || []).filter(i => !t || i.tipo === t), { placeholder: 'Pesquisar…', searchText: i => i.descricao + ' ' + i.tipo }); };
    $('#qTipo').onchange = draw; draw();
  }
};

// ================= IMPORTAÇÃO =================
S.pages.importar = {
  title: 'Importar planilhas', sub: 'Atualize a base com novas versões das planilhas', filtros: false, rh: true,
  render(v) {
    const m = S.meta || {};
    v.innerHTML = `<div class="card"><h3>Base atual</h3><p class="small" style="margin:0">Última atualização: <b>${m.atualizadoEm ? new Date(m.atualizadoEm).toLocaleString('pt-BR') : '—'}</b>${m.por ? ' por ' + esc(m.por) : ''}. Fontes: ${(m.fontes || []).map(f => esc(f.arquivo)).join(', ') || '—'}.</p></div>
      <label class="drop" id="drop" for="fileIn"><svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" fill="none" stroke="#1E5AA8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <p style="margin:8px 0 4px"><b>Arraste as planilhas aqui ou clique para selecionar</b></p><p class="small muted" style="margin:0"><b>Colaboradores:</b> envie juntas a(s) planilha(s) de Período de Experiência (um arquivo por ano) e a de Acompanhamento das Avaliações — substitui a base inteira. <b>Indicadores de RH:</b> a planilha-modelo de indicadores pode ser enviada sozinha. Os arquivos são lidos no seu navegador; só os dados tratados vão para o banco.</p>
        <input type="file" id="fileIn" accept=".xlsx,.xlsm,.xls" multiple hidden></label>
      <div id="prev"></div>
      ${card('Histórico de importações', '<div id="hist" class="small muted">Carregando…</div>')}`;
    const drop = $('#drop'); const inp = $('#fileIn');
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); S.prepImport([...e.dataTransfer.files]); });
    inp.addEventListener('change', () => S.prepImport([...inp.files]));
    S.api.listarImportacoes().then(a => { const el = $('#hist'); if (!el) return; el.innerHTML = a && a.length ? `<div class="tbl-wrap"><table><thead><tr><th>Data</th><th>Por</th><th>Arquivos</th><th class="n">Pessoas</th></tr></thead><tbody>${a.map(x => `<tr><td>${new Date(x.t).toLocaleString('pt-BR')}</td><td>${esc(x.por || '')}</td><td class="small">${(x.arquivos || []).map(esc).join('<br>')}</td><td class="n">${fmtN(x.pessoas)}</td></tr>`).join('')}</tbody></table></div>` : 'Nenhuma importação registrada.'; }).catch(() => { const el = $('#hist'); if (el) el.textContent = 'Histórico indisponível.'; });
  }
};
S.prepImport = async files => {
  const prev = $('#prev'); if (!files.length) return;
  prev.innerHTML = '<div class="card"><div class="row"><div class="spinner" style="width:22px;height:22px;border-width:3px"></div> Lendo planilhas…</div></div>';
  try {
    const todos = [];
    for (const f of files) { const buf = await f.arrayBuffer(); todos.push({ nome: f.name, modificado: f.lastModified ? new Date(f.lastModified).toISOString() : null, wb: XLSX.read(buf, { cellDates: true }) }); }
    const indFiles = todos.filter(f => PGPInd.identificar(f.wb)); const wbs = todos.filter(f => !PGPInd.identificar(f.wb));
    const cfg = S.cfg || {};
    prev.innerHTML = '<div id="prevInd"></div><div id="prevBase"></div>';
    if (indFiles.length) S.prevIndicadores(indFiles[indFiles.length - 1], cfg);
    if (!wbs.length) return;
    const prevBase = $('#prevBase');
    const ds = PGPParser.build(wbs, { XLSX, aliasesSetor: cfg.aliasesSetor, aliasesGestor: cfg.aliasesGestor });
    const tipos = new Set(ds.fontes.map(f => f.tipo));
    const faltam = [!tipos.has('experiencia') && 'Período de Experiência', !tipos.has('integracao') && 'Acompanhamento das Avaliações'].filter(Boolean);
    const cur = S.dsFull || S.ds; const e1 = S.exp(ds.pessoas), e0 = cur ? S.exp(cur.pessoas) : null;
    const row = (l, a, b) => `<tr><td>${l}</td><td class="n">${a == null ? '—' : fmtN(a)}</td><td class="n"><b>${fmtN(b)}</b></td></tr>`;
    const arqErr = ds.issues.filter(i => i.tipo === 'arquivo');
    prevBase.innerHTML = `<div class="card"><h3>Prévia da atualização — planilhas de colaboradores</h3>
      ${faltam.length ? `<div class="ins bad card" style="box-shadow:none"><b>Atenção:</b> não foi enviada a planilha de ${faltam.join(' e ')}. Se publicar assim, esses dados deixarão de aparecer no portal.</div>` : ''}
      ${arqErr.length ? `<div class="ins warn card" style="box-shadow:none">${arqErr.map(i => esc(i.fonte + ': ' + i.descricao)).join('<br>')}</div>` : ''}
      <div class="tbl-wrap"><table><thead><tr><th>Arquivo</th><th>Tipo</th><th class="n">Registros</th></tr></thead><tbody>${ds.fontes.map(f => `<tr><td>${esc(f.arquivo)}</td><td>${f.tipo === 'experiencia' ? 'Período de Experiência ' + (f.ano || '') : 'Acompanhamento das Avaliações'}</td><td class="n">${fmtN(f.registros)}</td></tr>`).join('')}</tbody></table></div>
      <div class="tbl-wrap"><table><thead><tr><th>Indicador</th><th class="n">Base atual</th><th class="n">Nova base</th></tr></thead><tbody>
        ${row('Pessoas distintas', cur && cur.pessoas.length, ds.pessoas.length)}${row('Aprovados', e0 && e0.apr, e1.apr)}${row('Reprovados', e0 && e0.rep, e1.rep)}${row('Em andamento', e0 && e0.and, e1.and)}${row('Com acompanhamento de integração', cur && cur.pessoas.filter(p => p.integ).length, ds.pessoas.filter(p => p.integ).length)}${row('Pontos para conferência', cur && cur.issues && cur.issues.length, ds.issues.length)}
      </tbody></table></div>
      <div class="row"><button class="btn primary" id="pub"${!ds.pessoas.length ? ' disabled' : ''}>Publicar atualização</button><button class="btn" id="cancel">Cancelar</button><span class="small muted">Os recortes dos gestores são atualizados automaticamente.</span></div></div>`;
    $('#cancel').onclick = () => { prevBase.innerHTML = ''; };
    $('#pub').onclick = async () => {
      const b = $('#pub'); b.disabled = true; b.textContent = 'Publicando…';
      try { await S.publicarBase(ds); toast('Base atualizada e indicadores recalculados.'); S.render(); }
      catch (e) { console.error(e); b.disabled = false; b.textContent = 'Publicar atualização'; toast('Não foi possível publicar: ' + (e.message || e)); }
    };
  } catch (e) { console.error(e); prev.innerHTML = `<div class="card ins bad"><b>Não foi possível ler os arquivos.</b><p class="small">${esc(e.message || e)}</p></div>`; }
};
const toast = S.toast;
S.publicarBase = async ds => {
  const por = (S.me && S.me.name) || '';
  await S.api.gravarBase(ds, por);
  const meta = { atualizadoEm: new Date().toISOString(), por, fontes: ds.fontes.map(f => ({ arquivo: f.arquivo, tipo: f.tipo, ano: f.ano || null, registros: f.registros })), versao: ds.versao };
  await S.api.gravarMeta(meta);
  try { await S.api.registrarImportacao({ por, arquivos: ds.fontes.map(f => f.arquivo), pessoas: ds.pessoas.length }); } catch (e) { console.warn(e); }
  S.dsFull = ds; S.ds = ds; S.meta = meta;
  await S.republicarRecortes();
  S.buildNav();
};

// ================= ACESSOS =================
S.gerarRecorte = async (uid, setores) => {
  const cfg = S.cfg || {};
  const r = PGPParser.recorte(S.dsFull, setores, cfg.confid || {});
  r.benchmark = S.calcBench(S.dsFull.pessoas); r.empresa = cfg.empresa || null; r.indicadores = PGPInd.recorte(S.ind, setores); r.atualizadoEm = (S.meta && S.meta.atualizadoEm) || new Date().toISOString();
  await S.api.gravarRecorte(uid, setores, r);
};
S.prevIndicadores = (f, cfg) => {
  const el = $('#prevInd');
  try {
    const ind = PGPInd.ler(f.wb, f.nome, XLSX, cfg.aliasesSetor);
    const fl = S.lerFaltasPlanilha(f.wb, XLSX, cfg.aliasesSetor);
    const n = (k) => (ind[k] || []).length;
    el.innerHTML = `<div class="card"><h3>Prévia — planilha de indicadores</h3><p class="small" style="margin:0"><b>${esc(f.nome)}</b> · ${ind.meses.length} meses (${ind.meses.length ? fmtM(ind.meses[0]) + ' a ' + fmtM(ind.meses[ind.meses.length - 1]) : '—'})</p>
      <div class="tbl-wrap"><table><thead><tr><th>Aba</th><th class="n">Linhas lidas</th></tr></thead><tbody>${[['Quadro mensal (turnover)', 'mensal'], ['Desligamentos por tipo', 'tipo'], ['Desligamentos por setor', 'setor'], ['Quadro por setor (opcional)', 'quadroSetor'], ['Promoções', 'promo'], ['Quadro legal (PCD/aprendiz)', 'legal'], ['Vagas', 'vagas']].map(([l, k]) => `<tr><td>${l}</td><td class="n">${n(k)}</td></tr>`).join('')}<tr><td>Faltas por setor</td><td class="n">${fl.setor.length}</td></tr><tr><td>Dias de ausência</td><td class="n">${fl.mes.length}</td></tr></tbody></table></div>
      ${ind.issues.length ? `<details class="small"><summary><b>${ind.issues.length} ponto(s) para conferência</b> — não impedem a publicação</summary><ul>${ind.issues.map(i => `<li>${esc(i.descricao)}</li>`).join('')}</ul></details>` : '<p class="small">Nenhuma inconsistência encontrada.</p>'}
      <div class="row"><button class="btn primary" id="pubInd"${ind.mensal.length ? '' : ' disabled'}>Publicar indicadores</button><span class="small muted">Substitui só os indicadores; a base de colaboradores não é alterada. Faltas: os meses presentes na planilha substituem os lançados no portal. Os recortes dos gestores são atualizados.</span></div></div>`;
    $('#pubInd').onclick = async () => {
      const b = $('#pubInd'); b.disabled = true; b.textContent = 'Publicando…';
      try {
        await S.api.gravarIndicadores(ind, (S.me && S.me.name) || ''); S.ind = ind;
        const por = (S.me && S.me.name) || '';
        if (fl.setor.length) await S.api.gravarFaltasSetor(fl.setor.map(o => ({ ...o, por, atualizado_em: new Date().toISOString() })));
        if (fl.mes.length) await S.api.gravarFaltasMes(fl.mes.map(o => ({ ...o, por, atualizado_em: new Date().toISOString() })));
        if (fl.setor.length || fl.mes.length) await S.carregarFaltas();
        try { await S.api.registrarImportacao({ por: (S.me && S.me.name) || '', arquivos: [f.nome + ' (indicadores)'], pessoas: null }); } catch (e) { }
        await S.republicarRecortes(); S.buildNav(); toast('Indicadores publicados.'); if (location.hash !== '#indicadores') location.hash = 'indicadores'; else S.render();
      } catch (e) { console.error(e); b.disabled = false; b.textContent = 'Publicar indicadores'; toast('Não foi possível publicar: ' + (e.message || e)); }
    };
  } catch (e) { console.error(e); el.innerHTML = `<div class="card ins bad"><b>Não foi possível ler a planilha de indicadores.</b><p class="small">${esc(e.message || e)}</p></div>`; }
};
S.republicarRecortes = async () => {
  if (!S.dsFull) return;
  const perfis = await S.api.listarPerfis(); S.perfis = perfis;
  for (const p of perfis) { if (p.papel !== 'gestor' || !p.ativo || !(p.setores || []).length) continue; try { await S.gerarRecorte(p.user_id, p.setores); } catch (e) { console.error('recorte', p.email, e); } }
};
const PAPEL = { pendente: ['Aguardando liberação', 'p-warn'], gestor: ['Gestor', 'p-blue'], rh: ['Gestão de Pessoas', 'p-ok'] };
S.pages.acessos = {
  title: 'Usuários e acessos', sub: 'Libere gestores por setor e controle o que eles podem ver', filtros: false, rh: true,
  async render(v) {
    const cfg = S.cfg || {}; const cf = Object.assign({ observacoes: false, sexo: false, autoavaliacao: false, npsIndividual: false, comentariosDesligamento: false }, cfg.confid || {});
    const setores = S.dsFull ? uniq(S.dsFull.pessoas.map(p => p.setor)).sort() : [];
    v.innerHTML = `<div class="card"><h3>Como o acesso funciona</h3><ul class="small" style="margin:0;padding-left:18px">
        <li><b>Login:</b> cada pessoa cria a própria conta (e-mail e senha) na tela de entrada do portal. A conta nasce <b>aguardando liberação</b> e não vê nenhum dado.</li>
        <li><b>Gestão de Pessoas:</b> acesso completo. Dê esse papel apenas à equipe autorizada.</li>
        <li><b>Gestor:</b> vê somente os setores marcados aqui. O banco (Supabase, com Row Level Security) entrega a cada gestor apenas o recorte do seu setor, já sem os campos confidenciais — a base completa fica bloqueada no servidor, mesmo alterando filtros, endereço ou código da página.</li>
        <li><b>Registro de acessos:</b> cada entrada no portal é gravada e aparece no fim desta página.</li></ul></div>
      <div class="card"><div class="ch"><h3>Usuários cadastrados</h3><button class="btn sm" id="recarregar">Atualizar lista</button></div><div id="tU">Carregando…</div></div>
      <div class="card"><h3>Informações visíveis para os gestores</h3><p class="small muted" style="margin:0">Por padrão os gestores veem resultados, avaliações de 45/90 dias, feedbacks e motivos de reprovação e desligamento do próprio setor. Marque abaixo apenas o que a Gestão de Pessoas autorizar.</p>
        ${[['autoavaliacao', 'Respostas das autoavaliações dos colaboradores'], ['npsIndividual', 'Respostas individuais da pesquisa de integração (com nome)'], ['observacoes', 'Observações da planilha de Experiência'], ['comentariosDesligamento', 'Observações do desligamento (planilha de Avaliações)'], ['sexo', 'Sexo do colaborador']].map(([k, l]) => `<label class="check"><input type="checkbox" data-cf="${k}"${cf[k] ? ' checked' : ''}> ${esc(l)}</label>`).join('')}
        <div class="f" style="max-width:420px"><label for="empresa">Nome da empresa nos relatórios</label><input id="empresa" class="inp" value="${esc(cfg.empresa || 'Empresa')}"></div>
        <div class="row"><button class="btn primary sm" id="saveCf">Salvar e atualizar recortes</button></div></div>
      <div class="card"><h3>Registro de acessos</h3><div id="tLog" class="small muted">Carregando…</div></div>`;
    $('#recarregar').onclick = () => S.render();
    let perfis = [];
    try { perfis = await S.api.listarPerfis(); S.perfis = perfis; } catch (e) { $('#tU').textContent = 'Não foi possível carregar os usuários: ' + e.message; }
    S.table($('#tU'), [
      { k: 'nome', l: 'Usuário', f: r => `<b>${esc(r.nome || r.email)}</b>${r.user_id === S.uid ? ' <span class="small muted">(você)</span>' : ''}<br><span class="small muted">${esc(r.email || '')}</span>` },
      { k: 'papel', l: 'Perfil', s: r => r.papel, f: r => `<span class="pill ${(PAPEL[r.papel] || PAPEL.pendente)[1]}">${(PAPEL[r.papel] || PAPEL.pendente)[0]}</span>${r.ativo ? '' : ' <span class="pill p-na">inativo</span>'}` },
      { k: 'setores', l: 'Setores liberados', s: r => (r.setores || []).join(', '), f: r => r.papel === 'gestor' ? esc((r.setores || []).join(', ') || '—') : r.papel === 'rh' ? '<span class="small muted">todos</span>' : '—' },
      { k: 'atualizado_em', l: 'Atualizado', f: r => r.atualizado_em ? fmtD(r.atualizado_em.slice(0, 10)) : '—' },
      { k: 'acao', l: '', f: r => r.user_id === S.uid ? '' : `<button class="btn sm" data-ed="${esc(r.user_id)}">Definir acesso</button>` }
    ], perfis, { placeholder: 'Pesquisar nome ou e-mail…', searchText: r => (r.nome || '') + ' ' + (r.email || ''), sort: 'papel' });
    $('#tU').addEventListener('click', e => { const ed = e.target.closest('[data-ed]'); if (ed) S.editarAcesso(perfis.find(p => p.user_id === ed.dataset.ed), setores); });
    $('#saveCf').onclick = async () => {
      const b = $('#saveCf'); b.disabled = true;
      const confid = {}; $$('[data-cf]').forEach(c => confid[c.dataset.cf] = c.checked);
      S.cfg = Object.assign({}, S.cfg || {}, { confid, empresa: $('#empresa').value.trim() || 'Empresa' });
      try { await S.api.gravarConfig(S.cfg); await S.republicarRecortes(); toast('Configuração salva e recortes atualizados.'); } catch (e) { toast('Falha ao salvar: ' + e.message); }
      b.disabled = false;
    };
    try {
      const logs = await S.api.listarAcessos(); const nomes = Object.fromEntries(perfis.map(p => [p.user_id, p.nome || p.email]));
      S.table($('#tLog'), [{ k: 't', l: 'Data e hora', f: a => new Date(a.t).toLocaleString('pt-BR') }, { k: 'nome', l: 'Pessoa', s: a => nomes[a.user_id], f: a => esc(nomes[a.user_id] || 'Usuário removido') }, { k: 'perfil', l: 'Perfil', f: a => esc((PAPEL[a.perfil] || [a.perfil])[0]) }], logs, { placeholder: 'Pesquisar pessoa…', searchText: a => nomes[a.user_id] || '' });
    } catch (e) { $('#tLog').textContent = 'Registro indisponível.'; }
  }
};
S.editarAcesso = (p, setores) => {
  const sel = new Set(p.setores || []);
  S.modal(`<div class="row" style="justify-content:space-between"><h3>Definir acesso</h3><button class="btn sm" data-close>Fechar</button></div>
    <p class="small"><b>${esc(p.nome || '')}</b> · ${esc(p.email || '')}</p>
    <div class="f" style="max-width:320px"><label for="aPapel">Perfil</label><select id="aPapel" class="inp"><option value="pendente"${p.papel === 'pendente' ? ' selected' : ''}>Sem acesso (aguardando)</option><option value="gestor"${p.papel === 'gestor' ? ' selected' : ''}>Gestor — somente setores marcados</option><option value="rh"${p.papel === 'rh' ? ' selected' : ''}>Gestão de Pessoas — acesso completo</option></select></div>
    <div id="aSet"${p.papel === 'gestor' ? '' : ' hidden'}><p class="small" style="margin:12px 0 4px"><b>Setores que este gestor poderá ver</b></p>${setores.length ? `<div class="setgrid">${setores.map(s => `<label class="check"><input type="checkbox" data-s="${esc(s)}"${sel.has(s) ? ' checked' : ''}> ${esc(s)}</label>`).join('')}</div>` : '<p class="small muted">Importe as planilhas primeiro para listar os setores.</p>'}</div>
    <label class="check"><input type="checkbox" id="aAtivo"${p.ativo ? ' checked' : ''}> Conta ativa</label>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="aSave">Salvar</button><span class="small muted" id="aMsg"></span></div>`, (el, close) => {
    $('#aPapel', el).onchange = e => { $('#aSet', el).hidden = e.target.value !== 'gestor'; };
    $('#aSave', el).onclick = async () => {
      const papel = $('#aPapel', el).value, ativo = $('#aAtivo', el).checked;
      const setSel = $$('[data-s]', el).filter(c => c.checked).map(c => c.dataset.s);
      if (papel === 'gestor' && !setSel.length) { $('#aMsg', el).textContent = 'Selecione ao menos um setor.'; return; }
      $('#aSave', el).disabled = true; $('#aMsg', el).textContent = 'Salvando…';
      try {
        await S.api.atualizarPerfil(p.user_id, { papel, ativo, setores: papel === 'gestor' ? setSel : [] });
        if (papel === 'gestor' && ativo && S.dsFull) await S.gerarRecorte(p.user_id, setSel);
        else await S.api.apagarRecorte(p.user_id);
        close(); toast('Acesso atualizado para ' + (p.nome || p.email) + '.'); S.render();
      } catch (e) { console.error(e); $('#aSave', el).disabled = false; $('#aMsg', el).textContent = 'Falha: ' + e.message; }
    };
  });
};
})();
