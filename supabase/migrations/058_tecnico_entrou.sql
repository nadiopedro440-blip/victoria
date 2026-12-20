-- ===== VICTORIA360 · PARTE 58: A UNIDADE AVISA QUANDO O ADMINISTRADOR ENTRA =====
alter table public.comandos_dispositivo add column if not exists tecnico_entrou_em timestamptz;

create or replace function public.dispositivo_tecnico_entrou(p_dispositivo text, p_chave text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text; v_id bigint;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  select id into v_id from public.comandos_dispositivo
   where dispositivo_id = p_dispositivo and estado = 'executado' and tecnico_entrou_em is null
     and executado_em > now() - interval '30 minutes'
   order by id desc limit 1;
  if v_id is not null then
    update public.comandos_dispositivo set tecnico_entrou_em = now() where id = v_id;
    perform public._auditar('Administrador da unidade entrou', p_dispositivo || ' · comando ' || v_id::text);
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.dispositivo_tecnico_entrou(text, text) from public;
grant execute on function public.dispositivo_tecnico_entrou(text, text) to anon, authenticated;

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
        'cmd_expira_em', c.expira_em, 'cmd_resultado', c.resultado, 'cmd_entrou_em', c.tecnico_entrou_em
      ) as x
      from public.viaturas v
      join public.dispositivos d on d.id = v.dispositivo_id
      left join lateral (select * from public.comandos_dispositivo cc where cc.dispositivo_id = v.dispositivo_id order by cc.id desc limit 1) c on true
      where v.aprovacao <> 'rejeitada'
        and exists (select 1 from public.dispositivo_chaves k where k.dispositivo_id = v.dispositivo_id)
    ) s
  ), '[]'::jsonb);
end $$;
revoke all on function public.manutencao_remota_lista() from public, anon;
grant execute on function public.manutencao_remota_lista() to authenticated;

notify pgrst, 'reload schema';