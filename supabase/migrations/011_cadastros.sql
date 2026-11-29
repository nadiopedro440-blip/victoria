-- ===== VICTORIA360 · PARTE 11: REGISTO DE CADASTROS (so administrador) =====
create sequence if not exists public.transportadoras_seq start 1;
create sequence if not exists public.motoristas_seq start 1;
create sequence if not exists public.dispositivos_seq start 1001;
create sequence if not exists public.fiscais_seq start 1;
create sequence if not exists public.postos_seq start 1;

create or replace function public._so_admin() returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is distinct from 'admin' then
    raise exception 'Sem permissao: apenas o administrador';
  end if;
end $$;

create or replace function public.registar_transportadora(
  p_nome text, p_nif text, p_licenca text default '', p_contacto text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  perform public._so_admin();
  if btrim(coalesce(p_nome,'')) = '' or btrim(coalesce(p_nif,'')) = '' then
    raise exception 'Nome e NIF sao obrigatorios';
  end if;
  if exists (select 1 from public.transportadoras where nif = btrim(p_nif)) then
    raise exception 'Ja existe uma transportadora com este NIF';
  end if;
  v_id := 'TR-' || lpad(nextval('public.transportadoras_seq')::text, 3, '0');
  insert into public.transportadoras (id, nome, nif, licenca, estado, frota, operacoes_mes, contacto)
  values (v_id, btrim(p_nome), btrim(p_nif), nullif(btrim(coalesce(p_licenca,'')),''), 'valida', 0, 0, nullif(btrim(coalesce(p_contacto,'')),''));
  perform public._auditar('Transportadora registada', v_id || ' · ' || btrim(p_nome));
  return v_id;
end $$;

create or replace function public.registar_dispositivo(p_firmware text default '') returns text
language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  perform public._so_admin();
  v_id := 'DV-' || nextval('public.dispositivos_seq')::text;
  insert into public.dispositivos (id, firmware) values (v_id, nullif(btrim(coalesce(p_firmware,'')),''));
  perform public._auditar('Dispositivo registado', v_id);
  return v_id;
end $$;

create or replace function public.registar_viatura(
  p_matricula text, p_marca text, p_modelo text, p_ano int, p_chassis text,
  p_capacidade int, p_transportadora text, p_dispositivo text default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_mat text := upper(btrim(coalesce(p_matricula,'')));
  v_vin text := upper(btrim(coalesce(p_chassis,'')));
  v_disp text := nullif(btrim(coalesce(p_dispositivo,'')),'');
begin
  perform public._so_admin();
  if v_mat = '' then raise exception 'Matricula obrigatoria'; end if;
  if p_capacidade is null or p_capacidade <= 0 then raise exception 'Capacidade invalida'; end if;
  if not exists (select 1 from public.transportadoras where id = p_transportadora) then
    raise exception 'Transportadora inexistente';
  end if;
  if exists (select 1 from public.viaturas where matricula = v_mat) then
    raise exception 'Matricula ja registada';
  end if;
  if v_vin <> '' and exists (select 1 from public.viaturas where upper(chassis) = v_vin) then
    raise exception 'Este chassis ja esta associado a outra matricula (possivel clonagem)';
  end if;
  if v_disp is not null then
    if not exists (select 1 from public.dispositivos where id = v_disp) then raise exception 'Dispositivo inexistente'; end if;
    if exists (select 1 from public.viaturas where dispositivo_id = v_disp) then raise exception 'Dispositivo ja associado a outra viatura'; end if;
  end if;
  insert into public.viaturas (matricula, marca, modelo, ano, chassis, capacidade, transportadora_id, dispositivo_id)
  values (v_mat, nullif(btrim(coalesce(p_marca,'')),''), nullif(btrim(coalesce(p_modelo,'')),''), p_ano, nullif(v_vin,''), p_capacidade, p_transportadora, v_disp);
  update public.transportadoras set frota = frota + 1 where id = p_transportadora;
  perform public._auditar('Viatura registada', v_mat || ' · ' || p_transportadora);
  return v_mat;
end $$;

create or replace function public.registar_motorista(
  p_nome text, p_carta text, p_categoria text, p_transportadora text
) returns text
language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  perform public._so_admin();
  if btrim(coalesce(p_nome,'')) = '' or btrim(coalesce(p_carta,'')) = '' then
    raise exception 'Nome e carta de conducao sao obrigatorios';
  end if;
  if not exists (select 1 from public.transportadoras where id = p_transportadora) then
    raise exception 'Transportadora inexistente';
  end if;
  v_id := 'MT-' || lpad(nextval('public.motoristas_seq')::text, 3, '0');
  insert into public.motoristas (id, nome, carta, categoria, transportadora_id)
  values (v_id, btrim(p_nome), btrim(p_carta), nullif(btrim(coalesce(p_categoria,'')),''), p_transportadora);
  perform public._auditar('Motorista registado', v_id || ' · ' || btrim(p_nome));
  return v_id;
end $$;

create or replace function public.registar_posto(p_nome text, p_lat double precision, p_lng double precision) returns text
language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  perform public._so_admin();
  if btrim(coalesce(p_nome,'')) = '' then raise exception 'Nome obrigatorio'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Coordenadas invalidas';
  end if;
  v_id := 'PC-' || lpad(nextval('public.postos_seq')::text, 3, '0');
  insert into public.postos (codigo, nome, lat, lng) values (v_id, btrim(p_nome), p_lat, p_lng);
  perform public._auditar('Posto registado', v_id || ' · ' || btrim(p_nome));
  return v_id;
end $$;

create or replace function public.registar_fiscal(
  p_nome text, p_funcional text, p_instituicao text, p_posto text default '',
  p_turno text default '', p_email text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id text;
  v_uid uuid;
  v_posto text := nullif(btrim(coalesce(p_posto,'')),'');
  v_email text := lower(btrim(coalesce(p_email,'')));
begin
  perform public._so_admin();
  if btrim(coalesce(p_nome,'')) = '' or btrim(coalesce(p_funcional,'')) = '' or btrim(coalesce(p_instituicao,'')) = '' then
    raise exception 'Nome, numero funcional e instituicao sao obrigatorios';
  end if;
  if v_posto is not null and not exists (select 1 from public.postos where codigo = v_posto) then
    raise exception 'Posto inexistente';
  end if;
  if v_email <> '' then
    select id into v_uid from auth.users where lower(email) = v_email;
    if v_uid is null then raise exception 'Utilizador inexistente: crie-o primeiro em Authentication'; end if;
  end if;
  v_id := 'FS-' || lpad(nextval('public.fiscais_seq')::text, 2, '0');
  insert into public.fiscais (id, nome, funcional, instituicao, posto_codigo, turno, user_id)
  values (v_id, btrim(p_nome), btrim(p_funcional), btrim(p_instituicao), v_posto, nullif(btrim(coalesce(p_turno,'')),''), v_uid);
  if v_uid is not null then
    insert into public.perfis (user_id, nome, perfil, entidade)
    values (v_uid, btrim(p_nome), 'fiscal', btrim(p_instituicao))
    on conflict (user_id) do update set nome = excluded.nome, perfil = 'fiscal', entidade = excluded.entidade, transportadora_id = null;
  end if;
  perform public._auditar('Fiscal registado', v_id || ' · ' || btrim(p_nome));
  return v_id;
end $$;

create or replace function public.atribuir_perfil(
  p_email text, p_nome text, p_perfil text, p_transportadora text default ''
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid;
  v_transp text := nullif(btrim(coalesce(p_transportadora,'')),'');
begin
  perform public._so_admin();
  if p_perfil not in ('admin','regulador','operador','transportadora','fiscal') then
    raise exception 'Perfil invalido';
  end if;
  if p_perfil = 'transportadora' and (v_transp is null or not exists (select 1 from public.transportadoras where id = v_transp)) then
    raise exception 'O perfil transportadora exige uma transportadora existente';
  end if;
  select id into v_uid from auth.users where lower(email) = lower(btrim(coalesce(p_email,'')));
  if v_uid is null then raise exception 'Utilizador inexistente: crie-o primeiro em Authentication'; end if;
  insert into public.perfis (user_id, nome, perfil, transportadora_id, entidade)
  values (v_uid, btrim(p_nome), p_perfil, case when p_perfil = 'transportadora' then v_transp end, null)
  on conflict (user_id) do update
    set nome = excluded.nome, perfil = excluded.perfil, transportadora_id = excluded.transportadora_id;
  perform public._auditar('Perfil atribuido', lower(btrim(p_email)) || ' · ' || p_perfil);
end $$;

revoke all on function public._so_admin() from public, anon, authenticated;
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('registar_transportadora','registar_dispositivo','registar_viatura','registar_motorista','registar_posto','registar_fiscal','atribuir_perfil')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;