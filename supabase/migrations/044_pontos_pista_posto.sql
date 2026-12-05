-- ===== VICTORIA360 · PARTE 44: PONTOS DA PISTA SO POR FISCAL COM POSTO ATRIBUIDO =====
create or replace function public.meus_postos() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x.p), '{}'::text[]) from (
    select pa.posto_codigo as p
      from public.posto_agentes pa join public.fiscais f on f.id = pa.fiscal_id
     where f.user_id = auth.uid() and f.estado = 'ativo'
    union
    select f.posto_codigo
      from public.fiscais f
     where f.user_id = auth.uid() and f.estado = 'ativo' and f.posto_codigo is not null
  ) x
$$;
revoke all on function public.meus_postos() from public, anon;
grant execute on function public.meus_postos() to authenticated;

create or replace function public.registar_ponto_pista(
  p_tag text, p_nome text, p_tipo text, p_posto text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_tag text := upper(btrim(coalesce(p_tag,'')));
  v_posto text := nullif(btrim(coalesce(p_posto,'')),'');
  v_postos text[];
begin
  if public.meu_perfil() is distinct from 'fiscal' then
    raise exception 'Sem permissao: os pontos da pista sao registados pelo fiscal';
  end if;
  v_postos := public.meus_postos();
  if coalesce(array_length(v_postos, 1), 0) = 0 then
    raise exception 'Sem permissao: precisa de ter um posto atribuido pela fiscalizacao central';
  end if;
  if v_tag = '' or btrim(coalesce(p_nome,'')) = '' then raise exception 'Etiqueta e nome sao obrigatorios'; end if;
  if p_tipo not in ('origem','posto','bifurcacao','desvio','destino','outro') then raise exception 'Tipo invalido'; end if;
  if p_tipo = 'posto' and v_posto is null then raise exception 'Um ponto do tipo posto exige um posto de controlo'; end if;
  if p_tipo = 'posto' and not (v_posto = any(v_postos)) then
    raise exception 'So pode ligar pontos aos postos que lhe estao atribuidos';
  end if;
  if exists (select 1 from public.pontos_pista where tag = v_tag) then raise exception 'Etiqueta ja registada'; end if;
  insert into public.pontos_pista (tag, nome, tipo, posto_codigo)
  values (v_tag, btrim(p_nome), p_tipo, case when p_tipo = 'posto' then v_posto end);
  perform public._auditar('Ponto da pista registado',
    v_tag || ' · ' || btrim(p_nome) || ' · ' || p_tipo || ' · posto(s) do fiscal: ' || array_to_string(v_postos, ','));
  return v_tag;
end $$;

revoke all on function public.registar_ponto_pista(text, text, text, text) from public, anon;
grant execute on function public.registar_ponto_pista(text, text, text, text) to authenticated;

notify pgrst, 'reload schema';