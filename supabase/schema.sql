-- Portal de Gestão de Pessoas — estrutura do banco (Supabase / Postgres)
-- Aplicar uma vez no projeto (SQL Editor ou migração). Todas as tabelas têm
-- Row Level Security: o controle de acesso acontece no servidor, não na tela.

-- ---------- perfis de acesso ----------
create table if not exists public.perfis (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  email        text,
  nome         text,
  papel        text not null default 'pendente' check (papel in ('pendente','gestor','rh')),
  setores      text[] not null default '{}',
  ativo        boolean not null default true,
  atualizado_em timestamptz not null default now()
);

-- cria o perfil "pendente" quando alguém cria conta
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (user_id, email, nome)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)))
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users for each row execute function public.novo_usuario();

-- é da equipe de Gestão de Pessoas?
create or replace function public.is_rh() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where user_id = auth.uid() and papel = 'rh' and ativo);
$$;

-- ---------- dados ----------
-- base completa (somente Gestão de Pessoas)
create table if not exists public.base_rh (
  id int primary key default 1 check (id = 1),
  dados jsonb not null,
  fontes jsonb, resumo jsonb, por text,
  atualizado_em timestamptz not null default now()
);
-- recorte do setor de cada gestor, já sem campos confidenciais
create table if not exists public.recortes (
  user_id uuid primary key references public.perfis(user_id) on delete cascade,
  setores text[] not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);
-- informações não sensíveis (data da última atualização)
create table if not exists public.meta (
  id int primary key default 1 check (id = 1),
  info jsonb not null
);
create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  empresa text default 'Empresa',
  confid jsonb not null default '{}'::jsonb,
  aliases_setor jsonb, aliases_gestor jsonb
);
insert into public.config (id) values (1) on conflict do nothing;
create table if not exists public.importacoes (
  id bigserial primary key,
  t timestamptz not null default now(),
  por text, arquivos text[], pessoas int
);
-- registro de acessos
create table if not exists public.acessos (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  t timestamptz not null default now(),
  perfil text
);
create index if not exists acessos_t on public.acessos (t desc);

-- indicadores mensais de RH (turnover, desligamentos, promoções, quadro legal, vagas) — somente Gestão de Pessoas;
-- o recorte de cada gestor vai dentro de recortes.dados.indicadores
create table if not exists public.indicadores (
  id int primary key default 1 check (id = 1),
  dados jsonb not null, por text,
  atualizado_em timestamptz not null default now()
);

-- faltas: colaboradores com falta por setor/mês e dias de ausência por mês
create table if not exists public.faltas_setor (
  mes text not null check (mes ~ '^\d{4}-\d{2}$'), setor text not null,
  pessoas int not null default 0 check (pessoas >= 0), por text,
  atualizado_em timestamptz not null default now(), primary key (mes, setor)
);
create table if not exists public.faltas_mes (
  mes text primary key check (mes ~ '^\d{4}-\d{2}$'), dias_ausencia int check (dias_ausencia >= 0),
  obs text, por text, atualizado_em timestamptz not null default now()
);

-- ---------- Row Level Security ----------
alter table public.perfis enable row level security;
alter table public.base_rh enable row level security;
alter table public.recortes enable row level security;
alter table public.meta enable row level security;
alter table public.config enable row level security;
alter table public.importacoes enable row level security;
alter table public.acessos enable row level security;
alter table public.indicadores enable row level security;
alter table public.faltas_setor enable row level security;
alter table public.faltas_mes enable row level security;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (user_id = auth.uid() or public.is_rh());
drop policy if exists perfis_rh on public.perfis;
create policy perfis_rh on public.perfis for update to authenticated using (public.is_rh()) with check (public.is_rh());

drop policy if exists base_rh_rh on public.base_rh;
create policy base_rh_rh on public.base_rh for all to authenticated using (public.is_rh()) with check (public.is_rh());

drop policy if exists recortes_ler on public.recortes;
create policy recortes_ler on public.recortes for select to authenticated
  using (public.is_rh() or (user_id = auth.uid() and exists (select 1 from public.perfis p where p.user_id = auth.uid() and p.papel = 'gestor' and p.ativo)));
drop policy if exists recortes_rh on public.recortes;
create policy recortes_rh on public.recortes for all to authenticated using (public.is_rh()) with check (public.is_rh());

drop policy if exists meta_ler on public.meta;
create policy meta_ler on public.meta for select to authenticated using (true);
drop policy if exists meta_rh on public.meta;
create policy meta_rh on public.meta for all to authenticated using (public.is_rh()) with check (public.is_rh());

drop policy if exists config_rh on public.config;
create policy config_rh on public.config for all to authenticated using (public.is_rh()) with check (public.is_rh());

drop policy if exists importacoes_rh on public.importacoes;
create policy importacoes_rh on public.importacoes for all to authenticated using (public.is_rh()) with check (public.is_rh());

drop policy if exists indicadores_rh on public.indicadores;
create policy indicadores_rh on public.indicadores for all to authenticated using (public.is_rh()) with check (public.is_rh());
drop policy if exists faltas_setor_rh on public.faltas_setor;
create policy faltas_setor_rh on public.faltas_setor for all to authenticated using (public.is_rh()) with check (public.is_rh());
-- gestor lê só os próprios setores ("PREPARAÇÃO" vale para PREPARAÇÃO/URDIDEIRA e /RECOBRIDEIRA)
drop policy if exists faltas_setor_gestor on public.faltas_setor;
create policy faltas_setor_gestor on public.faltas_setor for select to authenticated using (
  exists (select 1 from public.perfis p where p.user_id = auth.uid() and p.papel = 'gestor' and p.ativo
          and (faltas_setor.setor = any (p.setores) or exists (select 1 from unnest(p.setores) g where g like faltas_setor.setor || '/%'))));
drop policy if exists faltas_mes_rh on public.faltas_mes;
create policy faltas_mes_rh on public.faltas_mes for all to authenticated using (public.is_rh()) with check (public.is_rh());
drop policy if exists acessos_inserir on public.acessos;
create policy acessos_inserir on public.acessos for insert to authenticated with check (user_id = auth.uid());
drop policy if exists acessos_rh on public.acessos;
create policy acessos_rh on public.acessos for select to authenticated using (public.is_rh());

-- nenhum acesso para visitantes não autenticados
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
-- funções internas fora da API pública
revoke execute on function public.novo_usuario() from public, anon, authenticated;
revoke execute on function public.is_rh() from public, anon;
grant execute on function public.is_rh() to authenticated;

-- ---------- primeiro acesso ----------
-- Depois de criar sua conta no portal, rode (trocando o e-mail) para virar Gestão de Pessoas:
-- update public.perfis set papel = 'rh' where email = 'seu.email@empresa.com.br';
