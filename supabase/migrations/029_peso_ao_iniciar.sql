-- ===== VICTORIA360 · PARTE 29: PESO DE SAIDA AUTOMATICO AO INICIAR A VIAGEM =====
do $$ begin
  if to_regprocedure('public._calcular_peso(text,text,numeric)') is null then raise exception 'Aplique primeiro a 028. Nada foi alterado.'; end if;
end $$;

create or replace function public._peso_automatico(p_operacao text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.operacoes%rowtype; c jsonb;
begin
  select * into o from public.operacoes where id = p_operacao for update;
  if not found or o.peso_ref_g is not null or exists (select 1 from public.pesagens where operacao_id = o.id and tipo = 'saida') then return; end if;
  c := public._calcular_peso(o.matricula, o.combustivel::text, o.litros);
  insert into public.pesagens (id, operacao_id, tipo, local_nome, peso_kg, registado_por, observacoes)
  values ('PS-' || lpad(nextval('public.pesagens_seq')::text, 4, '0'), o.id, 'saida', coalesce(o.origem, '—'), (c->>'total_kg')::numeric, auth.uid(),
          'Calculado: carga ' || (c->>'carga_kg') || ' kg + ' || case when (c->>'tara_real')::boolean then 'tara do livrete ' else 'tara estimada ' end || (c->>'tara_kg') || ' kg');
end $$;
revoke all on function public._peso_automatico(text) from public, anon, authenticated;

-- iniciar viagem: em vez de recusar, calcula o peso em falta
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.motorista_iniciar_viagem(text,double precision,double precision)'::regprocedure);
  n := regexp_replace(d, 'raise exception ''A carga ainda nao foi registada[^;]*;', 'perform public._peso_automatico(o.id);');
  if n = d then raise exception 'motorista_iniciar_viagem: texto a substituir nao encontrado'; end if;
  execute n;
end $$;

-- preencher ja as operacoes que estao a aguardar partida
do $$
declare r record;
begin
  for r in select id from public.operacoes where estado = 'autorizada' loop
    begin
      perform public._peso_automatico(r.id);
    exception when others then
      raise warning '%: %', r.id, sqlerrm;
    end;
  end loop;
end $$;

notify pgrst, 'reload schema';

select o.id, p.peso_kg, p.observacoes
  from public.operacoes o left join public.pesagens p on p.operacao_id = o.id and p.tipo = 'saida'
 where o.estado = 'autorizada' order by o.id;