/* Páginas do portal */
(function () {
'use strict';
const S = window.PGP;
const { esc, fmtD, fmtM, fmtN, pct, ratio, tc, by, count, uniq, $, $$ } = S;
const P = () => S.pages;
S.pages = {};
S.agrup = 'adm';

// ---------- componentes ----------
const card = (title, body, opts = {}) => `<div class="card ${opts.cls || ''}"${opts.id ? ` id="${opts.id}"` : ''}><div class="ch"><h3>${esc(title)}</h3>${opts.tools || ''}</div>${body}${opts.note ? `<p class="note">${opts.note}</p>` : ''}</div>`;
const fig = (id, cls = '') => `<div class="fig ${cls}"><canvas id="${id}" role="img" aria-label="Gráfico"></canvas></div>`;
const cov = () => { const c = S.ds.cobertura || {}; return `Período de Experiência: admissões de ${fmtD(c.experiencia && c.experiencia[0])} a ${fmtD(c.experiencia && c.experiencia[1])} · Acompanhamento de Integração: admissões de ${fmtD(c.avaliacoes && c.avaliacoes[0])} a ${fmtD(c.avaliacoes && c.avaliacoes[1])}`; };
S.cov = cov;
const agrupSel = () => `<select class="inp" id="agrup" style="width:auto;height:34px" aria-label="Agrupar por"><option value="adm"${S.agrup === 'adm' ? ' selected' : ''}>Por mês de admissão</option><option value="ind"${S.agrup === 'ind' ? ' selected' : ''}>Por mês indicador (planilha)</option></select>`;
const bindAgrup = () => { const a = $('#agrup'); if (a) a.onchange = e => { S.agrup = e.target.value; S.render(); }; };
const mesKey = p => S.agrup === 'ind' ? (p.exp && p.exp.mesIndicador) : p.mesAdmissao;
S.mesKey = mesKey;

function setorRows(list, sortBy = 'total') {
  const g = by(list.filter(p => p.exp), p => p.setor || 'Não informado');
  return [...g.entries()].map(([s, a]) => ({ s, ...S.exp(a) })).sort((a, b) => b[sortBy] - a[sortBy] || b.total - a.total);
}
const segExp = r => [{ v: r.apr, c: S.C.blue, t: 'Aprovados' }, { v: r.rep, c: S.C.bad, t: 'Reprovados' }, { v: r.and, c: S.C.sky, t: 'Em andamento' }, { v: r.sem, c: S.C.gray, t: 'Sem resultado' }];
const legExp = S.legend([['Aprovados', S.C.blue], ['Reprovados', S.C.bad], ['Em andamento', S.C.sky], ['Sem resultado', S.C.gray]]);
function motivosRows(list) {
  const rep = list.filter(p => p.resultado === 'Reprovado');
  const g = by(rep, p => p.exp.motivo || 'Motivo não informado');
  return [...g.entries()].map(([l, a]) => ({ l, v: a.length, lab: `${a.length} · ${pct(a.length, rep.length, 0)}` })).sort((a, b) => b.v - a.v);
}
function deslMotivos(list) {
  const d = S.desl(list);
  const g = by(d, p => p.motivoDesligamento || 'Não informado');
  return [...g.entries()].map(([l, a]) => ({ l, v: a.length, lab: `${a.length} · ${pct(a.length, d.length, 0)}` })).sort((a, b) => b.v - a.v);
}
S.motivosRows = motivosRows; S.deslMotivos = deslMotivos; S.setorRows = setorRows;

// benchmark da empresa (para comparação relativa; nunca é meta)
S.bench = () => {
  if (S.perfil === 'gestor') return S.ds.benchmark || null;
  return S.calcBench(S.aplicar(S.base(), ['setor', 'gestor']));
};
S.calcBench = list => {
  const e = S.exp(list), i = S.integ(list);
  return { taxaApr: e.taxaApr, taxaRep: e.taxaRep, completas: ratio(i.completa, i.total), fb: S.etapasGrupo(list, S.FB).taxa, g45: S.etapa(list, 'g45').taxa, g90: S.etapa(list, 'g90').taxa, processo: S.etapasGrupo(list, S.ALL).taxa, desl: ratio(S.desl(list).length, list.length), n: list.length };
};

function setorComparativo(list) {
  const B = S.calcBench(list);
  const g = by(list, p => p.setor || 'Não informado');
  return { B, rows: [...g.entries()].map(([s, a]) => { const e = S.exp(a), i = S.integ(a), fb = S.etapasGrupo(a, S.FB); return { s, n: a.length, e, i, fb, desl: S.desl(a).length, taxaComp: ratio(i.completa, i.total) }; }).sort((a, b) => b.n - a.n) };
}
S.setorComparativo = setorComparativo;

// ================= VISÃO GERAL =================
P().inicio = {
  title: 'Visão geral', sub: 'Indicadores consolidados de admissão, experiência e integração', filtros: true, report: 'executivo',
  render(v) {
    const L = S.F(); const e = S.exp(L), i = S.integ(L), d = S.desl(L);
    const lead = `<div class="lead"><div><h2>${e.dec ? `${pct(e.apr, e.dec)} dos períodos de experiência concluídos terminaram em aprovação` : 'Sem decisões de experiência no recorte'}</h2>
      <p>${fmtN(e.apr)} aprovados e ${fmtN(e.rep)} reprovados entre ${fmtN(e.dec)} decisões; ${fmtN(e.and)} colaboradores seguem em experiência. ${fmtN(d.length)} desligamentos no recorte.</p><p class="small" style="opacity:.8">${esc(cov())}</p></div>
      <div class="lead-figs"><div><div class="big">${fmtN(L.length)}</div><div class="bigl">admissões no recorte</div></div><div><div class="big">${fmtN(i.total)}</div><div class="bigl">com acompanhamento de integração</div></div></div></div>`;
    const k = `<div class="kpis">
      ${S.kpi('Total de admissões', fmtN(L.length), 'pessoas distintas, nas duas planilhas')}
      ${S.kpi('Colaboradores acompanhados', fmtN(i.total), 'na planilha de Integração')}
      ${S.kpi('Aprovados', fmtN(e.apr), 'período de experiência', 'ok')}
      ${S.kpi('Reprovados', fmtN(e.rep), 'período de experiência', 'bad')}
      ${S.kpi('Em andamento', fmtN(e.and), 'ainda sem decisão', 'blue')}
      ${S.kpi('Taxa de aprovação', pct(e.apr, e.dec), 'aprovados ÷ (aprovados + reprovados)')}
      ${S.kpi('Desligamentos', fmtN(d.length), 'reprovados ou desligados', '', 'Pessoa reprovada na planilha de Experiência ou com situação DESLIGADO na de Integração, contada uma vez')}
      ${S.kpi('Avaliações completas', fmtN(i.completa), pct(i.completa, i.total) + ' dos acompanhados', 'ok')}
      ${S.kpi('Avaliações parciais', fmtN(i.parcial), pct(i.parcial, i.total) + ' dos acompanhados', 'warn')}
      ${S.kpi('Avaliações não realizadas', fmtN(i.nenhuma), pct(i.nenhuma, i.total) + ' sem nenhuma etapa', 'bad')}
    </div>`;
    const sr = setorRows(L);
    const comp = setorComparativo(L);
    v.innerHTML = lead + k + `<div class="grid2">
      ${card('Admissões por mês', fig('cAdm'), { note: 'Mês da data de admissão. Pessoas presentes nas duas planilhas contadas uma vez.' })}
      ${card('Aprovações e reprovações por mês', fig('cRes'), { tools: agrupSel(), note: 'Mês indicador = mês em que o ciclo de 90 dias é apurado, como nas abas da planilha.' })}
      ${card('Resultados por setor', legExp + S.hbars(sr.map(r => ({ l: r.s, segs: segExp(r), total: r.total }))))}
      ${card('Motivos de reprovação', S.hbars(motivosRows(L), {}), { note: 'Conforme registrado na planilha de Experiência.' })}
      ${card('Desligamentos por setor', S.hbars([...by(d, p => p.setor || 'Não informado').entries()].map(([l, a]) => ({ l, v: a.length, c: S.C.navy })).sort((a, b) => b.v - a.v)))}
      ${card('Motivos de desligamento', S.hbars(deslMotivos(L).map(r => ({ ...r, c: S.C.navy }))), { note: 'Reprovados: motivo da planilha de Experiência. Demais desligados: motivo da planilha de Integração, agrupado pelo sistema.' })}
    </div>
    ${card('Comparativo entre setores', '<div id="tComp"></div>', { note: 'As marcações comparam cada setor com a média geral do recorte; não representam metas. Setores com menos de 5 registros são indicados como amostra pequena.' })}`;
    // gráficos
    const meses = S.mesesOrd(L.map(p => p.mesAdmissao));
    S.chart($('#cAdm'), { type: 'bar', data: { labels: meses.map(fmtM), datasets: [{ label: 'Admissões', data: meses.map(m => count(L, p => p.mesAdmissao === m)), backgroundColor: S.C.blue, borderRadius: 4 }] }, options: { plugins: { legend: { display: false } }, scales: { y: S.axis(), x: { grid: { display: false } } } } });
    const EL = L.filter(p => p.exp); const mm = S.mesesOrd(EL.map(mesKey));
    S.chart($('#cRes'), { type: 'bar', data: { labels: mm.map(fmtM), datasets: [
      { label: 'Aprovados', data: mm.map(m => count(EL, p => mesKey(p) === m && p.resultado === 'Aprovado')), backgroundColor: S.C.blue, stack: 's' },
      { label: 'Reprovados', data: mm.map(m => count(EL, p => mesKey(p) === m && p.resultado === 'Reprovado')), backgroundColor: S.C.bad, stack: 's' },
      { label: 'Em andamento', data: mm.map(m => count(EL, p => mesKey(p) === m && p.resultado === 'Em andamento')), backgroundColor: S.C.sky, stack: 's' }] },
      options: { scales: { y: S.axis({ stacked: true }), x: { stacked: true, grid: { display: false } } } } });
    bindAgrup();
    const B = comp.B;
    S.table($('#tComp'), [
      { k: 's', l: 'Setor', f: r => `<b>${esc(r.s)}</b>` },
      { k: 'n', l: 'Admissões', n: 1, s: r => r.n, f: r => fmtN(r.n) },
      { k: 'apr', l: 'Taxa de aprovação', n: 1, s: r => r.e.taxaApr, f: r => `${pct(r.e.apr, r.e.dec)} <span class="muted small">(${r.e.dec})</span><br>${S.relPill(S.rel(r.e.taxaApr, B.taxaApr, r.e.dec))}` },
      { k: 'rep', l: 'Reprovados', n: 1, s: r => r.e.rep, f: r => fmtN(r.e.rep) },
      { k: 'desl', l: 'Desligamentos', n: 1, s: r => r.desl, f: r => fmtN(r.desl) },
      { k: 'comp', l: 'Avaliações completas', n: 1, s: r => r.taxaComp, f: r => r.i.total ? `${pct(r.i.completa, r.i.total)} <span class="muted small">(${r.i.total})</span><br>${S.relPill(S.rel(r.taxaComp, B.completas, r.i.total))}` : '<span class="muted">sem registro</span>' },
      { k: 'fb', l: 'Feedbacks realizados', n: 1, s: r => r.fb.taxa, f: r => r.fb.esperadas ? `${pct(r.fb.concluido, r.fb.esperadas)}<br>${S.relPill(S.rel(r.fb.taxa, B.fb, r.i.total))}` : '<span class="muted">sem registro</span>' }
    ], comp.rows, { search: false, sort: 'n', dir: -1, pageSize: 40, onClick: r => { S.setorSel = r.s; location.hash = 'setores'; } });
  }
};

// ================= PERÍODO DE EXPERIÊNCIA =================
P().experiencia = {
  title: 'Período de experiência', sub: 'Resultados de 45 e 90 dias, motivos e prazos', filtros: true, report: 'experiencia',
  render(v) {
    const L = S.F().filter(p => p.exp); const e = S.exp(L);
    const H = S.hoje(); const lim = S.addDays(H, 15);
    const prox = L.filter(p => p.resultado === 'Em andamento' && ((p.fim45 >= H && p.fim45 <= lim) || (p.fim90 >= H && p.fim90 <= lim)));
    const venc = L.filter(p => (p.resultado === 'Em andamento' || p.resultado === 'Sem resultado') && p.fim90 && p.fim90 < H);
    const sr = setorRows(L);
    const cargos = [...by(L, p => tc(PGPParser.norm(p.cargo)) || 'Não informado').entries()].map(([s, a]) => ({ s, ...S.exp(a) })).sort((a, b) => b.total - a.total).slice(0, 12);
    const rank = sr.filter(r => r.dec >= 5).sort((a, b) => b.taxaRep - a.taxaRep);
    v.innerHTML = `<div class="kpis">
      ${S.kpi('Em experiência (total)', fmtN(e.total), 'registros na planilha de Experiência')}
      ${S.kpi('Aprovados', fmtN(e.apr), '', 'ok')}${S.kpi('Reprovados', fmtN(e.rep), '', 'bad')}${S.kpi('Em andamento', fmtN(e.and), e.sem ? `${e.sem} sem resultado após 90 dias` : 'aguardando decisão', 'blue')}
      ${S.kpi('Taxa de aprovação', pct(e.apr, e.dec), `${e.dec} decisões`)}${S.kpi('Taxa de reprovação', pct(e.rep, e.dec), `${e.dec} decisões`)}
      ${S.kpi('Reprovações aos 45 dias', fmtN(e.rep45), '1º período', 'bad')}${S.kpi('Reprovações aos 90 dias', fmtN(e.rep90), '2º período' + (e.repSemFase ? ` · ${e.repSemFase} sem fase` : ''), 'bad')}
    </div>
    ${prox.length || venc.length ? `<div class="card ins warn"><h3>Prazos de avaliação</h3><div class="ev">${prox.length ? `<b>${prox.length}</b> colaborador(es) com término de 45 ou 90 dias nos próximos 15 dias: ${prox.map(p => `${esc(tc(p.nome))} (${esc(p.setor)} — ${p.fim45 >= H && p.fim45 <= lim ? '45 dias em ' + fmtD(p.fim45) : '90 dias em ' + fmtD(p.fim90)})`).join('; ')}.` : ''} ${venc.length ? `<br><b>${venc.length}</b> com prazo de 90 dias encerrado sem resultado registrado.` : ''}</div></div>` : ''}
    <div class="grid2">
      ${card('Evolução mensal', fig('cEvo'), { tools: agrupSel() })}
      ${card('Fase em que ocorrem as reprovações', S.hbars([{ l: '1º período (até 45 dias)', v: e.rep45, c: S.C.bad }, { l: '2º período (46 a 90 dias)', v: e.rep90, c: '#8E2B20' }].concat(e.repSemFase ? [{ l: 'Fase não informada', v: e.repSemFase, c: S.C.gray }] : []).map(r => ({ ...r, lab: `${r.v} · ${pct(r.v, e.rep, 0)}` }))), { note: 'Somente reprovados.' })}
      ${card('Resultado por setor', legExp + S.hbars(sr.map(r => ({ l: r.s, segs: segExp(r), total: r.total }))))}
      ${card('Setores com maior índice de reprovação', rank.length ? S.hbars(rank.map(r => ({ l: r.s, v: Math.round(r.taxaRep * 1000) / 10, c: S.C.bad, lab: `${pct(r.rep, r.dec, 0)} (${r.rep}/${r.dec})` })), { max: 100 }) : '<div class="empty">Nenhum setor com 5 ou mais decisões no recorte.</div>', { note: 'Taxa = reprovados ÷ decisões. Apenas setores com pelo menos 5 decisões.' })}
      ${card('Motivos mais frequentes de reprovação', S.hbars(motivosRows(L)))}
      ${card('Resultado por cargo', legExp + S.hbars(cargos.map(r => ({ l: r.s, segs: segExp(r), total: r.total }))), { note: 'Os 12 cargos com mais registros.' })}
    </div>
    ${card('Colaboradores em período de experiência', '<div id="tExp"></div>', { note: 'Linhas destacadas: em andamento. Clique em uma linha para abrir a ficha do colaborador.' })}`;
    const mm = S.mesesOrd(L.map(mesKey));
    S.chart($('#cEvo'), { type: 'bar', data: { labels: mm.map(fmtM), datasets: [
      { type: 'line', label: 'Taxa de aprovação (%)', data: mm.map(m => { const x = S.exp(L.filter(p => mesKey(p) === m)); return x.dec ? Math.round(1000 * x.taxaApr) / 10 : null; }), borderColor: S.C.navy, backgroundColor: S.C.navy, yAxisID: 'y2', tension: .25, spanGaps: true },
      { label: 'Aprovados', data: mm.map(m => count(L, p => mesKey(p) === m && p.resultado === 'Aprovado')), backgroundColor: S.C.blue },
      { label: 'Reprovados', data: mm.map(m => count(L, p => mesKey(p) === m && p.resultado === 'Reprovado')), backgroundColor: S.C.bad }] },
      options: { scales: { y: S.axis(), y2: { position: 'right', min: 0, max: 100, grid: { display: false }, ticks: { callback: v => v + '%' } }, x: { grid: { display: false } } }, plugins: { valueLabels: { display: false } } } });
    bindAgrup();
    const H2 = S.hoje();
    const cols = [
      { k: 'matricula', l: 'Matrícula', f: p => esc(p.matricula || '—') },
      { k: 'nome', l: 'Nome', f: p => `<b>${esc(tc(p.nome))}</b>` },
      { k: 'cargo', l: 'Cargo', f: p => esc(tc(p.cargo)) },
      { k: 'setor', l: 'Setor', f: p => esc(p.setor) },
      { k: 'admissao', l: 'Admissão', f: p => fmtD(p.admissao) },
      { k: 'fim45', l: 'Término 45 d', f: p => fmtD(p.fim45) },
      { k: 'fim90', l: 'Término 90 d', f: p => fmtD(p.fim90) },
      { k: 'dias', l: 'Dias p/ término', n: 1, s: p => p.resultado === 'Em andamento' ? S.diasEntre(H2, p.fim90) : null, f: p => p.resultado === 'Em andamento' ? fmtN(S.diasEntre(H2, p.fim90)) : '—' },
      { k: 'resultado', l: 'Resultado', f: p => S.resPill(p.resultado) },
      { k: 'dataRes', l: 'Data do resultado', s: p => p.exp.dataResultado, f: p => fmtD(p.exp.dataResultado) },
      { k: 'fase', l: 'Fase', s: p => p.exp.fase, f: p => esc(p.exp.fase || '—') },
      { k: 'motivo', l: 'Motivo da reprovação', s: p => p.exp.motivo, f: p => esc(p.exp.motivo || '—') }
    ];
    if (L.some(p => p.exp.obs)) cols.push({ k: 'obs', l: 'Observações', s: p => p.exp.obs, f: p => esc(p.exp.obs || '') });
    S.table($('#tExp'), cols, L, { sort: 'admissao', dir: -1, hl: p => p.resultado === 'Em andamento', onClick: p => S.abrirFicha(p.id), searchText: p => p.nome + ' ' + (p.matricula || '') });
  }
};

// ================= AVALIAÇÕES =================
S.avTab = 'gestores';
const concDist = (list, k, ci) => { const r = { 'ÓTIMO': 0, 'BOM': 0, 'REGULAR': 0, 'INSUFICIENTE': 0, 'RUIM': 0 }; let n = 0; for (const p of list) { const g = p[k]; if (!g || g.status !== 'concluido' || !g.conceitos) continue; const c = g.conceitos[ci]; if (c) { r[c]++; n++; } } return { r, n }; };
S.concDist = concDist;
const RANK = { 'INSUFICIENTE': 1, 'REGULAR': 2, 'BOM': 3, 'ÓTIMO': 4 };
function fortesFracos(list, k) {
  const out = S.CRITERIOS.map((c, i) => { const d = concDist(list, k, i); return { c, i, n: d.n, otimo: ratio(d.r['ÓTIMO'], d.n), baixo: ratio(d.r['REGULAR'] + d.r['INSUFICIENTE'] + d.r['RUIM'], d.n), d }; }).filter(x => x.n);
  return { fortes: out.slice().sort((a, b) => b.otimo - a.otimo).slice(0, 3), fracos: out.slice().sort((a, b) => b.baixo - a.baixo).filter(x => x.baixo > 0).slice(0, 3), todos: out };
}
S.fortesFracos = fortesFracos;
function concBars(list, k) {
  const order = ['ÓTIMO', 'BOM', 'REGULAR', 'INSUFICIENTE', 'RUIM'];
  return S.hbars(S.CRITERIOS.map((c, i) => { const d = concDist(list, k, i); return { l: `${i + 1}. ${c}`, segs: order.map(o => ({ v: d.n ? 100 * d.r[o] / d.n : 0, c: S.CONC_COR[o], t: `${tc(o)} (${d.r[o]})` })), total: 100, lab: `n=${d.n}` }; }), { max: 100 });
}
const legConc = S.legend([['Ótimo', S.CONC_COR['ÓTIMO']], ['Bom', S.CONC_COR['BOM']], ['Regular', S.CONC_COR['REGULAR']], ['Insuficiente', S.CONC_COR['INSUFICIENTE']], ['Ruim', S.CONC_COR['RUIM']]]);
S.podeAuto = () => S.perfil === 'rh' || (S.ds.config && S.ds.config.autoavaliacao);
function percepcaoDivergente(p) {
  // sinaliza quando o colaborador descreve adaptação/relação de forma positiva e o gestor marcou Regular/Insuficiente no critério correspondente (ou o contrário)
  const POS = /^(BOA|BOM|OTIMA|OTIMO|MUITO BOA|MUITO BOM|EXCELENTE|TRANQUIL|SUPER TRANQUIL|OTIMA ?\.|MUITO BOA,)/;
  const NEG = /(DIFICULDADE|RUIM|NAO CONSEGUI|AINDA NAO|MEDIA|REGULAR|COMPLICAD)/;
  const out = [];
  for (const [g, a] of [['g45', 'aut45'], ['g90', 'aut90']]) {
    const G = p[g], A = p[a]; if (!G || G.status !== 'concluido' || !A || A.status !== 'concluido' || !A.respostas) continue;
    for (const [ci, qi, nome] of [[7, 0, 'Adaptação'], [5, 3, 'Relacionamento']]) {
      const c = G.conceitos && G.conceitos[ci]; const t = PGPParser.norm(A.respostas[qi] || '');
      if (!c || !t) continue;
      if ((c === 'REGULAR' || c === 'INSUFICIENTE' || c === 'RUIM') && POS.test(t) && !NEG.test(t)) out.push({ etapa: g === 'g45' ? '45 dias' : '90 dias', tema: nome, gestor: c, colab: A.respostas[qi], tipo: 'Colaborador mais positivo que o gestor' });
      else if (c === 'ÓTIMO' && NEG.test(t)) out.push({ etapa: g === 'g45' ? '45 dias' : '90 dias', tema: nome, gestor: c, colab: A.respostas[qi], tipo: 'Colaborador relata dificuldade; gestor avaliou Ótimo' });
    }
  }
  return out;
}
S.percepcaoDivergente = percepcaoDivergente;

P().avaliacoes = {
  title: 'Acompanhamento das avaliações', sub: 'Avaliações dos gestores (45 e 90 dias), critérios e autoavaliações', filtros: true, report: 'avaliacoes',
  render(v) {
    const L = S.F().filter(p => p.integ);
    const tabs = [['gestores', 'Avaliações dos gestores'], ['criterios', 'Critérios avaliados'], ['auto', 'Autoavaliação'], ['comparacao', 'Colaborador × gestor']];
    if (!S.podeAuto() && (S.avTab === 'auto' || S.avTab === 'comparacao')) S.avTab = 'gestores';
    v.innerHTML = `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-t="${k}" class="${S.avTab === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div><div id="avBody" class="stack-v" style="gap:16px"></div><p class="note small muted">${esc('Base: planilha de Acompanhamento das Avaliações (Plan1 e abas GEST/AUT). ' + cov())}</p>`;
    $$('.tabs button', v).forEach(b => b.onclick = () => { S.avTab = b.dataset.t; S.render(); });
    const body = $('#avBody');
    if (!L.length) { body.innerHTML = '<div class="empty">Nenhum colaborador com acompanhamento de integração no recorte.</div>'; return; }
    const g45 = S.etapa(L, 'g45'), g90 = S.etapa(L, 'g90');
    if (S.avTab === 'gestores') {
      const porSetor = [...by(L, p => p.setor || 'Não informado').entries()].map(([s, a]) => ({ s, a45: S.etapa(a, 'g45'), a90: S.etapa(a, 'g90'), n: a.length })).sort((a, b) => b.n - a.n);
      const porGestor = [...by(L, p => p.gestor || 'Não informado').entries()].map(([s, a]) => ({ s, a45: S.etapa(a, 'g45'), a90: S.etapa(a, 'g90'), n: a.length, setores: uniq(a.map(p => p.setor)).join(', ') })).sort((a, b) => b.n - a.n);
      const dec = k => { const g = by(L.filter(p => p[k] && p[k].status === 'concluido'), p => p[k].decisao || 'Não registrada'); return [...g.entries()].map(([l, a]) => ({ l, v: a.length, c: /Apto/.test(l) ? S.C.ok : /Desl/.test(l) ? S.C.bad : /Prorrog/.test(l) ? S.C.warn : S.C.gray })).sort((a, b) => b.v - a.v); };
      const plano = k => { const a = L.filter(p => p[k] && p[k].status === 'concluido'); return [{ l: 'Plano de ação registrado', v: count(a, p => p[k].planoClasse === 'registrado'), c: S.C.blue }, { l: 'Sem necessidade indicada', v: count(a, p => p[k].planoClasse === 'sem_necessidade'), c: S.C.sky }, { l: 'Sem registro', v: count(a, p => p[k].planoClasse === 'sem_registro'), c: S.C.gray }]; };
      const pend = (r) => `${r.concluido}/${r.esperadas}${r.pendente ? ` <span class="muted small">+${r.pendente} no prazo</span>` : ''}`;
      body.innerHTML = `<div class="kpis">
        ${S.kpi('Avaliações 45 dias realizadas', fmtN(g45.concluido), `${pct(g45.concluido, g45.esperadas)} das esperadas até hoje`, 'ok')}
        ${S.kpi('Avaliações 45 dias pendentes', fmtN(g45.faltantes), `${g45.nao_realizado} não realizadas · ${g45.sem_registro} sem registro · ${g45.pendente_vencido} vencidas`, 'bad')}
        ${S.kpi('Avaliações 90 dias realizadas', fmtN(g90.concluido), `${pct(g90.concluido, g90.esperadas)} das esperadas até hoje`, 'ok')}
        ${S.kpi('Avaliações 90 dias pendentes', fmtN(g90.faltantes), `${g90.nao_realizado} não realizadas · ${g90.sem_registro} sem registro · ${g90.pendente_vencido} vencidas`, 'bad')}
        ${S.kpi('Ainda no prazo', fmtN(g45.pendente + g90.pendente), 'avaliações que ainda não venceram', 'blue')}
        ${S.kpi('Não aplicáveis', fmtN(g45.nao_aplicavel + g90.nao_aplicavel), 'desligados antes do prazo ou marcados com *')}
      </div>
      <div class="grid2">
        ${card('Decisões de efetivação — 45 dias', S.hbars(dec('g45')), { note: 'Conforme a coluna "Decisão" da aba GEST.45. Registros fora do padrão aparecem como "Não registrada".' })}
        ${card('Decisões de efetivação — 90 dias', S.hbars(dec('g90')))}
        ${card('Necessidade de plano de ação — 45 dias', S.hbars(plano('g45')), { note: 'Classificação automática do texto do campo "Plano de ação"; o texto original está na ficha.' })}
        ${card('Necessidade de plano de ação — 90 dias', S.hbars(plano('g90')))}
      </div>
      ${card('Avaliações por setor', '<div id="tAS"></div>', { note: 'Realizadas / esperadas até hoje. "No prazo" = ainda não venceu. Não aplicáveis ficam fora da conta.' })}
      ${card('Avaliações por gestor', '<div id="tAG"></div>', { note: 'Gestor conforme as abas de avaliação. Colaboradores sem registro nessas abas aparecem como "Não informado".' })}
      ${card('Planos de ação registrados', '<div id="tPl"></div>')}`;
      const cA = [{ k: 's', l: 'Setor / gestor', f: r => `<b>${esc(r.s)}</b>${r.setores ? `<br><span class="small muted">${esc(r.setores)}</span>` : ''}` }, { k: 'n', l: 'Colaboradores', n: 1, s: r => r.n }, { k: 'a45', l: '45 dias', n: 1, s: r => r.a45.taxa, f: r => `${pend(r.a45)}<br>${r.a45.esperadas ? pct(r.a45.concluido, r.a45.esperadas, 0) : ''}` }, { k: 'f45', l: 'Pendentes 45', n: 1, s: r => r.a45.faltantes, f: r => r.a45.faltantes ? `<span class="pill p-bad">${r.a45.faltantes}</span>` : '0' }, { k: 'a90', l: '90 dias', n: 1, s: r => r.a90.taxa, f: r => `${pend(r.a90)}<br>${r.a90.esperadas ? pct(r.a90.concluido, r.a90.esperadas, 0) : ''}` }, { k: 'f90', l: 'Pendentes 90', n: 1, s: r => r.a90.faltantes, f: r => r.a90.faltantes ? `<span class="pill p-bad">${r.a90.faltantes}</span>` : '0' }];
      S.table($('#tAS'), cA, porSetor, { search: false, sort: 'n', dir: -1 });
      S.table($('#tAG'), cA, porGestor, { search: false, sort: 'n', dir: -1 });
      const planos = []; for (const p of L) for (const k of ['g45', 'g90']) if (p[k] && p[k].planoClasse === 'registrado') planos.push({ p, k, t: p[k].planoAcao });
      S.table($('#tPl'), [{ k: 'nome', l: 'Colaborador', s: x => x.p.nome, f: x => `<b>${esc(tc(x.p.nome))}</b><br><span class="small muted">${esc(x.p.setor)}</span>` }, { k: 'k', l: 'Etapa', f: x => x.k === 'g45' ? '45 dias' : '90 dias' }, { k: 't', l: 'Plano de ação (texto do gestor)', f: x => esc(x.t) }, { k: 'd', l: 'Decisão', s: x => x.p[x.k].decisao, f: x => esc(x.p[x.k].decisao || '—') }], planos, { onClick: x => S.abrirFicha(x.p.id), searchText: x => x.p.nome + ' ' + x.t });
    }
    if (S.avTab === 'criterios') {
      const f45 = fortesFracos(L, 'g45'), f90 = fortesFracos(L, 'g90');
      // pares 45 -> 90
      const pares = L.filter(p => p.g45 && p.g45.status === 'concluido' && p.g90 && p.g90.status === 'concluido');
      const evo = S.CRITERIOS.map((c, i) => { let m = 0, s = 0, d = 0, n = 0; for (const p of pares) { const a = RANK[p.g45.conceitos[i]], b = RANK[p.g90.conceitos[i]]; if (!a || !b) continue; n++; if (b > a) m++; else if (b < a) d++; else s++; } return { c, i, n, m, s, d }; });
      const lst = (arr, key, lbl) => arr.length ? `<ol class="small" style="margin:0;padding-left:18px">${arr.map(x => `<li><b>${esc(x.c)}</b> — ${pct(key === 'o' ? x.d.r['ÓTIMO'] : x.d.r['REGULAR'] + x.d.r['INSUFICIENTE'] + x.d.r['RUIM'], x.n, 0)} ${lbl} (n=${x.n})</li>`).join('')}</ol>` : '<p class="muted small">Sem registros.</p>';
      body.innerHTML = `<div class="grid2">
        ${card('Critérios — avaliação de 45 dias', legConc + concBars(L, 'g45'), { note: 'Distribuição dos conceitos registrados pelos gestores (sem conversão em nota).' })}
        ${card('Critérios — avaliação de 90 dias', legConc + concBars(L, 'g90'))}
        ${card('Pontos fortes apontados', `<div class="cmp"><div><b class="small">45 dias</b>${lst(f45.fortes, 'o', 'Ótimo')}</div><div><b class="small">90 dias</b>${lst(f90.fortes, 'o', 'Ótimo')}</div></div>`, { note: 'Critérios com maior proporção de "Ótimo".' })}
        ${card('Pontos de desenvolvimento apontados', `<div class="cmp"><div><b class="small">45 dias</b>${lst(f45.fracos, 'b', 'Regular/Insuficiente')}</div><div><b class="small">90 dias</b>${lst(f90.fracos, 'b', 'Regular/Insuficiente')}</div></div>`, { note: 'Critérios com maior proporção de "Regular", "Insuficiente" ou "Ruim".' })}
      </div>
      ${card(`Mudança de conceito entre 45 e 90 dias (${pares.length} colaboradores com as duas avaliações)`, `<div id="tEvo"></div>`, { note: 'Compara o conceito do mesmo colaborador nas duas avaliações, na ordem Insuficiente < Regular < Bom < Ótimo. "Ruim" fica fora da comparação.' })}
      ${card('Comentários dos gestores por critério', `<div class="row"><select class="inp" id="critSel" style="max-width:340px">${S.CRITERIOS.map((c, i) => `<option value="${i}">${i + 1}. ${esc(c)}</option>`).join('')}<option value="fb">Feedback do líder</option></select><select class="inp" id="critEt" style="max-width:160px"><option value="g45">45 dias</option><option value="g90">90 dias</option></select></div><div id="critList"></div>`)}`;
      S.table($('#tEvo'), [{ k: 'c', l: 'Critério', f: r => `${r.i + 1}. ${esc(r.c)}` }, { k: 'n', l: 'Pares', n: 1 }, { k: 'm', l: 'Melhorou', n: 1, f: r => `${r.m} <span class="muted small">${pct(r.m, r.n, 0)}</span>` }, { k: 's', l: 'Manteve', n: 1, f: r => `${r.s} <span class="muted small">${pct(r.s, r.n, 0)}</span>` }, { k: 'd', l: 'Piorou', n: 1, f: r => `${r.d} <span class="muted small">${pct(r.d, r.n, 0)}</span>` }], evo, { search: false });
      const drawC = () => {
        const ci = $('#critSel').value, k = $('#critEt').value;
        const rows = L.filter(p => p[k] && p[k].status === 'concluido').map(p => ({ p, conc: ci === 'fb' ? null : p[k].conceitos[+ci], t: ci === 'fb' ? p[k].feedbackLider : (p[k].comentarios || [])[+ci] })).filter(x => x.t);
        S.table($('#critList'), [{ k: 'n', l: 'Colaborador', s: x => x.p.nome, f: x => `<b>${esc(tc(x.p.nome))}</b><br><span class="small muted">${esc(x.p.setor)} · ${esc(tc(x.p[k].gestor || ''))}</span>` }, { k: 'c', l: 'Conceito', s: x => x.conc, f: x => x.conc ? `<span class="pill" style="background:${S.CONC_COR[x.conc]};color:#fff">${esc(tc(x.conc))}</span>` : '—' }, { k: 't', l: 'Comentário do gestor', f: x => esc(x.t) }], rows, { onClick: x => S.abrirFicha(x.p.id), searchText: x => x.p.nome + ' ' + x.t, placeholder: 'Pesquisar nome ou palavra…' });
      };
      $('#critSel').onchange = drawC; $('#critEt').onchange = drawC; drawC();
    }
    if (S.avTab === 'auto') {
      const a45 = S.etapa(L, 'aut45'), a90 = S.etapa(L, 'aut90');
      const qs = (S.ds.perguntas && S.ds.perguntas.aut45) || [];
      body.innerHTML = `<div class="kpis">
        ${S.kpi('Autoavaliações 45 dias', fmtN(a45.concluido), `${pct(a45.concluido, a45.esperadas)} das esperadas`, 'ok')}${S.kpi('Pendentes 45 dias', fmtN(a45.faltantes), '', 'bad')}
        ${S.kpi('Autoavaliações 90 dias', fmtN(a90.concluido), `${pct(a90.concluido, a90.esperadas)} das esperadas`, 'ok')}${S.kpi('Pendentes 90 dias', fmtN(a90.faltantes), '', 'bad')}</div>
        ${card('Respostas dos colaboradores', `<div class="row"><select class="inp" id="aQ" style="max-width:460px">${qs.map((q, i) => `<option value="${i}">${esc(q)}</option>`).join('')}</select><select class="inp" id="aE" style="max-width:160px"><option value="aut45">45 dias</option><option value="aut90">90 dias</option></select></div><div id="aList"></div>`, { note: 'Respostas abertas, exatamente como registradas. Temas: adaptação à função, aprendizados, pontos a desenvolver, relação com liderança e equipe, sugestões de melhoria.' })}`;
      const draw = () => { const qi = +$('#aQ').value, k = $('#aE').value; const rows = L.filter(p => p[k] && p[k].status === 'concluido' && p[k].respostas && p[k].respostas[qi]).map(p => ({ p, t: p[k].respostas[qi] })); S.table($('#aList'), [{ k: 'n', l: 'Colaborador', s: x => x.p.nome, f: x => `<b>${esc(tc(x.p.nome))}</b><br><span class="small muted">${esc(x.p.setor)}</span>` }, { k: 't', l: 'Resposta', f: x => esc(x.t) }], rows, { onClick: x => S.abrirFicha(x.p.id), searchText: x => x.p.nome + ' ' + x.t, placeholder: 'Pesquisar nome ou palavra…' }); };
      $('#aQ').onchange = draw; $('#aE').onchange = draw; draw();
    }
    if (S.avTab === 'comparacao') {
      const rows = []; for (const p of L) for (const d of percepcaoDivergente(p)) rows.push({ p, ...d });
      const pares = L.filter(p => (p.g45 && p.g45.status === 'concluido' && p.aut45 && p.aut45.status === 'concluido') || (p.g90 && p.g90.status === 'concluido' && p.aut90 && p.aut90.status === 'concluido'));
      body.innerHTML = `${card('Como ler esta comparação', `<p class="small" style="margin:0">A comparação é qualitativa: coloca lado a lado o que o colaborador escreveu na autoavaliação e o conceito que o gestor atribuiu no critério correspondente (adaptação → critério 8; relação com liderança e equipe → critério 6). Nenhuma nota é criada. O sistema destaca casos em que o texto do colaborador é claramente positivo e o gestor marcou Regular/Insuficiente, ou o contrário — são sinais para conversa, não conclusões.</p>`)}
        ${card(`Diferenças de percepção sinalizadas (${rows.length})`, '<div id="tDiv"></div>')}
        ${card(`Lado a lado (${pares.length} colaboradores com as duas avaliações)`, '<div id="tLado"></div>')}`;
      S.table($('#tDiv'), [{ k: 'n', l: 'Colaborador', s: x => x.p.nome, f: x => `<b>${esc(tc(x.p.nome))}</b><br><span class="small muted">${esc(x.p.setor)}</span>` }, { k: 'etapa', l: 'Etapa' }, { k: 'tema', l: 'Tema' }, { k: 'gestor', l: 'Gestor', f: x => `<span class="pill" style="background:${S.CONC_COR[x.gestor]};color:#fff">${esc(tc(x.gestor))}</span>` }, { k: 'colab', l: 'Colaborador escreveu', f: x => esc(x.colab) }, { k: 'tipo', l: 'Sinal', f: x => `<span class="small">${esc(x.tipo)}</span>` }], rows, { onClick: x => S.abrirFicha(x.p.id) });
      S.table($('#tLado'), [{ k: 'n', l: 'Colaborador', s: p => p.nome, f: p => `<b>${esc(tc(p.nome))}</b><br><span class="small muted">${esc(p.setor)}</span>` },
        { k: 'g', l: 'Gestor (adaptação / relacionamento)', f: p => ['g45', 'g90'].map(k => p[k] && p[k].status === 'concluido' ? `<div class="small"><b>${k === 'g45' ? '45d' : '90d'}:</b> ${esc(tc(p[k].conceitos[7] || '—'))} / ${esc(tc(p[k].conceitos[5] || '—'))}</div>` : '').join('') },
        { k: 'c', l: 'Colaborador (adaptação)', f: p => ['aut45', 'aut90'].map(k => p[k] && p[k].status === 'concluido' && p[k].respostas ? `<div class="small"><b>${k === 'aut45' ? '45d' : '90d'}:</b> ${esc(p[k].respostas[0] || '—')}</div>` : '').join('') },
        { k: 'r', l: 'Colaborador (relação com líder e equipe)', f: p => ['aut45', 'aut90'].map(k => p[k] && p[k].status === 'concluido' && p[k].respostas ? `<div class="small"><b>${k === 'aut45' ? '45d' : '90d'}:</b> ${esc(p[k].respostas[3] || '—')}</div>` : '').join('') }], pares, { onClick: p => S.abrirFicha(p.id) });
    }
  }
};

// ================= FEEDBACKS =================
P().feedbacks = {
  title: 'Feedbacks dos primeiros dias', sub: 'Realização dos feedbacks de 1º, 3º e 7º dia e cumprimento da integração', filtros: true, report: 'feedbacks',
  render(v) {
    const L = S.F().filter(p => p.integ);
    if (!L.length) { v.innerHTML = '<div class="empty">Nenhum colaborador com acompanhamento de integração no recorte.</div>'; return; }
    const e = S.FB.map(k => S.etapa(L, k)); const fb = S.etapasGrupo(L, S.FB), proc = S.etapasGrupo(L, S.ALL);
    const B = S.bench();
    const grp = (fn) => [...by(L, fn).entries()].map(([s, a]) => { const g = S.etapasGrupo(a, S.FB); return { s, n: a.length, g, e: S.FB.map(k => S.etapa(a, k)), proc: S.etapasGrupo(a, S.ALL) }; }).sort((a, b) => b.n - a.n);
    const ps = grp(p => p.setor || 'Não informado'), pg = grp(p => p.gestor || 'Não informado');
    const ref = B && B.fb != null ? B.fb : fb.taxa;
    const melhorar = ps.filter(r => r.n >= 3 && r.g.taxa != null && r.g.taxa < ref - 0.05).sort((a, b) => a.g.taxa - b.g.taxa);
    v.innerHTML = `<div class="kpis">
      ${S.FB.map((k, i) => S.kpi(`Feedback ${['1º', '3º', '7º'][i]} dia`, pct(e[i].concluido, e[i].esperadas, 0), `${e[i].concluido} de ${e[i].esperadas} esperados · ${e[i].faltantes} pendentes`, e[i].taxa >= .8 ? 'ok' : e[i].taxa >= .6 ? 'warn' : 'bad')).join('')}
      ${S.kpi('Feedbacks realizados (3 etapas)', pct(fb.concluido, fb.esperadas, 0), `${fb.concluido} de ${fb.esperadas}`, 'blue')}
      ${S.kpi('Cumprimento do processo de integração', pct(proc.concluido, proc.esperadas, 0), `8 etapas · ${proc.faltantes} pendentes`, '', 'Feedbacks, NPS, autoavaliações e avaliações dos gestores realizados ÷ esperados até hoje')}
    </div>
    <div class="grid2">
      ${card('Realização por etapa', fig('cFb', 'short'))}
      ${card('Setores que precisam melhorar o acompanhamento', melhorar.length ? S.hbars(melhorar.map(r => ({ l: r.s, v: Math.round(1000 * r.g.taxa) / 10, c: S.C.bad, lab: `${pct(r.g.concluido, r.g.esperadas, 0)} (${r.g.faltantes} pend.)` })), { max: 100 }) : '<div class="empty">Nenhum setor (com 3 ou mais colaboradores) abaixo da média geral.</div>', { note: `Setores com realização de feedbacks mais de 5 pontos abaixo da média geral (${pct(ref, 1, 0)}). Comparação relativa, não meta.` })}
    </div>
    ${card('Pendências por setor', '<div id="tFS"></div>')}
    ${card('Pendências por gestor', '<div id="tFG"></div>')}
    ${card('Histórico dos registros', '<div id="tFH"></div>', { note: 'Clique em uma linha para ler os registros dos feedbacks.' })}`;
    S.chart($('#cFb'), { type: 'bar', data: { labels: ['1º dia', '3º dia', '7º dia'], datasets: [{ label: 'Realizados', data: e.map(x => x.concluido), backgroundColor: S.C.blue, stack: 's' }, { label: 'Não realizados / sem registro', data: e.map(x => x.nao_realizado + x.sem_registro), backgroundColor: S.C.bad, stack: 's' }, { label: 'Pendentes vencidos', data: e.map(x => x.pendente_vencido), backgroundColor: S.C.warn, stack: 's' }] }, options: { indexAxis: 'y', scales: { x: S.axis({ stacked: true }), y: { stacked: true, grid: { display: false } } } } });
    const cols = [{ k: 's', l: 'Setor / gestor', f: r => `<b>${esc(r.s)}</b>` }, { k: 'n', l: 'Colaboradores', n: 1 }, ...S.FB.map((k, i) => ({ k: k, l: ['1º dia', '3º dia', '7º dia'][i], n: 1, s: r => r.e[i].taxa, f: r => `${r.e[i].concluido}/${r.e[i].esperadas}` })), { k: 'tx', l: '% realizados', n: 1, s: r => r.g.taxa, f: r => `${pct(r.g.concluido, r.g.esperadas, 0)}<br>${S.relPill(S.rel(r.g.taxa, ref, r.n, true, .05, 3))}` }, { k: 'pend', l: 'Pendências', n: 1, s: r => r.g.faltantes, f: r => r.g.faltantes ? `<span class="pill p-bad">${r.g.faltantes}</span>` : '0' }];
    S.table($('#tFS'), cols, ps, { search: false, sort: 'n', dir: -1 });
    S.table($('#tFG'), cols, pg, { search: false, sort: 'n', dir: -1 });
    S.table($('#tFH'), [{ k: 'nome', l: 'Colaborador', f: p => `<b>${esc(tc(p.nome))}</b>` }, { k: 'setor', l: 'Setor' }, { k: 'gestor', l: 'Gestor', f: p => esc(tc(p.gestor || '—')) }, { k: 'admissao', l: 'Admissão', f: p => fmtD(p.admissao) },
      ...S.FB.map((k, i) => ({ k, l: ['1º dia', '3º dia', '7º dia'][i], s: p => S.stKey(p.integ.etapas[k]), f: p => { const x = p.integ.etapas[k]; return x.st === 'concluido' ? `<span class="pill p-ok">${x.data ? fmtD(x.data) : 'Realizado'}</span>` : S.stPill(x); } })),
      { k: 'txt', l: 'Registro', s: p => (p.fbs || []).filter(f => f.texto).length, f: p => { const n = (p.fbs || []).filter(f => f.texto).length; return n ? `<span class="pill p-blue">${n} texto(s)</span>` : '<span class="muted small">—</span>'; } }],
      L, { sort: 'admissao', dir: -1, onClick: p => S.modalFeedback(p) });
  }
};
S.modalFeedback = p => {
  S.modal(`<div class="row" style="justify-content:space-between"><h3>${esc(tc(p.nome))}</h3><button class="btn sm" data-close>Fechar</button></div><p class="small muted">${esc(p.setor)} · Gestor: ${esc(tc(p.gestor || 'não informado'))} · Admissão ${fmtD(p.admissao)}</p>
    <div class="stack-v">${['1º dia', '3º dia', '7º dia'].map((l, i) => { const e = p.integ.etapas[S.FB[i]]; const f = (p.fbs || [])[i]; return `<div><b>Feedback ${l}</b> ${S.stPill(e)} ${e.data ? fmtD(e.data) : ''}${f && f.texto ? `<p class="quote">${esc(f.texto)}</p>` : '<p class="small muted">Sem texto registrado.</p>'}</div>`; }).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn primary sm" id="mFicha">Abrir ficha completa</button></div>`, (el, close) => { $('#mFicha', el).onclick = () => { close(); S.abrirFicha(p.id); }; });
};

// ================= NPS =================
const NPS_ORD = [
  ['Excelente', 'Bom', 'Poderia ser melhor'], ['Esclarecedoras', 'Suficientes', 'Parciais, faltaram informações'],
  ['Sim, recebi tudo corretamente', 'Recebi parcialmente, faltaram alguns itens', 'Não, não recebi todos os materiais necessários'],
  ['Muito bom — Bem conduzido e esclarecedor', 'Satisfatório — Cumpriu o necessário', 'Regular — Poderia ser mais organizado ou completo'],
  ['Sim, totalmente', 'Parcialmente'], ['Ótima', 'Boa', 'Com algumas dificuldades'], ['Excelente', 'Bom', 'Regular'], ['Excelente', 'Boa', 'Regular'], ['Excelente', 'Bom', 'Regular'],
  ['Esclarecedoras e completas', 'Satisfatórias', 'Pouco claras'], ['Muito eficiente', 'Adequado'], ['Sim, todos os dias', 'Apenas o 1º e 3º', 'Apenas o 1º', 'Nenhum dos dias']];
// opções que indicam dificuldade (por pergunta)
const NPS_ATENCAO = [[2], [2], [1, 2], [2], [1], [2], [2], [2], [2], [2], [], [1, 2, 3]];
const NPS_TEMAS = ['Acolhimento no primeiro dia', 'Clareza das informações recebidas', 'Entrega de materiais e EPIs', 'Treinamento técnico no setor', 'Acolhimento pela equipe e liderança', 'Adaptação ao trabalho', 'Suporte de Gestão de Pessoas', 'Refeitório', 'Departamento Pessoal', 'SESMT', 'Portaria', 'Realização dos feedbacks dos primeiros dias'];
const NPS_CORES = ['#0B1F3A', '#1E5AA8', '#9CC3F5', '#D99A2B', '#C0392B', '#7A1F17'];
S.NPS_TEMAS = NPS_TEMAS; S.NPS_ORD = NPS_ORD; S.NPS_ATENCAO = NPS_ATENCAO;
const keyNorm = s => PGPParser.norm(s).replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
function npsDist(resps, qi) {
  const ord = NPS_ORD[qi] || []; const m = new Map(); let n = 0;
  for (const r of resps) { const a = r[qi]; if (!a) continue; n++; const kn = keyNorm(a); let lbl = ord.find(o => keyNorm(o) === kn) || a; m.set(lbl, (m.get(lbl) || 0) + 1); }
  const labels = [...ord.filter(o => m.has(o)), ...[...m.keys()].filter(k => !ord.includes(k))];
  const att = new Set((NPS_ATENCAO[qi] || []).map(i => ord[i]));
  return { n, items: labels.map((l, i) => ({ l, v: m.get(l), c: NPS_CORES[Math.min(ord.includes(l) ? ord.indexOf(l) + (ord.length <= 2 && ord.indexOf(l) === 1 ? 2 : 0) : 5, 5)], att: att.has(l) })) };
}
S.npsDist = npsDist;
S.npsResps = list => {
  if (S.perfil === 'gestor' && !(S.ds.config && S.ds.config.npsIndividual)) return S.ds.npsAgregado || [];
  return list.filter(p => p.nps && p.nps.status === 'concluido' && p.nps.respostas).map(p => p.nps.respostas);
};
P().nps = {
  title: 'Pesquisa de integração', sub: 'Percepção dos novos colaboradores sobre a integração (aba NPS)', filtros: true, report: 'nps',
  render(v) {
    const L = S.F().filter(p => p.integ);
    const agreg = S.perfil === 'gestor' && !(S.ds.config && S.ds.config.npsIndividual);
    const R = S.npsResps(L);
    const comNps = L.filter(p => p.nps); const sr = count(comNps, p => p.nps.status !== 'concluido');
    const dist = NPS_TEMAS.map((t, i) => npsDist(R, i));
    const pos = dist.map((d, i) => ({ t: NPS_TEMAS[i], d, top: d.items[0] })).filter(x => x.top && x.d.n).sort((a, b) => b.top.v / b.d.n - a.top.v / a.d.n);
    const dif = dist.map((d, i) => ({ t: NPS_TEMAS[i], d, att: d.items.filter(x => x.att).reduce((a, x) => a + x.v, 0) })).filter(x => x.att > 0).sort((a, b) => b.att / b.d.n - a.att / a.d.n);
    const sug = S.podeAuto() ? L.flatMap(p => ['aut45', 'aut90'].map(k => p[k] && p[k].status === 'concluido' && p[k].respostas && p[k].respostas[4] ? { p, k, t: p[k].respostas[4] } : null)).filter(x => x && !/^(N[AÃ]O\b|NADA|NENHUM|N[AÃ]O,? (POR ENQUANTO|NO MOMENTO)|SEM SUGEST|NEGATIVO)/i.test(PGPParser.norm(x.t)) && PGPParser.norm(x.t).length > 6) : [];
    v.innerHTML = `<div class="card"><p class="small" style="margin:0"><b>Sobre o NPS:</b> a pesquisa registra respostas por categorias (por exemplo, Excelente / Bom / Poderia ser melhor), não uma escala de 0 a 10. Por isso o portal mostra a distribuição das respostas e não calcula um NPS numérico (promotores − detratores). ${agreg ? 'Para gestores, as respostas são exibidas apenas de forma agregada, sem identificação, e somente quando há pelo menos 3 respostas.' : ''}</p></div>
    <div class="kpis">${S.kpi('Respostas registradas', fmtN(R.length), agreg ? 'agregadas do(s) seu(s) setor(es)' : `de ${comNps.length} colaboradores na aba NPS`, 'blue')}${agreg ? '' : S.kpi('Sem registro', fmtN(sr), 'pesquisa não respondida/registrada')}
      ${pos.slice(0, 2).map(x => S.kpi(x.t, pct(x.top.v, x.d.n, 0), `responderam "${esc(x.top.l)}"`, 'ok')).join('')}
      ${dif.slice(0, 2).map(x => S.kpi(x.t, pct(x.att, x.d.n, 0), 'respostas que indicam dificuldade', 'bad')).join('')}</div>
    ${R.length ? '' : '<div class="empty">Sem respostas disponíveis para o recorte.</div>'}
    <div class="grid2">
      ${card('Distribuição das respostas por pergunta', NPS_TEMAS.map((t, i) => { const d = dist[i]; return `<div style="margin-bottom:6px"><div class="small" style="font-weight:600;margin-bottom:3px">${i + 1}. ${esc(t)} <span class="muted">· n=${d.n}</span></div><div class="bar-track" style="height:18px">${d.items.map(x => `<span style="width:${(100 * x.v / d.n).toFixed(2)}%;background:${x.c}" title="${esc(x.l)}: ${x.v} (${pct(x.v, d.n, 0)})"></span>`).join('')}</div><div class="legend" style="margin-top:3px">${d.items.map(x => `<span><i style="background:${x.c}"></i>${esc(x.l)} ${pct(x.v, d.n, 0)}</span>`).join('')}</div></div>`; }).join(''), { cls: 'span2' })}
      ${card('Pontos positivos da integração', pos.length ? `<ol class="small" style="margin:0;padding-left:18px">${pos.slice(0, 5).map(x => `<li><b>${esc(x.t)}</b>: ${pct(x.top.v, x.d.n, 0)} responderam "${esc(x.top.l)}"</li>`).join('')}</ol>` : '<p class="muted">Sem dados.</p>', { note: 'Temas com maior proporção da resposta mais favorável.' })}
      ${card('Principais dificuldades e problemas recorrentes', dif.length ? `<ol class="small" style="margin:0;padding-left:18px">${dif.slice(0, 6).map(x => `<li><b>${esc(x.t)}</b>: ${x.att} de ${x.d.n} (${pct(x.att, x.d.n, 0)}) — ${x.d.items.filter(i => i.att).map(i => `"${esc(i.l)}" (${i.v})`).join(', ')}</li>`).join('')}</ol>` : '<p class="muted">Nenhuma resposta indicando dificuldade.</p>', { note: 'Respostas como "Recebi parcialmente", "Parcialmente", "Com algumas dificuldades", "Regular", "Apenas o 1º".' })}
    </div>
    ${agreg ? '' : card('Respostas por setor ou período', `<div class="row"><select class="inp" id="nQ" style="max-width:380px">${NPS_TEMAS.map((t, i) => `<option value="${i}">${i + 1}. ${esc(t)}</option>`).join('')}</select><select class="inp" id="nG" style="max-width:220px"><option value="setor">Por setor</option><option value="mes">Por mês de admissão</option><option value="gestor">Por gestor</option></select></div><div id="nBy"></div>`)}
    ${S.podeAuto() ? card(`Sugestões de melhoria dos colaboradores (${sug.length})`, '<div id="tSug"></div>', { note: 'A pesquisa NPS não tem campo aberto; as sugestões vêm da pergunta 5 das autoavaliações ("Tem alguma sugestão de melhoria sobre seu setor, processo ou integração?"). Respostas "Não"/vazias foram omitidas.' }) : ''}
    ${agreg ? '' : card('Feedbacks: o que o colaborador respondeu × o que foi registrado', '<div id="tCruz"></div>', { note: 'Pergunta 12 da pesquisa comparada com os registros de feedback do 1º, 3º e 7º dia na Plan1.' })}`;
    if (!agreg) {
      const drawBy = () => {
        const qi = +$('#nQ').value, gk = $('#nG').value;
        const g = by(L.filter(p => p.nps && p.nps.status === 'concluido'), p => gk === 'setor' ? (p.setor || 'Não informado') : gk === 'gestor' ? (p.gestor || 'Não informado') : p.mesAdmissao);
        const rows = [...g.entries()].sort((a, b) => gk === 'mes' ? a[0].localeCompare(b[0]) : b[1].length - a[1].length).map(([k, a]) => { const d = npsDist(a.map(p => p.nps.respostas), qi); return { l: gk === 'mes' ? fmtM(k) : k, segs: d.items.map(x => ({ v: d.n ? 100 * x.v / d.n : 0, c: x.c, t: `${x.l} (${x.v})` })), total: 100, lab: `n=${d.n}` }; });
        const d0 = npsDist(R, qi);
        $('#nBy').innerHTML = S.legend(d0.items.map(x => [x.l, x.c])) + S.hbars(rows, { max: 100 });
      };
      $('#nQ').onchange = drawBy; $('#nG').onchange = drawBy; drawBy();
      const cruz = L.filter(p => p.nps && p.nps.status === 'concluido' && p.nps.respostas && p.nps.respostas[11]).map(p => { const reg = S.FB.filter(k => p.integ.etapas[k].st === 'concluido').length; const r = p.nps.respostas[11]; const n = keyNorm(r); const decl = /TODOS/.test(n) ? 3 : /1 E 3|1O E 3O|1º E 3º/.test(r) || /E 3/.test(n) ? 2 : /NENHUM/.test(n) ? 0 : /APENAS/.test(n) ? 1 : null; return { p, r, reg, decl, div: decl != null && decl !== reg }; });
      S.table($('#tCruz'), [{ k: 'n', l: 'Colaborador', s: x => x.p.nome, f: x => `<b>${esc(tc(x.p.nome))}</b><br><span class="small muted">${esc(x.p.setor)}</span>` }, { k: 'r', l: 'Resposta do colaborador' }, { k: 'reg', l: 'Feedbacks registrados', n: 1, f: x => `${x.reg} de 3` }, { k: 'div', l: 'Situação', s: x => x.div ? 1 : 0, f: x => x.div ? '<span class="pill p-warn">Divergente</span>' : '<span class="pill p-ok">Coerente</span>' }], cruz, { sort: 'div', dir: -1, onClick: x => S.abrirFicha(x.p.id) });
    }
    if (S.podeAuto() && $('#tSug')) S.table($('#tSug'), [{ k: 'n', l: 'Colaborador', s: x => x.p.nome, f: x => `<b>${esc(tc(x.p.nome))}</b><br><span class="small muted">${esc(x.p.setor)} · ${x.k === 'aut45' ? '45 dias' : '90 dias'}</span>` }, { k: 't', l: 'Sugestão', f: x => esc(x.t) }], sug, { searchText: x => x.p.nome + ' ' + x.t, placeholder: 'Pesquisar palavra (ex.: ventilador, EPI)…' });
  }
};

// ================= ANÁLISE POR SETOR =================
S.setorSel = null;
S.setorAnalise = (setor, list, B) => {
  const a = list.filter(p => p.setor === setor);
  const e = S.exp(a), i = S.integ(a), g45 = S.etapa(a, 'g45'), g90 = S.etapa(a, 'g90'), fb = S.etapasGrupo(a, S.FB), proc = S.etapasGrupo(a, S.ALL);
  const d = S.desl(a); const ff = fortesFracos(a, 'g90').todos.length ? fortesFracos(a, 'g90') : fortesFracos(a, 'g45');
  const R = S.perfil === 'gestor' && !(S.ds.config && S.ds.config.npsIndividual) ? (S.ds.setores.length === 1 ? (S.ds.npsAgregado || []) : []) : a.filter(p => p.nps && p.nps.status === 'concluido').map(p => p.nps.respostas);
  const npsD = NPS_TEMAS.map((t, qi) => ({ t, d: npsDist(R, qi) }));
  const positivos = [], atencao = [];
  if (e.dec && B && B.taxaApr != null) { const r = S.rel(e.taxaApr, B.taxaApr, e.dec); if (r === 'acima') positivos.push(`Taxa de aprovação de ${pct(e.apr, e.dec)}, acima da média geral (${pct(B.taxaApr, 1)}).`); if (r === 'abaixo') atencao.push(`Taxa de aprovação de ${pct(e.apr, e.dec)}, abaixo da média geral (${pct(B.taxaApr, 1)}).`); }
  if (fb.esperadas && B && B.fb != null) { const r = S.rel(fb.taxa, B.fb, i.total, true, .05, 3); if (r === 'acima') positivos.push(`Feedbacks dos primeiros dias realizados em ${pct(fb.concluido, fb.esperadas, 0)} dos casos (média geral ${pct(B.fb, 1, 0)}).`); if (r === 'abaixo') atencao.push(`Feedbacks dos primeiros dias realizados em ${pct(fb.concluido, fb.esperadas, 0)} dos casos (média geral ${pct(B.fb, 1, 0)}).`); }
  if (g45.faltantes) atencao.push(`${g45.faltantes} avaliação(ões) de 45 dias pendente(s) ou não realizada(s).`);
  if (g90.faltantes) atencao.push(`${g90.faltantes} avaliação(ões) de 90 dias pendente(s) ou não realizada(s).`);
  if (g45.esperadas && !g45.faltantes) positivos.push('Todas as avaliações de 45 dias esperadas foram realizadas.');
  if (g90.esperadas && !g90.faltantes) positivos.push('Todas as avaliações de 90 dias esperadas foram realizadas.');
  ff.fortes.slice(0, 2).forEach(x => x.otimo > 0 && positivos.push(`Critério "${x.c}": ${pct(x.otimo, 1, 0)} de conceitos Ótimo (n=${x.n}).`));
  ff.fracos.slice(0, 2).forEach(x => atencao.push(`Critério "${x.c}": ${pct(x.baixo, 1, 0)} de conceitos Regular/Insuficiente (n=${x.n}).`));
  npsD.forEach(x => { const att = x.d.items.filter(y => y.att).reduce((s, y) => s + y.v, 0); if (x.d.n >= 3 && att / x.d.n >= .3) atencao.push(`Pesquisa de integração — ${x.t}: ${att} de ${x.d.n} respostas indicam dificuldade.`); });
  const mot = motivosRows(a).slice(0, 1)[0]; if (mot && e.rep >= 3) atencao.push(`Motivo de reprovação mais frequente: ${mot.l} (${mot.v}).`);
  return { setor, a, e, i, g45, g90, fb, proc, d, ff, positivos, atencao, npsD, R };
};
P().setores = {
  title: 'Análise por setor', sub: 'Visão individual de cada setor', filtros: true, report: 'setor',
  render(v) {
    const L = S.F(['setor']);
    const setores = uniq((S.perfil === 'gestor' ? S.ds.setores : L.map(p => p.setor))).sort();
    if (!setores.length) { v.innerHTML = '<div class="empty">Nenhum setor disponível.</div>'; return; }
    if (S.filtros.setor && setores.includes(S.filtros.setor)) S.setorSel = S.filtros.setor;
    if (!S.setorSel || !setores.includes(S.setorSel)) S.setorSel = setores[0];
    const B = S.bench();
    const A = S.setorAnalise(S.setorSel, L, B);
    const { e, i, g45, g90, fb, d } = A;
    const stat = (r, ref, n, mm = true, nmin = 5) => S.relPill(S.rel(r, ref, n, mm, .05, nmin));
    v.innerHTML = `<div class="row"><label class="small muted" for="setSel"><b>Setor</b></label><select id="setSel" class="inp" style="max-width:360px">${setores.map(s => `<option${s === S.setorSel ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select><span class="small muted">${A.a.length} colaborador(es) no recorte</span></div>
    <div class="lead"><div><h2>${esc(S.setorSel)}</h2><p>${fmtN(A.a.length)} admissões acompanhadas · ${fmtN(e.apr)} aprovados · ${fmtN(e.rep)} reprovados · ${fmtN(d.length)} desligamentos</p></div><div class="lead-figs"><div><div class="big">${pct(e.apr, e.dec, 0)}</div><div class="bigl">taxa de aprovação</div></div><div><div class="big">${pct(A.proc.concluido, A.proc.esperadas, 0)}</div><div class="bigl">etapas de integração cumpridas</div></div></div></div>
    <div class="kpis">
      ${S.kpi('Admissões acompanhadas', fmtN(A.a.length))}${S.kpi('Aprovados', fmtN(e.apr), '', 'ok')}${S.kpi('Reprovados', fmtN(e.rep), '', 'bad')}
      ${S.kpi('Taxa de aprovação', pct(e.apr, e.dec), stat(e.taxaApr, B && B.taxaApr, e.dec))}${S.kpi('Taxa de reprovação', pct(e.rep, e.dec), stat(e.taxaRep, B && B.taxaRep, e.dec, false))}
      ${S.kpi('Desligamentos', fmtN(d.length))}
      ${S.kpi('Avaliações 45 dias', `${g45.concluido}/${g45.esperadas}`, `${g45.faltantes} pendentes · ${g45.pendente} no prazo`, g45.faltantes ? 'warn' : 'ok')}
      ${S.kpi('Avaliações 90 dias', `${g90.concluido}/${g90.esperadas}`, `${g90.faltantes} pendentes · ${g90.pendente} no prazo`, g90.faltantes ? 'warn' : 'ok')}
      ${S.kpi('Feedbacks realizados', pct(fb.concluido, fb.esperadas, 0), stat(fb.taxa, B && B.fb, i.total, true, 3))}
    </div>
    <div class="grid2">
      ${card('Situação das avaliações (integração)', S.hbars([{ l: 'Completas', v: i.completa, c: S.C.ok }, { l: 'Parciais', v: i.parcial, c: S.C.warn }, { l: 'Nenhuma realizada', v: i.nenhuma, c: S.C.bad }].map(r => ({ ...r, lab: `${r.v} · ${pct(r.v, i.total, 0)}` }))), { note: `${i.total} colaboradores com acompanhamento de integração.` })}
      ${card('Motivos de reprovação', S.hbars(motivosRows(A.a)))}
      ${card('Motivos de desligamento', S.hbars(deslMotivos(A.a).map(r => ({ ...r, c: S.C.navy }))))}
      ${card('Critérios — avaliação de 90 dias', legConc + concBars(A.a, 'g90'))}
      ${card('Principais pontos positivos', A.positivos.length ? `<ul class="small" style="margin:0;padding-left:18px">${A.positivos.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted small">Nenhum destaque identificado com os dados disponíveis.</p>', { note: 'Identificados automaticamente a partir dos dados.' })}
      ${card('Principais pontos de atenção', A.atencao.length ? `<ul class="small" style="margin:0;padding-left:18px">${A.atencao.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted small">Nenhum ponto de atenção identificado.</p>', { note: 'Identificados automaticamente; comparações são com a média geral, sem metas.' })}
    </div>
    ${card('Colaboradores do setor', '<div id="tSet"></div>')}
    ${S.perfil === 'rh' ? card('Classificação visual dos setores', '<div id="tSetAll"></div>', { note: 'Verde: melhor que a média geral · Azul: na média (±5 p.p.) · Vermelho: abaixo da média · Cinza: amostra pequena. Não são metas — a Gestão de Pessoas pode definir limites próprios no futuro.' }) : ''}`;
    $('#setSel').onchange = ev => { S.setorSel = ev.target.value; if (S.filtros.setor) { S.filtros.setor = ''; S.saveFiltros(); } S.render(); };
    S.table($('#tSet'), [{ k: 'nome', l: 'Nome', f: p => `<b>${esc(tc(p.nome))}</b>` }, { k: 'cargo', l: 'Cargo', f: p => esc(tc(p.cargo)) }, { k: 'admissao', l: 'Admissão', f: p => fmtD(p.admissao) }, { k: 'situacao', l: 'Situação', f: p => S.sitPill(p.situacao) }, { k: 'resultado', l: 'Experiência', f: p => p.exp ? S.resPill(p.resultado) : '<span class="muted small">sem registro</span>' }, { k: 'av', l: 'Avaliações', s: p => p.integ ? p.integ.status : '', f: p => p.integ ? `<span class="pill ${p.integ.status === 'completa' ? 'p-ok' : p.integ.status === 'parcial' ? 'p-warn' : 'p-bad'}">${p.integ.concluidas}/${p.integ.esperadas}</span>` : '<span class="muted small">—</span>' }], A.a, { sort: 'admissao', dir: -1, onClick: p => S.abrirFicha(p.id) });
    if (S.perfil === 'rh') {
      const comp = setorComparativo(L);
      const cell = (r, v, n, mm = true, nmin = 5) => { const c = S.rel(v, r, n, mm, .05, nmin); return c ? `<span class="dot ${{ acima: 'd-ok', proximo: '', abaixo: 'd-bad', amostra: 'd-na' }[c]}" style="${c === 'proximo' ? 'background:#3C7BD0' : ''}"></span>` : ''; };
      S.table($('#tSetAll'), [{ k: 's', l: 'Setor', f: r => `<b>${esc(r.s)}</b>` }, { k: 'n', l: 'Registros', n: 1 }, { k: 'apr', l: 'Aprovação', n: 1, s: r => r.e.taxaApr, f: r => `${cell(comp.B.taxaApr, r.e.taxaApr, r.e.dec)}${pct(r.e.apr, r.e.dec, 0)}` }, { k: 'comp', l: 'Aval. completas', n: 1, s: r => r.taxaComp, f: r => r.i.total ? `${cell(comp.B.completas, r.taxaComp, r.i.total)}${pct(r.i.completa, r.i.total, 0)}` : '—' }, { k: 'fb', l: 'Feedbacks', n: 1, s: r => r.fb.taxa, f: r => r.fb.esperadas ? `${cell(comp.B.fb, r.fb.taxa, r.i.total, true, 3)}${pct(r.fb.concluido, r.fb.esperadas, 0)}` : '—' }, { k: 'desl', l: 'Desligamentos', n: 1, s: r => r.desl }], comp.rows, { search: false, sort: 'n', dir: -1, onClick: r => { S.setorSel = r.s; S.render(); window.scrollTo(0, 0); } });
    }
  }
};

// ================= FICHA DO COLABORADOR =================
S.fichaId = null;
S.abrirFicha = id => { S.fichaId = id; if (location.hash !== '#colaborador') location.hash = 'colaborador'; else S.render(); };
const QA = (qs, resp) => `<div class="qa">${(qs || []).map((q, i) => `<div><div class="q">${esc(q)}</div><div class="a">${esc((resp || [])[i] || '—')}</div></div>`).join('')}</div>`;
S.fichaHtml = p => {
  const H = S.hoje(); const it = p.integ;
  const etapaBox = (k) => { const e = it.etapas[k]; return `<div class="step"><span class="t">${esc(S.ETAPAS[k].nome)}</span>${S.stPill(e)}<span class="small muted">${e.data ? fmtD(e.data) : e.orig && e.st === 'concluido' ? esc(e.orig) : e.nota ? esc(e.nota) : ''}</span></div>`; };
  const gest = (k, lbl) => { const g = p[k]; if (!g) return `<p class="muted small">Sem registro na aba ${lbl}.</p>`; if (g.status !== 'concluido') return `<p class="muted small">${g.status === 'sem_registro' ? 'Não houve registro.' : 'Sem conteúdo.'}</p>`;
    return `<div class="crit"><span class="h">Critério</span><span class="h">Conceito</span><span class="h"></span>${S.CRITERIOS.map((c, i) => `<span>${i + 1}. ${esc(c)}${g.comentarios && g.comentarios[i] ? `<br><span class="small muted">${esc(g.comentarios[i])}</span>` : ''}</span><span>${g.conceitos[i] ? `<span class="pill" style="background:${S.CONC_COR[g.conceitos[i]]};color:#fff">${esc(tc(g.conceitos[i]))}</span>` : `<span class="small muted">${esc(g.conceitosOrig[i] || '—')}</span>`}</span><span></span>`).join('')}</div>
      <div class="qa" style="margin-top:10px"><div><div class="q">Feedback do líder</div><div class="a">${esc(g.feedbackLider || '—')}</div></div><div><div class="q">Plano de ação</div><div class="a">${esc(g.planoAcao || '—')}</div></div><div><div class="q">Decisão</div><div class="a">${esc(g.decisao || 'Não registrada')}${g.estruturaDivergente ? ' <span class="pill p-warn">registro fora do padrão</span>' : ''}</div></div>${g.comentariosExtra && g.comentariosExtra.length ? `<div><div class="q">Outros registros</div><div class="a">${g.comentariosExtra.map(esc).join('\n')}</div></div>` : ''}</div>
      <p class="small muted">Avaliador: ${esc(tc(g.gestor || 'não informado'))}</p>`; };
  const auto = (k) => { const a = p[k]; if (!a) return '<p class="muted small">Sem registro.</p>'; if (a.status !== 'concluido') return '<p class="muted small">Não houve registro.</p>'; if (!a.respostas) return '<p class="muted small">Realizada — conteúdo restrito à Gestão de Pessoas.</p>'; return QA(S.ds.perguntas && S.ds.perguntas[k], a.respostas); };
  const ini = p.nome.split(' ').filter(Boolean); const av = (ini[0] || '?')[0] + ((ini[ini.length - 1] || '')[0] || '');
  const fortes = [], dev = [];
  for (const k of ['g45', 'g90']) if (p[k] && p[k].status === 'concluido') p[k].conceitos.forEach((c, i) => { if (c === 'ÓTIMO') fortes.push(`${S.CRITERIOS[i]} (${k === 'g45' ? '45d' : '90d'})`); if (c === 'REGULAR' || c === 'INSUFICIENTE' || c === 'RUIM') dev.push(`${S.CRITERIOS[i]} (${k === 'g45' ? '45d' : '90d'}: ${tc(c)})`); });
  return `<div class="card"><div class="ficha-h"><div class="avatar">${esc(av)}</div><div style="flex:1"><h2 style="font-size:20px">${esc(tc(p.nome))}</h2><div class="small muted">${esc(tc(p.cargo || ''))} · ${esc(p.setor || 'Setor não informado')}</div></div>${S.sitPill(p.situacao)}</div>
    <div class="dl" style="margin-top:12px">
      <div><span>Matrícula</span><b>${esc(p.matricula || '—')}</b></div><div><span>Gestor</span><b>${esc(tc(p.gestor || 'Não informado'))}</b></div><div><span>Data de admissão</span><b>${fmtD(p.admissao)}</b></div>
      <div><span>Término dos 45 dias</span><b>${fmtD(p.fim45)}</b></div><div><span>Término dos 90 dias</span><b>${fmtD(p.fim90)}</b></div>
      <div><span>Resultado da experiência</span><b>${p.exp ? S.resPill(p.resultado) : '<span class="muted">sem registro na planilha de Experiência</span>'}</b></div>
      ${p.exp && p.exp.dataResultado ? `<div><span>Data do resultado</span><b>${fmtD(p.exp.dataResultado)}</b></div>` : ''}
      ${p.resultado === 'Em andamento' ? `<div><span>Dias para o término</span><b>${S.diasEntre(H, p.fim90)}</b></div>` : ''}
      ${p.exp && p.exp.fase ? `<div><span>Fase da reprovação</span><b>${esc(p.exp.fase)}</b></div>` : ''}
      ${p.exp && p.exp.motivo ? `<div><span>Motivo da reprovação</span><b>${esc(p.exp.motivo)}</b></div>` : ''}
      ${p.desligado ? `<div><span>Desligamento</span><b>${fmtD(p.dataDesligamento)}</b></div><div><span>Motivo de desligamento</span><b>${esc(p.motivoDesligamentoOrig || p.motivoDesligamento || 'Não informado')}</b></div>` : ''}
      ${p.sexo ? `<div><span>Sexo</span><b>${esc(p.sexo)}</b></div>` : ''}
    </div>
    ${p.vinculo && p.vinculo !== 'exato' && p.vinculo !== 'so_avaliacoes' ? '<p class="small muted">Registros das duas planilhas vinculados por grafia aproximada do nome — conferir cadastro.</p>' : ''}</div>
  ${it ? `<div class="card"><h3>Etapas do acompanhamento de integração</h3><div class="timeline">${S.ALL.map(etapaBox).join('')}</div><p class="note">Situação geral: ${it.concluidas} de ${it.esperadas} etapas aplicáveis realizadas.</p></div>
  <div class="card"><h3>Feedbacks dos primeiros dias</h3>${['1º dia', '3º dia', '7º dia'].map((l, i) => { const f = (p.fbs || [])[i]; return `<div><b class="small">Feedback ${l}</b> ${S.stPill(it.etapas[S.FB[i]])}${f && f.texto ? `<p class="quote">${esc(f.texto)}</p>` : ''}</div>`; }).join('')}</div>
  <div class="grid2"><div class="card"><h3>Avaliação do gestor — 45 dias</h3>${gest('g45', 'GEST.45')}</div><div class="card"><h3>Avaliação do gestor — 90 dias</h3>${gest('g90', 'GEST.90')}</div></div>
  <div class="grid2"><div class="card"><h3>Pontos fortes</h3>${fortes.length ? `<ul class="small" style="margin:0;padding-left:18px">${fortes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="small muted">Nenhum critério com conceito Ótimo.</p>'}</div><div class="card"><h3>Pontos de desenvolvimento</h3>${dev.length ? `<ul class="small" style="margin:0;padding-left:18px">${dev.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="small muted">Nenhum critério com conceito Regular ou Insuficiente.</p>'}</div></div>
  <div class="grid2"><div class="card"><h3>Autoavaliação — 45 dias</h3>${auto('aut45')}</div><div class="card"><h3>Autoavaliação — 90 dias</h3>${auto('aut90')}</div></div>
  ${p.nps && p.nps.respostas && p.nps.respostas.length ? `<div class="card"><h3>Pesquisa de integração (NPS)</h3>${QA(NPS_TEMAS, p.nps.respostas)}</div>` : ''}` : '<div class="card"><p class="muted" style="margin:0">Este colaborador não consta na planilha de Acompanhamento das Avaliações.</p></div>'}
  ${(p.exp && p.exp.obs) || (it && it.obsDesl) ? `<div class="card"><h3>Observações relevantes</h3>${p.exp && p.exp.obs ? `<p class="quote">${esc(p.exp.obs)}</p>` : ''}${it && it.obsDesl ? `<p class="quote">${esc(it.obsDesl)}</p>` : ''}</div>` : ''}`;
};
P().colaborador = {
  title: 'Detalhamento do colaborador', sub: 'Ficha individual de acompanhamento', filtros: false, report: 'colaborador',
  render(v) {
    const L = S.base();
    const p = S.fichaId && L.find(x => x.id === S.fichaId);
    v.innerHTML = `<div class="card"><div class="row"><input class="inp" id="busca" type="search" placeholder="Digite o nome ou a matrícula do colaborador…" style="max-width:480px" autocomplete="off"><span class="small muted">${L.length} colaboradores disponíveis para consulta</span></div><div id="resBusca"></div></div><div id="ficha" class="stack-v" style="gap:16px">${p ? S.fichaHtml(p) : '<div class="empty">Selecione um colaborador para abrir a ficha.</div>'}</div>`;
    const draw = q => {
      const nq = PGPParser.norm(q); const r = nq.length < 2 ? [] : L.filter(x => PGPParser.norm(x.nome + ' ' + (x.matricula || '')).includes(nq)).slice(0, 12);
      $('#resBusca').innerHTML = r.length ? `<div class="tbl-wrap" style="margin-top:8px"><table><tbody>${r.map(x => `<tr class="click" data-id="${esc(x.id)}"><td><b>${esc(tc(x.nome))}</b></td><td>${esc(x.setor || '')}</td><td>${fmtD(x.admissao)}</td><td>${S.sitPill(x.situacao)}</td></tr>`).join('')}</tbody></table></div>` : (nq.length >= 2 ? '<p class="small muted">Nenhum colaborador encontrado.</p>' : '');
      $$('#resBusca tr[data-id]').forEach(tr => tr.onclick = () => { S.fichaId = tr.dataset.id; S.render(); });
    };
    $('#busca').addEventListener('input', e => draw(e.target.value));
    S.$('#printBtn').hidden = !p;
  }
};
S.addDays = PGPParser.addDays;
})();
