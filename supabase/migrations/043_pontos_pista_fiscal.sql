-- ===== VICTORIA360 · PARTE 43: PONTOS DA PISTA PELO FISCAL; POSTOS E FICHAS SO PELA FISCALIZACAO CENTRAL =====
create or replace function public.registar_ponto_pista(
  p_tag text, p_nome text, p_tipo text, p_posto text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_tag text := upper(btrim(coalesce(p_tag,'')));
  v_posto text := nullif(btrim(coalesce(p_posto,'')),'');
begin
  if public.meu_perfil() is distinct from 'fiscal' then
    raise exception 'Sem permissao: os pontos da pista sao registados pelo fiscal';
  end if;
  if v_tag = '' or btrim(coalesce(p_nome,'')) = '' then raise exception 'Etiqueta e nome sao obrigatorios'; end if;
  if p_tipo not in ('origem','posto','bifurcacao','desvio','destino','outro') then raise exception 'Tipo invalido'; end if;
  if p_tipo = 'posto' and v_posto is null then raise exception 'Um ponto do tipo posto exige um posto de controlo'; end if;
  if v_posto is not null and not exists (select 1 from public.postos where codigo = v_posto) then
    raise exception 'Posto inexistente';
  end if;
  if exists (select 1 from public.pontos_pista where tag = v_tag) then raise exception 'Etiqueta ja registada'; end if;
  insert into public.pontos_pista (tag, nome, tipo, posto_codigo)
  values (v_tag, btrim(p_nome), p_tipo, case when p_tipo = 'posto' then v_posto end);
  perform public._auditar('Ponto da pista registado', v_tag || ' · ' || btrim(p_nome) || ' · ' || p_tipo);
  return v_tag;
end $$;

-- a ficha do fiscal e criada por central_criar_fiscal; a funcao antiga do admin deixa de ser chamavel
revoke execute on function public.registar_fiscal(text, text, text, text, text, text) from public, anon, authenticated;

-- seguranca: aborta se a 041 (postos so pela fiscalizacao central) nao foi aplicada
do $$
begin
  if position('fiscalizacao' in pg_get_functiondef('public.registar_posto(text,double precision,double precision)'::regprocedure)) = 0 then
    raise exception 'registar_posto ainda aceita o admin: aplique primeiro a 041.';
  end if;
end $$;

revoke all on function public.registar_ponto_pista(text, text, text, text) from public, anon;
grant execute on function public.registar_ponto_pista(text, text, text, text) to authenticated;

notify pgrst, 'reload schema';