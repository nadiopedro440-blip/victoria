-- ===== VICTORIA360 · PARTE 60: EDITAR TRANSPORTADORA E LISTA DE CONTAS =====
create extension if not exists pgcrypto with schema extensions;

create or replace function public.editar_transportadora(
  p_id text, p_nome text, p_nif text, p_licenca text, p_estado text, p_contacto text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_admin();
  if not exists (select 1 from public.transportadoras where id = p_id) then raise exception 'Transportadora inexistente'; end if;
  if btrim(coalesce(p_nome, '')) = '' or btrim(coalesce(p_nif, '')) = '' then raise exception 'Nome e NIF sao obrigatorios'; end if;
  if p_estado not in ('valida', 'a_expirar', 'suspensa') then raise exception 'Situacao da licenca invalida'; end if;
  if exists (select 1 from public.transportadoras where nif = btrim(p_nif) and id <> p_id) then
    raise exception 'Ja existe outra transportadora com este NIF';
  end if;
  update public.transportadoras
     set nome = btrim(p_nome), nif = btrim(p_nif), licenca = nullif(btrim(coalesce(p_licenca, '')), ''),
         estado = p_estado, contacto = nullif(btrim(coalesce(p_contacto, '')), '')
   where id = p_id;
  perform public._auditar('Transportadora editada', p_id || ' · ' || btrim(p_nome));
end $$;

create or replace function public.redefinir_senha_utilizador(p_email text, p_senha text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  perform public._so_admin();
  if length(coalesce(p_senha, '')) < 10 then raise exception 'A palavra-passe deve ter pelo menos 10 caracteres'; end if;
  update auth.users set encrypted_password = crypt(p_senha, gen_salt('bf')), updated_at = now()
   where lower(email) = v_email;
  if not found then raise exception 'Utilizador inexistente'; end if;
  perform public._auditar('Palavra-passe redefinida', v_email);
end $$;

drop function if exists public.listar_utilizadores();
create function public.listar_utilizadores()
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
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('editar_transportadora', 'redefinir_senha_utilizador', 'listar_utilizadores')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;