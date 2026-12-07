-- ===== VICTORIA360 · PARTE 47: SALA DE CONTROLO (DADOS DO CENTRO DE COMANDO) =====
do $$ begin
  if to_regprocedure('public._sala_ativa()') is null then raise exception 'Falta a sala de controlo (025). Nada foi alterado.'; end if;
  if to_regclass('public.dispositivo_estados') is null or to_regclass('public.leituras') is null then raise exception 'Faltam as tabelas do hardware (migracao 036_hardware_painel). Nada foi alterado.'; end if;
end $$;

-- estado em tempo real de todas as operacoes ativas
create or replace function public.sala_painel() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_exp timestamptz;
begin
  if public.meu_perfil() is null or public.meu_perfil()::text not in ('regulador', 'admin') or not public._sala_ativa() then
    raise exception 'Sessao da sala terminada. Introduza o codigo outra vez.';
  end if;
  select max(expira_em) into v_exp from public.sala_sessoes where user_id = auth.uid();
  return jsonb_build_object(
    'gerado_em', now(), 'expira_em', v_exp,
    'operacoes', coalesce((
      select jsonb_agg(s.j order by s.ord, s.criado_em desc) from (
        select o.criado_em,
               case o.risco::text when 'critico' then 0 when 'elevado' then 1 when 'moderado' then 2 else 3 end as ord,
               jsonb_build_object(
                 'id', o.id, 'matricula', o.matricula, 'transportadora', t.nome, 'motorista', m.nome,
                 'origem', o.origem, 'destino', o.destino, 'estado', o.estado::text, 'risco', o.risco::text,
                 'progresso', o.progresso, 'litros', o.litros, 'combustivel', o.combustivel::text, 'iniciada_em', o.iniciada_em,
                 'hw_segundos', case when d.ultima_comunicacao is null then null else extract(epoch from now() - d.ultima_comunicacao)::int end,
                 'dispositivo', v.dispositivo_id,
                 'pos', (select jsonb_build_object('lat', p.lat, 'lng', p.lng, 'vel', p.velocidade_kmh, 'simulado', p.simulado, 'em', p.criado_em)
                           from public.posicoes p where p.operacao_id = o.id order by p.criado_em desc limit 1),
                 'rasto', (select coalesce(jsonb_agg(jsonb_build_array(r.lat, r.lng) order by r.criado_em), '[]'::jsonb)
                             from (select lat, lng, criado_em from public.posicoes where operacao_id = o.id order by criado_em desc limit 40) r),
                 'vels', (select coalesce(jsonb_agg(round(coalesce(r.velocidade_kmh, 0)::numeric) order by r.criado_em), '[]'::jsonb)
                            from (select velocidade_kmh, criado_em from public.posicoes where operacao_id = o.id order by criado_em desc limit 30) r),
                 'hw', (select jsonb_build_object('rede', e.rede, 'rssi', e.rssi, 'bateria', e.bateria_pct, 'satelites', e.satelites, 'gnss_ok', e.gnss_ok, 'em', e.criado_em)
                          from public.dispositivo_estados e where e.dispositivo_id = v.dispositivo_id order by e.criado_em desc limit 1),
                 'temp', (select l.valor from public.leituras l where l.dispositivo_id = v.dispositivo_id and l.tipo = 'temperatura' order by l.criado_em desc limit 1),
                 'nivel', (select l.valor from public.leituras l where l.dispositivo_id = v.dispositivo_id and l.tipo = 'nivel' order by l.criado_em desc limit 1),
                 'alertas', (select count(*) from public.alertas a where a.operacao_id = o.id and a.estado::text in ('nova', 'em_analise', 'encaminhada'))
               ) as j
          from public.operacoes o
          left join public.transportadoras t on t.id = o.transportadora_id
          left join public.motoristas m on m.id = o.motorista_id
          left join public.viaturas v on v.matricula = o.matricula
          left join public.dispositivos d on d.id = v.dispositivo_id
         where o.estado::text not in ('concluida', 'cancelada')) s), '[]'::jsonb),
    'alertas', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo::text, 'titulo', a.titulo, 'detalhe', a.detalhe, 'matricula', a.matricula,
                                          'operacao_id', a.operacao_id, 'risco', a.risco::text, 'estado', a.estado::text, 'criado_em', a.criado_em) order by a.criado_em desc)
        from (select * from public.alertas where estado::text in ('nova', 'em_analise', 'encaminhada') order by criado_em desc limit 80) a), '[]'::jsonb),
    'eventos', coalesce((
      select jsonb_agg(jsonb_build_object('operacao_id', e.operacao_id, 'tipo', e.tipo, 'detalhe', e.detalhe, 'simulado', e.simulado, 'criado_em', e.criado_em) order by e.criado_em desc)
        from (select * from public.eventos_maquete order by criado_em desc limit 80) e), '[]'::jsonb),
    'concluidas_hoje', (select count(*) from public.operacoes where estado::text = 'concluida' and criado_em >= date_trunc('day', now() at time zone 'Africa/Luanda') at time zone 'Africa/Luanda'),
    'postos', coalesce((select jsonb_agg(jsonb_build_object('codigo', p.codigo, 'nome', p.nome, 'lat', p.lat, 'lng', p.lng, 'estado', p.estado::text, 'hoje', p.fiscalizacoes_hoje) order by p.nome)
                          from public.postos p), '[]'::jsonb)
  );
end $$;

-- trajetos autorizados e locais de origem/destino (muda pouco: o ecra pede so quando o conjunto de operacoes muda)
create or replace function public.sala_rotas() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.meu_perfil() is null or public.meu_perfil()::text not in ('regulador', 'admin') or not public._sala_ativa() then
    raise exception 'Sessao da sala terminada. Introduza o codigo outra vez.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('operacao_id', o.id, 'trajeto', o.trajeto,
             'origem', case when lo.id is null then null else jsonb_build_object('nome', lo.nome, 'lat', lo.lat, 'lng', lo.lng) end,
             'destino', case when ld.id is null then null else jsonb_build_object('nome', ld.nome, 'lat', ld.lat, 'lng', ld.lng) end))
      from public.operacoes o
      left join public.locais lo on lo.id = o.origem_id
      left join public.locais ld on ld.id = o.destino_id
     where o.estado::text not in ('concluida', 'cancelada')), '[]'::jsonb);
end $$;

-- percurso completo de uma operacao, para repetir no mapa
create or replace function public.sala_historico(p_operacao text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.meu_perfil() is null or public.meu_perfil()::text not in ('regulador', 'admin') or not public._sala_ativa() then
    raise exception 'Sessao da sala terminada. Introduza o codigo outra vez.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('lat', x.lat, 'lng', x.lng, 'vel', x.velocidade_kmh, 'em', x.criado_em) order by x.criado_em)
      from (select lat, lng, velocidade_kmh, criado_em from public.posicoes where operacao_id = p_operacao order by criado_em desc limit 800) x), '[]'::jsonb);
end $$;

revoke execute on function public.sala_painel(), public.sala_rotas(), public.sala_historico(text) from public, anon;
grant execute on function public.sala_painel(), public.sala_rotas(), public.sala_historico(text) to authenticated;
notify pgrst, 'reload schema';