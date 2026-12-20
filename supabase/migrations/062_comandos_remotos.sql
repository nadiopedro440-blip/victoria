-- ===== VICTORIA360 · PARTE 62: COMANDOS REMOTOS (manutencao e reconfiguracao) =====
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.comandos_dispositivo (
  id bigint generated always as identity primary key,
  dispositivo_id text not null references public.dispositivos(id),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '15 minutes'
);
alter table public.comandos_dispositivo
  add column if not exists matricula text, add column if not exists tipo text, add column if not exists motivo text,
  add column if not exists duracao_min int not null default 15, add column if not exists estado text not null default 'pendente',
  add column if not exists criado_por uuid, add column if not exists entregue_em timestamptz, add column if not exists executado_em timestamptz,
  add column if not exists resultado text, add column if not exists tecnico_entrou_em timestamptz;
alter table public.dispositivos add column if not exists rede_ultima text;
insert into public.parametros (chave, valor) values ('manutencao_exige_movel', 1) on conflict (chave) do nothing;

do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'public.comandos_dispositivo'::regclass and contype = 'c'
            and (pg_get_constraintdef(oid) ilike '%tipo%' or pg_get_constraintdef(oid) ilike '%estado%')
  loop execute format('alter table public.comandos_dispositivo drop constraint %I', c.conname); end loop;
  alter table public.comandos_dispositivo add constraint cmd_tipo_ck check (tipo in ('abrir_manutencao','desbloquear_reconfig'));
  alter table public.comandos_dispositivo add constraint cmd_estado_ck check (estado in ('pendente','entregue','executado','falhou','cancelado','expirado'));
end $$;
alter table public.comandos_dispositivo enable row level security;
revoke all on public.comandos_dispositivo from anon, authenticated;

drop function if exists public.dispositivo_comando_resultado(text, text, bigint, text);
drop function if exists public.dispositivo_tecnico_entrou(text, text);
drop function if exists public.pedir_manutencao_remota(text, text, boolean);
drop function if exists public.pedir_reconfiguracao_remota(text, text, boolean);
drop function if exists public.cancelar_manutencao_remota(bigint);
drop function if exists public.manutencao_remota_lista();
drop function if exists public._pedir_comando(text, text, boolean, text);
drop function if exists public.dispositivo_comandos(text, text);
drop function if exists public.dispositivo_comandos(text, text, text);
create function public.dispositivo_comandos(p_dispositivo text, p_chave text, p_rede text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text; c public.comandos_dispositivo%rowtype;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  update public.dispositivos set ultima_comunicacao = now(), rede_ultima = case when p_rede in ('wifi','4g') then p_rede else rede_ultima end where id = p_dispositivo;
  update public.comandos_dispositivo set estado = 'expirado' where dispositivo_id = p_dispositivo and estado in ('pendente','entregue') and expira_em <= now();
  select * into c from public.comandos_dispositivo where dispositivo_id = p_dispositivo and estado = 'pendente' and expira_em > now() order by id desc limit 1;
  if not found then return '{}'::jsonb; end if;
  update public.comandos_dispositivo set estado = 'entregue', entregue_em = now() where id = c.id;
  return jsonb_build_object('id', c.id, 'tipo', c.tipo, 'min', c.duracao_min);
end $$;

create or replace function public.dispositivo_comando_resultado(p_dispositivo text, p_chave text, p_id bigint, p_resultado text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  update public.comandos_dispositivo set estado = case when p_resultado = 'ok' then 'executado' else 'falhou' end,
         executado_em = now(), resultado = left(coalesce(p_resultado, ''), 60)
   where id = p_id and dispositivo_id = p_dispositivo and estado = 'entregue';
end $$;

create or replace function public.dispositivo_tecnico_entrou(p_dispositivo text, p_chave text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text; v_id bigint;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  select id into v_id from public.comandos_dispositivo where dispositivo_id = p_dispositivo and estado = 'executado'
     and tecnico_entrou_em is null and executado_em > now() - interval '30 minutes' order by id desc limit 1;
  if v_id is not null then
    update public.comandos_dispositivo set tecnico_entrou_em = now() where id = v_id;
    perform public._auditar('Administrador da unidade entrou', p_dispositivo || ' · comando ' || v_id::text);
  end if;
end $$;

create or replace function public._pedir_comando(p_matricula text, p_motivo text, p_forcar boolean, p_tipo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_mat text := upper(btrim(coalesce(p_matricula, ''))); v_disp text; v_op text; v_id bigint; v_exp timestamptz; v_ex numeric; v_rede text;
begin
  perform public._so_admin();
  if btrim(coalesce(p_motivo, '')) = '' then raise exception 'Indique o motivo'; end if;
  select dispositivo_id into v_disp from public.viaturas where matricula = v_mat;
  if v_disp is null then raise exception 'Viatura sem unidade'; end if;
  if not exists (select 1 from public.dispositivo_chaves where dispositivo_id = v_disp) then raise exception 'A unidade ainda nao esta associada'; end if;
  if p_tipo = 'abrir_manutencao' then
    select valor into v_ex from public.parametros where chave = 'manutencao_exige_movel';
    select rede_ultima into v_rede from public.dispositivos where id = v_disp;
    if coalesce(v_ex, 1) = 1 and v_rede is distinct from '4g' then
      raise exception 'A manutencao remota so e permitida com a unidade em rede movel (ultima rede reportada: %)', coalesce(v_rede, 'desconhecida');
    end if;
  end if;
  select id into v_op from public.operacoes where matricula = v_mat and estado in ('em_transito','com_anomalia','em_fiscalizacao','retida','em_descarga') limit 1;
  if v_op is not null and not coalesce(p_forcar, false) then raise exception 'A viatura tem a operacao % em curso. Confirme para continuar.', v_op; end if;
  if (select count(*) from public.comandos_dispositivo where dispositivo_id = v_disp and criado_em > now() - interval '1 hour') >= 5 then
    raise exception 'Demasiados pedidos na ultima hora para esta unidade';
  end if;
  update public.comandos_dispositivo set estado = 'cancelado' where dispositivo_id = v_disp and estado in ('pendente','entregue');
  v_exp := now() + interval '15 minutes';
  insert into public.comandos_dispositivo (dispositivo_id, matricula, tipo, motivo, criado_por, expira_em)
  values (v_disp, v_mat, p_tipo, btrim(p_motivo), auth.uid(), v_exp) returning id into v_id;
  perform public._auditar(case p_tipo when 'abrir_manutencao' then 'Manutencao remota pedida' else 'Reconfiguracao desbloqueada (pedido)' end,
    v_mat || ' · ' || v_disp || ' · ' || btrim(p_motivo) || case when v_op is not null then ' · COM OPERACAO ' || v_op || ' EM CURSO' else '' end);
  return jsonb_build_object('id', v_id, 'expira_em', v_exp);
end $$;

create or replace function public.pedir_manutencao_remota(p_matricula text, p_motivo text default '', p_forcar boolean default false) returns jsonb
language sql security definer set search_path = public as $$ select public._pedir_comando(p_matricula, p_motivo, p_forcar, 'abrir_manutencao') $$;
create or replace function public.pedir_reconfiguracao_remota(p_matricula text, p_motivo text default '', p_forcar boolean default false) returns jsonb
language sql security definer set search_path = public as $$ select public._pedir_comando(p_matricula, p_motivo, p_forcar, 'desbloquear_reconfig') $$;

create or replace function public.cancelar_manutencao_remota(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_admin();
  update public.comandos_dispositivo set estado = 'cancelado' where id = p_id and estado in ('pendente','entregue');
  perform public._auditar('Comando remoto cancelado', p_id::text);
end $$;

create or replace function public.manutencao_remota_lista() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_admin();
  return coalesce((select jsonb_agg(s.x order by s.x->>'matricula') from (
    select jsonb_build_object('matricula', v.matricula, 'dispositivo', v.dispositivo_id, 'ultima_comunicacao', d.ultima_comunicacao, 'rede', d.rede_ultima,
      'operacao', (select o.id from public.operacoes o where o.matricula = v.matricula and o.estado in ('em_transito','com_anomalia','em_fiscalizacao','retida','em_descarga') limit 1),
      'cmd_id', c.id, 'cmd_tipo', c.tipo,
      'cmd_estado', case when c.estado in ('pendente','entregue') and c.expira_em <= now() then 'expirado' else c.estado end,
      'cmd_expira_em', c.expira_em, 'cmd_resultado', c.resultado, 'cmd_entrou_em', c.tecnico_entrou_em) as x
    from public.viaturas v join public.dispositivos d on d.id = v.dispositivo_id
    left join lateral (select * from public.comandos_dispositivo cc where cc.dispositivo_id = v.dispositivo_id order by cc.id desc limit 1) c on true
    where v.aprovacao <> 'rejeitada' and exists (select 1 from public.dispositivo_chaves k where k.dispositivo_id = v.dispositivo_id)) s), '[]'::jsonb);
end $$;

revoke all on function public._pedir_comando(text,text,boolean,text) from public, anon, authenticated;
revoke all on function public.pedir_manutencao_remota(text,text,boolean), public.pedir_reconfiguracao_remota(text,text,boolean),
  public.cancelar_manutencao_remota(bigint), public.manutencao_remota_lista() from public, anon;
grant execute on function public.pedir_manutencao_remota(text,text,boolean), public.pedir_reconfiguracao_remota(text,text,boolean),
  public.cancelar_manutencao_remota(bigint), public.manutencao_remota_lista() to authenticated;
revoke all on function public.dispositivo_comandos(text,text,text), public.dispositivo_comando_resultado(text,text,bigint,text),
  public.dispositivo_tecnico_entrou(text,text) from public;
grant execute on function public.dispositivo_comandos(text,text,text), public.dispositivo_comando_resultado(text,text,bigint,text),
  public.dispositivo_tecnico_entrou(text,text) to anon, authenticated;
notify pgrst, 'reload schema';