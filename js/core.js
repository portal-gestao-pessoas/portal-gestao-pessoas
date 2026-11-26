/* Núcleo: estado, armazenamento seguro, métricas, gráficos e filtros */
(function () {
'use strict';
const S = window.PGP = {
  perfil: null, uid: null, me: null, ds: null, cfg: null, gestores: {}, meta: null, route: 'inicio',
  filtros: { de: '', ate: '', mes: '', setor: '', cargo: '', gestor: '', situacao: '' },
  charts: [], db: null, user: null, downloads: null, VERSAO_PORTAL: '1.0'
};

// ---------- utilidades ----------
const esc = v => v == null ? '' : String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const fmtD = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—';
const fmtM = ym => ym ? MES[+ym.slice(5, 7) - 1] + '/' + ym.slice(2, 4) : '—';
const fmtN = n => n == null || isNaN(n) ? '—' : Number(n).toLocaleString('pt-BR');
const pct = (a, b, d = 1) => b ? (100 * a / b).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%' : '—';
const ratio = (a, b) => b ? a / b : null;
const tc = s => s ? String(s).toLowerCase().replace(/(^|[\s/(-])([a-zà-ú])/g, (a, b, c) => b + c.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, m => m.toLowerCase()) : s;
const hoje = () => new Date().toISOString().slice(0, 10);
const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const by = (arr, fn) => { const m = new Map(); for (const x of arr) { const k = fn(x); if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
const count = (arr, fn) => arr.filter(fn).length;
const uniq = a => [...new Set(a.filter(v => v != null && v !== ''))];
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms); }
function modal(html, onMount) { const m = $('#modal'); $('#modalBody').innerHTML = html; m.hidden = false; const close = () => { m.hidden = true; }; m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) close(); }; onMount && onMount($('#modalBody'), close); return close; }
Object.assign(S, { esc, fmtD, fmtM, fmtN, pct, ratio, tc, hoje, diasEntre, by, count, uniq, $, $$, toast, modal, MES });

// ---------- rótulos de situação ----------
const ST = {
  concluido: ['Concluído', 'p-ok'], nao_realizado: ['Não realizado', 'p-bad'], sem_registro: ['Sem registro', 'p-na'],
  nao_aplicavel: ['Não aplicável', 'p-na'], pendente: ['Pendente', 'p-warn'], pendente_vencido: ['Pendente — prazo vencido', 'p-bad']
};
S.stKey = e => !e ? 'sem_registro' : (e.st === 'pendente' && e.vencido ? 'pendente_vencido' : e.st);
S.stPill = e => { const k = S.stKey(e); const [l, c] = ST[k] || ['—', 'p-na']; return `<span class="pill ${c}">${l}</span>`; };
S.stLabel = e => (ST[S.stKey(e)] || ['—'])[0];
S.resPill = r => { const c = r === 'Aprovado' ? 'p-ok' : r === 'Reprovado' ? 'p-bad' : r === 'Em andamento' ? 'p-blue' : 'p-na'; return `<span class="pill ${c}">${esc(r || 'Sem registro')}</span>`; };
S.sitPill = s => { const c = s === 'Desligado' ? 'p-bad' : s === 'Efetivado' ? 'p-ok' : s === 'Em experiência' ? 'p-blue' : 'p-na'; return `<span class="pill ${c}">${esc(s)}</span>`; };

// ---------- cores ----------
S.C = { navy: '#0B1F3A', blue: '#1E5AA8', blue2: '#3C7BD0', sky: '#9CC3F5', gray: '#AAB4C0', gray2: '#D5DBE2', ok: '#1F8A5B', bad: '#C0392B', warn: '#D99A2B' };
S.CONC_COR = { 'INSUFICIENTE': '#C0392B', 'REGULAR': '#E0A33A', 'BOM': '#3C7BD0', 'ÓTIMO': '#0B1F3A', 'RUIM': '#7A1F17' };
S.CRITERIOS = ['Conhecimento técnico', 'Qualidade na execução', 'Metas e produtividade', 'Segurança e 5S', 'Assiduidade e pontualidade', 'Relacionamento interpessoal', 'Proatividade', 'Adaptação e flexibilidade'];
S.ETAPAS = PGPParser.ETAPAS;

// ---------- métricas ----------
S.exp = list => {
  const e = list.filter(p => p.exp);
  const apr = count(e, p => p.resultado === 'Aprovado'), rep = count(e, p => p.resultado === 'Reprovado');
  const and = count(e, p => p.resultado === 'Em andamento'), sem = count(e, p => p.resultado === 'Sem resultado');
  const rep45 = count(e, p => p.resultado === 'Reprovado' && /^1/.test(p.exp.fase || '')), rep90 = count(e, p => p.resultado === 'Reprovado' && /^2/.test(p.exp.fase || ''));
  return { total: e.length, apr, rep, and, sem, dec: apr + rep, taxaApr: ratio(apr, apr + rep), taxaRep: ratio(rep, apr + rep), rep45, rep90, repSemFase: rep - rep45 - rep90 };
};
S.integ = list => { const i = list.filter(p => p.integ); return { total: i.length, completa: count(i, p => p.integ.status === 'completa'), parcial: count(i, p => p.integ.status === 'parcial'), nenhuma: count(i, p => p.integ.status === 'nenhuma') }; };
// Etapa: realizadas / esperadas até hoje (exclui não aplicável e pendentes ainda no prazo)
S.etapa = (list, k) => {
  const r = { concluido: 0, nao_realizado: 0, sem_registro: 0, nao_aplicavel: 0, pendente: 0, pendente_vencido: 0, total: 0 };
  for (const p of list) { if (!p.integ) continue; const e = p.integ.etapas[k]; r[S.stKey(e)]++; r.total++; }
  r.esperadas = r.concluido + r.nao_realizado + r.sem_registro + r.pendente_vencido;
  r.faltantes = r.nao_realizado + r.sem_registro + r.pendente_vencido;
  r.taxa = ratio(r.concluido, r.esperadas);
  return r;
};
S.etapasGrupo = (list, ks) => { const t = { concluido: 0, esperadas: 0, faltantes: 0, pendente: 0 }; for (const k of ks) { const r = S.etapa(list, k); t.concluido += r.concluido; t.esperadas += r.esperadas; t.faltantes += r.faltantes; t.pendente += r.pendente; } t.taxa = ratio(t.concluido, t.esperadas); return t; };
S.FB = ['fb1', 'fb3', 'fb7'];
S.ALL = Object.keys(PGPParser.ETAPAS);
S.desl = list => list.filter(p => p.desligado);
// classificação relativa à média geral (sem metas): retorna 'acima' | 'proximo' | 'abaixo' | 'amostra'
S.rel = (v, ref, n, maiorMelhor = true, tol = 0.05, nmin = 5) => {
  if (v == null || ref == null) return null;
  if (n < nmin) return 'amostra';
  const d = maiorMelhor ? v - ref : ref - v;
  return d > tol ? 'acima' : d < -tol ? 'abaixo' : 'proximo';
};
S.relPill = (r, txt) => r == null ? '' : `<span class="pill ${{ acima: 'p-ok', proximo: 'p-blue', abaixo: 'p-bad', amostra: 'p-na' }[r]}" title="Comparação com a média geral da empresa — não é meta">${{ acima: 'Melhor que a média', proximo: 'Na média', abaixo: 'Abaixo da média', amostra: 'Amostra pequena' }[r]}${txt ? ' · ' + esc(txt) : ''}</span>`;

// ---------- filtros ----------
S.base = () => S.ds ? S.ds.pessoas : [];
S.aplicar = (list, ignore = []) => {
  const f = S.filtros;
  return list.filter(p =>
    (ignore.includes('periodo') || ((!f.de || (p.admissao && p.admissao >= f.de)) && (!f.ate || (p.admissao && p.admissao <= f.ate)))) &&
    (ignore.includes('mes') || !f.mes || p.mesAdmissao === f.mes) &&
    (ignore.includes('setor') || !f.setor || p.setor === f.setor) &&
    (ignore.includes('cargo') || !f.cargo || PGPParser.norm(p.cargo) === f.cargo) &&
    (ignore.includes('gestor') || !f.gestor || p.gestor === f.gestor) &&
    (ignore.includes('situacao') || !f.situacao || p.situacao === f.situacao));
};
S.F = (ignore) => S.aplicar(S.base(), ignore);
S.filtroTexto = () => {
  const f = S.filtros, t = [];
  if (f.de || f.ate) t.push(`Admissão ${f.de ? 'de ' + fmtD(f.de) : ''} ${f.ate ? 'até ' + fmtD(f.ate) : ''}`.trim());
  if (f.mes) t.push('Mês de admissão: ' + fmtM(f.mes));
  if (f.setor) t.push('Setor: ' + f.setor);
  if (f.cargo) t.push('Cargo: ' + f.cargo);
  if (f.gestor) t.push('Gestor: ' + f.gestor);
  if (f.situacao) t.push('Situação: ' + f.situacao);
  if (S.perfil === 'gestor') t.unshift('Setor(es) autorizado(s): ' + (S.ds.setores || []).join(', '));
  return t.length ? t.join(' · ') : 'Sem filtros (todos os registros)';
};
S.renderFiltros = (show) => {
  const el = $('#filters');
  if (!show || !S.ds) { el.hidden = true; return; }
  el.hidden = false;
  const P = S.base();
  const opt = (arr, cur, fmt = x => x) => arr.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(fmt(v))}</option>`).join('');
  const meses = uniq(P.map(p => p.mesAdmissao)).sort();
  const setores = uniq(P.map(p => p.setor)).sort();
  const cargos = uniq(P.map(p => PGPParser.norm(p.cargo))).sort();
  const gestores = uniq(P.map(p => p.gestor)).sort();
  const sits = uniq(P.map(p => p.situacao)).sort();
  const f = S.filtros;
  el.innerHTML = `
    <div class="f"><label for="fDe">Admissão de</label><input type="date" id="fDe" value="${esc(f.de)}"></div>
    <div class="f"><label for="fAte">até</label><input type="date" id="fAte" value="${esc(f.ate)}"></div>
    <div class="f"><label for="fMes">Mês de admissão</label><select id="fMes"><option value="">Todos</option>${opt(meses, f.mes, fmtM)}</select></div>
    <div class="f"><label for="fSetor">Setor</label><select id="fSetor"><option value="">${S.perfil === 'gestor' && setores.length === 1 ? esc(setores[0]) : 'Todos'}</option>${setores.length > 1 || S.perfil !== 'gestor' ? opt(setores, f.setor) : ''}</select></div>
    <div class="f"><label for="fCargo">Cargo</label><select id="fCargo"><option value="">Todos</option>${opt(cargos, f.cargo, tc)}</select></div>
    <div class="f"><label for="fGestor">Gestor</label><select id="fGestor"><option value="">Todos</option>${opt(gestores, f.gestor, tc)}</select></div>
    <div class="f"><label for="fSit">Situação</label><select id="fSit"><option value="">Todas</option>${opt(sits, f.situacao)}</select></div>
    <button class="btn sm f-clear" id="fClear">Limpar filtros</button>`;
  const bind = (id, key) => $('#' + id).addEventListener('change', e => { S.filtros[key] = e.target.value; S.saveFiltros(); S.render(); });
  bind('fDe', 'de'); bind('fAte', 'ate'); bind('fMes', 'mes'); bind('fSetor', 'setor'); bind('fCargo', 'cargo'); bind('fGestor', 'gestor'); bind('fSit', 'situacao');
  $('#fClear').onclick = () => { S.filtros = { de: '', ate: '', mes: '', setor: '', cargo: '', gestor: '', situacao: '' }; S.saveFiltros(); S.render(); };
};
S.saveFiltros = () => { try { localStorage.setItem('pgp-filtros', JSON.stringify(S.filtros)); } catch (e) { } };
S.loadFiltros = () => { try { const f = JSON.parse(localStorage.getItem('pgp-filtros') || 'null'); if (f) Object.assign(S.filtros, f); } catch (e) { } };

// ---------- gráficos ----------
S.killCharts = () => { S.charts.forEach(c => { try { c.destroy(); } catch (e) { } }); S.charts = []; };
S.chartDefaults = () => {
  if (!window.Chart) return;
  Chart.defaults.font.family = 'Inter, system-ui, sans-serif'; Chart.defaults.font.size = 12;
  Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--ink2').trim() || '#4A5868';
  Chart.defaults.plugins.legend.labels.boxWidth = 12; Chart.defaults.plugins.legend.labels.boxHeight = 12;
  Chart.defaults.plugins.tooltip.backgroundColor = '#0B1F3A';
  Chart.defaults.maintainAspectRatio = false;
};
// rótulos de valor sobre as barras
S.valueLabels = {
  id: 'valueLabels', afterDatasetsDraw(chart, args, opts) {
    if (opts === false || (opts && opts.display === false)) return;
    const { ctx } = chart; ctx.save(); ctx.font = '600 11px Inter, sans-serif'; ctx.fillStyle = (opts && opts.color) || '#14202E';
    const horiz = chart.options.indexAxis === 'y'; const stacked = chart.options.scales && chart.options.scales.x && chart.options.scales.x.stacked;
    chart.data.datasets.forEach((ds, di) => {
      const meta = chart.getDatasetMeta(di); if (meta.hidden || meta.type === 'line') return;
      meta.data.forEach((el, i) => {
        const v = ds.data[i]; if (!v) return;
        const txt = opts && opts.fmt ? opts.fmt(v, di, i) : String(v);
        if (stacked) {
          const { x, y, base, width, height } = el.getProps(['x', 'y', 'base', 'width', 'height'], true);
          const size = horiz ? Math.abs(x - base) : Math.abs(base - y);
          if (size < 18) return; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(txt, horiz ? (x + base) / 2 : x, horiz ? y : (y + base) / 2);
        } else {
          ctx.fillStyle = (opts && opts.color) || getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
          if (horiz) { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, el.x + 4, el.y); }
          else { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(txt, el.x, el.y - 2); }
        }
      });
    });
    ctx.restore();
  }
};
S.chart = (canvas, cfg) => {
  if (!window.Chart || !canvas) return null;
  cfg.options = cfg.options || {}; cfg.options.responsive = true; cfg.options.maintainAspectRatio = false;
  cfg.options.plugins = Object.assign({ legend: { position: 'bottom' } }, cfg.options.plugins || {});
  cfg.plugins = (cfg.plugins || []).concat([S.valueLabels]);
  const c = new Chart(canvas, cfg); S.charts.push(c); return c;
};
S.axis = (extra = {}) => Object.assign({ grid: { color: 'rgba(120,135,150,.15)' }, ticks: { precision: 0 }, beginAtZero: true }, extra);
// barras horizontais em HTML (rótulos sempre legíveis)
S.hbars = (rows, opts = {}) => {
  if (!rows.length) return '<div class="empty">Sem registros para os filtros selecionados.</div>';
  const max = opts.max || Math.max(...rows.map(r => r.total != null ? r.total : r.v), 1);
  return `<div class="bars">${rows.map(r => {
    const segs = r.segs || [{ v: r.v, c: r.c || S.C.blue }];
    const tot = r.total != null ? r.total : segs.reduce((a, s) => a + s.v, 0);
    return `<div class="bar-row"><div class="bl" title="${esc(r.l)}">${esc(r.l)}</div><div class="bar-track">${segs.map(s => `<span style="width:${(100 * s.v / max).toFixed(2)}%;background:${s.c}" title="${esc(s.t || '')}${s.t ? ': ' : ''}${s.v}"></span>`).join('')}</div><div class="bv">${esc(r.lab != null ? r.lab : tot)}</div></div>`;
  }).join('')}</div>`;
};
S.legend = items => `<div class="legend">${items.map(([l, c]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</div>`;
S.kpi = (l, v, s, cls = '', title = '') => `<div class="kpi ${cls}"${title ? ` title="${esc(title)}"` : ''}><div class="l">${esc(l)}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
S.mesesOrd = list => uniq(list).sort();

// ---------- tabela com busca e ordenação ----------
S.table = (el, cols, rows, opts = {}) => {
  // cols: [{k, l, n(numérico), f(row)->html, s(row)->valor ordenação}]
  let sortK = opts.sort || null, dir = opts.dir || 1, q = '';
  const pageSize = opts.pageSize || 50; let lim = pageSize;
  const draw = () => {
    let r = rows;
    if (q) { const nq = PGPParser.norm(q); r = r.filter(x => PGPParser.norm(opts.searchText ? opts.searchText(x) : cols.map(c => c.s ? c.s(x) : x[c.k]).join(' ')).includes(nq)); }
    if (sortK) { const c = cols.find(c => c.k === sortK); const val = x => c.s ? c.s(x) : x[c.k]; r = r.slice().sort((a, b) => { const va = val(a), vb = val(b); if (va == null) return 1; if (vb == null) return -1; return (va > vb ? 1 : va < vb ? -1 : 0) * dir; }); }
    const shown = r.slice(0, lim);
    el.querySelector('tbody').innerHTML = shown.length ? shown.map((x, i) => `<tr class="${opts.onClick ? 'click' : ''} ${opts.hl && opts.hl(x) ? 'hl' : ''}" data-i="${rows.indexOf(x)}">${cols.map(c => `<td class="${c.n ? 'n' : ''}">${c.f ? c.f(x) : esc(x[c.k])}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" class="muted">Nenhum registro encontrado.</td></tr>`;
    el.querySelector('.tcount').textContent = `${r.length} registro${r.length === 1 ? '' : 's'}`;
    const more = el.querySelector('.tmore'); more.hidden = r.length <= lim;
  };
  el.innerHTML = `<div class="tbl-tools">${opts.search !== false ? `<input class="inp tq" type="search" placeholder="${esc(opts.placeholder || 'Pesquisar por nome…')}" aria-label="Pesquisar">` : ''}<span class="small muted tcount"></span>${opts.tools || ''}</div>
    <div class="tbl-wrap"><table class="${opts.stack !== false ? 'stack' : ''}"><thead><tr>${cols.map(c => `<th class="${c.n ? 'n' : ''}" data-k="${c.k}" style="cursor:pointer" title="Ordenar">${esc(c.l)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
    <button class="btn sm tmore" hidden>Mostrar mais</button>`;
  const qi = el.querySelector('.tq'); if (qi) qi.addEventListener('input', e => { q = e.target.value; lim = pageSize; draw(); });
  el.querySelectorAll('th').forEach(th => th.onclick = () => { const k = th.dataset.k; if (sortK === k) dir = -dir; else { sortK = k; dir = 1; } draw(); });
  el.querySelector('.tmore').onclick = () => { lim += pageSize; draw(); };
  if (opts.onClick) el.querySelector('tbody').addEventListener('click', e => { const tr = e.target.closest('tr[data-i]'); if (tr) opts.onClick(rows[+tr.dataset.i]); });
  draw();
  // rótulos para a tabela empilhada no celular
  const heads = cols.map(c => c.l); el.querySelectorAll('tbody tr').forEach(tr => [...tr.cells].forEach((td, i) => td.dataset.l = heads[i] || ''));
  new MutationObserver(() => el.querySelectorAll('tbody tr').forEach(tr => [...tr.cells].forEach((td, i) => td.dataset.l = heads[i] || ''))).observe(el.querySelector('tbody'), { childList: true });
};

S.withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg || 'Tempo esgotado ao acessar o banco do portal.')), ms))]);
})();
