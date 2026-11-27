/* Inicialização, autenticação, navegação */
(function () {
'use strict';
const S = window.PGP;
const { esc, $, $$, fmtD } = S;
const IC = {
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  experiencia: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  avaliacoes: '<path d="M9 4h6l1 2h3v15H5V6h3z"/><path d="M9 13l2 2 4-4"/>',
  feedbacks: '<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>',
  nps: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  setores: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  colaborador: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4.5 4.5-6.5 8-6.5s6.5 2 8 6.5"/>',
  indicadores: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  faltas: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M10 13l4 4M14 13l-4 4"/>',
  insights: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  qualidade: '<path d="M12 3l8 4v5c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V7z"/><path d="M9 12l2 2 4-4"/>',
  importar: '<path d="M12 15V3m0 0L8 7m4-4 4 4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  acessos: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'
};
const NAV = [
  ['Acompanhamento', [['inicio', 'Visão geral'], ['experiencia', 'Período de experiência'], ['avaliacoes', 'Avaliações'], ['feedbacks', 'Feedbacks iniciais'], ['nps', 'Pesquisa de integração']]],
  ['Análises', [['setores', 'Análise por setor'], ['colaborador', 'Colaborador'], ['indicadores', 'Indicadores de RH'], ['faltas', 'Faltas injustificadas'], ['insights', 'Insights de gestão']]],
  ['Administração', [['qualidade', 'Qualidade dos dados'], ['importar', 'Importar planilhas'], ['acessos', 'Usuários e acessos']]]
];
const icon = k => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const permitido = k => { const p = S.pages[k]; if (!p) return false; if (p.rh && S.perfil !== 'rh') return false; if (!S.ds && k !== 'importar' && k !== 'faltas' && !(k === 'indicadores' && S.ind)) return false; return true; };
S.buildNav = () => {
  $('#nav').innerHTML = NAV.map(([g, items]) => { const its = items.filter(([k]) => permitido(k)); return its.length ? `<div class="grp">${esc(g)}</div>` + its.map(([k, l]) => `<a href="#${k}" data-r="${k}" title="${esc(l)}">${icon(k)}<span>${esc(l)}</span></a>`).join('') : ''; }).join('');
  const upd = (S.meta && S.meta.atualizadoEm) || (S.ds && S.ds.atualizadoEm);
  $('#sideFoot').innerHTML = `<div><b>${esc((S.me && S.me.name) || 'Usuário')}</b></div><div>${S.perfil === 'rh' ? 'Gestão de Pessoas — acesso completo' : 'Gestor — ' + esc(((S.ds && S.ds.setores) || []).join(', '))}</div><div style="margin-top:6px">Dados atualizados em<br><b>${upd ? new Date(upd).toLocaleString('pt-BR') : '—'}</b></div>`;
  const bd = $('#profileBadge'); bd.hidden = false; bd.textContent = S.perfil === 'rh' ? 'Gestão de Pessoas' : 'Gestor · ' + (((S.ds && S.ds.setores) || []).length > 1 ? (S.ds.setores.length + ' setores') : ((S.ds && S.ds.setores) || [''])[0]);
};
S.render = async () => {
  let r = (location.hash || '').replace('#', '') || 'inicio';
  if (!permitido(r)) r = S.ds ? 'inicio' : 'importar';
  S.route = r; const pg = S.pages[r];
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === r));
  $('#pageTitle').textContent = pg.title; $('#pageSub').textContent = pg.sub || '';
  document.title = pg.title + ' · Portal de Gestão de Pessoas';
  S.renderFiltros(pg.filtros);
  S.killCharts();
  const v = $('#view'); v.innerHTML = '';
  const pb = $('#printBtn'); pb.hidden = !pg.report; pb.onclick = () => S.gerarRelatorio(pg.report);
  try { await pg.render(v); }
  catch (e) { console.error(e); v.innerHTML = `<div class="card ins bad"><b>Não foi possível montar esta página.</b><p class="small">${esc(e.message || e)}</p></div>`; }
  $('#side').classList.remove('open');
};
function gate(titulo, html) {
  $('#filters').hidden = true; $('#printBtn').hidden = true; $('#nav').innerHTML = '';
  $('#pageTitle').textContent = 'Portal de Gestão de Pessoas'; $('#pageSub').textContent = '';
  $('#view').innerHTML = `<div class="gate"><h2>${esc(titulo)}</h2>${html}</div>`;
}
const authCard = (titulo, corpo) => gate(titulo, corpo);
function telaLogin(modo = 'entrar', msg = '') {
  $('#profileBadge').hidden = true; $('#sideFoot').innerHTML = '';
  const campos = {
    entrar: `<div class="f"><label for="lEmail">E-mail</label><input id="lEmail" class="inp" type="email" autocomplete="username" required></div><div class="f"><label for="lSenha">Senha</label><input id="lSenha" class="inp" type="password" autocomplete="current-password" required></div><button class="btn primary" type="submit">Entrar</button><div class="row small"><a href="#" data-m="criar">Criar conta</a><span class="muted">·</span><a href="#" data-m="recuperar">Esqueci minha senha</a></div>`,
    criar: `<div class="f"><label for="lNome">Nome completo</label><input id="lNome" class="inp" required autocomplete="name"></div><div class="f"><label for="lEmail">E-mail da empresa</label><input id="lEmail" class="inp" type="email" autocomplete="username" required></div><div class="f"><label for="lSenha">Senha (mínimo 8 caracteres)</label><input id="lSenha" class="inp" type="password" minlength="8" autocomplete="new-password" required></div><button class="btn primary" type="submit">Criar conta</button><p class="small muted" style="margin:0">A conta só verá dados depois de liberada pela Gestão de Pessoas.</p><div class="small"><a href="#" data-m="entrar">Já tenho conta</a></div>`,
    recuperar: `<div class="f"><label for="lEmail">E-mail</label><input id="lEmail" class="inp" type="email" autocomplete="username" required></div><button class="btn primary" type="submit">Enviar link de redefinição</button><div class="small"><a href="#" data-m="entrar">Voltar</a></div>`,
    nova: `<div class="f"><label for="lSenha">Nova senha (mínimo 8 caracteres)</label><input id="lSenha" class="inp" type="password" minlength="8" autocomplete="new-password" required></div><button class="btn primary" type="submit">Salvar nova senha</button>`
  };
  const tit = { entrar: 'Entrar no portal', criar: 'Criar conta', recuperar: 'Recuperar senha', nova: 'Definir nova senha' }[modo];
  authCard(tit, `<p class="small muted" style="margin:0">Portal de uso interno com informações confidenciais de colaboradores.</p>${msg ? `<div class="card ins warn" style="box-shadow:none;padding:10px 12px"><span class="small">${esc(msg)}</span></div>` : ''}<form id="lForm" class="stack-v" style="gap:12px">${campos[modo]}</form>`);
  $$('[data-m]').forEach(a => a.onclick = e => { e.preventDefault(); telaLogin(a.dataset.m); });
  $('#lForm').onsubmit = async e => {
    e.preventDefault(); const b = $('#lForm button[type=submit]'); b.disabled = true;
    const email = $('#lEmail') && $('#lEmail').value.trim(), senha = $('#lSenha') && $('#lSenha').value;
    try {
      if (modo === 'entrar') { await S.api.entrar(email, senha); return iniciar(); }
      if (modo === 'criar') { const r = await S.api.criarConta(email, senha, $('#lNome').value.trim()); if (r.session) return iniciar(); return telaLogin('entrar', 'Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.'); }
      if (modo === 'recuperar') { await S.api.recuperar(email); return telaLogin('entrar', 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.'); }
      if (modo === 'nova') { await S.api.novaSenha(senha); history.replaceState(null, '', location.pathname); return iniciar(); }
    } catch (err) {
      const m = String(err.message || err);
      const tr = /Invalid login/i.test(m) ? 'E-mail ou senha incorretos.' : /Email not confirmed/i.test(m) ? 'Confirme seu e-mail pelo link recebido antes de entrar.' : /already registered/i.test(m) ? 'Este e-mail já tem conta. Use "Entrar" ou "Esqueci minha senha".' : /Password should/i.test(m) ? 'A senha precisa ter pelo menos 8 caracteres.' : m;
      telaLogin(modo, tr);
    }
  };
}
async function logAcesso() { if (S.uid) S.api.registrarAcesso(S.uid, S.perfil); }
let iniciado = false;
async function iniciar() {
  $('#view').innerHTML = '<div class="loading"><div class="spinner"></div><p>Carregando dados…</p></div>';
  const u = await S.api.usuario();
  if (!u) return telaLogin();
  S.uid = u.id;
  let perfil = null;
  try { perfil = await S.withTimeout(S.api.meuPerfil(u.id), 15000); } catch (e) { return gate('Não foi possível carregar seu perfil', `<p>${esc(e.message)}</p><button class="btn" id="sair">Sair</button>`), ($('#sair').onclick = () => S.api.sair().then(() => telaLogin())); }
  S.me = { name: (perfil && perfil.nome) || u.email, email: u.email };
  const sairBtn = '<button class="btn sm" id="sair">Sair</button>';
  if (!perfil || !perfil.ativo || perfil.papel === 'pendente' || (perfil.papel === 'gestor' && !(perfil.setores || []).length)) {
    gate('Seu acesso ainda não foi liberado', `<p>Você entrou como <b>${esc(u.email)}</b>. O portal mostra a cada gestor apenas os dados do próprio setor, e a Gestão de Pessoas ainda não liberou o seu acesso.</p><p class="small">Avise a equipe de Gestão de Pessoas que você já criou sua conta.</p><div class="row">${sairBtn}</div>`);
    $('#sair').onclick = () => S.api.sair().then(() => telaLogin()); S.perfil = 'pendente'; logAcesso(); return;
  }
  S.perfil = perfil.papel === 'rh' ? 'rh' : 'gestor';
  try { S.meta = await S.withTimeout(S.api.lerMeta(), 15000); } catch (e) { S.meta = null; }
  try {
    if (S.perfil === 'rh') {
      S.cfg = (await S.withTimeout(S.api.lerConfig(), 15000)) || { empresa: 'Empresa', confid: {} };
      S.ds = await S.withTimeout(S.api.lerBase(), 30000); S.dsFull = S.ds;
      try { S.ind = await S.withTimeout(S.api.lerIndicadores(), 30000); } catch (e) { console.warn('indicadores', e); S.ind = null; }
      if (!S.ds && !S.ind) location.hash = 'importar';
    } else {
      S.ds = await S.withTimeout(S.api.lerRecorte(u.id), 30000);
      if (!S.ds) { gate('Seus dados ainda estão sendo preparados', `<p>Seu acesso de gestor foi liberado, mas o recorte do setor ainda não foi gerado. Peça à Gestão de Pessoas para salvar seu acesso novamente.</p><div class="row">${sairBtn}</div>`); $('#sair').onclick = () => S.api.sair().then(() => telaLogin()); return; }
      S.cfg = { empresa: S.ds.empresa }; S.ind = S.ds.indicadores || null;
      if (!S.meta) S.meta = { atualizadoEm: S.ds.atualizadoEm };
    }
  } catch (e) { console.error(e); gate('Não foi possível carregar os dados', `<p>${esc(e.message || e)}</p><p class="small">Verifique a conexão e abra o portal novamente.</p>`); return; }
  await S.carregarFaltas();
  S.buildNav();
  $('#sideFoot').insertAdjacentHTML('beforeend', '<div style="margin-top:10px"><button class="btn sm" id="sairSide" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)">Sair</button></div>');
  $('#sairSide').onclick = () => S.api.sair().then(() => { location.hash = ''; location.reload(); });
  if (!iniciado) { window.addEventListener('hashchange', S.render); iniciado = true; }
  await S.render();
  logAcesso();
}
async function boot() {
  S.chartDefaults(); S.loadFiltros();
  $('#menuBtn').onclick = () => $('#side').classList.toggle('open');
  if (!S.api.configurado()) { gate('Portal ainda não configurado', '<p>Preencha <code>js/config.js</code> com a URL e a chave pública (anon key) do projeto Supabase. Veja o README do repositório.</p>'); return; }
  if (!window.supabase && !window.__SB_CLIENT) { gate('Não foi possível carregar o portal', '<p>A biblioteca de conexão não carregou. Verifique a internet e recarregue a página.</p>'); return; }
  S.api.init();
  S.api.aoMudarSessao(ev => { if (ev === 'PASSWORD_RECOVERY') telaLogin('nova'); });
  if (/type=recovery/.test(location.hash)) return; // o evento acima mostra a tela de nova senha
  await iniciar();
}
boot();
})();
