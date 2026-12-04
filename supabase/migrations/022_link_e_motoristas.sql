-- ===== VICTORIA360 · PARTE 22: LINK DO RECETOR E MOTORISTAS APROVADOS PELA TRANSPORTADORA =====
create extension if not exists pgcrypto with schema extensions;

do $$
begin
  if to_regprocedure('public.ver_codigo_entrega(text,boolean)') is null then
    raise exception 'Aplique primeiro a 021 (falta ver_codigo_entrega). Nada foi alterado.';
  end if;
  if to_regprocedure('public.ligar_conta_motorista(text,text)') is null then
    raise exception 'Aplique primeiro a 020. Nada foi alterado.';
  end if;
end $$;

alter table public.operacoes add column if not exists recetor_telefone text;

create table if not exists public.entrega_links (
  operacao_id text primary key references public.operacoes(id) on delete cascade,
  token_hash text not null unique,
  expira_em timestamptz not null,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  visto_em timestamptz
);
alter table public.entrega_links enable row level security;
revoke all on public.entrega_links from anon, authenticated;

-- ---------- codigo de entrega: gerado so no servidor ----------
create or replace function public._garantir_codigo(p_operacao text, p_regenerar boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  o public.operacoes%rowtype; c public.entrega_codigos%rowtype; p record; v_cod text; r bytea;
begin
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if o.estado <> 'em_descarga' then raise exception 'O codigo so existe quando o veiculo chega ao destino (estado: %)', o.estado; end if;
  select * into c from public.entrega_codigos where operacao_id = o.id;
  if not found or p_regenerar then
    select lat, lng into p from public.posicoes where operacao_id = o.id order by criado_em desc limit 1;
    r := gen_random_bytes(4);
    v_cod := lpad((((get_byte(r,0)::bigint << 24) + (get_byte(r,1)::bigint << 16) + (get_byte(r,2)::bigint << 8) + get_byte(r,3)) % 1000000)::text, 6, '0');
    insert into public.entrega_codigos (operacao_id, codigo, ref_lat, ref_lng) values (o.id, v_cod, p.lat, p.lng)
    on conflict (operacao_id) do update
      set codigo = excluded.codigo, tentativas = 0, ref_lat = excluded.ref_lat, ref_lng = excluded.ref_lng, gerado_em = now();
    perform public._auditar('Codigo de entrega gerado', o.id);
    return jsonb_build_object('codigo', v_cod, 'tentativas', 0);
  end if;
  return jsonb_build_object('codigo', c.codigo, 'tentativas', c.tentativas);
end $$;
revoke all on function public._garantir_codigo(text, boolean) from public, anon, authenticated;

-- o codigo so e visto pela central (apoio); a transportadora so gera o link
create or replace function public.ver_codigo_entrega(p_operacao text, p_regenerar boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is null or public.meu_perfil() not in ('admin','operador') then
    raise exception 'Sem permissao: o codigo so e visto pela central e pelo recetor (link)';
  end if;
  return public._garantir_codigo(p_operacao, coalesce(p_regenerar, false));
end $$;

create or replace function public.gerar_link_entrega(p_operacao text, p_telefone text default '') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_perfil text := public.meu_perfil();
  o public.operacoes%rowtype;
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '[^0-9+]', '', 'g');
  v_token text;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then raise exception 'Sem permissao'; end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if v_perfil = 'transportadora' and o.transportadora_id is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: operacao de outra transportadora';
  end if;
  if o.estado <> 'em_descarga' then raise exception 'O link so se gera quando o veiculo chega ao destino (estado: %)', o.estado; end if;
  if v_tel <> '' and v_tel !~ '^\+?[0-9]{7,15}$' then raise exception 'Numero de telefone invalido'; end if;
  perform public._garantir_codigo(o.id, false);
  v_token := encode(gen_random_bytes(16), 'hex');
  insert into public.entrega_links (operacao_id, token_hash, expira_em, criado_por)
  values (o.id, encode(digest(v_token, 'sha256'), 'hex'), now() + interval '24 hours', auth.uid())
  on conflict (operacao_id) do update
    set token_hash = excluded.token_hash, expira_em = excluded.expira_em, criado_por = excluded.criado_por, criado_em = now(), visto_em = null;
  if v_tel <> '' then update public.operacoes set recetor_telefone = v_tel where id = o.id; end if;
  perform public._auditar('Link de entrega gerado', o.id || case when v_tel <> '' then ' · ' || v_tel else '' end);
  return jsonb_build_object('token', v_token, 'telefone', nullif(v_tel, ''));
end $$;

-- pagina publica do recetor: sem login, so com o token
create or replace function public.entrega_publica(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare l public.entrega_links%rowtype; o public.operacoes%rowtype; c jsonb; v_dest text;
begin
  select * into l from public.entrega_links
   where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and expira_em > now();
  if not found then return jsonb_build_object('erro', 'Link invalido ou expirado.'); end if;
  select * into o from public.operacoes where id = l.operacao_id;
  if o.estado <> 'em_descarga' then
    return jsonb_build_object('erro', 'Esta entrega ja foi confirmada, ou o veiculo ainda nao chegou ao destino.');
  end if;
  c := public._garantir_codigo(o.id, false);
  update public.entrega_links set visto_em = coalesce(visto_em, now()) where operacao_id = o.id;
  select nome into v_dest from public.locais where id = o.destino_id;
  return jsonb_build_object('codigo', c->>'codigo', 'matricula', o.matricula, 'destino', coalesce(v_dest, o.destino), 'operacao', o.id);
end $$;

-- ---------- motoristas: a transportadora regista, aprova e cria a conta ----------
create or replace function public.pedir_motorista(
  p_nome text, p_carta text, p_categoria text default '', p_transportadora text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); v_transp text; v_id text;
begin
  if v_perfil = 'transportadora' then v_transp := public.minha_transportadora();
  elsif v_perfil = 'admin' then v_transp := nullif(btrim(coalesce(p_transportadora, '')), '');
  else raise exception 'Sem permissao para registar motoristas'; end if;
  if v_transp is null or not exists (select 1 from public.transportadoras where id = v_transp and estado = 'valida') then
    raise exception 'Transportadora invalida ou com licenca nao valida';
  end if;
  if btrim(coalesce(p_nome, '')) = '' or btrim(coalesce(p_carta, '')) = '' then raise exception 'Nome e carta de conducao sao obrigatorios'; end if;
  if exists (select 1 from public.motoristas where upper(btrim(carta)) = upper(btrim(p_carta))) then
    raise exception 'Ja existe um motorista com esta carta de conducao';
  end if;
  v_id := 'MT-' || lpad(nextval('public.motoristas_seq')::text, 3, '0');
  insert into public.motoristas (id, nome, carta, categoria, transportadora_id, estado, aprovacao)
  values (v_id, btrim(p_nome), btrim(p_carta), nullif(btrim(coalesce(p_categoria, '')), ''), v_transp, 'autorizado', 'aprovado');
  perform public._auditar('Motorista registado', v_id || ' · ' || btrim(p_nome) || ' · ' || v_transp);
  return v_id;
end $$;

create or replace function public.decidir_motorista(p_id text, p_decisao text) returns void
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); m public.motoristas%rowtype;
begin
  if v_perfil is null or v_perfil not in ('admin','transportadora') then raise exception 'Sem permissao'; end if;
  select * into m from public.motoristas where id = p_id;
  if not found then raise exception 'Motorista inexistente'; end if;
  if v_perfil = 'transportadora' and m.transportadora_id is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: motorista de outra transportadora';
  end if;
  if p_decisao = 'aprovar' then
    if m.aprovacao <> 'pendente' then raise exception 'So se aprova um motorista por aprovar'; end if;
    update public.motoristas set aprovacao = 'aprovado', estado = 'autorizado' where id = p_id;
  elsif p_decisao = 'rejeitar' then
    if m.aprovacao <> 'pendente' then raise exception 'So se rejeita um motorista por aprovar'; end if;
    update public.motoristas set aprovacao = 'rejeitado' where id = p_id;
  elsif p_decisao = 'suspender' then
    if m.aprovacao <> 'aprovado' or m.estado <> 'autorizado' then raise exception 'So se suspende um motorista autorizado'; end if;
    update public.motoristas set estado = 'suspenso' where id = p_id;
  elsif p_decisao = 'reativar' then
    if m.aprovacao <> 'aprovado' or m.estado <> 'suspenso' then raise exception 'So se reativa um motorista suspenso'; end if;
    update public.motoristas set estado = 'autorizado' where id = p_id;
  else
    raise exception 'Decisao invalida';
  end if;
  perform public._auditar('Motorista ' || case p_decisao when 'aprovar' then 'aprovado' when 'rejeitar' then 'rejeitado' when 'suspender' then 'suspenso' else 'reativado' end, p_id);
end $$;

create or replace function public.criar_conta_motorista(p_motorista text, p_email text, p_senha text) returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_perfil text := public.meu_perfil();
  m public.motoristas%rowtype;
  v_uid uuid := gen_random_uuid();
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if v_perfil is null or v_perfil not in ('admin','transportadora') then raise exception 'Sem permissao'; end if;
  select * into m from public.motoristas where id = p_motorista;
  if not found then raise exception 'Motorista inexistente'; end if;
  if v_perfil = 'transportadora' and m.transportadora_id is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: motorista de outra transportadora';
  end if;
  if m.aprovacao <> 'aprovado' then raise exception 'O motorista ainda nao esta aprovado'; end if;
  if m.user_id is not null then raise exception 'Este motorista ja tem conta de acesso'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email invalido'; end if;
  if length(coalesce(p_senha, '')) < 10 then raise exception 'A palavra-passe deve ter pelo menos 10 caracteres'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'Ja existe um utilizador com este email'; end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
    crypt(p_senha, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', '', '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid, v_uid::text,
          jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  insert into public.perfis (user_id, nome, perfil, transportadora_id, entidade)
  values (v_uid, m.nome, 'motorista', m.transportadora_id, null);
  update public.motoristas set user_id = v_uid where id = m.id;
  perform public._auditar('Conta de motorista criada', m.id || ' · ' || v_email);
  return v_email;
end $$;

create or replace function public.redefinir_senha_motorista(p_motorista text, p_senha text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_perfil text := public.meu_perfil(); m public.motoristas%rowtype;
begin
  if v_perfil is null or v_perfil not in ('admin','transportadora') then raise exception 'Sem permissao'; end if;
  select * into m from public.motoristas where id = p_motorista;
  if not found then raise exception 'Motorista inexistente'; end if;
  if v_perfil = 'transportadora' and m.transportadora_id is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: motorista de outra transportadora';
  end if;
  if m.user_id is null then raise exception 'Este motorista ainda nao tem conta'; end if;
  if length(coalesce(p_senha, '')) < 10 then raise exception 'A palavra-passe deve ter pelo menos 10 caracteres'; end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now() where id = m.user_id;
  perform public._auditar('Palavra-passe de motorista redefinida', m.id);
end $$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('ver_codigo_entrega','gerar_link_entrega','pedir_motorista','decidir_motorista','criar_conta_motorista','redefinir_senha_motorista')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
revoke all on function public.entrega_publica(text) from public;
grant execute on function public.entrega_publica(text) to anon, authenticated;

notify pgrst, 'reload schema';