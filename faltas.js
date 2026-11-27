/* Módulo Faltas: colaboradores com falta por setor e dias de ausência por mês */
(function () {
'use strict';
const S = window.PGP;
const { esc, fmtM, fmtN, pct, ratio, tc, by, uniq, $, $$ } = S;
const soma = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
const card = (title, body, note, tools = '') => `<div class="card"><div class="ch"><h3>${esc(title)}</h3>${tools}</div>${body}${note ? `<p class="note">${note}</p>` : ''}</div>`;
const okSet = (setorSel, s) => !setorSel || s === setorSel || setorSel.startsWith(s + '/');
S.faltasRef = null; S.faltasSetor = ''; S.faltasForm = false;

S.carregarFaltas = async () => { try { S.faltas = await S.api.lerFaltas(); } catch (e) { console.warn('faltas', e); S.faltas = { setor: [], mes: [] }; } };
const meses = F => uniq([...F.setor.map(o => o.mes), ...F.mes.map(o => o.mes)]).sort();

S.faltasCalc = (F, ref, setorSel) => {
  const ano = ref.slice(0, 4);
  const L = F.setor.filter(o => okSet(setorSel, o.setor));
  const mesM = F.mes.find(o => o.mes === ref);
  const pessoasMes = soma(L.filter(o => o.mes === ref), o => o.pessoas);
  const ms = meses(F); const iPrev = ms.indexOf(ref) - 1; const prev = iPrev >= 0 ? ms[iPrev] : null;
  const pessoasPrev = prev ? soma(L.filter(o => o.mes === prev), o => o.pessoas) : null;
  const doAno = o => o.mes.slice(0, 4) === ano && o.mes <= ref;
  const pessoasAno = soma(L.filter(doAno), o => o.pessoas);
  const diasAno = soma(F.mes.filter(doAno), o => o.dias_ausencia);
  const mesesAno = uniq(F.setor.filter(doAno).map(o => o.mes)).length;
  const ind = S.ind && (S.ind.mensal || []).find(o => o.mes === ref);
  return { ano, prev, pessoasMes, pessoasPrev, dias: mesM ? mesM.dias_ausencia : null, pessoasAno, diasAno, mesesAno, mediaMensal: mesesAno ? pessoasAno / mesesAno : null, ativos: ind ? ind.ativos : null, L };
};

S.pages.faltas = {
  title: 'Faltas injustificadas', sub: 'Quantidade de colaboradores que faltaram por setor e dias de ausência', filtros: false, report: 'faltas',
  render(v) {
    const F = S.faltas || { setor: [], mes: [] }; const rh = S.perfil === 'rh';
    const ms = meses(F);
    if (!ms.length && !rh) { v.innerHTML = '<div class="empty">Ainda não há faltas registradas para o seu setor.</div>'; return; }
    if (!S.faltasRef || !ms.includes(S.faltasRef)) S.faltasRef = ms[ms.length - 1] || null;
    const ref = S.faltasRef;
    const setores = uniq(F.setor.map(o => o.setor)).sort();
    const ctl = `<div class="card"><div class="row">${ms.length ? `<div class="f"><label for="fRef">Mês de referência</label><select id="fRef" class="inp" style="width:170px">${ms.slice().reverse().map(m => `<option value="${m}"${m === ref ? ' selected' : ''}>${fmtM(m)}</option>`).join('')}</select></div>` : ''}
      ${setores.length > 1 ? `<div class="f"><label for="fSet">Setor</label><select id="fSet" class="inp" style="width:300px"><option value="">${rh ? 'Todos os setores' : 'Todos os meus setores'}</option>${setores.map(s => `<option${s === S.faltasSetor ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>` : ''}
      ${rh ? `<button class="btn primary" id="fLancar" style="margin-left:auto">${S.faltasForm ? 'Fechar lançamento' : 'Lançar faltas do mês'}</button>` : ''}</div>
      <p class="small muted" style="margin:6px 0 0"><b>Colaboradores que faltaram</b> = quantidade de colaboradores do setor que tiveram falta injustificada no mês (cada pessoa conta uma vez no mês, mesmo que tenha faltado mais de um dia). <b>Dias de ausência</b> = total de ausências (dias) no mês, na empresa.${rh ? '' : ' Você vê apenas o(s) seu(s) setor(es).'}</p></div>`;
    if (!ref) { v.innerHTML = ctl + '<div id="fForm"></div><div class="empty">Nenhuma falta lançada ainda. Use "Lançar faltas do mês" ou importe a planilha-modelo com a aba FALTAS.</div>'; bind(); if (S.faltasForm) formulario($('#fForm')); return; }
    const C = S.faltasCalc(F, ref, S.faltasSetor);
    const varP = C.pessoasPrev == null ? '' : `${C.pessoasMes > C.pessoasPrev ? '▲' : C.pessoasMes < C.pessoasPrev ? '▼' : '='} ${Math.abs(C.pessoasMes - C.pessoasPrev)} vs. ${fmtM(C.prev)}`;
    const rank = [...by(C.L.filter(o => o.mes.slice(0, 4) === C.ano && o.mes <= ref), o => o.setor).entries()].map(([l, a]) => ({ l, v: soma(a, o => o.pessoas) })).filter(r => r.v).sort((a, b) => b.v - a.v);
    const totRank = soma(rank, r => r.v);
    v.innerHTML = ctl + `<div id="fForm"></div>
      <div class="lead"><div><h2>${fmtN(C.pessoasMes)} ${C.pessoasMes === 1 ? 'colaborador faltou' : 'colaboradores faltaram'} em ${fmtM(ref)}${S.faltasSetor ? ' — ' + esc(S.faltasSetor) : ''}</h2><p>${C.dias != null && rh && !S.faltasSetor ? `${fmtN(C.dias)} dias de ausência no mês, em média ${(C.dias / (C.pessoasMes || 1)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} dias por colaborador que faltou. ` : ''}${varP}</p></div>
        <div class="lead-figs"><div><div class="big">${fmtN(C.pessoasAno)}</div><div class="bigl">colaboradores que faltaram em ${C.ano} (soma dos meses — a mesma pessoa pode contar em mais de um mês)</div></div>${rh && !S.faltasSetor ? `<div><div class="big">${fmtN(C.diasAno)}</div><div class="bigl">dias de ausência em ${C.ano}</div></div>` : ''}</div></div>
      <div class="kpis">
        ${S.kpi('Colaboradores que faltaram', fmtN(C.pessoasMes), varP || fmtM(ref), 'bad')}
        ${rh && !S.faltasSetor ? S.kpi('Dias de ausência', fmtN(C.dias), fmtM(ref), 'warn') : ''}
        ${rh && !S.faltasSetor && C.dias != null && C.pessoasMes ? S.kpi('Dias por colaborador que faltou', (C.dias / C.pessoasMes).toLocaleString('pt-BR', { maximumFractionDigits: 1 }), 'média do mês') : ''}
        ${S.kpi('Média mensal no ano', C.mediaMensal == null ? '—' : C.mediaMensal.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), `colaboradores que faltaram, por mês, em ${C.ano}`)}
        ${rh && !S.faltasSetor && C.ativos ? S.kpi('A cada 100 colaboradores', (100 * C.pessoasMes / C.ativos).toLocaleString('pt-BR', { maximumFractionDigits: 1 }), `faltaram no mês (${fmtN(C.ativos)} ativos — Indicadores de RH)`, 'blue') : ''}
      </div>
      <div class="grid2">
        ${card('Evolução mensal', '<div class="fig"><canvas id="fEvo"></canvas></div>', rh && !S.faltasSetor ? 'Barras: colaboradores que faltaram. Linha: dias de ausência no mês (empresa).' : '')}
        ${card(`Setores com mais colaboradores que faltaram em ${C.ano}`, rank.length ? S.hbars(rank.map(r => ({ ...r, c: S.C.bad, lab: `${r.v} · ${pct(r.v, totRank, 0)}` }))) : '<div class="empty">Nenhum colaborador faltou no período.</div>', `Acumulado de jan a ${fmtM(ref)}.`)}
      </div>
      ${card('Colaboradores que faltaram, por setor e mês', '<div class="tbl-wrap"><table id="fMat"></table></div>', 'Quanto mais escura a célula, maior o número de colaboradores que faltaram. Zero = nenhum colaborador faltou.')}`;
    bind();
    if (S.faltasForm) formulario($('#fForm'));
    // gráfico
    const mm = ms.filter(m => m <= ref);
    const ds = [{ label: 'Colaboradores que faltaram', data: mm.map(m => soma(C.L.filter(o => o.mes === m), o => o.pessoas)), backgroundColor: S.C.bad, borderRadius: 4 }];
    if (rh && !S.faltasSetor && F.mes.length) ds.unshift({ type: 'line', label: 'Dias de ausência', data: mm.map(m => { const x = F.mes.find(o => o.mes === m); return x ? x.dias_ausencia : null; }), borderColor: S.C.navy, backgroundColor: S.C.navy, yAxisID: 'y2', tension: .25 });
    S.chart($('#fEvo'), { type: 'bar', data: { labels: mm.map(fmtM), datasets: ds }, options: { scales: Object.assign({ y: S.axis(), x: { grid: { display: false } } }, ds.length > 1 ? { y2: { position: 'right', beginAtZero: true, grid: { display: false } } } : {}) } });
    // matriz com intensidade
    const sets = uniq(C.L.map(o => o.setor)); const vals = C.L.map(o => o.pessoas); const mx = Math.max(1, ...vals);
    const tot = s => soma(C.L.filter(o => o.setor === s && o.mes <= ref), o => o.pessoas);
    const ordem = sets.sort((a, b) => tot(b) - tot(a));
    const cel = n => { const a = n ? 0.12 + 0.75 * n / mx : 0; return `<td class="n" style="background:rgba(192,57,43,${a.toFixed(2)});${a > .5 ? 'color:#fff;font-weight:600' : ''}">${n}</td>`; };
    $('#fMat').innerHTML = `<thead><tr><th>Setor</th>${mm.map(m => `<th class="n">${fmtM(m)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${ordem.map(s => `<tr><td><b>${esc(s)}</b></td>${mm.map(m => cel(soma(C.L.filter(o => o.mes === m && o.setor === s), o => o.pessoas))).join('')}<td class="n"><b>${tot(s)}</b></td></tr>`).join('')}<tr><td><b>Total</b></td>${mm.map(m => `<td class="n"><b>${soma(C.L.filter(o => o.mes === m), o => o.pessoas)}</b></td>`).join('')}<td class="n"><b>${soma(C.L.filter(o => o.mes <= ref), o => o.pessoas)}</b></td></tr></tbody>`;
    function bind() {
      const r = $('#fRef'); if (r) r.onchange = e => { S.faltasRef = e.target.value; S.render(); };
      const st = $('#fSet'); if (st) st.onchange = e => { S.faltasSetor = e.target.value; S.render(); };
      const l = $('#fLancar'); if (l) l.onclick = () => { S.faltasForm = !S.faltasForm; S.render(); };
    }
  }
};

// ---------- tela de lançamento (Gestão de Pessoas) ----------
function proxMes(m) { if (!m) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7); } let [y, mm] = m.split('-').map(Number); mm++; if (mm > 12) { mm = 1; y++; } return y + '-' + String(mm).padStart(2, '0'); }
function formulario(el) {
  const F = S.faltas; const ms = meses(F);
  const base = S.dsFull ? S.dsFull.pessoas.map(p => p.setor) : [];
  const todos = uniq([...F.setor.map(o => o.setor), ...base]).filter(s => s && s !== 'NÃO INFORMADO').sort();
  let mes = S.faltasFormMes || proxMes(ms[ms.length - 1]);
  const draw = () => {
    const atual = Object.fromEntries(F.setor.filter(o => o.mes === mes).map(o => [o.setor, o.pessoas]));
    const m0 = F.mes.find(o => o.mes === mes);
    const existe = Object.keys(atual).length || m0;
    el.innerHTML = `<div class="card" style="border:2px solid var(--blue)"><div class="ch"><h3>Lançar faltas injustificadas</h3><span class="small muted">${existe ? '<span class="pill p-warn">Este mês já tem lançamento — os valores abaixo serão substituídos</span>' : '<span class="pill p-blue">Mês sem lançamento</span>'}</span></div>
      <div class="row"><div class="f"><label for="lfMes">Mês</label><input type="month" id="lfMes" class="inp" style="width:180px" value="${mes}"></div>
        <div class="f"><label for="lfDias">Dias de ausência no mês (empresa)</label><input type="number" min="0" step="1" id="lfDias" class="inp" style="width:200px" value="${m0 && m0.dias_ausencia != null ? m0.dias_ausencia : ''}"></div>
        <div class="f" style="flex:1"><label for="lfObs">Observação (opcional)</label><input id="lfObs" class="inp" value="${esc((m0 && m0.obs) || '')}"></div></div>
      <p class="small" style="margin:8px 0 4px"><b>Quantidade de colaboradores que faltaram, por setor</b> — conte cada pessoa uma vez no mês; deixe 0 nos setores em que ninguém faltou. Total: <b id="lfTot">0</b></p>
      <div class="setgrid" id="lfGrid">${todos.map(s => `<label class="check" style="align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line2)"><span class="small">${esc(s)}</span><input type="number" min="0" step="1" data-s="${esc(s)}" value="${atual[s] != null ? atual[s] : 0}" style="width:70px;height:34px;border:1px solid var(--line);border-radius:6px;padding:0 8px;text-align:right"></label>`).join('')}</div>
      <div class="row" style="margin-top:8px"><input id="lfNovo" class="inp" placeholder="Incluir outro setor…" style="max-width:300px" list="lfLista"><datalist id="lfLista">${todos.map(s => `<option value="${esc(s)}">`).join('')}</datalist><button class="btn sm" id="lfAdd">Incluir setor</button></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="lfSalvar">Salvar lançamento</button><button class="btn" id="lfCancel">Cancelar</button><span class="small muted" id="lfMsg"></span></div></div>`;
    const tot = () => { $('#lfTot', el).textContent = $$('#lfGrid input', el).reduce((t, i) => t + (parseInt(i.value, 10) || 0), 0); };
    tot(); $('#lfGrid', el).addEventListener('input', tot);
    $('#lfMes', el).onchange = e => { if (/^\d{4}-\d{2}$/.test(e.target.value)) { mes = e.target.value; S.faltasFormMes = mes; draw(); } };
    $('#lfAdd', el).onclick = () => { const n = PGPParser.canonSetor((S.cfg || {}).aliasesSetor)($('#lfNovo', el).value); if (!n || todos.includes(n)) return; todos.push(n); todos.sort(); draw(); };
    $('#lfCancel', el).onclick = () => { S.faltasForm = false; S.faltasFormMes = null; S.render(); };
    $('#lfSalvar', el).onclick = async () => {
      const msg = $('#lfMsg', el); const ins = $$('#lfGrid input', el);
      const bad = ins.filter(i => i.value !== '' && !/^\d+$/.test(i.value)); const dias = $('#lfDias', el).value;
      if (bad.length || (dias !== '' && !/^\d+$/.test(dias))) { msg.textContent = 'Use apenas números inteiros, sem negativos.'; return; }
      if (!/^\d{4}-\d{2}$/.test(mes)) { msg.textContent = 'Escolha o mês.'; return; }
      const por = (S.me && S.me.name) || '';
      const rows = ins.map(i => ({ mes, setor: i.dataset.s, pessoas: parseInt(i.value || '0', 10), por, atualizado_em: new Date().toISOString() }));
      const b = $('#lfSalvar', el); b.disabled = true; msg.textContent = 'Salvando…';
      try {
        await S.api.gravarFaltasSetor(rows);
        await S.api.gravarFaltasMes([{ mes, dias_ausencia: dias === '' ? null : parseInt(dias, 10), obs: $('#lfObs', el).value.trim() || null, por, atualizado_em: new Date().toISOString() }]);
        await S.carregarFaltas(); S.faltasRef = mes; S.faltasForm = false; S.faltasFormMes = null; S.toast(`Lançamento de ${fmtM(mes)} salvo.`); S.render();
      } catch (e) { console.error(e); b.disabled = false; msg.textContent = 'Falha ao salvar: ' + (e.message || e); }
    };
  };
  draw();
}

// ---------- importação pela planilha-modelo (abas FALTAS e FALTAS_DIAS) ----------
S.lerFaltasPlanilha = (wb, XLSX, aliases) => {
  const N = PGPParser.norm; const canon = PGPParser.canonSetor(aliases);
  const ym = v => { if (v instanceof Date && !isNaN(v)) { const t = new Date(v.getTime() + 12 * 3600e3); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'); } const m = String(v || '').match(/^(\d{4})-(\d{2})/); return m ? m[1] + '-' + m[2] : null; };
  const aba = nm => { const real = wb.SheetNames.find(n => N(n) === nm); return real ? XLSX.utils.sheet_to_json(wb.Sheets[real], { header: 1, raw: true, defval: null }) : null; };
  const out = { setor: [], mes: [] }; const g1 = aba('FALTAS'), g2 = aba('FALTAS_DIAS');
  if (g1) { const h = g1[0].map(N); const iM = h.findIndex(x => /^MES/.test(x)), iS = h.findIndex(x => /SETOR/.test(x)), iQ = h.findIndex(x => /COLAB|QUANT|FALTA/.test(x) && !/^MES/.test(x));
    g1.slice(1).forEach(r => { if (!r || r.every(c => c == null || c === '')) return; const m = ym(r[iM]); const s = canon(r[iS]); const q = Number(r[iQ]); if (m && s && Number.isFinite(q) && q >= 0) out.setor.push({ mes: m, setor: s, pessoas: Math.round(q) }); }); }
  if (g2) { const h = g2[0].map(N); const iM = h.findIndex(x => /^MES/.test(x)), iD = h.findIndex(x => /DIAS/.test(x)), iO = h.findIndex(x => /OBSERV/.test(x));
    g2.slice(1).forEach(r => { if (!r || r.every(c => c == null || c === '')) return; const m = ym(r[iM]); const d = r[iD] === '' || r[iD] == null ? null : Number(r[iD]); if (m) out.mes.push({ mes: m, dias_ausencia: Number.isFinite(d) ? Math.round(d) : null, obs: iO >= 0 && r[iO] ? String(r[iO]) : null }); }); }
  return out;
};

// ---------- relatório ----------
S.MODELOS.faltas = () => {
  const F = S.faltas || { setor: [], mes: [] }; const ms = meses(F); if (!ms.length) throw new Error('Nenhuma falta lançada.');
  const ref = S.faltasRef || ms[ms.length - 1]; const C = S.faltasCalc(F, ref, S.faltasSetor); const rh = S.perfil === 'rh';
  const R = new S.Rpt('Relatório de Faltas Injustificadas', `Mês de referência: ${fmtM(ref)}${S.faltasSetor ? ' · Setor: ' + S.faltasSetor : ''}${rh ? '' : ' · Setor(es) do gestor'}`);
  R.h2('Resumo');
  R.kpis([['Colaboradores que faltaram no mês', fmtN(C.pessoasMes)], ...(rh && !S.faltasSetor ? [['Dias de ausência no mês', fmtN(C.dias)], ['Dias de ausência no ano', fmtN(C.diasAno)]] : []), ['Colaboradores que faltaram no ano', fmtN(C.pessoasAno), 'soma dos meses'], ['Média mensal no ano', C.mediaMensal == null ? '-' : C.mediaMensal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })]]);
  R.para('Colaboradores que faltaram = quantidade de colaboradores do setor com falta injustificada no mês (cada pessoa conta uma vez no mês). Na soma do ano, a mesma pessoa pode contar em mais de um mês. Dias de ausência = total de ausências (dias) no mês, na empresa.', 8.5, [110, 122, 135]);
  const mm = ms.filter(m => m <= ref && m.slice(0, 4) === C.ano);
  R.h2('Evolução mensal');
  R.table(['Mês', 'Colaboradores que faltaram', ...(rh && !S.faltasSetor ? ['Dias de ausência'] : [])], mm.map(m => [fmtM(m), soma(C.L.filter(o => o.mes === m), o => o.pessoas), ...(rh && !S.faltasSetor ? [fmtN((F.mes.find(o => o.mes === m) || {}).dias_ausencia)] : [])]));
  R.h2('Colaboradores que faltaram, por setor e mês');
  const sets = uniq(C.L.map(o => o.setor)); const tot = s => soma(C.L.filter(o => o.setor === s && mm.includes(o.mes)), o => o.pessoas);
  R.table(['Setor', ...mm.map(fmtM), 'Total'], sets.sort((a, b) => tot(b) - tot(a)).map(s => [s, ...mm.map(m => soma(C.L.filter(o => o.mes === m && o.setor === s), o => o.pessoas)), tot(s)]), { styles: { fontSize: 7, cellPadding: 1.1 } });
  return { R, nome: `Faltas injustificadas - ${fmtM(ref).replace('/', '-')} - ${S.hoje()}.pdf` };
};

// ---------- insights ----------
const base = S.insights;
S.insights = L => {
  const out = base(L); const F = S.faltas; if (!F || !F.setor.length) return out;
  const ms = meses(F); const ref = ms[ms.length - 1]; const C = S.faltasCalc(F, ref, '');
  const rank = [...by(C.L.filter(o => o.mes.slice(0, 4) === C.ano), o => o.setor).entries()].map(([s, a]) => ({ s, v: soma(a, o => o.pessoas) })).sort((a, b) => b.v - a.v);
  const tot = soma(rank, r => r.v);
  if (tot) out.push({ nivel: 'warn', titulo: 'Setores com mais colaboradores que faltaram no ano', evid: rank.slice(0, 3).map(r => `<b>${esc(r.s)}</b>: ${r.v} (${pct(r.v, tot, 0)})`).join('<br>') + `<br><span class="small muted">Os 3 somam ${pct(soma(rank.slice(0, 3), r => r.v), tot, 0)} do total de ${tot} (soma mensal de colaboradores que faltaram em ${C.ano}).</span>`, sug: 'Investigar com as lideranças desses setores os motivos das faltas (escala, transporte, clima, saúde) antes de definir ações.' });
  if (C.mediaMensal && C.pessoasMes > C.mediaMensal * 1.2) out.push({ nivel: 'bad', titulo: `Mais colaboradores faltando que a média em ${fmtM(ref)}`, evid: `${C.pessoasMes} colaboradores faltaram, contra média de ${C.mediaMensal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por mês em ${C.ano}.`, sug: 'Verificar quais setores puxaram a alta no mês (tabela da página Faltas injustificadas).' });
  return out;
};
})();
