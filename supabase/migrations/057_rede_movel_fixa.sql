-- ===== VICTORIA360 · PARTE 57: MANUTENCAO REMOTA SO EM REDE MOVEL; DESBLOQUEIO DE RECONFIGURACAO =====
alter table public.dispositivos add column if not exists rede_ultima text;
insert into public.parametros (chave, valor) values ('manutencao_exige_movel', 1) on conflict (chave) do nothing;

-- novo tipo de comando
do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.comandos_dispositivo'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tipo%'
  loop execute format('alter table public.comandos_dispositivo drop constraint %I', c.conname); end loop;
  alter table public.comandos_dispositivo add constraint comandos_dispositivo_tipo_check
    check (tipo in ('abrir_manutencao','desbloquear_reconfig'));
end $$;

-- a unidade passa a dizer por que rede fala
drop function if exists public.dispositivo_comandos(text, text);
create or replace function public.dispositivo_comandos(p_dispositivo text, p_chave text, p_rede text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text; c public.comandos_dispositivo%rowtype;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  update public.dispositivos
     set ultima_comunicacao = now(),
         rede_ultima = case when p_rede in ('wifi','4g') then p_rede else rede_ultima end
   where id = p_dispositivo;
  update public.comandos_dispositivo set estado = 'expirado'
   where dispositivo_id = p_dispositivo and estado in ('pendente','entregue') and expira_em <= now();
  select * into c from public.comandos_dispositivo
   where dispositivo_id = p_dispositivo and estado in ('pendente','entregue') and expira_em > now() order by id desc limit 1;
  if not found then return '{}'::jsonb; end if;
  update public.comandos_dispositivo set estado = 'entregue', entregue_em = coalesce(entregue_em, now()) where id = c.id;
  return jsonb_build_object('id', c.id, 'tipo', c.tipo, 'min', c.duracao_min);
end $$;
revoke all on function public.dispositivo_comandos(text, text, text) from public;
grant execute on function public.dispositivo_comandos(text, text, text) to anon, authenticated;

-- manutencao remota: so com a unidade em rede movel
create or replace function public.pedir_manutencao_remota(p_matricula text, p_motivo text default '', p_forcar boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_mat text := upper(btrim(coalesce(p_matricula, ''))); v_disp text; v_op text; v_id bigint; v_exp timestamptz;
        v_exige numeric; v_rede text;
begin
  perform public._so_admin();
  if btrim(coalesce(p_motivo, '')) = '' then raise exception 'Indique o motivo da manutencao'; end if;
  select dispositivo_id into v_disp from public.viaturas where matricula = v_mat;
  if v_disp is null then raise exception 'Viatura sem unidade'; end if;
  if not exists (select 1 from public.dispositivo_chaves where dispositivo_id = v_disp) then raise exception 'A unidade ainda nao esta associada'; end if;
  select valor into v_exige from public.parametros where chave = 'manutencao_exige_movel';
  select rede_ultima into v_rede from public.dispositivos where id = v_disp;
  if coalesce(v_exige, 1) = 1 and v_rede is distinct from '4g' then
    raise exception 'A manutencao remota so e permitida com a unidade em rede movel (ultima rede reportada: %)', coalesce(v_rede, 'desconhecida');
  end if;
  select id into v_op from public.operacoes
   where matricula = v_mat and estado in ('em_transito','com_anomalia','em_fiscalizacao','retida','em_descarga') limit 1;
  if v_op is not null and not coalesce(p_forcar, false) then
    raise exception 'A viatura tem a operacao % em curso. Confirme que quer abrir a manutencao mesmo assim.', v_op;
  end if;
  if (select count(*) from public.comandos_dispositivo where dispositivo_id = v_disp and criado_em > now() - interval '1 hour') >= 5 then
    raise exception 'Demasiados pedidos na ultima hora para esta unidade';
  end if;
  update public.comandos_dispositivo set estado = 'cancelado' where dispositivo_id = v_disp and estado in ('pendente','entregue');
  v_exp := now() + interval '15 minutes';
  insert into public.comandos_dispositivo (dispositivo_id, matricula, tipo, motivo, criado_por, expira_em)
  values (v_disp, v_mat, 'abrir_manutencao', btrim(p_motivo), auth.uid(), v_exp) returning id into v_id;
  perform public._auditar('Manutencao remota pedida',
    v_mat || ' · ' || v_disp || ' · ' || btrim(p_motivo) || case when v_op is not null then ' · COM OPERACAO ' || v_op || ' EM CURSO' else '' end);
  return jsonb_build_object('id', v_id, 'expira_em', v_exp);
end $$;

-- desbloqueio da reconfiguracao (mudar de rede, desassociar, repor)
create or replace function public.pedir_reconfiguracao_remota(p_matricula text, p_motivo text default '', p_forcar boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_mat text := upper(btrim(coalesce(p_matricula, ''))); v_disp text; v_op text; v_id bigint; v_exp timestamptz;
begin
  perform public._so_admin();
  if btrim(coalesce(p_motivo, '')) = '' then raise exception 'Indique o motivo da reconfiguracao'; end if;
  select dispositivo_id into v_disp from public.viaturas where matricula = v_mat;
  if v_disp is null then raise exception 'Viatura sem unidade'; end if;
  if not exists (select 1 from public.dispositivo_chaves where dispositivo_id = v_disp) then raise exception 'A unidade ainda nao esta associada'; end if;
  select id into v_op from public.operacoes
   where matricula = v_mat and estado in ('em_transito','com_anomalia','em_fiscalizacao','retida','em_descarga') limit 1;
  if v_op is not null and not coalesce(p_forcar, false) then
    raise exception 'A viatura tem a operacao % em curso. Confirme que quer desbloquear mesmo assim.', v_op;
  end if;
  if (select count(*) from public.comandos_dispositivo where dispositivo_id = v_disp and criado_em > now() - interval '1 hour') >= 5 then
    raise exception 'Demasiados pedidos na ultima hora para esta unidade';
  end if;
  update public.comandos_dispositivo set estado = 'cancelado' where dispositivo_id = v_disp and estado in ('pendente','entregue');
  v_exp := now() + interval '15 minutes';
  insert into public.comandos_dispositivo (dispositivo_id, matricula, tipo, motivo, criado_por, expira_em)
  values (v_disp, v_mat, 'desbloquear_reconfig', btrim(p_motivo), auth.uid(), v_exp) returning id into v_id;
  perform public._auditar('Reconfiguracao desbloqueada (pedido)',
    v_mat || ' · ' || v_disp || ' · ' || btrim(p_motivo) || case when v_op is not null then ' · COM OPERACAO ' || v_op || ' EM CURSO' else '' end);
  return jsonb_build_object('id', v_id, 'expira_em', v_exp);
end $$;

-- lista com a rede e o tipo do ultimo comando
create or replace function public.manutencao_remota_lista() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_admin();
  return coalesce((
    select jsonb_agg(s.x order by s.x->>'matricula') from (
      select jsonb_build_object(
        'matricula', v.matricula, 'dispositivo', v.dispositivo_id, 'ultima_comunicacao', d.ultima_comunicacao,
        'rede', d.rede_ultima,
        'operacao', (select o.id from public.operacoes o where o.matricula = v.matricula
                      and o.estado in ('em_transito','com_anomalia','em_fiscalizacao','retida','em_descarga') limit 1),
        'cmd_id', c.id, 'cmd_tipo', c.tipo,
        'cmd_estado', case when c.estado in ('pendente','entregue') and c.expira_em <= now() then 'expirado' else c.estado end,
        'cmd_expira_em', c.expira_em, 'cmd_resultado', c.resultado
      ) as x
      from public.viaturas v
      join public.dispositivos d on d.id = v.dispositivo_id
      left join lateral (select * from public.comandos_dispositivo cc where cc.dispositivo_id = v.dispositivo_id order by cc.id desc limit 1) c on true
      where v.aprovacao <> 'rejeitada'
        and exists (select 1 from public.dispositivo_chaves k where k.dispositivo_id = v.dispositivo_id)
    ) s
  ), '[]'::jsonb);
end $$;

revoke all on function public.pedir_manutencao_remota(text, text, boolean) from public, anon;
revoke all on function public.pedir_reconfiguracao_remota(text, text, boolean) from public, anon;
revoke all on function public.manutencao_remota_lista() from public, anon;
grant execute on function public.pedir_manutencao_remota(text, text, boolean) to authenticated;
grant execute on function public.pedir_reconfiguracao_remota(text, text, boolean) to authenticated;
grant execute on function public.manutencao_remota_lista() to authenticated;

notify pgrst, 'reload schema';