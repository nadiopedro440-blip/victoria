-- ===== VICTORIA360 · PARTE 12: CRIAR UTILIZADORES A PARTIR DO ADMINISTRADOR =====
create extension if not exists pgcrypto with schema extensions;

create or replace function public.criar_utilizador(
  p_email text, p_nome text, p_perfil text, p_senha text, p_transportadora text default ''
) returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_uid uuid := gen_random_uuid();
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_transp text := nullif(btrim(coalesce(p_transportadora,'')),'');
begin
  perform public._so_admin();
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email invalido'; end if;
  if btrim(coalesce(p_nome,'')) = '' then raise exception 'Nome obrigatorio'; end if;
  if length(coalesce(p_senha,'')) < 10 then raise exception 'A palavra-passe deve ter pelo menos 10 caracteres'; end if;
  if p_perfil not in ('admin','regulador','operador','transportadora','fiscal') then
    raise exception 'Perfil invalido';
  end if;
  if p_perfil = 'transportadora' and (v_transp is null or not exists (select 1 from public.transportadoras where id = v_transp)) then
    raise exception 'O perfil transportadora exige uma transportadora existente';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Ja existe um utilizador com este email';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
    crypt(p_senha, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_uid, v_uid::text,
    jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now()
  );

  insert into public.perfis (user_id, nome, perfil, transportadora_id, entidade)
  values (v_uid, btrim(p_nome), p_perfil, case when p_perfil = 'transportadora' then v_transp end, null);

  perform public._auditar('Utilizador criado', v_email || ' · ' || p_perfil);
  return v_email;
end $$;

create or replace function public.redefinir_senha_utilizador(p_email text, p_senha text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_email text := lower(btrim(coalesce(p_email,'')));
begin
  perform public._so_admin();
  if length(coalesce(p_senha,'')) < 10 then raise exception 'A palavra-passe deve ter pelo menos 10 caracteres'; end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now()
  where lower(email) = v_email;
  if not found then raise exception 'Utilizador inexistente'; end if;
  perform public._auditar('Palavra-passe redefinida', v_email);
end $$;

create or replace function public.listar_utilizadores()
returns table (email text, nome text, perfil text, entidade text, transportadora_id text, criado timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  perform public._so_admin();
  return query
    select u.email::text, p.nome::text, p.perfil::text, p.entidade::text, p.transportadora_id::text, u.created_at
    from auth.users u left join public.perfis p on p.user_id = u.id
    order by u.created_at;
end $$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('criar_utilizador','redefinir_senha_utilizador','listar_utilizadores')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;