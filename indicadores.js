/* Módulo Indicadores de RH: turnover, desligamentos, promoções, quadro legal e vagas */
(function () {
'use strict';
const S = window.PGP;
const { esc, fmtM, fmtN, pct, ratio, tc, by, uniq, $, $$ } = S;
const N = s => PGPParser.norm(s);
const ym = v => { if (v instanceof Date && !isNaN(v)) { const t = new Date(v.getTime() + 12 * 3600e3); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'); } const m = String(v || '').trim().match(/^(\d{1,2})\/(\d{4})$|^(\d{4})-(\d{2})/); return m ? (m[2] ? m[2] + '-' + m[1].padStart(2, '0') : m[3] + '-' + m[4]) : null; };
const num = v => v == null || v === '' ? null : (typeof v === 'number' ? v : (isNaN(+String(v).replace(',', '.')) ? null : +String(v).replace(',', '.')));
const catL = c => ({ 'PCD': 'PCD', 'APRENDIZ': 'Aprendizes', 'TOTAL DE COLABORADORES': 'Total de colaboradores' })[c] || tc(c);
const card = (title, body, note, extra = '') => `<div class="card ${extra}"><h3>${esc(title)}</h3>${body}${note ? `<p class="note">${note}</p>` : ''}</div>`;

// ---------- leitura do modelo ----------
const ABAS = ['QUADRO_MENSAL', 'DESLIG_TIPO', 'DESLIG_SETOR', 'PROMOCOES', 'QUADRO_LEGAL', 'VAGAS'];
const PGPInd = window.PGPInd = {
  identificar: wb => wb.SheetNames.map(N).includes('QUADRO_MENSAL') && wb.SheetNames.map(N).includes('DESLIG_TIPO'),
  ler(wb, nome, XLSX, aliases) {
    const canon = PGPParser.canonSetor(aliases);
    const issues = [];
    const aba = nm => { const real = wb.SheetNames.find(n => N(n) === nm); if (!real) return []; return XLSX.utils.sheet_to_json(wb.Sheets[real], { header: 1, raw: true, defval: null }); };
    const tab = (nm, cols) => {
      const g = aba(nm); if (!g.length) { if (nm !== 'QUADRO_SETOR') issues.push({ tipo: 'estrutura', descricao: `Aba ${nm} não encontrada` }); return []; }
      const h = (g[0] || []).map(N); const idx = {};
      for (const [k, rx] of Object.entries(cols)) { idx[k] = h.findIndex(x => rx.test(x)); if (idx[k] < 0) issues.push({ tipo: 'estrutura', descricao: `Aba ${nm}: coluna "${k}" não encontrada` }); }
      const out = [];
      g.slice(1).forEach((r, i) => {
        if (!r || r.every(c => c == null || c === '')) return;
        const o = { linha: i + 2 }; for (const [k, j] of Object.entries(idx)) o[k] = j >= 0 ? r[j] : null;
        o.mes = ym(o.mes); if (!o.mes) { issues.push({ tipo: 'cadastro', descricao: `Aba ${nm}, linha ${i + 2}: mês ausente ou inválido` }); return; }
        out.push(o);
      });
      return out;
    };
    const setorOk = (o, nm) => { const s = canon(o.setor); if (!s) issues.push({ tipo: 'cadastro', descricao: `Aba ${nm}, linha ${o.linha}: setor não informado` }); return s || 'NÃO INFORMADO'; };
    const mensal = tab('QUADRO_MENSAL', { mes: /^MES/, ativos: /ATIVOS/, demissoes: /^DEMISS/, fora: /FORA/, obs: /OBSERV/ }).map(o => ({ mes: o.mes, ativos: num(o.ativos), demissoes: num(o.demissoes), fora: num(o.fora), obs: o.obs ? String(o.obs) : null }));
    const tipo = tab('DESLIG_TIPO', { mes: /^MES/, tipo: /TIPO/, qtd: /QUANT/ }).map(o => ({ mes: o.mes, tipo: String(o.tipo || 'NÃO INFORMADO').toUpperCase().trim(), qtd: num(o.qtd) || 0 }));
    const setor = tab('DESLIG_SETOR', { mes: /^MES/, setor: /SETOR/, qtd: /QUANT/, reducao: /REDUC/ }).map(o => ({ mes: o.mes, setor: setorOk(o, 'DESLIG_SETOR'), qtd: num(o.qtd) || 0, reducao: num(o.reducao) || 0 }));
    const quadroSetor = tab('QUADRO_SETOR', { mes: /^MES/, setor: /SETOR/, ativos: /ATIVOS/ }).map(o => ({ mes: o.mes, setor: setorOk(o, 'QUADRO_SETOR'), ativos: num(o.ativos) })).filter(o => o.ativos != null);
    const promo = tab('PROMOCOES', { mes: /^MES/, setor: /SETOR$/, qtd: /QUANT/, sigla: /SIGLA/, conferir: /CONFERIR/ }).map(o => ({ mes: o.mes, setor: setorOk(o, 'PROMOCOES'), qtd: num(o.qtd) || 0, sigla: o.sigla || null, conferir: N(o.conferir) === 'SIM' }));
    const legal = tab('QUADRO_LEGAL', { mes: /^MES/, cat: /CATEGOR/, oficial: /OFICIAL/, necessario: /NECESS/, projecao: /PROJE/ }).map(o => ({ mes: o.mes, cat: String(o.cat || '').toUpperCase().trim(), oficial: num(o.oficial), necessario: num(o.necessario), projecao: num(o.projecao) }));
    const vagas = tab('VAGAS', { mes: /^MES/, setor: /SETOR/, funcao: /FUNC/, tipo: /TIPO/, qtd: /QUANT/, aumento: /AUMENTO/, temporaria: /TEMPOR/ }).map(o => ({ mes: o.mes, setor: setorOk(o, 'VAGAS'), funcao: o.funcao ? String(o.funcao) : null, tipo: o.tipo ? String(o.tipo).toUpperCase() : null, qtd: num(o.qtd) || 0, aumento: num(o.aumento) || 0, temporaria: num(o.temporaria) || 0 }));
    // conferências
    const somaTipo = {}; tipo.forEach(t => somaTipo[t.mes] = (somaTipo[t.mes] || 0) + t.qtd);
    mensal.forEach(m => { if (somaTipo[m.mes] != null && m.demissoes != null && m.fora != null && somaTipo[m.mes] !== m.demissoes + m.fora) issues.push({ tipo: 'divergencia', descricao: `${fmtM(m.mes)}: demissões (${m.demissoes}) + fora do turnover (${m.fora}) = ${m.demissoes + m.fora}, mas a soma por tipo é ${somaTipo[m.mes]}` }); });
    const meds = mensal.filter(m => m.ativos).map(m => m.ativos).sort((a, b) => a - b); const med = meds[Math.floor(meds.length / 2)];
    mensal.forEach(m => { if (med && m.ativos && Math.abs(m.ativos - med) / med > 0.05) issues.push({ tipo: 'cadastro', descricao: `${fmtM(m.mes)}: ${m.ativos} colaboradores ativos, mais de 5% diferente da mediana (${med}) — conferir` }); });
    promo.filter(p => p.conferir).forEach(p => issues.push({ tipo: 'cadastro', descricao: `Promoções ${fmtM(p.mes)}: sigla "${p.sigla}" convertida para ${p.setor} — conferir` }));
    const conhecidos = new Set((S.dsFull ? S.dsFull.pessoas.map(p => p.setor) : []));
    if (conhecidos.size) uniq([...setor, ...promo, ...vagas, ...quadroSetor].map(o => o.setor)).forEach(s => { if (s !== 'NÃO INFORMADO' && !conhecidos.has(s) && ![...conhecidos].some(k => k.startsWith(s + '/'))) issues.push({ tipo: 'vinculo', descricao: `Setor "${s}" não existe na base de colaboradores — nenhum gestor o verá até ser vinculado` }); });
    const meses = uniq([...mensal, ...tipo, ...setor, ...promo, ...legal, ...vagas].map(o => o.mes)).sort();
    return { versao: '1.0', geradoEm: new Date().toISOString(), fonte: nome, meses, mensal: mensal.sort((a, b) => a.mes.localeCompare(b.mes)), tipo, setor, quadroSetor, promo, legal, vagas, issues };
  },
  // gestor: só o próprio setor (PREPARAÇÃO vale para PREPARAÇÃO/URDIDEIRA e /RECOBRIDEIRA) + turnover da empresa como referência
  recorte(ind, setores) {
    if (!ind) return null;
    const ok = s => setores.includes(s) || setores.some(g => g.startsWith(s + '/'));
    return { versao: ind.versao, geradoEm: ind.geradoEm, meses: ind.meses, setores, setor: ind.setor.filter(o => ok(o.setor)), quadroSetor: ind.quadroSetor.filter(o => ok(o.setor)), promo: ind.promo.filter(o => ok(o.setor)).map(({ conferir, sigla, ...o }) => o), vagas: ind.vagas.filter(o => ok(o.setor)), refTurnover: ind.mensal.map(m => ({ mes: m.mes, taxa: ratio(m.demissoes, m.ativos) })) };
  }
};

// ---------- cálculos ----------
const soma = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
S.indCalc = (I, ref, setorSel) => {
  const ano = ref.slice(0, 4); const doAno = o => o.mes.slice(0, 4) === ano && o.mes <= ref;
  const fS = o => !setorSel || o.setor === setorSel || (setorSel.includes('/') && setorSel.startsWith(o.setor + '/'));
  const m = (I.mensal || []).find(x => x.mes === ref) || null;
  const anoM = (I.mensal || []).filter(doAno);
  const prev = (I.mensal || []).filter(x => x.mes < ref).slice(-1)[0] || null;
  const anoAnt = (I.mensal || []).find(x => x.mes === (+ano - 1) + ref.slice(4)) || null;
  const turn = x => x ? ratio(x.demissoes, x.ativos) : null;
  const medAtivos = anoM.length ? soma(anoM, x => x.ativos) / anoM.filter(x => x.ativos).length : null;
  return {
    m, prev, anoAnt, turnover: turn(m), turnPrev: turn(prev), turnAnoAnt: turn(anoAnt),
    turnMedio: anoM.length ? soma(anoM, turn) / anoM.length : null,
    turnAcum: medAtivos ? soma(anoM, x => x.demissoes) / medAtivos : null,
    deslMes: m ? (m.demissoes || 0) + (m.fora || 0) : null, deslAno: soma(anoM, x => (x.demissoes || 0) + (x.fora || 0)),
    promoMes: soma((I.promo || []).filter(o => o.mes === ref && fS(o)), o => o.qtd), promoAno: soma((I.promo || []).filter(o => doAno(o) && fS(o)), o => o.qtd),
    vagasMes: (I.vagas || []).filter(o => o.mes === ref && fS(o)), deslSetorMes: (I.setor || []).filter(o => o.mes === ref && fS(o)),
    deslSetorAno: (I.setor || []).filter(o => doAno(o) && fS(o)), legal: (I.legal || []).filter(o => o.mes === ref),
    legalUlt: (() => { const ms = uniq((I.legal || []).filter(o => o.mes <= ref).map(o => o.mes)).sort(); const u = ms[ms.length - 1]; return u ? { mes: u, linhas: I.legal.filter(o => o.mes === u) } : null; })(),
    ano, anoM
  };
};
const varTxt = (a, b, lbl) => a == null || b == null ? '' : `${a > b ? '▲' : a < b ? '▼' : '='} ${Math.abs((a - b) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} p.p. ${lbl}`;
S.indRef = null; S.indSetor = '';

// ---------- página ----------
S.pages.indicadores = {
  title: 'Indicadores de RH', sub: 'Turnover, desligamentos, promoções, quadro legal e vagas', filtros: false, report: 'indicadores',
  render(v) {
    const I = S.ind;
    if (!I) { v.innerHTML = `<div class="empty">${S.perfil === 'rh' ? 'Nenhum indicador importado ainda. Vá em <a href="#importar">Importar planilhas</a> e envie a planilha-modelo de indicadores.' : 'Os indicadores do seu setor ainda não foram publicados pela Gestão de Pessoas.'}</div>`; return; }
    const meses = I.meses || []; if (!S.indRef || !meses.includes(S.indRef)) S.indRef = meses[meses.length - 1];
    const gestor = S.perfil === 'gestor';
    const setoresOpt = gestor ? I.setores : uniq([...(I.setor || []), ...(I.promo || []), ...(I.vagas || [])].map(o => o.setor)).sort();
    const ctl = `<div class="card"><div class="row"><div class="f"><label for="iRef">Mês de referência</label><select id="iRef" class="inp" style="width:170px">${meses.slice().reverse().map(m => `<option value="${m}"${m === S.indRef ? ' selected' : ''}>${fmtM(m)}</option>`).join('')}</select></div>
      ${!gestor || setoresOpt.length > 1 ? `<div class="f"><label for="iSet">Setor (desligamentos, promoções e vagas)</label><select id="iSet" class="inp" style="width:300px"><option value="">${gestor ? 'Todos os meus setores' : 'Todos os setores'}</option>${setoresOpt.map(s => `<option${s === S.indSetor ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>` : ''}
      <span class="small muted">Fonte: planilha de indicadores${I.fonte ? ' (' + esc(I.fonte) + ')' : ''} · ${meses.length ? fmtM(meses[0]) + ' a ' + fmtM(meses[meses.length - 1]) : ''}</span></div></div>`;
    const bind = () => { $('#iRef').onchange = e => { S.indRef = e.target.value; S.render(); }; const st = $('#iSet'); if (st) st.onchange = e => { S.indSetor = e.target.value; S.render(); }; };
    if (gestor) return renderGestor(v, I, ctl, bind);
    const ref = S.indRef, C = S.indCalc(I, ref, S.indSetor);
    const legalRows = C.legalUlt ? C.legalUlt.linhas : [];
    const abaixo = legalRows.filter(r => r.oficial != null && r.necessario != null && r.oficial < r.necessario);
    v.innerHTML = ctl + `<div class="lead"><div><h2>${C.turnover != null ? `Turnover de ${pct(C.turnover, 1)} em ${fmtM(ref)}` : `Indicadores de ${fmtM(ref)}`}</h2>
        <p>${C.m ? `${fmtN(C.m.demissoes)} demissões que entram no turnover sobre ${fmtN(C.m.ativos)} colaboradores ativos; ${fmtN(C.m.fora || 0)} desligamentos ficaram fora do cálculo.` : 'Sem dados de quadro para o mês.'} ${[varTxt(C.turnover, C.turnPrev, 'vs. mês anterior'), varTxt(C.turnover, C.turnAnoAnt, 'vs. mesmo mês do ano anterior')].filter(Boolean).join(' · ')}</p></div>
        <div class="lead-figs"><div><div class="big">${fmtN(C.m && C.m.ativos)}</div><div class="bigl">colaboradores ativos</div></div><div><div class="big">${pct(C.turnMedio, 1)}</div><div class="bigl">turnover médio mensal em ${C.ano}</div></div></div></div>
      <div class="kpis">
        ${S.kpi('Turnover do mês', pct(C.turnover, 1), varTxt(C.turnover, C.turnPrev, 'vs. mês anterior'), 'blue')}
        ${S.kpi('Turnover acumulado no ano', pct(C.turnAcum, 1), 'demissões do ano ÷ média de ativos', '', 'Soma das demissões que entram no turnover de jan até o mês de referência, dividida pela média de colaboradores ativos no período')}
        ${S.kpi('Desligamentos no mês', fmtN(C.deslMes), 'inclui os fora do turnover', 'bad')}
        ${S.kpi('Desligamentos no ano', fmtN(C.deslAno), `jan a ${fmtM(ref)}`, 'bad')}
        ${S.kpi('Promoções no mês', fmtN(C.promoMes), S.indSetor || 'todos os setores', 'ok')}
        ${S.kpi('Promoções no ano', fmtN(C.promoAno), S.indSetor || 'todos os setores', 'ok')}
        ${S.kpi('Vagas abertas', fmtN(soma(C.vagasMes, o => o.qtd)), `${soma(C.vagasMes, o => o.aumento)} de aumento de quadro`)}
        ${legalRows.filter(r => r.cat !== 'TOTAL DE COLABORADORES').map(r => S.kpi(catL(r.cat), `${fmtN(r.oficial)} / ${fmtN(r.necessario)}`, `oficial / necessário · ${fmtM(C.legalUlt.mes)}`, r.oficial < r.necessario ? 'warn' : 'ok')).join('')}
      </div>
      <div class="grid2">
        ${card('Turnover e desligamentos por mês', '<div class="fig"><canvas id="iTurn"></canvas></div>', 'Turnover = demissões que entram no turnover ÷ colaboradores ativos, como na planilha de origem.')}
        ${card('Desligamentos por tipo', '<div class="fig"><canvas id="iTipo"></canvas></div>')}
        ${card(`Desligamentos por setor — ${fmtM(ref)}`, S.hbars(C.deslSetorMes.slice().sort((a, b) => b.qtd - a.qtd).map(o => ({ l: o.setor, v: o.qtd, c: S.C.bad, lab: o.reducao ? `${o.qtd} · ${o.reducao} redução` : o.qtd }))), (I.setor || []).length && !C.deslSetorMes.length ? 'Sem desligamentos por setor registrados para este mês.' : '')}
        ${card(`Desligamentos por setor no ano (${C.ano})`, S.hbars([...by(C.deslSetorAno, o => o.setor).entries()].map(([l, a]) => ({ l, v: soma(a, o => o.qtd), c: S.C.navy })).sort((a, b) => b.v - a.v)))}
        ${card('Promoções por mês', '<div class="fig short"><canvas id="iPromo"></canvas></div>')}
        ${card(`Promoções por setor em ${C.ano}`, S.hbars([...by((I.promo || []).filter(o => o.mes.slice(0, 4) === C.ano && o.mes <= ref && (!S.indSetor || o.setor === S.indSetor)), o => o.setor).entries()].map(([l, a]) => ({ l, v: soma(a, o => o.qtd), c: S.C.ok })).sort((a, b) => b.v - a.v)), (I.promo || []).some(o => o.conferir) ? 'Algumas siglas da planilha original foram convertidas em setores e estão marcadas para conferência.' : '')}
      </div>
      ${card(`Quadro, PCD e aprendizes${C.legalUlt ? ' — ' + fmtM(C.legalUlt.mes) : ''}`, legalRows.length ? `<div class="tbl-wrap"><table><thead><tr><th>Categoria</th><th class="n">Quadro oficial</th><th class="n">Necessário</th><th class="n">Diferença</th><th class="n">Projeção</th><th>Situação</th></tr></thead><tbody>${legalRows.map(r => `<tr><td><b>${esc(catL(r.cat))}</b></td><td class="n">${fmtN(r.oficial)}</td><td class="n">${fmtN(r.necessario)}</td><td class="n">${r.oficial != null && r.necessario != null ? (r.oficial - r.necessario > 0 ? '+' : '') + (r.oficial - r.necessario) : '—'}</td><td class="n">${fmtN(r.projecao)}</td><td>${r.oficial == null || r.necessario == null ? '' : r.oficial < r.necessario ? `<span class="pill p-bad">Faltam ${r.necessario - r.oficial}</span>` : '<span class="pill p-ok">Atende</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Sem dados de quadro legal.</div>', 'Quantidade necessária conforme informada pela equipe na planilha; o portal não recalcula cotas legais.')}
      ${card(`Vagas abertas — ${fmtM(ref)}`, '<div id="iVagas"></div>')}
      ${(I.quadroSetor || []).length ? card('Turnover por setor', '<div id="iTS"></div>', 'Desligamentos do setor ÷ colaboradores ativos do setor (aba QUADRO_SETOR).') : ''}
      ${(I.issues || []).length ? card(`Pontos para conferência na planilha (${I.issues.length})`, `<ul class="small" style="margin:0;padding-left:18px">${I.issues.map(i => `<li>${esc(i.descricao)}</li>`).join('')}</ul>`) : ''}`;
    bind(); desenhar(I, ref);
    S.table($('#iVagas'), [{ k: 'setor', l: 'Setor' }, { k: 'funcao', l: 'Função', f: o => esc(tc(o.funcao || '—')) }, { k: 'tipo', l: 'Tipo de vaga', f: o => esc(tc(o.tipo || '—')) }, { k: 'qtd', l: 'Vagas', n: 1 }, { k: 'aumento', l: 'Aumento de quadro', n: 1 }, { k: 'temporaria', l: 'Temporárias', n: 1 }], C.vagasMes, { search: false });
    if ($('#iTS')) { const rows = (I.quadroSetor || []).filter(o => o.mes === ref).map(q => { const d = soma((I.setor || []).filter(o => o.mes === ref && o.setor === q.setor), o => o.qtd); return { setor: q.setor, ativos: q.ativos, desl: d, t: ratio(d, q.ativos) }; }); S.table($('#iTS'), [{ k: 'setor', l: 'Setor' }, { k: 'ativos', l: 'Ativos', n: 1 }, { k: 'desl', l: 'Desligamentos', n: 1 }, { k: 't', l: 'Turnover', n: 1, f: r => `${pct(r.t, 1)} ${S.relPill(S.rel(r.t, C.turnover, r.ativos, false, .01, 5))}` }], rows, { search: false, sort: 't', dir: -1 }); }
  }
};
function desenhar(I, ref) {
  const ms = (I.mensal || []).map(m => m.mes);
  if ($('#iTurn') && ms.length) S.chart($('#iTurn'), { type: 'bar', data: { labels: ms.map(fmtM), datasets: [
    { type: 'line', label: 'Turnover (%)', data: I.mensal.map(m => m.ativos ? Math.round(1000 * m.demissoes / m.ativos) / 10 : null), borderColor: S.C.navy, backgroundColor: S.C.navy, yAxisID: 'y2', tension: .25 },
    { label: 'Demissões (turnover)', data: I.mensal.map(m => m.demissoes), backgroundColor: S.C.bad, stack: 's' },
    { label: 'Fora do turnover', data: I.mensal.map(m => m.fora), backgroundColor: S.C.gray, stack: 's' }] },
    options: { scales: { y: S.axis({ stacked: true }), x: { stacked: true, grid: { display: false } }, y2: { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { callback: v => v + '%' } } } } });
  const tms = uniq((I.tipo || []).map(o => o.mes)).sort(); const tipos = uniq((I.tipo || []).map(o => o.tipo));
  const cores = ['#0B1F3A', '#1E5AA8', '#9CC3F5', '#D99A2B', '#C0392B', '#AAB4C0', '#1F8A5B'];
  if ($('#iTipo') && tms.length) S.chart($('#iTipo'), { type: 'bar', data: { labels: tms.map(fmtM), datasets: tipos.map((t, i) => ({ label: tc(t), data: tms.map(m => soma(I.tipo.filter(o => o.mes === m && o.tipo === t), o => o.qtd)), backgroundColor: cores[i % cores.length], stack: 's' })) }, options: { scales: { y: S.axis({ stacked: true }), x: { stacked: true, grid: { display: false } } } } });
  const pms = uniq((I.promo || []).map(o => o.mes)).sort();
  if ($('#iPromo') && pms.length) S.chart($('#iPromo'), { type: 'bar', data: { labels: pms.map(fmtM), datasets: [{ label: 'Promoções', data: pms.map(m => soma(I.promo.filter(o => o.mes === m && (!S.indSetor || o.setor === S.indSetor)), o => o.qtd)), backgroundColor: S.C.ok, borderRadius: 4 }] }, options: { plugins: { legend: { display: false } }, scales: { y: S.axis(), x: { grid: { display: false } } } } });
}
function renderGestor(v, I, ctl, bind) {
  const ref = S.indRef; const sel = S.indSetor;
  const fS = o => !sel || o.setor === sel || sel.startsWith(o.setor + '/');
  const ano = ref.slice(0, 4); const doAno = o => o.mes.slice(0, 4) === ano && o.mes <= ref;
  const dm = soma((I.setor || []).filter(o => o.mes === ref && fS(o)), o => o.qtd), da = soma((I.setor || []).filter(o => doAno(o) && fS(o)), o => o.qtd);
  const pmes = soma((I.promo || []).filter(o => o.mes === ref && fS(o)), o => o.qtd), pano = soma((I.promo || []).filter(o => doAno(o) && fS(o)), o => o.qtd);
  const vg = (I.vagas || []).filter(o => o.mes === ref && fS(o));
  const qs = (I.quadroSetor || []).filter(o => o.mes === ref && fS(o)); const at = soma(qs, o => o.ativos);
  const ref0 = (I.refTurnover || []).find(o => o.mes === ref);
  v.innerHTML = ctl + `<div class="card"><p class="small" style="margin:0">Você vê os indicadores do(s) seu(s) setor(es): ${esc(I.setores.join(', '))}. O turnover da empresa aparece só como referência.</p></div>
    <div class="kpis">${S.kpi('Desligamentos no mês', fmtN(dm), fmtM(ref), 'bad')}${S.kpi('Desligamentos no ano', fmtN(da), `jan a ${fmtM(ref)}`, 'bad')}${S.kpi('Promoções no mês', fmtN(pmes), '', 'ok')}${S.kpi('Promoções no ano', fmtN(pano), '', 'ok')}${S.kpi('Vagas abertas', fmtN(soma(vg, o => o.qtd)), fmtM(ref))}
      ${at ? S.kpi('Turnover do setor', pct(dm, at, 1), `${dm} de ${at} ativos`, 'blue') : ''}${ref0 && ref0.taxa != null ? S.kpi('Turnover da empresa (referência)', pct(ref0.taxa, 1), fmtM(ref)) : ''}</div>
    <div class="grid2">${card('Desligamentos do setor por mês', '<div class="fig short"><canvas id="gDesl"></canvas></div>')}${card('Promoções do setor por mês', '<div class="fig short"><canvas id="gPromo"></canvas></div>')}</div>
    ${card(`Vagas abertas — ${fmtM(ref)}`, '<div id="iVagas"></div>')}`;
  bind();
  const ms = I.meses || [];
  S.chart($('#gDesl'), { type: 'bar', data: { labels: ms.map(fmtM), datasets: [{ label: 'Desligamentos', data: ms.map(m => soma((I.setor || []).filter(o => o.mes === m && fS(o)), o => o.qtd)), backgroundColor: S.C.bad, borderRadius: 4 }] }, options: { plugins: { legend: { display: false } }, scales: { y: S.axis(), x: { grid: { display: false } } } } });
  S.chart($('#gPromo'), { type: 'bar', data: { labels: ms.map(fmtM), datasets: [{ label: 'Promoções', data: ms.map(m => soma((I.promo || []).filter(o => o.mes === m && fS(o)), o => o.qtd)), backgroundColor: S.C.ok, borderRadius: 4 }] }, options: { plugins: { legend: { display: false } }, scales: { y: S.axis(), x: { grid: { display: false } } } } });
  S.table($('#iVagas'), [{ k: 'setor', l: 'Setor' }, { k: 'funcao', l: 'Função', f: o => esc(tc(o.funcao || '—')) }, { k: 'tipo', l: 'Tipo de vaga', f: o => esc(tc(o.tipo || '—')) }, { k: 'qtd', l: 'Vagas', n: 1 }, { k: 'aumento', l: 'Aumento de quadro', n: 1 }], vg, { search: false });
}

// ---------- relatório PDF ----------
S.MODELOS.indicadores = () => {
  const I = S.ind; if (!I) throw new Error('Nenhum indicador importado.');
  const ref = S.indRef || I.meses[I.meses.length - 1];
  const R = new S.Rpt('Relatório de Indicadores de RH', `Mês de referência: ${fmtM(ref)}${S.indSetor ? ' · Setor: ' + S.indSetor : ''}${S.perfil === 'gestor' ? ' · Setor(es): ' + I.setores.join(', ') : ''}`);
  const tbl = (h, b, o) => R.table(h, b, o);
  if (S.perfil === 'rh') {
    const C = S.indCalc(I, ref, S.indSetor);
    R.h2('Indicadores do mês');
    R.kpis([['Colaboradores ativos', fmtN(C.m && C.m.ativos)], ['Turnover do mês', pct(C.turnover, 1)], ['Turnover médio ' + C.ano, pct(C.turnMedio, 1)], ['Turnover acumulado ' + C.ano, pct(C.turnAcum, 1)], ['Desligamentos no mês', fmtN(C.deslMes)], ['Desligamentos no ano', fmtN(C.deslAno)], ['Promoções no mês', fmtN(C.promoMes)], ['Promoções no ano', fmtN(C.promoAno)]]);
    R.h2('Turnover mensal');
    tbl(['Mês', 'Ativos', 'Demissões (turnover)', 'Fora do turnover', 'Turnover'], I.mensal.filter(m => m.mes <= ref).map(m => [fmtM(m.mes), fmtN(m.ativos), fmtN(m.demissoes), m.fora == null ? '-' : fmtN(m.fora), pct(m.demissoes, m.ativos, 1)]));
    R.h2('Desligamentos por tipo');
    const tms = uniq(I.tipo.filter(o => o.mes <= ref).map(o => o.mes)).sort(); const tipos = uniq(I.tipo.map(o => o.tipo));
    tbl(['Tipo', ...tms.map(fmtM), 'Total'], tipos.map(t => { const v = tms.map(m => soma(I.tipo.filter(o => o.mes === m && o.tipo === t), o => o.qtd)); return [tc(t), ...v, v.reduce((a, b) => a + b, 0)]; }), { styles: { fontSize: 7, cellPadding: 1.2 } });
    R.h2('Desligamentos por setor — ' + fmtM(ref)); tbl(['Setor', 'Desligamentos', 'Redução de quadro'], C.deslSetorMes.map(o => [o.setor, o.qtd, o.reducao]));
    R.h2('Promoções por setor em ' + C.ano); tbl(['Setor', 'Promoções'], [...by(I.promo.filter(o => o.mes.slice(0, 4) === C.ano && o.mes <= ref), o => o.setor).entries()].map(([s, a]) => [s, soma(a, o => o.qtd)]).sort((a, b) => b[1] - a[1]));
    if (C.legalUlt) { R.h2('Quadro, PCD e aprendizes — ' + fmtM(C.legalUlt.mes)); tbl(['Categoria', 'Oficial', 'Necessário', 'Projeção', 'Situação'], C.legalUlt.linhas.map(r => [catL(r.cat), fmtN(r.oficial), fmtN(r.necessario), fmtN(r.projecao), r.oficial < r.necessario ? `Faltam ${r.necessario - r.oficial}` : 'Atende'])); R.para('Quantidade necessária conforme informada pela equipe; o portal não recalcula cotas legais.', 8, [110, 122, 135]); }
    R.h2('Vagas abertas — ' + fmtM(ref)); tbl(['Setor', 'Função', 'Tipo', 'Vagas', 'Aumento', 'Temporária'], C.vagasMes.map(o => [o.setor, tc(o.funcao || ''), tc(o.tipo || ''), o.qtd, o.aumento, o.temporaria]));
  } else {
    R.h2('Desligamentos e promoções do setor');
    tbl(['Mês', 'Desligamentos', 'Promoções', 'Vagas abertas'], I.meses.filter(m => m <= ref).map(m => [fmtM(m), soma(I.setor.filter(o => o.mes === m), o => o.qtd), soma(I.promo.filter(o => o.mes === m), o => o.qtd), soma(I.vagas.filter(o => o.mes === m), o => o.qtd)]));
    R.h2('Vagas abertas — ' + fmtM(ref)); tbl(['Setor', 'Função', 'Tipo', 'Vagas'], I.vagas.filter(o => o.mes === ref).map(o => [o.setor, tc(o.funcao || ''), tc(o.tipo || ''), o.qtd]));
  }
  return { R, nome: (`Indicadores de RH - ${fmtM(ref).replace('/', '-')} - ${S.hoje()}`).replace(/[\\/:*?"<>|]+/g, '-') + '.pdf' };
};

// ---------- insights adicionais ----------
const baseInsights = S.insights;
S.insights = L => {
  const out = baseInsights(L);
  const I = S.ind; if (!I || S.perfil !== 'rh' || !(I.mensal || []).length) return out;
  const ref = I.mensal[I.mensal.length - 1].mes; const C = S.indCalc(I, ref, '');
  if (C.turnover != null && C.turnMedio != null && C.turnover > C.turnMedio + 0.005) out.push({ nivel: 'warn', titulo: 'Turnover acima da média do ano', evid: `Turnover de ${pct(C.turnover, 1)} em ${fmtM(ref)}, contra média mensal de ${pct(C.turnMedio, 1)} em ${C.ano}.`, sug: 'Cruzar os desligamentos do mês por setor e por tipo para localizar onde está a alta.' });
  if (C.legalUlt) { const ab = C.legalUlt.linhas.filter(r => r.oficial != null && r.necessario != null && r.oficial < r.necessario && r.cat !== 'TOTAL DE COLABORADORES'); if (ab.length) out.push({ nivel: 'bad', titulo: 'Quadro de PCD e aprendizes abaixo do necessário informado', evid: ab.map(r => `${esc(catL(r.cat))}: ${r.oficial} de ${r.necessario} necessários (faltam ${r.necessario - r.oficial})`).join('<br>') + ` — ${fmtM(C.legalUlt.mes)}.`, sug: 'Priorizar essas contratações no recrutamento e acompanhar a projeção mês a mês.' }); }
  const pedido = (I.tipo || []).filter(o => o.mes.slice(0, 4) === C.ano && /PEDIDO/.test(o.tipo)); const tot = soma((I.tipo || []).filter(o => o.mes.slice(0, 4) === C.ano), o => o.qtd);
  if (tot && soma(pedido, o => o.qtd) / tot >= .3) out.push({ nivel: 'info', titulo: 'Pedidos de demissão no ano', evid: `${soma(pedido, o => o.qtd)} de ${tot} desligamentos em ${C.ano} (${pct(soma(pedido, o => o.qtd), tot, 0)}) foram por pedido do colaborador.`, sug: 'Usar as entrevistas de desligamento e a pesquisa de integração para entender os motivos dos pedidos.' });
  return out;
};
})();
