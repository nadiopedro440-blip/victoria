-- ===== VICTORIA360 · PARTE 37: VISAO COMPLETA DA SALA DE CONTROLO =====
do $$ begin
  if to_regprocedure('public._sala_ativa()') is null then raise exception 'Aplique primeiro a 025. Nada foi alterado.'; end if;
end $$;

create or replace function public.sala_visao() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.meu_perfil() is null or public.meu_perfil()::text not in ('regulador', 'admin') or not public._sala_ativa() then
    raise exception 'Sessao da sala terminada. Introduza o codigo outra vez.';
  end if;
  return jsonb_build_object(
    'gerado_em', now(),
    'concluidas_hoje', (select count(*) from public.operacoes where estado::text = 'concluida' and criado_em >= date_trunc('day', now() at time zone 'Africa/Luanda') at time zone 'Africa/Luanda'),
    'operacoes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'matricula', o.matricula, 'transportadora', t.nome, 'motorista', m.nome,
        'origem', o.origem, 'destino', o.destino, 'estado', o.estado::text, 'risco', o.risco::text,
        'progresso', o.progresso, 'criado_em', o.criado_em,
        'peso_ref_g', o.peso_ref_g, 'peso_atual_g', o.peso_atual_g, 'litros', o.litros,
        'hw_segundos', case when d.ultima_comunicacao is null then null else extract(epoch from now() - d.ultima_comunicacao)::int end,
        'alertas_abertos', (select count(*) from public.alertas a where a.operacao_id = o.id and a.estado::text in ('nova', 'em_analise', 'encaminhada')),
        'trajeto', o.trajeto,
        'o', case when lo.id is null then null else jsonb_build_object('nome', lo.nome, 'lat', lo.lat, 'lng', lo.lng) end,
        'd', case when ld.id is null then null else jsonb_build_object('nome', ld.nome, 'lat', ld.lat, 'lng', ld.lng) end,
        'pos', (select jsonb_build_object('lat', p.lat, 'lng', p.lng, 'vel', p.velocidade_kmh, 'simulado', p.simulado, 'em', p.criado_em)
                  from public.posicoes p where p.operacao_id = o.id order by p.criado_em desc limit 1),
        'rasto', (select jsonb_agg(jsonb_build_array(r.lat, r.lng) order by r.criado_em)
                    from (select p.lat, p.lng, p.criado_em from public.posicoes p where p.operacao_id = o.id order by p.criado_em desc limit 60) r)
      ))
        from public.operacoes o
        left join public.transportadoras t on t.id = o.transportadora_id
        left join public.motoristas m on m.id = o.motorista_id
        left join public.viaturas v on v.matricula = o.matricula
        left join public.dispositivos d on d.id = v.dispositivo_id
        left join public.locais lo on lo.id = o.origem_id
        left join public.locais ld on ld.id = o.destino_id
       where o.estado::text not in ('concluida', 'cancelada')), '[]'::jsonb),
    'postos', coalesce((select jsonb_agg(jsonb_build_object('codigo', codigo, 'nome', nome, 'lat', lat, 'lng', lng, 'estado', estado::text)) from public.postos), '[]'::jsonb),
    'alertas', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo::text, 'titulo', a.titulo, 'detalhe', a.detalhe, 'matricula', a.matricula,
                                          'operacao_id', a.operacao_id, 'risco', a.risco::text, 'estado', a.estado::text, 'criado_em', a.criado_em) order by a.criado_em desc)
        from (select * from public.alertas where estado::text in ('nova', 'em_analise', 'encaminhada') order by criado_em desc limit 80) a), '[]'::jsonb),
    'eventos', coalesce((
      select jsonb_agg(jsonb_build_object('operacao_id', e.operacao_id, 'tipo', e.tipo, 'detalhe', e.detalhe, 'simulado', e.simulado, 'criado_em', e.criado_em) order by e.criado_em desc)
        from (select * from public.eventos_maquete order by criado_em desc limit 150) e), '[]'::jsonb));
end $$;

revoke all on function public.sala_visao() from public, anon;
grant execute on function public.sala_visao() to authenticated;
notify pgrst, 'reload schema';