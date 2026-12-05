-- ===== VICTORIA360 · PARTE 34: FISCALIZACAO CENTRAL, PERFIL DO FISCAL, ATRIBUICOES =====
create extension if not exists pgcrypto with schema extensions;

-- perfil novo
do $$
declare v_dt text; v_udt text; c record;
begin
  select data_type, udt_name into v_dt, v_udt from information_schema.columns
   where table_schema='public' and table_name='perfis' and column_name='perfil';
  if v_dt = 'USER-DEFINED' then
    execute format('alter type public.%I add value if not exists %L', v_udt, 'fiscalizacao');
  else
    for c in select conname from pg_constraint where conrelid='public.perfis'::regclass and contype='c' and pg_get_constraintdef(oid) ilike '%perfil%'
    loop execute format('alter table public.perfis drop constraint %I', c.conname); end loop;
    alter table public.perfis add constraint perfis_perfil_check
      check (perfil in ('admin','regulador','operador','transportadora','fiscal','fiscalizacao','instalacao','policia','antt','motorista'));
  end if;
end $$;

-- policia passa a fiscal
update public.perfis set perfil = 'fiscal' where perfil = 'policia';

-- colunas do perfil do fiscal
alter table public.fiscais
  add column if not exists nip text,
  add column if not exists telefone text,
  add column if not exists patente text,
  add column if not exists unidade text,
  add column if not exists perfil_completo boolean not null default false;
create unique index if not exists fiscais_nip_uni on public.fiscais (upper(nip)) where nip is not null;

-- atribuicoes posto / agente / turno
create table if not exists public.posto_agentes (
  id bigint generated always as identity primary key,
  posto_codigo text not null references public.postos(codigo),
  fiscal_id text not null references public.fiscais(id) on delete cascade,
  turno text not null,
  de_servico boolean not null default false,
  atribuido_por uuid,
  criado_em timestamptz not null default now(),
  unique (posto_codigo, fiscal_id, turno)
);
alter table public.posto_agentes enable row level security;
revoke all on public.posto_agentes from anon, authenticated;
grant select on public.posto_agentes to authenticated;
drop policy if exists posto_agentes_ler on public.posto_agentes;
create policy posto_agentes_ler on public.posto_agentes for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','fiscalizacao')
         or fiscal_id in (select id from public.fiscais where user_id = auth.uid()));

-- leitura de fiscais e postos para a central
drop policy if exists fiscais_ler on public.fiscais;
create policy fiscais_ler on public.fiscais for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','fiscalizacao') or user_id = auth.uid());

create or replace function public._so_central() returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is distinct from 'fiscalizacao' then raise exception 'Sem permissao: apenas a Fiscalizacao central'; end if;
end $$;
revoke all on function public._so_central() from public, anon, authenticated;

-- a central cria o fiscal com conta de acesso
create or replace function public.central_criar_fiscal(
  p_nome text, p_instituicao text, p_email text, p_senha text, p_posto text default '', p_turno text default ''
) returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_uid uuid := gen_random_uuid(); v_id text;
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_posto text := nullif(btrim(coalesce(p_posto,'')),'');
begin
  perform public._so_central();
  if btrim(coalesce(p_nome,'')) = '' then raise exception 'Nome obrigatorio'; end if;
  if btrim(coalesce(p_instituicao,'')) = '' then raise exception 'Instituicao obrigatoria'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email invalido'; end if;
  if length(coalesce(p_senha,'')) < 10 then raise exception 'A palavra-passe deve ter pelo menos 10 caracteres'; end if;
  if v_posto is not null and not exists (select 1 from public.postos where codigo = v_posto) then raise exception 'Posto inexistente'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'Ja existe um utilizador com este email'; end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
    crypt(p_senha, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid, v_uid::text, jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  insert into public.perfis (user_id, nome, perfil, entidade) values (v_uid, btrim(p_nome), 'fiscal', btrim(p_instituicao));

  v_id := 'FS-' || lpad(nextval('public.fiscais_seq')::text, 2, '0');
  insert into public.fiscais (id, nome, instituicao, posto_codigo, turno, user_id, perfil_completo)
  values (v_id, btrim(p_nome), btrim(p_instituicao), v_posto, nullif(btrim(coalesce(p_turno,'')),''), v_uid, false);
  if v_posto is not null then
    insert into public.posto_agentes (posto_codigo, fiscal_id, turno, atribuido_por)
    values (v_posto, v_id, coalesce(nullif(btrim(coalesce(p_turno,'')),''), 'geral'), auth.uid());
  end if;
  perform public._auditar('Fiscal criado pela central', v_id || ' · ' || v_email);
  return v_id;
end $$;

-- suspender / reativar
create or replace function public.central_estado_fiscal(p_id text, p_ativo boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_central();
  update public.fiscais set estado = case when p_ativo then 'ativo' else 'suspenso' end where id = p_id;
  if not found then raise exception 'Fiscal inexistente'; end if;
  perform public._auditar(case when p_ativo then 'Fiscal reativado' else 'Fiscal suspenso' end, p_id);
end $$;

-- atribuir agente a posto e turno
create or replace function public.central_atribuir(p_posto text, p_fiscal text, p_turno text, p_servico boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare v_t text := coalesce(nullif(btrim(coalesce(p_turno,'')),''), 'geral');
begin
  perform public._so_central();
  if not exists (select 1 from public.postos where codigo = p_posto) then raise exception 'Posto inexistente'; end if;
  if not exists (select 1 from public.fiscais where id = p_fiscal and estado = 'ativo') then raise exception 'Fiscal inexistente ou suspenso'; end if;
  if p_servico then update public.posto_agentes set de_servico = false where posto_codigo = p_posto and turno = v_t; end if;
  insert into public.posto_agentes (posto_codigo, fiscal_id, turno, de_servico, atribuido_por)
  values (p_posto, p_fiscal, v_t, p_servico, auth.uid())
  on conflict (posto_codigo, fiscal_id, turno) do update set de_servico = excluded.de_servico;
  update public.fiscais set posto_codigo = p_posto, turno = v_t where id = p_fiscal;
  perform public._auditar('Agente atribuido ao posto', p_fiscal || ' · ' || p_posto || ' · ' || v_t);
end $$;

create or replace function public.central_remover_atribuicao(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_central();
  delete from public.posto_agentes where id = p_id;
  perform public._auditar('Atribuicao removida', p_id::text);
end $$;

-- so a central altera o NIP
create or replace function public.central_definir_nip(p_id text, p_nip text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_central();
  if btrim(coalesce(p_nip,'')) = '' then raise exception 'NIP obrigatorio'; end if;
  update public.fiscais set nip = upper(btrim(p_nip)) where id = p_id;
  if not found then raise exception 'Fiscal inexistente'; end if;
  perform public._auditar('NIP alterado pela central', p_id);
end $$;

-- o fiscal completa o proprio perfil (sem alterar o NIP depois de definido)
create or replace function public.fiscal_completar_perfil(
  p_nip text, p_funcional text, p_telefone text, p_patente text, p_unidade text
) returns void
language plpgsql security definer set search_path = public as $$
declare f public.fiscais%rowtype;
begin
  if public.meu_perfil() is distinct from 'fiscal' then raise exception 'Apenas o fiscal'; end if;
  select * into f from public.fiscais where user_id = auth.uid();
  if not found then raise exception 'Esta conta nao tem ficha de fiscal'; end if;
  if btrim(coalesce(p_funcional,'')) = '' or btrim(coalesce(p_telefone,'')) = '' or btrim(coalesce(p_patente,'')) = '' or btrim(coalesce(p_unidade,'')) = '' then
    raise exception 'Preencha o numero funcional, o telefone, a patente e a unidade';
  end if;
  if f.nip is null then
    if btrim(coalesce(p_nip,'')) = '' then raise exception 'NIP obrigatorio'; end if;
    if exists (select 1 from public.fiscais where upper(nip) = upper(btrim(p_nip)) and id <> f.id) then raise exception 'Este NIP ja esta registado'; end if;
  end if;
  update public.fiscais
     set nip = coalesce(f.nip, upper(btrim(p_nip))), funcional = btrim(p_funcional), telefone = btrim(p_telefone),
         patente = btrim(p_patente), unidade = btrim(p_unidade), perfil_completo = true
   where id = f.id;
  perform public._auditar('Fiscal completou o perfil', f.id);
end $$;

create or replace function public.meu_perfil_fiscal() returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(f) - 'user_id' from public.fiscais f where f.user_id = auth.uid() limit 1
$$;

-- bloqueio no servidor: fiscal com perfil incompleto nao fiscaliza
create or replace function public._exige_perfil_completo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() = 'fiscal'
     and not exists (select 1 from public.fiscais where user_id = auth.uid() and perfil_completo and estado = 'ativo') then
    raise exception 'Complete o seu perfil antes de fiscalizar (ou a ficha esta suspensa).';
  end if;
  return new;
end $$;
revoke all on function public._exige_perfil_completo() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['fiscalizacoes','pesagens','selos_leituras','inspecoes'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_perfil', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public._exige_perfil_completo()', t || '_perfil', t);
  end loop;
end $$;

-- monitorizacao da central
create or replace function public.central_monitor() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() not in ('fiscalizacao','regulador','admin') then raise exception 'Sem permissao'; end if;
  return jsonb_build_object(
    'retidas', (select count(*) from public.operacoes where estado = 'retida'),
    'a_controlo', (select count(*) from public.operacoes where estado = 'em_fiscalizacao'),
    'alertas', (select count(*) from public.alertas where estado in ('nova','em_analise','encaminhada')),
    'hoje', (select count(*) from public.fiscalizacoes where criado_em > date_trunc('day', now())),
    'incompletos', (select count(*) from public.fiscais where not perfil_completo),
    'postos', coalesce((select jsonb_agg(jsonb_build_object('codigo', p.codigo, 'nome', p.nome, 'estado', p.estado,
        'hoje', (select count(*) from public.fiscalizacoes f where f.posto_codigo = p.codigo and f.criado_em > date_trunc('day', now())),
        'agentes', (select count(*) from public.posto_agentes a where a.posto_codigo = p.codigo)) order by p.codigo) from public.postos p), '[]'::jsonb));
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace='public'::regnamespace
     and p.proname in ('central_criar_fiscal','central_estado_fiscal','central_atribuir','central_remover_atribuicao','central_definir_nip','fiscal_completar_perfil','meu_perfil_fiscal','central_monitor')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';