/* Camada de dados: Supabase (login + banco com Row Level Security) */
(function () {
'use strict';
const S = window.PGP;
const CFG = window.PGP_CONFIG || {};
let sb = null;
const ok = ({ data, error }) => { if (error) throw new Error(error.message || String(error)); return data; };

S.api = {
  configurado: () => !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && !/SEU-PROJETO|COLE_AQUI/.test(CFG.SUPABASE_URL + CFG.SUPABASE_ANON_KEY)),
  init() { sb = window.__SB_CLIENT || window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }); return sb; },
  // ---- autenticação ----
  async usuario() { const { data } = await sb.auth.getSession(); return data && data.session ? data.session.user : null; },
  entrar: (email, senha) => sb.auth.signInWithPassword({ email, password: senha }).then(r => { if (r.error) throw r.error; return r.data.user; }),
  criarConta: (email, senha, nome) => sb.auth.signUp({ email, password: senha, options: { data: { nome }, emailRedirectTo: location.origin + location.pathname } }).then(r => { if (r.error) throw r.error; return r.data; }),
  recuperar: email => sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }).then(r => { if (r.error) throw r.error; }),
  novaSenha: senha => sb.auth.updateUser({ password: senha }).then(r => { if (r.error) throw r.error; }),
  sair: () => sb.auth.signOut(),
  aoMudarSessao: fn => sb.auth.onAuthStateChange((ev, s) => fn(ev, s)),
  // ---- perfis ----
  meuPerfil: async uid => ok(await sb.from('perfis').select('*').eq('user_id', uid).maybeSingle()),
  listarPerfis: async () => ok(await sb.from('perfis').select('*').order('nome')),
  atualizarPerfil: async (uid, patch) => ok(await sb.from('perfis').update({ ...patch, atualizado_em: new Date().toISOString() }).eq('user_id', uid).select()),
  // ---- base ----
  lerBase: async () => { const r = ok(await sb.from('base_rh').select('dados, atualizado_em').eq('id', 1).maybeSingle()); return r ? r.dados : null; },
  gravarBase: async (ds, por) => ok(await sb.from('base_rh').upsert({ id: 1, dados: ds, fontes: ds.fontes, resumo: ds.resumo, por, atualizado_em: new Date().toISOString() })),
  lerMeta: async () => { const r = ok(await sb.from('meta').select('info').eq('id', 1).maybeSingle()); return r ? r.info : null; },
  gravarMeta: async info => ok(await sb.from('meta').upsert({ id: 1, info })),
  lerConfig: async () => { const r = ok(await sb.from('config').select('*').eq('id', 1).maybeSingle()); return r ? { empresa: r.empresa, confid: r.confid || {}, aliasesSetor: r.aliases_setor, aliasesGestor: r.aliases_gestor } : null; },
  gravarConfig: async c => ok(await sb.from('config').upsert({ id: 1, empresa: c.empresa, confid: c.confid || {}, aliases_setor: c.aliasesSetor || null, aliases_gestor: c.aliasesGestor || null })),
  lerIndicadores: async () => { const r = ok(await sb.from('indicadores').select('dados').eq('id', 1).maybeSingle()); return r ? r.dados : null; },
  gravarIndicadores: async (d, por) => ok(await sb.from('indicadores').upsert({ id: 1, dados: d, por, atualizado_em: new Date().toISOString() })),
  lerFaltas: async () => { const s = ok(await sb.from('faltas_setor').select('mes, setor, pessoas, por, atualizado_em')); let m = []; try { m = ok(await sb.from('faltas_mes').select('mes, dias_ausencia, obs, por, atualizado_em')); } catch (e) { m = []; } return { setor: s || [], mes: m || [] }; },
  gravarFaltasSetor: async rows => ok(await sb.from('faltas_setor').upsert(rows, { onConflict: 'mes,setor' })),
  gravarFaltasMes: async rows => ok(await sb.from('faltas_mes').upsert(rows, { onConflict: 'mes' })),
  // ---- recortes por gestor ----
  lerRecorte: async uid => { const r = ok(await sb.from('recortes').select('dados, setores').eq('user_id', uid).maybeSingle()); return r ? r.dados : null; },
  gravarRecorte: async (uid, setores, dados) => ok(await sb.from('recortes').upsert({ user_id: uid, setores, dados, atualizado_em: new Date().toISOString() })),
  apagarRecorte: async uid => ok(await sb.from('recortes').delete().eq('user_id', uid)),
  // ---- histórico e acessos ----
  registrarImportacao: async x => ok(await sb.from('importacoes').insert(x)),
  listarImportacoes: async () => ok(await sb.from('importacoes').select('*').order('t', { ascending: false }).limit(50)),
  registrarAcesso: async (uid, perfil) => { try { await sb.from('acessos').insert({ user_id: uid, perfil }); } catch (e) { } },
  listarAcessos: async () => ok(await sb.from('acessos').select('user_id, t, perfil').order('t', { ascending: false }).limit(500))
};

// downloads comuns do navegador (substitui o recurso de download do Claude)
S.downloads = {
  async save({ filename, data }) {
    const blob = data instanceof Blob ? data : new Blob([data]);
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    if (window.__onDownload) window.__onDownload(filename, blob.size);
    return { status: 'saved' };
  }
};
})();
