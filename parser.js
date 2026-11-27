/* Portal de Gestão de Pessoas — leitura e tratamento das planilhas.
   Roda no navegador (importação) e no Node (validação). Recebe workbooks do SheetJS. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PGPParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VERSION = '1.0.0';
  const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  // ---------- utilidades ----------
  const strip = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const norm = s => (s == null ? '' : strip(s).toUpperCase().replace(/\s+/g, ' ').trim());
  const PARTICULAS = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'D']);
  const normNome = s => norm(s).replace(/[^A-Z ]/g, ' ').split(' ').filter(t => t && !PARTICULAS.has(t)).join(' ');
  const clean = v => (v == null ? null : String(v).replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim() || null);
  const pad = n => String(n).padStart(2, '0');
  function isoDate(d) {
    if (!(d instanceof Date) || isNaN(d)) return null;
    const t = new Date(d.getTime() + 12 * 3600e3); // corrige arredondamento de datas do Excel
    return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  }
  function parseDateText(s) {
    const m = String(s).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return d.getDate() === +m[1] ? isoDate(d) : null;
  }
  const addDays = (iso, n) => { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number); return isoDate(new Date(y, m - 1, d + n)); };
  function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return 2; const d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  const titleCase = s => s ? s.toLowerCase().replace(/(^|[\s/(-])([a-zà-ú])/g, (a, b, c) => b + c.toUpperCase()) : s;

  // ---------- grafias (setor / gestor) ----------
  // chave normalizada -> nome canônico. Pode ser ampliado pela Gestão de Pessoas (opts.aliases).
  const SETOR_ALIAS = {
    'PREPARACAO/RECOBRIDORA': 'PREPARAÇÃO/RECOBRIDEIRA',
    'PREPARACAO/RECOBRIDEIRA': 'PREPARAÇÃO/RECOBRIDEIRA',
    'ENG. PROCESSOS': 'ENGENHARIA DE PROCESSOS',
    'ENG PROCESSOS': 'ENGENHARIA DE PROCESSOS',
    'ENGENHARIA DE PROCESSOS': 'ENGENHARIA DE PROCESSOS',
    'PRODUTOS ACABADOS': 'ALMOXARIFADO PRODUTOS ACABADOS',
    'ALMOXARIFADO PRODUTOS ACABADOS': 'ALMOXARIFADO PRODUTOS ACABADOS',
    'ADM DA PRODUCAO': 'ADMINISTRAÇÃO DA PRODUÇÃO',
    'ADMINISTRACAO DA PRODUCAO': 'ADMINISTRAÇÃO DA PRODUÇÃO',
    'ADMINISTRACAO': 'ADMINISTRAÇÃO',
    'MATERIA PRIMA': 'ALMOXARIFADO MATÉRIA-PRIMA',
    'ALMOXARIFADO MATERIA PRIMA': 'ALMOXARIFADO MATÉRIA-PRIMA',
    'E.T.E': 'E.T.E.',
    'ETE': 'E.T.E.',
    'E.T.E.': 'E.T.E.',
    'ALMOX SEMIACABADO': 'ALMOXARIFADO SEMIACABADO',
    'MANUTENCAO': 'MANUTENÇÃO',
    'GESTAO DE PESSOAS': 'GESTÃO DE PESSOAS',
    'TECNOLOGIA DA INFORMACAO': 'TECNOLOGIA DA INFORMAÇÃO',
    'SERVICOS GERAIS - PRODUCAO': 'SERVIÇOS GERAIS - PRODUÇÃO'
  };
  const GESTOR_ALIAS = {}; // grafias de gestores ficam na configuração do banco (config.aliases_gestor)
  function makeCanon(base, extra) {
    const map = Object.assign({}, base);
    for (const [k, v] of Object.entries(extra || {})) map[norm(k)] = String(v).trim().toUpperCase();
    return raw => {
      const n = norm(raw);
      if (!n || n === 'NONE' || n === '*') return null;
      return map[n] || String(raw).replace(/\s+/g, ' ').trim().toUpperCase();
    };
  }

  // ---------- classificação de etapas ----------
  // Situações: concluido | nao_realizado | sem_registro | nao_aplicavel | pendente (prazo no futuro ou vencido)
  const ETAPAS = {
    nps: { nome: 'Pesquisa de integração (NPS)', dias: 15 },
    fb1: { nome: 'Feedback 1º dia', dias: 1 },
    fb3: { nome: 'Feedback 3º dia', dias: 3 },
    fb7: { nome: 'Feedback 7º dia', dias: 7 },
    aut45: { nome: 'Autoavaliação 45 dias', dias: 45 },
    g45: { nome: 'Avaliação do gestor 45 dias', dias: 45 },
    aut90: { nome: 'Autoavaliação 90 dias', dias: 90 },
    g90: { nome: 'Avaliação do gestor 90 dias', dias: 90 }
  };
  function classificar(v, ctx) {
    // ctx: {prazo, rescisao, hoje}
    if (v instanceof Date) return { st: 'concluido', data: isoDate(v) };
    const s = clean(v);
    if (s == null) {
      if (ctx.rescisao && ctx.prazo && ctx.rescisao < ctx.prazo) return { st: 'nao_aplicavel', calc: true, nota: 'Desligado antes do prazo desta etapa' };
      return { st: 'pendente', vencido: !!(ctx.prazo && ctx.prazo < ctx.hoje), calc: true };
    }
    const n = norm(s);
    if (n === '*') return { st: 'nao_aplicavel' };
    if (/^N\S* FOI FEITO/.test(n) || n === 'NAO REALIZADO') return { st: 'nao_realizado', orig: s };
    if (n.startsWith('NAO HOUVE REGISTRO')) return { st: 'sem_registro', orig: s };
    const dt = parseDateText(s);
    if (dt) return { st: 'concluido', data: dt };
    if (/P\S*R?F\S*ORMA/.test(n) || /PE?R?FORMACE|PERFORMANCE|PEFORMACE/.test(n)) return { st: 'concluido', orig: s, registro: 'performance' };
    if (/^\d{1,2}\/\d{2,}/.test(n)) return { st: 'concluido', orig: s, dataIlegivel: true };
    return { st: 'concluido', orig: s };
  }

  // conceitos da avaliação do gestor
  const CONCEITOS = ['INSUFICIENTE', 'REGULAR', 'BOM', 'ÓTIMO'];
  function conceito(v) {
    const n = norm(v);
    if (!n) return null;
    if (n === 'OTIMO') return 'ÓTIMO';
    if (n === 'BOM') return 'BOM';
    if (n === 'REGULAR') return 'REGULAR';
    if (n === 'INSUFICIENTE' || n === 'INSUFUCIENTE' || n === 'INSUFICENTE') return 'INSUFICIENTE';
    if (n === 'RUIM') return 'RUIM';
    return undefined; // não é conceito
  }
  function decisao(v) {
    const n = norm(v);
    if (!n) return null;
    if (n.includes('APTO') && n.includes('EFETIV')) return 'Apto para efetivação';
    if (n.includes('PRORROG')) return 'Necessita prorrogação';
    if (n.startsWith('DESLIGAMENTO')) return 'Desligamento';
    if (n === 'SIM') return 'SIM (não padronizado)';
    return undefined;
  }
  function planoClasse(v) {
    const s = clean(v);
    if (!s) return 'sem_registro';
    const n = norm(s);
    if (/NAO SE APLICA|NAO HA NECESSIDADE|NAO PRECISA|SEM NECESSIDADE|NAO NECESSITA|NAO HA|^NAO\.?$|NENHUM/.test(n)) return 'sem_necessidade';
    return 'registrado';
  }
  function motivoDeslCategoria(txt) {
    const n = norm(txt);
    if (!n || n === '*') return 'Não informado';
    if (n.includes('REPROVAD')) return 'Reprovado no período de experiência';
    if (n.includes('PEDI') || n.includes('DEMISS')) return 'Pedido de desligamento';
    if (n.includes('SUMIU') || n.includes('ABANDONO') || n.includes('SEM JUSTIFICATIVA')) return 'Abandono / ausência sem justificativa';
    return 'Outros';
  }
  const npsLabel = v => { const s = clean(v); if (!s) return null; let t = s.replace(/\s+/g, ' ').replace(/[.;]+$/, '').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

  // ---------- leitura genérica ----------
  function grid(wb, name) {
    const ws = wb.Sheets[name];
    if (!ws) return null;
    return (root_XLSX(wb)).utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
  }
  let XL = null;
  function root_XLSX() { return XL; }

  function identificar(wb) {
    const names = wb.SheetNames.map(norm);
    if (names.includes('PLAN1') && names.some(n => n.startsWith('GEST.45'))) return 'integracao';
    if (MESES.every(m => names.includes(norm(m))) && names.includes('DASHBOARD')) return 'experiencia';
    return null;
  }
  const sheetName = (wb, want) => wb.SheetNames.find(n => norm(n) === norm(want));

  // ---------- Período de experiência ----------
  function parseExperiencia(wb, arquivo, issues) {
    const dash = grid(wb, sheetName(wb, 'Dashboard')) || [];
    let ano = null;
    for (const r of dash.slice(0, 6)) { const i = r.findIndex(c => norm(c) === 'ANO DE REFERENCIA'); if (i >= 0 && typeof r[i + 1] === 'number') ano = r[i + 1]; }
    const rows = [];
    MESES.forEach((m, mi) => {
      const g = grid(wb, sheetName(wb, m));
      if (!g) return;
      let hdr = g.findIndex(r => r && norm(r[0]) === 'Nº' || (r && norm(r[0]) === 'NO' && norm(r[1]) === 'MATRICULA') || (r && norm(r[1]) === 'MATRICULA'));
      if (hdr < 0) { issues.push({ tipo: 'estrutura', fonte: arquivo, descricao: `Aba ${m}: cabeçalho não encontrado` }); return; }
      let mesInd = null;
      for (const r of g.slice(0, hdr)) { const i = r.findIndex(c => norm(c) === 'MES INDICADOR'); if (i >= 0 && r[i + 1] instanceof Date) mesInd = isoDate(r[i + 1]).slice(0, 7); }
      for (let i = hdr + 1; i < g.length; i++) {
        const r = g[i];
        if (!r || !clean(r[2])) continue;
        const adm = r[5] instanceof Date ? isoDate(r[5]) : parseDateText(r[5]);
        if (!adm) issues.push({ tipo: 'cadastro', fonte: arquivo, descricao: `Aba ${m}, linha ${i + 1}: data de admissão ausente ou inválida`, nome: clean(r[2]) });
        rows.push({
          fonte: arquivo, aba: m, linha: i + 1, anoArquivo: ano, mesIndicador: mesInd || (ano ? `${ano}-${pad(mi + 1)}` : null),
          matricula: clean(r[1]) ? String(r[1]).trim() : null, nome: clean(r[2]), cargo: clean(r[3]), setorOrig: clean(r[4]),
          admissao: adm, fim45: r[6] instanceof Date ? isoDate(r[6]) : addDays(adm, 44), fim90: r[7] instanceof Date ? isoDate(r[7]) : addDays(adm, 89),
          resultado: clean(r[9]), dataResultado: r[10] instanceof Date ? isoDate(r[10]) : parseDateText(r[10]),
          fase: clean(r[11]), motivo: clean(r[12]), obs: clean(r[13]), sexo: clean(r[14])
        });
      }
    });
    return { ano, rows };
  }

  // ---------- Acompanhamento das avaliações ----------
  function parseIntegracao(wb, arquivo, issues) {
    const out = { plan1: [], nps: [], aut45: [], aut90: [], g45: [], g90: [], fb: [], painel: null, perguntas: {} };
    const p1 = grid(wb, sheetName(wb, 'Plan1')) || [];
    for (let i = 4; i < p1.length; i++) {
      const r = p1[i];
      if (!r || !clean(r[1])) continue;
      out.plan1.push({
        linha: i + 1, ref: r[0], nome: clean(r[1]), admissao: r[2] instanceof Date ? isoDate(r[2]) : parseDateText(r[2]), cargo: clean(r[3]), setorOrig: clean(r[4]),
        raw: { nps: r[5], aut45: r[6], aut90: r[7], fb1: r[8], fb3: r[9], fb7: r[10], g45: r[11], g90: r[12] },
        rescisao: r[13] instanceof Date ? isoDate(r[13]) : parseDateText(r[13]), rescisaoRaw: clean(r[13]),
        motivo: clean(r[14]), obs: clean(r[15]), qtdPlanilha: typeof r[16] === 'number' ? r[16] : null, statusPlanilha: clean(r[17]), situacao: clean(r[18])
      });
    }
    // painel (totais da própria planilha, para conferência)
    const pn = grid(wb, sheetName(wb, 'Painel')) || [];
    for (let i = 0; i < pn.length - 1; i++) {
      const r = pn[i] || [];
      if (r.some(c => norm(c) === 'TOTAL DE COLABORADORES') && r.some(c => norm(c).startsWith('RECEBERAM TODAS'))) {
        const v = pn[i + 1] || []; const get = lbl => { const j = r.findIndex(c => norm(c).startsWith(lbl)); return j >= 0 ? v[j] : null; };
        out.painel = { total: get('TOTAL DE COLABORADORES'), todas: get('RECEBERAM TODAS'), nenhuma: get('NAO RECEBERAM'), parciais: get('AVALIACOES PARCIAIS'), desligados: get('DESLIGADOS') };
        break;
      }
    }
    const ident = (r, i) => ({ linha: i + 1, ref: r[0], nome: clean(r[1]), admissao: r[2] instanceof Date ? isoDate(r[2]) : parseDateText(r[2]), cargo: clean(r[4]), setorOrig: clean(r[5]), gestorOrig: clean(r[6]) });
    const isCont = r => r && !clean(r[0]) && !clean(r[1]) && r.slice(7, 18).some(c => clean(c));
    // NPS
    const gn = grid(wb, sheetName(wb, 'NPS')) || [];
    out.perguntas.nps = (gn[2] || []).slice(7, 19).map(q => clean(q) && clean(q).replace(/^\d+\)\s*/, ''));
    for (let i = 3; i < gn.length; i++) {
      const r = gn[i]; if (!r || !clean(r[1])) continue;
      const base = ident(r, i); const sr = norm(r[7]).startsWith('NAO HOUVE REGISTRO');
      base.status = sr ? 'sem_registro' : (r.slice(7, 19).some(c => clean(c)) ? 'concluido' : 'sem_registro_vazio');
      base.respostas = sr ? [] : r.slice(7, 19).map(npsLabel);
      out.nps.push(base);
    }
    // Autoavaliações
    for (const [key, nm] of [['aut45', 'AUT.45'], ['aut90', 'AUT.90']]) {
      const g = grid(wb, sheetName(wb, nm)) || [];
      out.perguntas[key] = (g[2] || []).slice(7, 12).map(q => clean(q) && clean(q).replace(/^\d+\)\s*/, ''));
      for (let i = 3; i < g.length; i++) {
        const r = g[i]; if (!r || !clean(r[1])) continue;
        const base = ident(r, i); const sr = norm(r[7]).startsWith('NAO HOUVE REGISTRO');
        base.status = sr ? 'sem_registro' : (r.slice(7, 12).some(c => clean(c)) ? 'concluido' : 'sem_registro_vazio');
        base.respostas = sr ? [] : r.slice(7, 12).map(clean);
        out[key].push(base);
      }
    }
    // Avaliações dos gestores
    for (const [key, nm] of [['g45', 'GEST.45'], ['g90', 'GEST.90']]) {
      const g = grid(wb, sheetName(wb, nm)) || [];
      out.perguntas[key] = (g[2] || []).slice(7, 18).map(q => clean(q) && clean(q).replace(/^\d+\)\s*/, ''));
      for (let i = 3; i < g.length; i++) {
        const r = g[i]; if (!r || !clean(r[1])) continue;
        const base = ident(r, i);
        const cont = isCont(g[i + 1]) ? g[i + 1] : null;
        if (norm(r[7]).startsWith('NAO HOUVE REGISTRO') || !r.slice(7, 18).some(c => clean(c))) { base.status = 'sem_registro'; out[key].push(base); continue; }
        base.status = 'concluido';
        base.conceitos = r.slice(7, 15).map(c => { const k = conceito(c); return k === undefined ? null : k; });
        base.conceitosOrig = r.slice(7, 15).map(clean);
        base.comentarios = cont ? cont.slice(7, 15).map(clean) : [];
        const dR = decisao(r[17]);
        if (dR === undefined && conceito(r[15]) !== undefined && conceito(r[16]) !== undefined) {
          // linha fora do padrão: colunas deslocadas (P e Q com conceitos, R com texto)
          base.estruturaDivergente = true;
          base.decisao = null; base.feedbackLider = clean(r[17]); base.planoAcao = null; base.extras = [clean(r[15]), clean(r[16])];
          issues.push({ tipo: 'estrutura', fonte: arquivo, descricao: `${nm}, linha ${i + 1}: colunas deslocadas — decisão do gestor não identificada`, nome: base.nome });
        } else {
          base.feedbackLider = clean(r[15]); base.planoAcao = clean(r[16]); base.decisaoOrig = clean(r[17]); base.decisao = dR === undefined ? (clean(r[17]) ? 'Não padronizada' : null) : dR;
          if (dR === undefined && clean(r[17])) issues.push({ tipo: 'estrutura', fonte: arquivo, descricao: `${nm}, linha ${i + 1}: decisão fora das opções padrão ("${clean(r[17]).slice(0, 60)}")`, nome: base.nome });
        }
        if (cont) base.comentariosExtra = cont.slice(15, 18).map(clean).filter(Boolean);
        base.planoClasse = base.estruturaDivergente ? 'sem_registro' : planoClasse(base.planoAcao);
        base.conceitosOrig.forEach((c, j) => { if (clean(c) && base.conceitos[j] === null) issues.push({ tipo: 'estrutura', fonte: arquivo, descricao: `${nm}, linha ${i + 1}: critério ${j + 1} com valor fora da escala ("${c}")`, nome: base.nome }); });
        out[key].push(base);
      }
    }
    // Feedbacks
    const gf = grid(wb, sheetName(wb, 'FEEDBACKS')) || [];
    for (let i = 1; i < gf.length; i++) {
      const r = gf[i]; if (!r || !clean(r[1])) continue;
      const base = ident(r, i);
      const nx = gf[i + 1];
      const cont = nx && !clean(nx[0]) && !clean(nx[1]) && nx.slice(7, 10).some(c => clean(c)) ? nx : null;
      base.etapas = [7, 8, 9].map((c, j) => ({ valor: r[c] instanceof Date ? isoDate(r[c]) : clean(r[c]), texto: cont ? clean(cont[c]) : null, isDate: r[c] instanceof Date }));
      out.fb.push(base);
    }
    return out;
  }

  // ---------- consolidação ----------
  function build(files, opts) {
    opts = opts || {};
    XL = opts.XLSX || (typeof XLSX !== 'undefined' ? XLSX : null);
    const hoje = opts.hoje || isoDate(new Date());
    const canonSetor = makeCanon(SETOR_ALIAS, opts.aliasesSetor);
    const canonGestor = makeCanon(GESTOR_ALIAS, opts.aliasesGestor);
    const issues = [];
    const fontes = [];
    let exp = []; let integ = null;
    for (const f of files) {
      const tipo = identificar(f.wb);
      if (tipo === 'experiencia') { const r = parseExperiencia(f.wb, f.nome, issues); exp = exp.concat(r.rows); fontes.push({ arquivo: f.nome, tipo, ano: r.ano, registros: r.rows.length, modificado: f.modificado || null }); }
      else if (tipo === 'integracao') { if (integ) issues.push({ tipo: 'arquivo', fonte: f.nome, descricao: 'Mais de uma planilha de avaliações enviada; usada apenas a primeira' }); else { integ = parseIntegracao(f.wb, f.nome, issues); fontes.push({ arquivo: f.nome, tipo, registros: integ.plan1.length, modificado: f.modificado || null }); } }
      else issues.push({ tipo: 'arquivo', fonte: f.nome, descricao: 'Arquivo não reconhecido como planilha de Experiência nem de Avaliações' });
    }

    // deduplicação da experiência (mesma pessoa em dois arquivos/abas)
    const pessoas = []; const porMat = new Map(); const porNomeAdm = new Map(); const porNomeAdmLoose = new Map();
    const kNA = (n, a) => norm(n).replace(/[^A-Z ]/g, '') + '|' + a;
    const kNAL = (n, a) => normNome(n) + '|' + a;
    for (const r of exp) {
      const mat = r.matricula ? r.matricula.replace(/^0+/, '') : null;
      const dup = (mat && porMat.get(mat)) || porNomeAdm.get(kNA(r.nome, r.admissao));
      if (dup) {
        issues.push({ tipo: 'duplicidade', fonte: r.fonte, descricao: `${r.nome} aparece em ${dup.exp.fonte} (${dup.exp.aba}) e em ${r.fonte} (${r.aba}); mantido o registro com resultado mais recente`, nome: r.nome });
        if (!dup.exp.resultado && r.resultado) dup.exp = r;
        continue;
      }
      const p = { id: mat ? 'M' + mat : 'E' + pessoas.length, matricula: r.matricula, nome: r.nome, cargo: r.cargo, setorOrig: r.setorOrig, setor: canonSetor(r.setorOrig), admissao: r.admissao, fim45: r.fim45, fim90: r.fim90, sexo: r.sexo, exp: r, integ: null };
      pessoas.push(p); if (mat) porMat.set(mat, p); porNomeAdm.set(kNA(r.nome, r.admissao), p); porNomeAdmLoose.set(kNAL(r.nome, r.admissao), p);
    }

    // vínculo com a planilha de avaliações (nome normalizado + admissão)
    const vinc = { exato: 0, grafia: 0, parcial: 0, semVinculo: 0 };
    const porRef = new Map();
    if (integ) {
      for (const q of integ.plan1) {
        let p = porNomeAdm.get(kNA(q.nome, q.admissao)); let tipo = 'exato';
        if (!p) { p = porNomeAdmLoose.get(kNAL(q.nome, q.admissao)); tipo = 'grafia'; }
        if (!p) {
          const tq = new Set(normNome(q.nome).split(' '));
          const cand = pessoas.filter(x => x.admissao === q.admissao && !x.integ).map(x => { const tx = normNome(x.nome).split(' '); const inter = tx.filter(t => tq.has(t)).length; return { x, inter, sub: inter >= 3 && (inter === tx.length || inter === tq.size) }; });
          const sq = canonSetor(q.setorOrig);
          const tqa = normNome(q.nome).split(' ');
          const best = cand.filter(c => c.sub);
          // grafia aproximada: mesma admissão e setor, mesmo nº de palavras, cada palavra com no máximo 1 letra diferente
          const graf = cand.filter(c => { const tx = normNome(c.x.nome).split(' '); if (c.x.setor !== sq || tx.length !== tqa.length) return false; let d = 0; for (let j = 0; j < tx.length; j++) { const e = lev(tx[j], tqa[j]); if (e > 1) return false; d += e; } return d <= 2; });
          // nome abreviado: um nome é o início do outro (mín. 2 palavras), mesma admissão e setor
          const pref = cand.filter(c => { const tx = normNome(c.x.nome).split(' '); const [a, b] = tx.length < tqa.length ? [tx, tqa] : [tqa, tx]; return c.x.setor === sq && a.length >= 2 && a.every((t, j) => t === b[j]); });
          if (best.length === 1) { p = best[0].x; tipo = 'parcial'; }
          else if (graf.length === 1) { p = graf[0].x; tipo = 'grafia'; }
          else if (pref.length === 1) { p = pref[0].x; tipo = 'parcial'; }
          else {
            const poss = cand.filter(c => c.inter >= 2).map(c => c.x.nome);
            const outraAdm = pessoas.filter(x => normNome(x.nome) === normNome(q.nome) && x.admissao !== q.admissao);
            const aprendiz = /APRENDIZ|ESTAGI/.test(norm(q.cargo));
            issues.push({ tipo: aprendiz ? 'vinculo_esperado' : 'vinculo', fonte: 'Avaliações', descricao: `${q.nome} (admissão ${q.admissao || '?'}, ${q.cargo || 'cargo não informado'}) sem correspondência segura na planilha de Experiência${aprendiz ? ' — aprendiz/estagiário, normalmente fora do controle de experiência' : ''}${poss.length ? ' — possível: ' + poss.join(', ') : ''}${outraAdm.length ? ' — mesmo nome com outra admissão: ' + outraAdm.map(x => x.admissao).join(', ') + ' (mantidos separados)' : ''}`, nome: q.nome });
          }
        }
        if (p && p.integ) { issues.push({ tipo: 'duplicidade', fonte: 'Avaliações', descricao: `${q.nome}: mais de um registro na Plan1 para a mesma pessoa`, nome: q.nome }); p = null; }
        if (!p) {
          vinc.semVinculo++;
          p = { id: 'I' + q.ref + '-' + normNome(q.nome).replace(/ /g, '').slice(0, 12), matricula: null, nome: q.nome, cargo: q.cargo, setorOrig: q.setorOrig, setor: canonSetor(q.setorOrig), admissao: q.admissao, fim45: addDays(q.admissao, 44), fim90: addDays(q.admissao, 89), sexo: null, exp: null, integ: null };
          pessoas.push(p);
        } else {
          vinc[tipo]++;
          if (tipo !== 'exato') issues.push({ tipo: 'vinculo', fonte: 'Avaliações', descricao: `Vínculo por ${tipo === 'grafia' ? 'grafia aproximada' : 'nome parcial'}: "${q.nome}" (Avaliações) = "${p.nome}" (Experiência) — conferir cadastro`, nome: p.nome });
          const s2 = canonSetor(q.setorOrig);
          if (s2 && p.setor && s2 !== p.setor) issues.push({ tipo: 'divergencia', fonte: 'Avaliações', descricao: `${p.nome}: setor "${p.setorOrig}" na Experiência e "${q.setorOrig}" nas Avaliações (usado o da Experiência)`, nome: p.nome });
        }
        p.vinculo = p.exp ? tipo : 'so_avaliacoes';
        const resc = q.rescisao;
        const etapas = {};
        for (const k of Object.keys(ETAPAS)) {
          const c = classificar(q.raw[k], { prazo: addDays(q.admissao, ETAPAS[k].dias), rescisao: resc, hoje });
          if (c.dataIlegivel) issues.push({ tipo: 'cadastro', fonte: 'Avaliações', descricao: `${q.nome}: data ilegível em ${ETAPAS[k].nome} ("${c.orig}")`, nome: q.nome });
          etapas[k] = c;
        }
        p.integ = { ref: q.ref, linha: q.linha, cargo: q.cargo, setorOrig: q.setorOrig, etapas, rescisao: resc, rescisaoRaw: q.rescisaoRaw, motivoDesl: q.motivo && q.motivo !== '*' ? q.motivo : null, obsDesl: q.obs && q.obs !== '*' ? q.obs : null, situacao: q.situacao, statusPlanilha: q.statusPlanilha, qtdPlanilha: q.qtdPlanilha };
        porRef.set(String(q.ref) + '|' + normNome(q.nome), p);
        porRef.set('NA|' + kNAL(q.nome, q.admissao), p);
      }
      // abas detalhadas -> pessoa
      const achar = (r, aba) => {
        const p = porRef.get(String(r.ref) + '|' + normNome(r.nome)) || porRef.get('NA|' + kNAL(r.nome, r.admissao));
        if (!p) issues.push({ tipo: 'vinculo', fonte: 'Avaliações', descricao: `Aba ${aba}, linha ${r.linha}: ${r.nome} não encontrado na Plan1`, nome: r.nome });
        return p;
      };
      const setGestor = (p, g) => { const c = canonGestor(g); if (c && !p.gestor) p.gestor = c; };
      for (const r of integ.nps) { const p = achar(r, 'NPS'); if (p) { p.nps = { status: r.status, respostas: r.respostas }; setGestor(p, r.gestorOrig); } }
      for (const k of ['aut45', 'aut90']) for (const r of integ[k]) { const p = achar(r, k.toUpperCase()); if (p) { p[k] = { status: r.status, respostas: r.respostas }; setGestor(p, r.gestorOrig); } }
      for (const k of ['g45', 'g90']) for (const r of integ[k]) {
        const p = achar(r, k === 'g45' ? 'GEST.45' : 'GEST.90'); if (!p) continue;
        const { linha, ref, nome, admissao, cargo, setorOrig, gestorOrig, ...rest } = r;
        rest.gestor = canonGestor(gestorOrig); p[k] = rest; setGestor(p, gestorOrig);
        const ps = p.integ.etapas[k].st;
        if (r.status === 'concluido' && ps !== 'concluido') issues.push({ tipo: 'divergencia', fonte: 'Avaliações', descricao: `${p.nome}: ${ETAPAS[k].nome} registrada na aba, mas marcada como "${ps.replace('_', ' ')}" na Plan1`, nome: p.nome });
        if (r.status !== 'concluido' && ps === 'concluido') issues.push({ tipo: 'divergencia', fonte: 'Avaliações', descricao: `${p.nome}: ${ETAPAS[k].nome} marcada como realizada na Plan1, mas sem conteúdo na aba`, nome: p.nome });
      }
      for (const r of integ.fb) {
        const p = achar(r, 'FEEDBACKS'); if (!p) continue; setGestor(p, r.gestorOrig);
        p.fbs = r.etapas.map((e, j) => ({ ...e, ...(e.isDate ? { st: 'concluido', data: e.valor } : classificar(e.valor, { prazo: addDays(r.admissao, [1, 3, 7][j]), rescisao: p.integ.rescisao, hoje })) }));
      }
    }

    // derivados por pessoa
    for (const p of pessoas) {
      const e = p.exp;
      let res = e ? e.resultado : null;
      if (e) {
        const n = norm(res);
        if (n === 'APROVADO') res = 'Aprovado'; else if (n === 'REPROVADO') res = 'Reprovado'; else if (n === 'EM ANDAMENTO') res = 'Em andamento';
        else if (!n) res = p.fim90 && p.fim90 < hoje ? 'Sem resultado' : 'Em andamento';
        else { issues.push({ tipo: 'cadastro', fonte: e.fonte, descricao: `${p.nome}: resultado não padronizado ("${res}")`, nome: p.nome }); }
        if (res === 'Em andamento' && p.fim90 && p.fim90 < hoje) issues.push({ tipo: 'prazo', fonte: e.fonte, descricao: `${p.nome}: prazo de 90 dias encerrado em ${p.fim90} sem resultado registrado`, nome: p.nome });
      }
      p.resultado = res; // null => sem registro na planilha de experiência
      const deslInteg = p.integ && norm(p.integ.situacao) === 'DESLIGADO';
      p.desligado = res === 'Reprovado' || !!deslInteg;
      p.dataDesligamento = (p.integ && p.integ.rescisao) || (res === 'Reprovado' ? (e.dataResultado || null) : null);
      p.motivoDesligamento = res === 'Reprovado' && e.motivo ? e.motivo : (deslInteg ? motivoDeslCategoria(p.integ.motivoDesl) : null);
      p.motivoDesligamentoOrig = (p.integ && p.integ.motivoDesl) || (e && e.motivo) || null;
      p.situacao = p.desligado ? 'Desligado' : res === 'Aprovado' ? 'Efetivado' : res === 'Em andamento' ? 'Em experiência' : res === 'Sem resultado' ? 'Sem resultado registrado' : (p.integ ? 'Ativo (sem registro de experiência)' : 'Sem registro');
      if (e && deslInteg && res === 'Aprovado') issues.push({ tipo: 'divergencia', fonte: 'Ambas', descricao: `${p.nome}: aprovado na Experiência e desligado nas Avaliações (rescisão ${p.integ.rescisao || 'sem data'})`, nome: p.nome });
      if (p.integ) {
        const st = Object.values(p.integ.etapas).map(x => x.st);
        const done = st.filter(s => s === 'concluido').length;
        const esperadas = st.filter(s => s !== 'nao_aplicavel').length;
        const faltando = st.filter(s => s === 'nao_realizado' || s === 'sem_registro' || (s === 'pendente')).length;
        p.integ.concluidas = done; p.integ.esperadas = esperadas;
        p.integ.status = faltando === 0 ? 'completa' : done === 0 ? 'nenhuma' : 'parcial';
      }
      p.mesAdmissao = p.admissao ? p.admissao.slice(0, 7) : null;
      p.mesIndicador = e ? e.mesIndicador : null;
    }
    pessoas.sort((a, b) => (a.admissao || '').localeCompare(b.admissao || '') || a.nome.localeCompare(b.nome));

    const resumo = {
      pessoas: pessoas.length,
      experiencia: pessoas.filter(p => p.exp).length,
      avaliacoes: pessoas.filter(p => p.integ).length,
      vinculadas: pessoas.filter(p => p.exp && p.integ).length,
      vinculo: vinc,
      painelPlanilha: integ ? integ.painel : null
    };
    const admExp = pessoas.filter(p => p.exp && p.admissao).map(p => p.admissao).sort();
    const admInt = pessoas.filter(p => p.integ && p.admissao).map(p => p.admissao).sort();
    const cobertura = { experiencia: admExp.length ? [admExp[0], admExp[admExp.length - 1]] : null, avaliacoes: admInt.length ? [admInt[0], admInt[admInt.length - 1]] : null };
    for (const p of pessoas) { if (p.exp) { const { fonte, aba, linha, resultado, dataResultado, fase, motivo, obs, mesIndicador } = p.exp; p.exp = { fonte, aba, linha, resultadoOrig: resultado, dataResultado, fase, motivo, obs, mesIndicador }; } }
    return { versao: VERSION, geradoEm: new Date().toISOString(), referencia: hoje, fontes, cobertura, resumo, perguntas: integ ? integ.perguntas : {}, pessoas, issues };
  }

  // ---------- recorte por setor (para gestores) ----------
  // Remove campos confidenciais conforme a configuração da Gestão de Pessoas.
  function recorte(ds, setores, cfg) {
    cfg = Object.assign({ observacoes: false, sexo: false, autoavaliacao: false, npsIndividual: false, comentariosDesligamento: false }, cfg || {});
    const set = new Set(setores);
    const pessoas = ds.pessoas.filter(p => set.has(p.setor)).map(p => {
      const q = JSON.parse(JSON.stringify(p));
      if (!cfg.sexo) delete q.sexo;
      if (!cfg.observacoes && q.exp) delete q.exp.obs;
      if (!cfg.comentariosDesligamento && q.integ) { delete q.integ.obsDesl; }
      if (!cfg.autoavaliacao) { if (q.aut45) q.aut45 = { status: q.aut45.status }; if (q.aut90) q.aut90 = { status: q.aut90.status }; }
      if (!cfg.npsIndividual && q.nps) q.nps = { status: q.nps.status };
      if (q.exp) { delete q.exp.fonte; delete q.exp.linha; }
      return q;
    });
    // distribuição agregada do NPS do setor (sem identificação), quando houver pelo menos 3 respostas
    const npsResp = ds.pessoas.filter(p => set.has(p.setor) && p.nps && p.nps.status === 'concluido').map(p => p.nps.respostas);
    const npsAgregado = npsResp.length >= 3 ? npsResp.map(r => r.slice()).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) : null;
    return { versao: ds.versao, geradoEm: ds.geradoEm, referencia: ds.referencia, cobertura: ds.cobertura, perguntas: ds.perguntas, setores: [...set], config: cfg, pessoas, npsAgregado, npsAgregadoN: npsResp.length, issues: [] };
  }

  return { VERSION, canonSetor: extra => makeCanon(SETOR_ALIAS, extra), build, recorte, identificar, ETAPAS, CONCEITOS, norm, normNome, isoDate, addDays, titleCase, motivoDeslCategoria, setXLSX: x => { XL = x; } };
});
