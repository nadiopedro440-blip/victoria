-- ===== VICTORIA360 · PARTE 37: POSICAO GPS DO DISPOSITIVO =====
create or replace function public.dispositivo_gps(
  p_dispositivo text, p_chave text, p_lat double precision, p_lng double precision,
  p_satelites int default null, p_simulado boolean default false
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_hash text; v_mat text; o public.operacoes%rowtype; d record; v_km double precision;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then
    raise exception 'Dispositivo ou chave invalidos';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -18.1 and -4.3 or p_lng not between 11.6 and 24.2 then
    return jsonb_build_object('erro', 'posicao fora de Angola');
  end if;
  update public.dispositivos set ultima_comunicacao = now(), sinal_gnss = true where id = p_dispositivo;

  select matricula into v_mat from public.viaturas where dispositivo_id = p_dispositivo;
  if v_mat is null then return jsonb_build_object('ok', true, 'registada', false); end if;
  select * into o from public.operacoes
   where matricula = v_mat and estado in ('em_transito','com_anomalia','em_fiscalizacao','retida','em_descarga')
   order by criado_em desc limit 1;
  if not found then return jsonb_build_object('ok', true, 'registada', false); end if;

  insert into public.posicoes (operacao_id, dispositivo_id, lat, lng, simulado)
  values (o.id, p_dispositivo, p_lat, p_lng, p_simulado);

  if o.estado in ('em_transito','com_anomalia') and o.destino_id is not null then
    select lat, lng into d from public.locais where id = o.destino_id;
    if d.lat is not null then
      v_km := public._km(p_lat, p_lng, d.lat, d.lng);
      if v_km <= 0.3 then
        update public.operacoes set estado = 'em_descarga', progresso = 100 where id = o.id;
        perform public._auditar('Chegada ao destino (GPS)', o.id || ' · ' || round(v_km::numeric * 1000)::text || ' m');
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'registada', true);
end $$;

revoke all on function public.dispositivo_gps(text, text, double precision, double precision, int, boolean) from public;
grant execute on function public.dispositivo_gps(text, text, double precision, double precision, int, boolean) to anon, authenticated;
notify pgrst, 'reload schema';