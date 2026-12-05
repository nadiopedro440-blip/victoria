-- ===== VICTORIA360 · PARTE 36: INDICADORES DO REGULADOR =====
create or replace function public.regulador_painel(p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_dias int := case when p_dias in (7, 30, 90, 365) then p_dias else 30 end;
  v_tz text := 'Africa/Luanda';
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_ini timestamptz;
  v_ant timestamptz;
  v_un text;
begin
  if public.meu_perfil() is null or public.meu_perfil()::text not in ('regulador', 'admin') then
    raise exception 'Sem permissao';
  end if;
  v_ini := (v_hoje - (v_dias - 1))::timestamp at time zone v_tz;
  v_ant := v_ini - make_interval(days => v_dias);
  v_un := case when v_dias <= 30 then 'day' when v_dias <= 90 then 'week' else 'month' end;

  return (
  with ops as (
    select o.id, o.transportadora_id, o.combustivel::text as combustivel, coalesce(o.litros, 0)::numeric as litros,
           o.litros_recebidos::numeric as recebidos, o.origem::text as origem, o.destino::text as destino,
           o.estado::text as estado, o.risco::text as risco, o.criado_em
      from public.operacoes o
     where o.criado_em >= v_ant and o.estado::text <> 'cancelada'
  ),
  atual as (select * from ops where criado_em >= v_ini),
  anterior as (select * from ops where criado_em < v_ini),
  al as (select a.tipo::text as tipo, a.risco::text as risco, a.operacao_id, a.criado_em from public.alertas a where a.criado_em >= v_ant),
  al_atual as (select * from al where criado_em >= v_ini),
  fi as (select f.posto_codigo, f.resultado::text as resultado, f.criado_em from public.fiscalizacoes f where f.criado_em >= v_ant),
  baldes as (
    select g::date as d
      from generate_series(date_trunc(v_un, (v_ini at time zone v_tz)), date_trunc(v_un, v_hoje::timestamp), ('1 ' || v_un)::interval) g
  )
  select jsonb_build_object(
    'dias', v_dias, 'unidade', v_un, 'gerado_em', now(),
    'kpi', jsonb_build_object(
      'operacoes', (select count(*) from atual), 'operacoes_ant', (select count(*) from anterior),
      'litros', (select coalesce(sum(litros), 0) from atual), 'litros_ant', (select coalesce(sum(litros), 0) from anterior),
      'alertas', (select count(*) from al_atual), 'alertas_ant', (select count(*) from al where criado_em < v_ini),
      'fiscalizacoes', (select count(*) from fi where criado_em >= v_ini), 'fiscalizacoes_ant', (select count(*) from fi where criado_em < v_ini),
      'conformidade', (select round(100.0 * count(*) filter (where risco not in ('elevado', 'critico')) / nullif(count(*), 0), 1) from atual),
      'conformidade_ant', (select round(100.0 * count(*) filter (where risco not in ('elevado', 'critico')) / nullif(count(*), 0), 1) from anterior),
      'concluidas', (select count(*) from atual where estado = 'concluida'),
      'diferenca_litros', (select coalesce(sum(litros - recebidos), 0) from atual where estado = 'concluida' and recebidos is not null),
      'entregas_medidas', (select count(*) from atual where estado = 'concluida' and recebidos is not null)
    ),
    'agora', jsonb_build_object(
      'em_curso', (select count(*) from public.operacoes where estado::text not in ('concluida', 'cancelada')),
      'retidas', (select count(*) from public.operacoes where estado::text = 'retida'),
      'alertas_abertos', (select count(*) from public.alertas where estado::text in ('nova', 'em_analise', 'encaminhada')),
      'criticos', (select count(*) from public.alertas where estado::text in ('nova', 'em_analise', 'encaminhada') and risco::text = 'critico'),
      'estados', coalesce((select jsonb_agg(jsonb_build_object('nome', e, 'valor', n) order by n desc)
                   from (select estado::text as e, count(*) as n from public.operacoes where estado::text not in ('concluida', 'cancelada') group by 1) x), '[]'::jsonb)
    ),
    'serie', coalesce((select jsonb_agg(jsonb_build_object(
        'data', b.d,
        'operacoes', (select count(*) from atual o where date_trunc(v_un, o.criado_em at time zone v_tz)::date = b.d),
        'com_alerta', (select count(*) from atual o where date_trunc(v_un, o.criado_em at time zone v_tz)::date = b.d
                        and exists (select 1 from public.alertas a where a.operacao_id = o.id)),
        'alertas', (select count(*) from al_atual a where date_trunc(v_un, a.criado_em at time zone v_tz)::date = b.d),
        'fiscalizacoes', (select count(*) from fi f where f.criado_em >= v_ini and date_trunc(v_un, f.criado_em at time zone v_tz)::date = b.d),
        'litros', (select coalesce(sum(o.litros), 0) from atual o where date_trunc(v_un, o.criado_em at time zone v_tz)::date = b.d)
      ) order by b.d) from baldes b), '[]'::jsonb),
    'combustivel', coalesce((select jsonb_agg(jsonb_build_object('nome', c, 'litros', l, 'operacoes', n) order by c)
        from (select coalesce(nullif(combustivel, ''), 'Não indicado') as c, sum(litros) as l, count(*) as n from atual group by 1) x), '[]'::jsonb),
    'risco', coalesce((select jsonb_object_agg(r, n) from (select risco as r, count(*) as n from atual where risco is not null group by 1) x), '{}'::jsonb),
    'alertas_tipo', coalesce((select jsonb_agg(jsonb_build_object('nome', t, 'valor', n) order by n desc, t)
        from (select tipo as t, count(*) as n from al_atual group by 1 order by 2 desc, 1 limit 7) x), '[]'::jsonb),
    'postos', coalesce((select jsonb_agg(to_jsonb(x) order by x.total desc, x.nome)
        from (select coalesce(p.nome, f.posto_codigo, 'Sem posto')::text as nome, count(*) as total,
                     count(*) filter (where f.resultado = 'aprovada') as aprovada,
                     count(*) filter (where f.resultado = 'aprovada_obs') as observacoes,
                     count(*) filter (where f.resultado not in ('aprovada', 'aprovada_obs', 'retida')) as outras,
                     count(*) filter (where f.resultado = 'retida') as retida
                from fi f left join public.postos p on p.codigo = f.posto_codigo
               where f.criado_em >= v_ini group by 1 order by 2 desc limit 8) x), '[]'::jsonb),
    'rotas', coalesce((select jsonb_agg(jsonb_build_object('nome', r, 'litros', l, 'operacoes', n) order by l desc, r)
        from (select coalesce(origem, '?') || ' → ' || coalesce(destino, '?') as r, sum(litros) as l, count(*) as n
                from atual group by 1 order by 2 desc, 1 limit 6) x), '[]'::jsonb),
    'transportadoras', coalesce((select jsonb_agg(to_jsonb(x) order by x.operacoes desc, x.nome)
        from (select t.id::text as id, t.nome::text as nome, t.estado::text as licenca,
                     (select count(*) from public.viaturas v where v.transportadora_id = t.id) as viaturas,
                     count(o.id) as operacoes, coalesce(sum(o.litros), 0) as litros,
                     count(o.id) filter (where o.risco in ('elevado', 'critico')) as com_risco,
                     (select count(*) from al_atual a join atual o2 on o2.id = a.operacao_id where o2.transportadora_id = t.id) as alertas,
                     round(100.0 * count(o.id) filter (where o.risco not in ('elevado', 'critico')) / nullif(count(o.id), 0), 1) as conformidade
                from public.transportadoras t left join atual o on o.transportadora_id = t.id
               group by t.id, t.nome, t.estado) x), '[]'::jsonb),
    'calor', coalesce((select jsonb_agg(jsonb_build_object('dia', d, 'bloco', b, 'valor', n))
        from (select extract(isodow from criado_em at time zone v_tz)::int as d,
                     (extract(hour from criado_em at time zone v_tz)::int / 4) as b, count(*) as n
                from al_atual group by 1, 2) x), '[]'::jsonb),
    'recentes', coalesce((select jsonb_agg(to_jsonb(x) order by x.criado_em desc)
        from (select a.id::text as id, a.titulo::text as titulo, a.matricula::text as matricula, a.risco::text as risco, a.criado_em
                from public.alertas a where a.estado::text in ('nova', 'em_analise', 'encaminhada') order by a.criado_em desc limit 6) x), '[]'::jsonb)
  ));
end $$;
revoke execute on function public.regulador_painel(int) from public, anon;
grant execute on function public.regulador_painel(int) to authenticated;
notify pgrst, 'reload schema';