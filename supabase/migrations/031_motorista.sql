-- ===== VICTORIA360 · PARTE 31: FERRAMENTAS DO MOTORISTA =====
do $$
declare v_dt text; v_udt text;
begin
  select data_type, udt_name into v_dt, v_udt from information_schema.columns
   where table_schema = 'public' and table_name = 'alertas' and column_name = 'tipo';
  if v_dt = 'USER-DEFINED' then execute format('alter type public.%I add value if not exists %L', v_udt, 'ocorrencia_motorista'); end if;
end $$;

create or replace function public.motorista_painel() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_mt text; o public.operacoes%rowtype;
begin
  if public.meu_perfil() is distinct from 'motorista' then raise exception 'Apenas para o motorista'; end if;
  v_mt := public._meu_motorista();
  select * into o from public.operacoes where motorista_id = v_mt and estado not in ('concluida','cancelada') order by criado_em desc limit 1;
  return jsonb_build_object(
    'origem', (select jsonb_build_object('nome', nome, 'lat', lat, 'lng', lng) from public.locais where id = o.origem_id),
    'destino', (select jsonb_build_object('nome', nome, 'lat', lat, 'lng', lng, 'contacto', contacto_nome, 'telefone', telefone) from public.locais where id = o.destino_id),
    'historico', coalesce((select jsonb_agg(to_jsonb(h) order by h.criado_em desc) from (
        select id, origem, destino, litros, criado_em from public.operacoes
         where motorista_id = v_mt and estado = 'concluida' order by criado_em desc limit 10) h), '[]'::jsonb));
end $$;

create or replace function public.motorista_posicao(p_operacao text, p_lat double precision, p_lng double precision) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is distinct from 'motorista' then raise exception 'Apenas para o motorista'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'Posicao invalida'; end if;
  if not exists (select 1 from public.operacoes where id = p_operacao and motorista_id = public._meu_motorista() and estado in ('em_transito','com_anomalia')) then
    raise exception 'A operacao nao esta em viagem';
  end if;
  if exists (select 1 from public.posicoes where operacao_id = p_operacao and dispositivo_id = 'telemovel' and criado_em > now() - interval '25 seconds') then return; end if;
  insert into public.posicoes (operacao_id, dispositivo_id, lat, lng, simulado) values (p_operacao, 'telemovel', p_lat, p_lng, false);
end $$;

create or replace function public.motorista_ocorrencia(p_operacao text, p_tipo text, p_detalhe text default '', p_lat double precision default null, p_lng double precision default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.operacoes%rowtype; v_nome text; v_titulo text; v_risco public.alertas.risco%type;
begin
  if public.meu_perfil() is distinct from 'motorista' then raise exception 'Apenas para o motorista'; end if;
  v_nome := case p_tipo when 'avaria' then 'Avaria' when 'acidente' then 'Acidente' when 'paragem' then 'Paragem forçada'
                        when 'estrada' then 'Estrada cortada' when 'seguranca' then 'Problema de segurança' end;
  if v_nome is null then raise exception 'Tipo de ocorrencia invalido'; end if;
  select * into o from public.operacoes where id = p_operacao and motorista_id = public._meu_motorista() and estado not in ('concluida','cancelada');
  if not found then raise exception 'Operacao inexistente ou ja encerrada'; end if;
  v_titulo := 'Ocorrência: ' || v_nome;
  if exists (select 1 from public.alertas where operacao_id = o.id and titulo = v_titulo and criado_em > now() - interval '2 minutes') then
    raise exception 'Esta ocorrencia ja foi enviada ha menos de 2 minutos';
  end if;
  if p_tipo in ('acidente','seguranca') then v_risco := 'critico'; else v_risco := 'moderado'; end if;
  insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
  values ('ocorrencia_motorista', v_titulo,
          'Reportada pelo motorista. ' || left(coalesce(btrim(p_detalhe), ''), 300) ||
          case when p_lat is not null and p_lng is not null then ' · posição ' || round(p_lat::numeric, 5) || ', ' || round(p_lng::numeric, 5) else ' · sem posição' end,
          o.matricula, o.id, v_risco);
  perform public._auditar('Ocorrencia reportada pelo motorista', o.id || ' · ' || v_nome);
end $$;

revoke all on function public.motorista_painel(), public.motorista_posicao(text,double precision,double precision),
  public.motorista_ocorrencia(text,text,text,double precision,double precision) from public, anon;
grant execute on function public.motorista_painel(), public.motorista_posicao(text,double precision,double precision),
  public.motorista_ocorrencia(text,text,text,double precision,double precision) to authenticated;

notify pgrst, 'reload schema';