-- ===== VICTORIA360 · PARTE 52: HORARIO DO TURNO DEFINIDO AO CRIAR A ESCALA =====
drop function if exists public.central_criar_escala(text, text, text, date[]);

create or replace function public.central_criar_escala(p_nome text, p_posto text, p_inicio text, p_fim text, p_datas date[]) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_datas date[]; v_id bigint;
  v_ini time; v_fim time; v_min int; v_cod text;
begin
  perform public._so_central();
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Indique o nome da escala'; end if;
  if not exists (select 1 from public.postos where codigo = p_posto) then raise exception 'Posto inexistente'; end if;
  if coalesce(p_inicio, '') !~ '^\d{2}:\d{2}$' or coalesce(p_fim, '') !~ '^\d{2}:\d{2}$' then
    raise exception 'Indique a hora de inicio e de fim do turno (HH:MM)';
  end if;
  v_ini := p_inicio::time;
  v_fim := p_fim::time;
  if v_ini = v_fim then raise exception 'O inicio e o fim do turno nao podem ser iguais'; end if;
  v_min := (extract(epoch from (case when v_fim > v_ini then v_fim - v_ini else v_fim - v_ini + interval '24 hours' end)) / 60)::int;
  if v_min < 60 or v_min > 960 then raise exception 'O turno deve durar entre 1 e 16 horas'; end if;
  v_cod := left(v_ini::text, 5) || '-' || left(v_fim::text, 5);
  insert into public.turnos (codigo, nome, inicio, fim)
  values (v_cod, left(v_ini::text, 5) || '–' || left(v_fim::text, 5), v_ini, v_fim)
  on conflict (codigo) do nothing;

  select array_agg(distinct d order by d) into v_datas from unnest(coalesce(p_datas, '{}')) as d;
  if v_datas is null then raise exception 'Escolha pelo menos um dia'; end if;
  if array_length(v_datas, 1) > 62 then raise exception 'No maximo 62 dias por escala'; end if;
  if v_datas[1] < v_hoje then raise exception 'Nao se cria uma escala com dias passados (%)', v_datas[1]; end if;
  insert into public.escala_modelos (nome, posto_codigo, turno, datas, criado_por)
  values (btrim(p_nome), p_posto, v_cod, v_datas, auth.uid()) returning id into v_id;
  perform public._auditar('Escala criada', v_id::text || ' · ' || btrim(p_nome) || ' · ' || p_posto || ' · ' || v_cod || ' · ' || array_length(v_datas, 1)::text || ' dias');
  return v_id;
end $$;

revoke all on function public.central_criar_escala(text, text, text, text, date[]) from public, anon;
grant execute on function public.central_criar_escala(text, text, text, text, date[]) to authenticated;

notify pgrst, 'reload schema';