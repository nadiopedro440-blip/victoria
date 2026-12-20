-- ===== VICTORIA360 · PARTE 61: CONCILIACAO DO FISCAL (declarado x real) =====
do $$
begin
  if to_regprocedure('public._projecao_trajeto(jsonb,double precision,double precision)') is null
     or to_regprocedure('public._km(double precision,double precision,double precision,double precision)') is null then
    raise exception 'Faltam funcoes de geometria (_projecao_trajeto / _km). Nada foi alterado.';
  end if;
end $$;

create or replace function public.conciliacao_operacao(p_alvo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_alvo text := upper(btrim(coalesce(p_alvo, '')));
  o public.operacoes%rowtype;
  v_tol numeric := coalesce((select valor from public.parametros where chave = 'desvio_km'), 3);
  v_pmax numeric := coalesce((select valor from public.parametros where chave = 'paragem_max_min'), 15);
  v_tmassa numeric := coalesce((select valor from public.parametros where chave = 'tolerancia_massa_pct'), 2);
  v_ntraj int; v_npos int := 0; v_fora int := 0; v_desvio double precision := 0; v_prog double precision;
  v_ult record; v_step int; v_it jsonb := '[]'::jsonb; v_par jsonb := '[]'::jsonb;
  v_susp int := 0; v_npar int := 0; v_selos int := 0; v_viol int := 0; v_alert int := 0;
  v_com numeric; v_var numeric; v_motorista text; v_transp text; v_sim boolean;
  e record; l record; v_min numeric; v_just boolean; v_susp1 boolean;
  v_traj jsonb := '[]'::jsonb; v_perc jsonb := '[]'::jsonb; v_alertas jsonb; v_ver text := 'conforme';
begin
  if v_perfil is null or v_perfil not in ('admin', 'regulador', 'operador', 'fiscal', 'fiscalizacao') then raise exception 'Sem permissao'; end if;
  if v_alvo = '' then raise exception 'Indique a matricula ou a operacao'; end if;

  if v_alvo like 'OP-%' then
    select * into o from public.operacoes where id = v_alvo;
  else
    select * into o from public.operacoes where matricula = v_alvo
     order by (estado <> 'concluida') desc, criado_em desc limit 1;
  end if;
  if not found then return null; end if;

  select m.nome into v_motorista from public.motoristas m where m.id = o.motorista_id;
  select t.nome into v_transp from public.transportadoras t where t.id = o.transportadora_id;
  v_ntraj := coalesce(jsonb_array_length(o.trajeto), 0);

  create temp table if not exists _conc_pos (criado_em timestamptz, lat double precision, lng double precision, vel real, simulado boolean, dist double precision, prog double precision) on commit drop;
  delete from _conc_pos;
  insert into _conc_pos
    select * from (
      select p.criado_em, p.lat, p.lng, p.velocidade_kmh, p.simulado,
             case when v_ntraj >= 2 then pr.dist_km end, case when v_ntraj >= 2 then pr.progresso end
        from public.posicoes p
        left join lateral public._projecao_trajeto(o.trajeto, p.lat, p.lng) pr on v_ntraj >= 2
       where p.operacao_id = o.id order by p.criado_em desc limit 2000
    ) x;

  select count(*), coalesce(max(dist), 0), count(*) filter (where dist > v_tol), bool_or(simulado)
    into v_npos, v_desvio, v_fora, v_sim from _conc_pos;
  select * into v_ult from _conc_pos order by criado_em desc limit 1;
  v_prog := v_ult.prog;

  for e in
    with s as (
      select criado_em, lat, lng, dist, (vel is not null and vel < 3) as par, row_number() over (order by criado_em) rn from _conc_pos
    ), g as (
      select *, rn - row_number() over (partition by par order by criado_em) grp from s
    )
    select min(criado_em) ini, max(criado_em) fim, avg(lat) lat, avg(lng) lng, max(dist) dist
      from g where par group by grp order by min(criado_em)
  loop
    v_min := round((extract(epoch from (e.fim - e.ini)) / 60)::numeric, 1);
    continue when v_min < 2;
    select x.nome, x.d into l from (
      select lo.nome, public._km(e.lat, e.lng, lo.lat, lo.lng) d from public.locais lo where lo.id in (o.origem_id, o.destino_id)
      union all
      select po.nome, public._km(e.lat, e.lng, po.lat, po.lng) from public.postos po
    ) x order by x.d limit 1;
    v_just := l.d is not null and l.d <= 0.3;
    v_susp1 := (not v_just) and v_min >= v_pmax;
    v_npar := v_npar + 1;
    if v_susp1 then v_susp := v_susp + 1; end if;
    v_par := v_par || jsonb_build_array(jsonb_build_object(
      'inicio', e.ini, 'fim', e.fim, 'minutos', v_min, 'lat', e.lat, 'lng', e.lng,
      'junto_a', l.nome, 'distancia_km', round(coalesce(l.d, 0)::numeric, 2),
      'justificada', v_just, 'suspeita', v_susp1, 'fora_rota', coalesce(e.dist > v_tol, false)));
  end loop;

  select extract(epoch from (now() - greatest(coalesce(v_ult.criado_em, 'epoch'), coalesce(d.ultima_comunicacao, 'epoch')))) / 60
    into v_com
    from public.viaturas v left join public.dispositivos d on d.id = v.dispositivo_id where v.matricula = o.matricula;
  if v_com is null then v_com := case when v_ult.criado_em is null then null else extract(epoch from (now() - v_ult.criado_em)) / 60 end; end if;

  select count(*), count(*) filter (where resultado = 'violado') into v_selos, v_viol from public.selos_leituras where operacao_id = o.id;
  select count(*) into v_alert from public.alertas where operacao_id = o.id and estado in ('nova', 'em_analise', 'assumido');
  v_var := case when coalesce(o.peso_ref_g, 0) > 0 and o.peso_atual_g is not null then round(((o.peso_atual_g - o.peso_ref_g) * 100.0 / o.peso_ref_g)::numeric, 2) end;

  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'declaracao', 'estado',
      case when o.estado = 'com_anomalia' then 'critico' when o.estado = 'concluida' then 'atencao' else 'ok' end,
      'titulo', 'Operação declarada',
      'detalhe', coalesce(v_transp, o.transportadora_id) || ' · ' || o.combustivel || ' ' || o.litros || ' L · ' || o.origem || ' → ' || o.destino || ' · estado ' || o.estado));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'rota', 'estado',
      case when v_ntraj < 2 then 'nd' when v_npos = 0 then 'atencao' else 'ok' end,
      'titulo', 'Rota declarada',
      'detalhe', case when v_ntraj < 2 then 'Sem rota declarada nesta operação.'
                      when v_npos = 0 then 'Rota com ' || v_ntraj || ' pontos, mas ainda sem posições recebidas.'
                      else 'Percurso feito: ' || round(coalesce(v_prog, 0)::numeric) || '% da rota declarada.' end));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'desvios', 'estado',
      case when v_ntraj < 2 or v_npos = 0 then 'nd' when v_desvio > v_tol then 'critico' when v_desvio > v_tol / 2 then 'atencao' else 'ok' end,
      'titulo', 'Desvios',
      'detalhe', case when v_ntraj < 2 or v_npos = 0 then 'Sem dados para comparar.'
                      else 'Máximo ' || round(v_desvio::numeric, 2) || ' km da rota (tolerância ' || v_tol || ' km); ' || v_fora || ' leituras fora da tolerância; ' || o.fora_rota_contagem || ' ocorrências registadas.' end));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'paragens', 'estado',
      case when v_npos = 0 then 'nd' when v_susp > 0 then 'critico' when exists (select 1 from jsonb_array_elements(v_par) q where not (q->>'justificada')::boolean) then 'atencao' else 'ok' end,
      'titulo', 'Paragens',
      'detalhe', case when v_npos = 0 then 'Sem posições recebidas.'
                      else v_npar || ' paragens (≥ 2 min); ' || v_susp || ' suspeitas (fora de origem, destino ou posto, ≥ ' || v_pmax || ' min).' end));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'carga', 'estado',
      case when v_var is null then 'nd' when abs(v_var) > v_tmassa then 'critico' else 'ok' end,
      'titulo', 'Carga',
      'detalhe', case when v_var is null then 'Sem peso de referência ou leitura atual.'
                      else 'Variação de peso ' || v_var || '% face à partida (tolerância ' || v_tmassa || '%).' end));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'selos', 'estado',
      case when v_selos = 0 then 'nd' when v_viol > 0 then 'critico' else 'ok' end,
      'titulo', 'Selos',
      'detalhe', case when v_selos = 0 then 'Sem verificações de selos.' else v_selos || ' verificações; ' || v_viol || ' violados.' end));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'postos', 'estado',
      case when o.postos_total is null or o.postos_total = 0 then 'nd' else 'ok' end,
      'titulo', 'Postos', 'detalhe', coalesce(o.postos_validados, 0) || ' de ' || coalesce(o.postos_total, 0) || ' validados.'));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'comunicacao', 'estado',
      case when v_com is null then 'nd' when v_com > 15 then 'critico' else 'ok' end,
      'titulo', 'Comunicação do hardware',
      'detalhe', case when v_com is null then 'O hardware nunca comunicou.' else 'Último sinal há ' || round(v_com) || ' min.' end));
  v_it := v_it || jsonb_build_array(jsonb_build_object('k', 'alertas', 'estado',
      case when v_alert > 0 then 'atencao' else 'ok' end,
      'titulo', 'Alertas', 'detalhe', v_alert || ' por tratar nesta operação.'));

  if exists (select 1 from jsonb_array_elements(v_it) q where q->>'estado' = 'critico') then v_ver := 'critico';
  elsif exists (select 1 from jsonb_array_elements(v_it) q where q->>'estado' = 'atencao') then v_ver := 'atencao'; end if;

  if v_ntraj > 0 then
    v_step := greatest(1, v_ntraj / 150);
    select coalesce(jsonb_agg(o.trajeto -> i order by i), '[]'::jsonb) into v_traj
      from generate_series(0, v_ntraj - 1) i where i % v_step = 0 or i = v_ntraj - 1;
  end if;
  if v_npos > 0 then
    v_step := greatest(1, v_npos / 200);
    select coalesce(jsonb_agg(jsonb_build_array(lat, lng, case when dist > v_tol then 1 else 0 end) order by criado_em), '[]'::jsonb) into v_perc
      from (select *, row_number() over (order by criado_em) rn from _conc_pos) z where rn % v_step = 0 or rn = v_npos;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'titulo', a.titulo, 'detalhe', a.detalhe, 'risco', a.risco, 'estado', a.estado, 'criado_em', a.criado_em) order by a.criado_em desc), '[]'::jsonb)
    into v_alertas from (select * from public.alertas where operacao_id = o.id order by criado_em desc limit 20) a;

  perform public._auditar('Conciliacao consultada', o.id || ' · ' || o.matricula);

  return jsonb_build_object(
    'operacao', jsonb_build_object('id', o.id, 'matricula', o.matricula, 'transportadora', v_transp, 'motorista', v_motorista,
        'combustivel', o.combustivel, 'litros', o.litros, 'origem', o.origem, 'destino', o.destino, 'estado', o.estado,
        'risco', o.risco, 'iniciada_em', o.iniciada_em, 'peso_ref_g', o.peso_ref_g, 'peso_atual_g', o.peso_atual_g),
    'veredito', v_ver, 'itens', v_it, 'paragens', v_par, 'trajeto', v_traj, 'percorrido', v_perc, 'alertas', v_alertas,
    'ultima_posicao', case when v_ult.criado_em is null then null else jsonb_build_object('lat', v_ult.lat, 'lng', v_ult.lng, 'em', v_ult.criado_em, 'vel', v_ult.vel) end,
    'tolerancia_km', v_tol, 'simulado', coalesce(v_sim, false) or coalesce(o.dados_simulados, false));
end $$;

revoke all on function public.conciliacao_operacao(text) from public, anon;
grant execute on function public.conciliacao_operacao(text) to authenticated;