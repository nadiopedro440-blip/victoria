-- ===== VICTORIA360 · PARTE 41: SO A FISCALIZACAO CENTRAL REGISTA POSTOS =====
create or replace function public.registar_posto(p_nome text, p_lat double precision, p_lng double precision) returns text
language plpgsql security definer set search_path = public as $$
declare v_id text; v_nome text := btrim(coalesce(p_nome, ''));
begin
  if public.meu_perfil() is distinct from 'fiscalizacao' then
    raise exception 'Sem permissao: os postos sao registados pela fiscalizacao central';
  end if;
  if v_nome = '' then raise exception 'Nome obrigatorio'; end if;
  if p_lat is null or p_lng is null or p_lat not between -18.1 and -4.3 or p_lng not between 11.6 and 24.2 then
    raise exception 'Coordenadas invalidas ou fora de Angola';
  end if;
  if exists (select 1 from public.postos where abs(lat - p_lat) < 0.0003 and abs(lng - p_lng) < 0.0003) then
    raise exception 'Ja existe um posto a menos de 30 m';
  end if;
  v_id := 'PC-' || lpad(nextval('public.postos_seq')::text, 3, '0');
  insert into public.postos (codigo, nome, lat, lng) values (v_id, v_nome, p_lat, p_lng);
  perform public._auditar('Posto registado', v_id || ' · ' || v_nome);
  return v_id;
end $$;

notify pgrst, 'reload schema';