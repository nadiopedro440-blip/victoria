-- ===== VICTORIA360 · PARTE 30: RAIO DE PARTIDA CONFIGURAVEL =====
insert into public.parametros (chave, valor) values ('raio_partida_km', 2) on conflict (chave) do nothing;

do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.motorista_iniciar_viagem(text,double precision,double precision)'::regprocedure);
  n := replace(d, 'if v_km > 2 then', $a$if v_km > coalesce((select valor from public.parametros where chave = 'raio_partida_km'), 2) then$a$);
  if n = d then raise exception 'motorista_iniciar_viagem: texto a substituir nao encontrado'; end if;
  execute n;
end $$;

notify pgrst, 'reload schema';