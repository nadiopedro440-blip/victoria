-- ===== VICTORIA360 · PARTE 56: MANUTENCAO REMOTA DA UNIDADE (COMANDOS POR CONSULTA) =====
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.comandos_dispositivo (
  id bigint generated always as identity primary key,
  dispositivo_id text not null,
  matricula text,
  tipo text not null check (tipo in ('abrir_manutencao')),
  duracao_min int not null default 15 check (duracao_min between 5 and 30),
  estado text not null default 'pendente' check (estado in ('pendente','entregue','executado','falhou','cancelado','expirado')),
  motivo text,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  entregue_em timestamptz,
  executado_em timestamptz,
  resultado text
);
create index if not exists comandos_disp_idx on public.comandos_dispositivo (dispositivo_id, estado);
alter table public.comandos_dispositivo enable row level security;
revoke all on public.comandos_dispositivo from anon, authenticated;

-- ---------- o admin pede ----------
create or replace function public.pedir_manutencao_remota(p_matricula text, p_motivo text default '', p_forcar boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_mat text := upper(btrim(coalesce(p_matricula, ''))); v_disp text; v_op text; v_id bigint; v_exp timestamptz;
begin
  perform public._so_admin();
  if btrim(coalesce(p_motivo, '')) = '' then raise exception 'Indique o motivo da manutencao'; end if;
  select dispositivo_id into v_disp from public.viaturas where matricula = v_mat;
  if v_disp is null then raise exception 'Viatura sem unidade'; end if;
  if not exists (select 1 from public.dispositivo_chaves where dispositivo_id = v_disp) then raise exception 'A unidade ainda nao esta associada'; end if;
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

create or replace function public.cancelar_manutencao_remota(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_admin();
  update public.comandos_dispositivo set estado = 'cancelado' where id = p_id and estado in ('pendente','entregue');
  if not found then raise exception 'Nao ha pedido a cancelar'; end if;
  perform public._auditar('Manutencao remota cancelada', p_id::text);
end $$;

create or replace function public.manutencao_remota_lista() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_admin();
  return coalesce((
    select jsonb_agg(s.x order by s.x->>'matricula') from (
      select jsonb_build_object(
        'matricula', v.matricula, 'dispositivo', v.dispositivo_id, 'ultima_comunicacao', d.ultima_comunicacao,
        'operacao', (select o.id from public.operacoes o where o.matricula = v.matricula
                      and o.estado in ('em_transito','com_anomalia','em_fiscalizacao','retida','em_descarga') limit 1),
        'cmd_id', c.id,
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

-- ---------- a unidade pergunta (autentica com a chave) ----------
create or replace function public.dispositivo_comandos(p_dispositivo text, p_chave text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text; c public.comandos_dispositivo%rowtype;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  update public.dispositivos set ultima_comunicacao = now() where id = p_dispositivo;
  update public.comandos_dispositivo set estado = 'expirado'
   where dispositivo_id = p_dispositivo and estado in ('pendente','entregue') and expira_em <= now();
  select * into c from public.comandos_dispositivo
   where dispositivo_id = p_dispositivo and estado in ('pendente','entregue') and expira_em > now() order by id desc limit 1;
  if not found then return '{}'::jsonb; end if;
  update public.comandos_dispositivo set estado = 'entregue', entregue_em = coalesce(entregue_em, now()) where id = c.id;
  return jsonb_build_object('id', c.id, 'tipo', c.tipo, 'min', c.duracao_min);
end $$;

create or replace function public.dispositivo_comando_resultado(p_dispositivo text, p_chave text, p_id bigint, p_resultado text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text; v_ok boolean := coalesce(p_resultado, '') in ('ok','ja_aberto','repetido');
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  update public.comandos_dispositivo
     set estado = case when v_ok then 'executado' else 'falhou' end, executado_em = now(), resultado = left(coalesce(p_resultado, ''), 60)
   where id = p_id and dispositivo_id = p_dispositivo and estado in ('pendente','entregue');
  if found then
    perform public._auditar('Manutencao remota ' || case when v_ok then 'executada' else 'falhada' end, p_dispositivo || ' · ' || p_id::text || ' · ' || left(coalesce(p_resultado, ''), 60));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- permissoes ----------
revoke all on function public.pedir_manutencao_remota(text, text, boolean) from public, anon;
revoke all on function public.cancelar_manutencao_remota(bigint) from public, anon;
revoke all on function public.manutencao_remota_lista() from public, anon;
grant execute on function public.pedir_manutencao_remota(text, text, boolean) to authenticated;
grant execute on function public.cancelar_manutencao_remota(bigint) to authenticated;
grant execute on function public.manutencao_remota_lista() to authenticated;
revoke all on function public.dispositivo_comandos(text, text) from public;
revoke all on function public.dispositivo_comando_resultado(text, text, bigint, text) from public;
grant execute on function public.dispositivo_comandos(text, text) to anon, authenticated;
grant execute on function public.dispositivo_comando_resultado(text, text, bigint, text) to anon, authenticated;

notify pgrst, 'reload schema';