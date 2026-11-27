/* Relatórios em PDF (A4) — respeitam filtros e permissões do perfil */
(function () {
'use strict';
const S = window.PGP;
const { fmtD, fmtM, fmtN, pct, tc, by, count, uniq } = S;
const NAVY = [11, 31, 58], BLUE = [30, 90, 168], INK = [20, 32, 46], GRAY = [110, 122, 135], LINE = [221, 227, 234], SKY = [231, 240, 252];
const strip = h => String(h == null ? '' : h).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
// jsPDF (fonte padrão) suporta Latin-1; troca caracteres fora dela
const L1 = s => strip(s).replace(/[—–]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/[•·]/g, '·').replace(/[^\x00-\xFF\n]/g, '');

class Rpt {
  constructor(titulo, escopo) {
    const { jsPDF } = window.jspdf; this.doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    this.W = 210; this.H = 297; this.m = 14; this.titulo = titulo; this.escopo = escopo; this.y = 0;
    this.empresa = (S.cfg && S.cfg.empresa) || (S.ds && S.ds.empresa) || 'Empresa';
    this.header(true);
  }
  header(first) {
    const d = this.doc;
    d.setFillColor(...NAVY); d.rect(0, 0, this.W, first ? 30 : 14, 'F');
    d.setTextColor(255, 255, 255); d.setFont('helvetica', 'bold');
    if (first) {
      d.setFontSize(9); d.text(L1(this.empresa.toUpperCase() + ' · GESTÃO DE PESSOAS'), this.m, 10);
      d.setFontSize(16); d.text(L1(this.titulo), this.m, 19);
      d.setFont('helvetica', 'normal'); d.setFontSize(8.5); d.setTextColor(201, 214, 230);
      d.text(L1(`Emitido em ${new Date().toLocaleString('pt-BR')}${S.me && S.me.name ? ' por ' + S.me.name : ''}`), this.m, 25.5);
      this.y = 36;
      d.setTextColor(...INK); d.setFontSize(8.5);
      const lines = d.splitTextToSize(L1('Escopo: ' + this.escopo), this.W - 2 * this.m);
      d.text(lines, this.m, this.y); this.y += lines.length * 3.8 + 1;
      const c = (S.ds && S.ds.cobertura) || {};
      const cov = d.splitTextToSize(L1(`Período dos dados — Experiência: admissões ${fmtD(c.experiencia && c.experiencia[0])} a ${fmtD(c.experiencia && c.experiencia[1])}; Integração: ${fmtD(c.avaliacoes && c.avaliacoes[0])} a ${fmtD(c.avaliacoes && c.avaliacoes[1])}. Base atualizada em ${S.meta && S.meta.atualizadoEm ? new Date(S.meta.atualizadoEm).toLocaleDateString('pt-BR') : fmtD(((S.ds && S.ds.geradoEm) || '').slice(0, 10))}.`), this.W - 2 * this.m);
      d.setTextColor(...GRAY); d.text(cov, this.m, this.y); this.y += cov.length * 3.8 + 3;
    } else {
      d.setFontSize(9); d.text(L1(this.empresa + ' · ' + this.titulo), this.m, 9); this.y = 22;
    }
    d.setTextColor(...INK); d.setFont('helvetica', 'normal');
  }
  need(h) { if (this.y + h > this.H - 16) { this.doc.addPage(); this.header(false); } }
  h2(t) { this.need(34); const d = this.doc; this.y += 3; d.setFont('helvetica', 'bold'); d.setFontSize(12); d.setTextColor(...NAVY); d.text(L1(t), this.m, this.y); d.setDrawColor(...BLUE); d.setLineWidth(.6); d.line(this.m, this.y + 1.8, this.m + 18, this.y + 1.8); this.y += 7; d.setTextColor(...INK); d.setFont('helvetica', 'normal'); }
  para(t, size = 9.5, color = INK) { const d = this.doc; d.setFontSize(size); d.setTextColor(...color); const lines = d.splitTextToSize(L1(t), this.W - 2 * this.m); for (const ln of lines) { this.need(5); d.text(ln, this.m, this.y); this.y += size * .42; } this.y += 1.5; d.setTextColor(...INK); }
  bullets(items, size = 9.5) { const d = this.doc; d.setFontSize(size); for (const it of items) { const lines = d.splitTextToSize(L1(it), this.W - 2 * this.m - 5); this.need(lines.length * 4.2 + 1); d.text('•', this.m + 1, this.y); d.text(lines, this.m + 5, this.y); this.y += lines.length * size * .42 + 1.2; } this.y += 1; }
  kpis(items) {
    const d = this.doc, cols = 4, gap = 3, w = (this.W - 2 * this.m - gap * (cols - 1)) / cols, h = 19;
    for (let i = 0; i < items.length; i += cols) {
      this.need(h + gap);
      items.slice(i, i + cols).forEach(([l, v, s], j) => {
        const x = this.m + j * (w + gap);
        d.setFillColor(...SKY); d.roundedRect(x, this.y, w, h, 2, 2, 'F');
        d.setFontSize(7.5); d.setTextColor(...GRAY); d.text(d.splitTextToSize(L1(l), w - 5)[0], x + 3, this.y + 5);
        d.setFont('helvetica', 'bold'); d.setFontSize(14); d.setTextColor(...NAVY); d.text(L1(String(v)), x + 3, this.y + 12);
        d.setFont('helvetica', 'normal'); d.setFontSize(6.8); d.setTextColor(...GRAY); if (s) d.text(d.splitTextToSize(L1(s), w - 5)[0], x + 3, this.y + 16.5);
      });
      this.y += h + gap;
    }
    d.setTextColor(...INK); this.y += 2;
  }
  bars(rows, opts = {}) {
    // rows: {l, segs:[{v,c:[r,g,b]}], lab}
    const d = this.doc; if (!rows.length) { this.para('Sem registros.', 9, GRAY); return; }
    const lw = opts.lw || 62, bw = this.W - 2 * this.m - lw - 22, rh = 5.6;
    const max = opts.max || Math.max(...rows.map(r => r.segs.reduce((a, s) => a + s.v, 0)), 1);
    for (const r of rows) {
      this.need(rh + 1); d.setFontSize(8); d.setTextColor(...INK);
      d.text(d.splitTextToSize(L1(r.l), lw - 2)[0], this.m, this.y + 3.6);
      let x = this.m + lw; d.setFillColor(238, 241, 245); d.rect(x, this.y + .8, bw, 3.8, 'F');
      for (const s of r.segs) { const w = bw * s.v / max; if (w > 0) { d.setFillColor(...s.c); d.rect(x, this.y + .8, w, 3.8, 'F'); x += w; } }
      d.setTextColor(...GRAY); d.text(L1(String(r.lab != null ? r.lab : r.segs.reduce((a, s) => a + s.v, 0))), this.m + lw + bw + 2, this.y + 3.6);
      this.y += rh;
    }
    if (opts.legend) { this.need(6); let x = this.m; d.setFontSize(7.5); for (const [l, c] of opts.legend) { d.setFillColor(...c); d.rect(x, this.y + .6, 3, 3, 'F'); d.setTextColor(...GRAY); d.text(L1(l), x + 4, this.y + 3.1); x += d.getTextWidth(L1(l)) + 10; } this.y += 5; }
    this.y += 2; d.setTextColor(...INK);
  }
  table(head, body, opts = {}) {
    this.need(14);
    this.doc.autoTable(Object.assign({
      startY: this.y, head: [head.map(L1)], body: body.map(r => r.map(c => L1(c == null ? '' : String(c)))), margin: { left: this.m, right: this.m, top: 22, bottom: 16 },
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.6, textColor: INK, lineColor: LINE, lineWidth: .1, overflow: 'linebreak' },
      headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', fontSize: 7.8 }, alternateRowStyles: { fillColor: [247, 249, 251] },
      didDrawPage: (data) => { if (data.pageNumber > 1 && data.cursor && this.doc.internal.getNumberOfPages() > this._pages) { this._pages = this.doc.internal.getNumberOfPages(); } }
    }, opts));
    this.y = this.doc.lastAutoTable.finalY + 5;
  }
  image(dataUrl, h) { this.need(h + 2); this.doc.addImage(dataUrl, 'JPEG', this.m, this.y, this.W - 2 * this.m, h); this.y += h + 4; }
  finish() {
    const d = this.doc, n = d.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      d.setPage(i); if (i > 1) { d.setFillColor(...NAVY); d.rect(0, 0, this.W, 14, 'F'); d.setTextColor(255, 255, 255); d.setFont('helvetica', 'bold'); d.setFontSize(9); d.text(L1(this.empresa + ' · ' + this.titulo), this.m, 9); d.setFont('helvetica', 'normal'); }
      d.setDrawColor(...LINE); d.line(this.m, this.H - 11, this.W - this.m, this.H - 11);
      d.setFontSize(7.5); d.setTextColor(...GRAY);
      d.text(L1('Documento confidencial — uso interno da Gestão de Pessoas e da liderança autorizada. Não compartilhar.'), this.m, this.H - 6.5);
      d.text(`${i} / ${n}`, this.W - this.m, this.H - 6.5, { align: 'right' });
    }
    return d.output('blob');
  }
}
// gráfico Chart.js renderizado fora da tela
function chartImg(cfg, w = 1100, h = 440) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.cssText = `position:fixed;left:-9999px;width:${w}px;height:${h}px`; document.body.appendChild(c);
  cfg.options = Object.assign({}, cfg.options, { responsive: false, animation: false, devicePixelRatio: 2 });
  cfg.options.plugins = Object.assign({ legend: { position: 'bottom', labels: { font: { size: 15 } } } }, cfg.options.plugins || {});
  cfg.plugins = (cfg.plugins || []).concat([S.valueLabels]);
  cfg.plugins.unshift({ id: 'bgWhite', beforeDraw: ch => { const x = ch.ctx; x.save(); x.fillStyle = '#fff'; x.fillRect(0, 0, ch.width, ch.height); x.restore(); } });
  const ch = new Chart(c, cfg); const url = c.toDataURL('image/jpeg', 0.9); ch.destroy(); c.remove(); return url;
}
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = { blue: rgb(S.C.blue), bad: rgb(S.C.bad), sky: rgb(S.C.sky), gray: rgb(S.C.gray), navy: rgb(S.C.navy), ok: rgb(S.C.ok), warn: rgb(S.C.warn) };
const segExp = r => [{ v: r.apr, c: C.blue }, { v: r.rep, c: C.bad }, { v: r.and, c: C.sky }, { v: r.sem, c: C.gray }];
const LEG_EXP = [['Aprovados', C.blue], ['Reprovados', C.bad], ['Em andamento', C.sky], ['Sem resultado', C.gray]];
const escopo = (extra) => S.filtroTexto() + (extra ? ' · ' + extra : '');
const nomeArq = (t, extra) => (t + (extra ? ' - ' + extra : '') + ' - ' + S.hoje()).replace(/[\\/:*?"<>|]+/g, '-') + '.pdf';
function expMensal(L, R) {
  const mm = S.mesesOrd(L.filter(p => p.exp).map(S.mesKey));
  if (!mm.length) return;
  R.image(chartImg({ type: 'bar', data: { labels: mm.map(fmtM), datasets: [{ label: 'Aprovados', data: mm.map(m => count(L, p => S.mesKey(p) === m && p.resultado === 'Aprovado')), backgroundColor: S.C.blue, stack: 's' }, { label: 'Reprovados', data: mm.map(m => count(L, p => S.mesKey(p) === m && p.resultado === 'Reprovado')), backgroundColor: S.C.bad, stack: 's' }, { label: 'Em andamento', data: mm.map(m => count(L, p => S.mesKey(p) === m && p.resultado === 'Em andamento')), backgroundColor: S.C.sky, stack: 's' }] }, options: { scales: { y: { stacked: true, beginAtZero: true, ticks: { font: { size: 14 }, precision: 0 } }, x: { stacked: true, ticks: { font: { size: 14 } } } } } }), 62);
}

const MODELOS = {
  executivo() {
    const L = S.F(); const e = S.exp(L), i = S.integ(L), d = S.desl(L);
    const R = new Rpt('Relatório Executivo de Gestão de Pessoas', escopo());
    R.h2('Indicadores gerais');
    R.kpis([['Total de admissões', fmtN(L.length), 'pessoas distintas'], ['Colaboradores acompanhados', fmtN(i.total), 'integração'], ['Aprovados', fmtN(e.apr), 'experiência'], ['Reprovados', fmtN(e.rep), 'experiência'], ['Em andamento', fmtN(e.and), 'sem decisão'], ['Taxa de aprovação', pct(e.apr, e.dec), `${e.dec} decisões`], ['Desligamentos', fmtN(d.length), 'reprovados ou desligados'], ['Avaliações completas', fmtN(i.completa), pct(i.completa, i.total)], ['Avaliações parciais', fmtN(i.parcial), pct(i.parcial, i.total)], ['Nenhuma avaliação', fmtN(i.nenhuma), pct(i.nenhuma, i.total)]]);
    R.h2('Resultados do período');
    const meses = S.mesesOrd(L.map(p => p.mesAdmissao));
    if (meses.length) R.image(chartImg({ type: 'bar', data: { labels: meses.map(fmtM), datasets: [{ label: 'Admissões', data: meses.map(m => count(L, p => p.mesAdmissao === m)), backgroundColor: S.C.blue }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { font: { size: 14 }, precision: 0 } }, x: { ticks: { font: { size: 14 } } } } } }), 52);
    R.para('Aprovações e reprovações por ' + (S.agrup === 'ind' ? 'mês indicador' : 'mês de admissão') + ':', 9, GRAY); expMensal(L, R);
    R.h2('Resultados por setor'); R.bars(S.setorRows(L).map(r => ({ l: r.s, segs: segExp(r), lab: r.total })), { legend: LEG_EXP });
    R.h2('Motivos de reprovação'); R.bars(S.motivosRows(L).map(r => ({ l: r.l, segs: [{ v: r.v, c: C.bad }], lab: r.lab })));
    R.h2('Desligamentos por setor e motivo');
    R.bars([...by(d, p => p.setor || 'Não informado').entries()].map(([l, a]) => ({ l, segs: [{ v: a.length, c: C.navy }] })).sort((a, b) => b.segs[0].v - a.segs[0].v));
    R.bars(S.deslMotivos(L).map(r => ({ l: r.l, segs: [{ v: r.v, c: C.navy }], lab: r.lab })));
    const comp = S.setorComparativo(L);
    R.h2('Comparativo entre setores');
    R.table(['Setor', 'Admissões', 'Aprovação', 'Reprov.', 'Deslig.', 'Aval. completas', 'Feedbacks'], comp.rows.map(r => [r.s, r.n, r.e.dec ? `${pct(r.e.apr, r.e.dec, 0)} (${r.e.dec})` : '-', r.e.rep, r.desl, r.i.total ? pct(r.i.completa, r.i.total, 0) : '-', r.fb.esperadas ? pct(r.fb.concluido, r.fb.esperadas, 0) : '-']), { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } } });
    R.h2('Principais pontos de atenção');
    const ins = S.insights(L).filter(x => x.nivel !== 'ok').slice(0, 7);
    for (const x of ins) { R.para(x.titulo, 10, NAVY); R.para(x.evid, 8.8); R.para('Sugestão do sistema: ' + x.sug, 8.5, GRAY); }
    return { R, nome: nomeArq('Relatório Executivo GP') };
  },
  experiencia() {
    const L = S.F().filter(p => p.exp); const e = S.exp(L);
    const R = new Rpt('Relatório de Período de Experiência', escopo());
    R.h2('Indicadores'); R.kpis([['Em experiência (total)', fmtN(e.total)], ['Aprovados', fmtN(e.apr)], ['Reprovados', fmtN(e.rep)], ['Em andamento', fmtN(e.and)], ['Taxa de aprovação', pct(e.apr, e.dec)], ['Taxa de reprovação', pct(e.rep, e.dec)], ['Reprovações 45 dias', fmtN(e.rep45), '1º período'], ['Reprovações 90 dias', fmtN(e.rep90), '2º período']]);
    R.h2('Evolução mensal'); expMensal(L, R);
    R.h2('Resultados por setor'); R.table(['Setor', 'Total', 'Aprovados', 'Reprovados', 'Em andamento', 'Taxa de aprovação'], S.setorRows(L).map(r => [r.s, r.total, r.apr, r.rep, r.and, r.dec ? pct(r.apr, r.dec, 0) : '-']), { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } });
    R.h2('Motivos de reprovação'); R.bars(S.motivosRows(L).map(r => ({ l: r.l, segs: [{ v: r.v, c: C.bad }], lab: r.lab })));
    const H = S.hoje(); const and = L.filter(p => p.resultado === 'Em andamento' || p.resultado === 'Sem resultado');
    R.h2('Situação dos processos em andamento');
    R.table(['Colaborador', 'Setor', 'Admissão', 'Término 45 d', 'Término 90 d', 'Dias p/ término', 'Situação'], and.sort((a, b) => a.fim90.localeCompare(b.fim90)).map(p => [tc(p.nome), p.setor, fmtD(p.admissao), fmtD(p.fim45), fmtD(p.fim90), S.diasEntre(H, p.fim90), p.resultado]));
    R.h2('Lista de colaboradores');
    R.table(['Colaborador', 'Setor', 'Admissão', 'Fim 45 d', 'Fim 90 d', 'Resultado', 'Data', 'Fase', 'Motivo'], L.slice().sort((a, b) => (a.admissao || '').localeCompare(b.admissao || '')).map(p => [tc(p.nome), p.setor, fmtD(p.admissao), fmtD(p.fim45), fmtD(p.fim90), p.resultado, fmtD(p.exp.dataResultado), p.exp.fase || '', p.exp.motivo || '']), { styles: { fontSize: 7, cellPadding: 1.2, font: 'helvetica', textColor: INK, lineColor: LINE, lineWidth: .1 } });
    return { R, nome: nomeArq('Relatório Período de Experiência') };
  },
  avaliacoes() {
    const L = S.F().filter(p => p.integ);
    const R = new Rpt('Relatório de Avaliações', escopo());
    const g45 = S.etapa(L, 'g45'), g90 = S.etapa(L, 'g90'), a45 = S.etapa(L, 'aut45'), a90 = S.etapa(L, 'aut90');
    R.h2('Avaliações de 45 e 90 dias');
    R.kpis([['Gestor 45 dias — realizadas', `${g45.concluido}/${g45.esperadas}`, pct(g45.concluido, g45.esperadas)], ['Gestor 45 dias — pendentes', g45.faltantes, `${g45.pendente} ainda no prazo`], ['Gestor 90 dias — realizadas', `${g90.concluido}/${g90.esperadas}`, pct(g90.concluido, g90.esperadas)], ['Gestor 90 dias — pendentes', g90.faltantes, `${g90.pendente} ainda no prazo`], ['Autoavaliação 45 dias', `${a45.concluido}/${a45.esperadas}`, pct(a45.concluido, a45.esperadas)], ['Autoavaliação 90 dias', `${a90.concluido}/${a90.esperadas}`, pct(a90.concluido, a90.esperadas)]]);
    R.table(['Setor', 'Colab.', '45 d realizadas', '45 d pendentes', '90 d realizadas', '90 d pendentes'], [...by(L, p => p.setor || 'Não informado').entries()].map(([s, a]) => { const x = S.etapa(a, 'g45'), y = S.etapa(a, 'g90'); return [s, a.length, `${x.concluido}/${x.esperadas}`, x.faltantes, `${y.concluido}/${y.esperadas}`, y.faltantes]; }));
    R.h2('Decisões dos gestores');
    for (const k of ['g45', 'g90']) { R.para(k === 'g45' ? '45 dias' : '90 dias', 9, GRAY); const g = by(L.filter(p => p[k] && p[k].status === 'concluido'), p => p[k].decisao || 'Não registrada'); R.bars([...g.entries()].map(([l, a]) => ({ l, segs: [{ v: a.length, c: /Apto/.test(l) ? C.ok : /Desl/.test(l) ? C.bad : /Prorrog/.test(l) ? C.warn : C.gray }] })).sort((a, b) => b.segs[0].v - a.segs[0].v)); }
    R.h2('Critérios avaliados (distribuição dos conceitos)');
    for (const k of ['g45', 'g90']) R.table([k === 'g45' ? 'Critério — 45 dias' : 'Critério — 90 dias', 'Ótimo', 'Bom', 'Regular', 'Insuficiente', 'Ruim', 'n'], S.CRITERIOS.map((c, i) => { const d = S.concDist(L, k, i); return [`${i + 1}. ${c}`, d.r['ÓTIMO'], d.r['BOM'], d.r['REGULAR'], d.r['INSUFICIENTE'], d.r['RUIM'], d.n]; }), { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } } });
    R.h2('Pendências');
    const pend = []; for (const p of L) for (const k of ['g45', 'g90', 'aut45', 'aut90']) { const st = S.stKey(p.integ.etapas[k]); if (st === 'nao_realizado' || st === 'sem_registro' || st === 'pendente_vencido') pend.push([tc(p.nome), p.setor, tc(p.gestor || '-'), S.ETAPAS[k].nome, S.stLabel(p.integ.etapas[k])]); }
    R.table(['Colaborador', 'Setor', 'Gestor', 'Etapa', 'Situação'], pend);
    R.h2('Planos de ação registrados');
    const pl = []; for (const p of L) for (const k of ['g45', 'g90']) if (p[k] && p[k].planoClasse === 'registrado') pl.push([tc(p.nome), p.setor, k === 'g45' ? '45 d' : '90 d', p[k].planoAcao, p[k].decisao || '']);
    if (pl.length) R.table(['Colaborador', 'Setor', 'Etapa', 'Plano de ação', 'Decisão'], pl, { columnStyles: { 3: { cellWidth: 80 } } }); else R.para('Nenhum plano de ação registrado no recorte.', 9, GRAY);
    return { R, nome: nomeArq('Relatório de Avaliações') };
  },
  feedbacks() {
    const L = S.F().filter(p => p.integ);
    const R = new Rpt('Relatório de Feedbacks e Integração', escopo());
    const e = S.FB.map(k => S.etapa(L, k)), proc = S.etapasGrupo(L, S.ALL);
    R.h2('Indicadores'); R.kpis([...S.FB.map((k, i) => [`Feedback ${['1º', '3º', '7º'][i]} dia`, pct(e[i].concluido, e[i].esperadas, 0), `${e[i].concluido}/${e[i].esperadas} · ${e[i].faltantes} pend.`]), ['Cumprimento da integração', pct(proc.concluido, proc.esperadas, 0), '8 etapas']]);
    const grp = fn => [...by(L, fn).entries()].map(([s, a]) => { const g = S.etapasGrupo(a, S.FB); const x = S.FB.map(k => S.etapa(a, k)); return [s, a.length, ...x.map(y => `${y.concluido}/${y.esperadas}`), pct(g.concluido, g.esperadas, 0), g.faltantes]; });
    R.h2('Pendências por setor'); R.table(['Setor', 'Colab.', '1º dia', '3º dia', '7º dia', '% realizados', 'Pendências'], grp(p => p.setor || 'Não informado'));
    R.h2('Pendências por gestor'); R.table(['Gestor', 'Colab.', '1º dia', '3º dia', '7º dia', '% realizados', 'Pendências'], grp(p => tc(p.gestor || 'Não informado')));
    R.h2('Colaboradores com feedback pendente');
    R.table(['Colaborador', 'Setor', 'Admissão', '1º dia', '3º dia', '7º dia'], L.filter(p => S.FB.some(k => ['nao_realizado', 'sem_registro', 'pendente_vencido'].includes(S.stKey(p.integ.etapas[k])))).map(p => [tc(p.nome), p.setor, fmtD(p.admissao), ...S.FB.map(k => S.stLabel(p.integ.etapas[k]))]));
    return { R, nome: nomeArq('Relatório de Feedbacks') };
  },
  nps() {
    const L = S.F().filter(p => p.integ); const Rs = S.npsResps(L);
    const R = new Rpt('Relatório da Pesquisa de Integração', escopo());
    R.para('A pesquisa registra respostas por categorias, sem escala de 0 a 10; por isso não há cálculo de NPS numérico. Abaixo, a distribuição das respostas.', 8.8, GRAY);
    R.kpis([['Respostas registradas', fmtN(Rs.length)]]);
    S.NPS_TEMAS.forEach((t, qi) => { const d = S.npsDist(Rs, qi); R.need(14); R.para(`${qi + 1}. ${t} (n=${d.n})`, 9.5, NAVY); R.bars(d.items.map(x => ({ l: x.l, segs: [{ v: x.v, c: x.att ? C.bad : C.blue }], lab: `${x.v} · ${pct(x.v, d.n, 0)}` })), { max: d.n || 1, lw: 78 }); });
    return { R, nome: nomeArq('Relatório Pesquisa de Integração') };
  },
  setor() {
    const L = S.F(['setor']); const B = S.bench(); const A = S.setorAnalise(S.setorSel, L, B); const { e, i, g45, g90, fb, d } = A;
    const R = new Rpt('Relatório Individual por Setor', escopo('Setor: ' + S.setorSel));
    R.h2('Identificação do setor'); R.para(`${S.setorSel} — ${A.a.length} admissões acompanhadas no recorte. Gestor(es) registrado(s): ${uniq(A.a.map(p => tc(p.gestor))).join(', ') || 'não informado'}.`);
    R.h2('Indicadores de admissões, aprovações e reprovações');
    R.kpis([['Admissões acompanhadas', fmtN(A.a.length)], ['Aprovados', fmtN(e.apr)], ['Reprovados', fmtN(e.rep)], ['Em andamento', fmtN(e.and)], ['Taxa de aprovação', pct(e.apr, e.dec), B && B.taxaApr != null ? 'média geral ' + pct(B.taxaApr, 1) : ''], ['Taxa de reprovação', pct(e.rep, e.dec), B && B.taxaRep != null ? 'média geral ' + pct(B.taxaRep, 1) : ''], ['Desligamentos', fmtN(d.length)], ['Etapas de integração cumpridas', pct(A.proc.concluido, A.proc.esperadas, 0)]]);
    R.h2('Motivos de reprovação'); R.bars(S.motivosRows(A.a).map(r => ({ l: r.l, segs: [{ v: r.v, c: C.bad }], lab: r.lab })));
    R.h2('Motivos de desligamento'); R.bars(S.deslMotivos(A.a).map(r => ({ l: r.l, segs: [{ v: r.v, c: C.navy }], lab: r.lab })));
    R.h2('Situação das avaliações');
    R.table(['Etapa', 'Realizadas', 'Esperadas até hoje', 'Pendentes', 'Ainda no prazo', 'Não aplicáveis'], S.ALL.map(k => { const x = S.etapa(A.a, k); return [S.ETAPAS[k].nome, x.concluido, x.esperadas, x.faltantes, x.pendente, x.nao_aplicavel]; }), { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } });
    R.h2('Feedbacks realizados e pendentes'); R.para(`Feedbacks de 1º, 3º e 7º dia: ${fb.concluido} realizados de ${fb.esperadas} esperados (${pct(fb.concluido, fb.esperadas, 0)}); ${fb.faltantes} pendentes${B && B.fb != null ? `. Média geral da empresa: ${pct(B.fb, 1, 0)}` : ''}.`);
    R.h2('Pontos positivos'); A.positivos.length ? R.bullets(A.positivos) : R.para('Nenhum destaque identificado com os dados disponíveis.', 9, GRAY);
    R.h2('Pontos de atenção'); A.atencao.length ? R.bullets(A.atencao) : R.para('Nenhum ponto de atenção identificado.', 9, GRAY);
    R.h2('Recomendações de acompanhamento');
    const rec = [];
    if (g45.faltantes || g90.faltantes) rec.push('Regularizar as avaliações de 45/90 dias pendentes e registrar a decisão de efetivação.');
    if (fb.esperadas && fb.faltantes) rec.push('Garantir os feedbacks de 1º, 3º e 7º dia para os próximos admitidos, com registro no mesmo dia.');
    if (A.ff.fracos.length) rec.push(`Reforçar orientação/treinamento nos critérios: ${A.ff.fracos.map(x => x.c).join(', ')}.`);
    if (e.rep && e.taxaRep != null && B && e.taxaRep > (B.taxaRep || 0) + .05) rec.push('Analisar com a Gestão de Pessoas os casos de reprovação do setor e o processo de integração técnica.');
    if (!rec.length) rec.push('Manter o acompanhamento atual e a regularidade dos registros.');
    R.bullets(rec); R.para('Recomendações geradas automaticamente pelo sistema a partir dos dados; devem ser validadas pela Gestão de Pessoas.', 8, GRAY);
    R.h2('Colaboradores do setor');
    R.table(['Colaborador', 'Cargo', 'Admissão', 'Situação', 'Experiência', 'Etapas'], A.a.map(p => [tc(p.nome), tc(p.cargo), fmtD(p.admissao), p.situacao, p.exp ? p.resultado : '-', p.integ ? `${p.integ.concluidas}/${p.integ.esperadas}` : '-']));
    return { R, nome: nomeArq('Relatório Setor', S.setorSel) };
  },
  colaborador() {
    const p = S.base().find(x => x.id === S.fichaId); if (!p) throw new Error('Selecione um colaborador.');
    const R = new Rpt('Relatório Individual do Colaborador', `Colaborador: ${tc(p.nome)} · Setor: ${p.setor || '-'}`);
    R.h2('Identificação');
    R.table(['Campo', 'Informação'], [['Nome', tc(p.nome)], ['Matrícula', p.matricula || '-'], ['Cargo', tc(p.cargo)], ['Setor', p.setor], ['Gestor', tc(p.gestor || 'Não informado')], ['Admissão', fmtD(p.admissao)], ['Término 45 dias', fmtD(p.fim45)], ['Término 90 dias', fmtD(p.fim90)], ['Situação atual', p.situacao], ['Resultado da experiência', p.exp ? p.resultado + (p.exp.dataResultado ? ' em ' + fmtD(p.exp.dataResultado) : '') : 'Sem registro'], ...(p.exp && p.exp.motivo ? [['Motivo da reprovação', p.exp.motivo + (p.exp.fase ? ' (' + p.exp.fase + ')' : '')]] : []), ...(p.desligado ? [['Desligamento', `${fmtD(p.dataDesligamento)} — ${p.motivoDesligamentoOrig || p.motivoDesligamento || 'motivo não informado'}`]] : [])], { columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } } });
    if (p.integ) {
      R.h2('Histórico de acompanhamento');
      R.table(['Etapa', 'Situação', 'Data / registro'], S.ALL.map(k => { const x = p.integ.etapas[k]; return [S.ETAPAS[k].nome, S.stLabel(x), x.data ? fmtD(x.data) : (x.st === 'concluido' && x.orig) ? x.orig : x.nota || '']; }));
      R.h2('Feedbacks'); ['1º dia', '3º dia', '7º dia'].forEach((l, i) => { const f = (p.fbs || [])[i]; R.para(`Feedback ${l} — ${S.stLabel(p.integ.etapas[S.FB[i]])}`, 9.5, NAVY); if (f && f.texto) R.para(f.texto, 8.8); });
      R.h2('Avaliações do gestor');
      for (const k of ['g45', 'g90']) { const g = p[k]; R.para(k === 'g45' ? 'Avaliação de 45 dias' : 'Avaliação de 90 dias', 10, NAVY); if (!g || g.status !== 'concluido') { R.para('Sem registro.', 9, GRAY); continue; } R.table(['Critério', 'Conceito', 'Comentário'], S.CRITERIOS.map((c, i) => [`${i + 1}. ${c}`, tc(g.conceitos[i] || g.conceitosOrig[i] || '-'), (g.comentarios || [])[i] || ''])); R.para('Feedback do líder: ' + (g.feedbackLider || '-'), 8.8); R.para('Plano de ação: ' + (g.planoAcao || '-'), 8.8); R.para('Decisão: ' + (g.decisao || 'Não registrada'), 8.8); }
      const fortes = [], dev = [];
      for (const k of ['g45', 'g90']) if (p[k] && p[k].status === 'concluido') p[k].conceitos.forEach((c, i) => { if (c === 'ÓTIMO') fortes.push(`${S.CRITERIOS[i]} (${k === 'g45' ? '45 dias' : '90 dias'})`); if (c === 'REGULAR' || c === 'INSUFICIENTE' || c === 'RUIM') dev.push(`${S.CRITERIOS[i]} (${k === 'g45' ? '45 dias' : '90 dias'}: ${tc(c)})`); });
      R.h2('Pontos positivos'); fortes.length ? R.bullets(fortes) : R.para('Nenhum critério com conceito Ótimo.', 9, GRAY);
      R.h2('Pontos de desenvolvimento'); dev.length ? R.bullets(dev) : R.para('Nenhum critério com conceito Regular ou Insuficiente.', 9, GRAY);
      for (const k of ['aut45', 'aut90']) { const a = p[k]; if (a && a.status === 'concluido' && a.respostas) { R.h2('Autoavaliação — ' + (k === 'aut45' ? '45 dias' : '90 dias')); (S.ds.perguntas[k] || []).forEach((q, i) => { R.para(q, 8.8, GRAY); R.para(a.respostas[i] || '-', 9); }); } }
    }
    return { R, nome: nomeArq('Ficha', tc(p.nome)) };
  },
  insights() {
    const L = S.F(); const R = new Rpt('Insights de Gestão', escopo());
    R.para('Análises baseadas exclusivamente nos dados das planilhas. Não atribuem causas ou responsabilidades. As sugestões são recomendações geradas pelo sistema.', 8.8, GRAY);
    for (const x of S.insights(L)) { R.need(20); R.para(x.titulo, 10.5, NAVY); R.para(x.evid, 9); R.para('Sugestão do sistema: ' + x.sug, 8.6, GRAY); }
    return { R, nome: nomeArq('Insights de Gestão') };
  }
};
S.gerarRelatorio = async (modelo) => {
  const b = S.$('#printBtn'); const old = b.innerHTML; b.disabled = true; b.innerHTML = 'Gerando PDF…';
  try {
    if (!window.jspdf || !window.Chart) throw new Error('Bibliotecas de relatório não carregaram. Recarregue a página.');
    const { R, nome } = MODELOS[modelo]();
    const blob = R.finish();
    let ok = false;
    if (S.downloads) { try { await S.downloads.save({ filename: nome, data: blob }); ok = true; S.toast('Relatório gerado: ' + nome); } catch (e) { if (e && e.code === 'declined') { S.toast('Download cancelado.'); ok = true; } else console.warn(e); } }
    if (!ok) { // fallback: abre em nova aba quando o download não está disponível
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Abrir o PDF';
      S.modal(`<h3>Relatório pronto</h3><p class="small">O download direto não está disponível nesta janela.</p><p><a href="${url}" target="_blank" rel="noopener" class="btn primary">Abrir o PDF</a></p><button class="btn" data-close>Fechar</button>`);
    }
  } catch (e) { console.error(e); S.toast('Não foi possível gerar o relatório: ' + (e.message || e)); }
  finally { b.disabled = false; b.innerHTML = old; }
};
S.MODELOS = MODELOS; S.Rpt = Rpt;
})();
