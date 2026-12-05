-- ===== VICTORIA360 · PARTE 45: PONTOS DA PISTA (posto: fiscal; restantes: fiscalizacao central) E SELOS QR (transportadora) =====
create extension if not exists pgcrypto with schema extensions;

create or replace function public.registar_ponto_pista(
  p_tag text, p_nome text, p_tipo text, p_posto text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_tag text := upper(btrim(coalesce(p_tag,'')));
  v_posto text := nullif(btrim(coalesce(p_posto,'')),'');
  v_postos text[];
  v_ctx text := '';
begin
  if v_perfil is null or v_perfil not in ('fiscal','fiscalizacao') then
    raise exception 'Sem permissao para registar pontos da pista';
  end if;
  if v_tag = '' or btrim(coalesce(p_nome,'')) = '' then raise exception 'Etiqueta e nome sao obrigatorios'; end if;
  if p_tipo not in ('origem','posto','bifurcacao','desvio','destino','outro') then raise exception 'Tipo invalido'; end if;

  if v_perfil = 'fiscal' then
    if p_tipo <> 'posto' then
      raise exception 'Sem permissao: so a fiscalizacao central regista pontos que nao sao de posto';
    end if;
    v_postos := public.meus_postos();
    if coalesce(array_length(v_postos, 1), 0) = 0 then
      raise exception 'Sem permissao: precisa de ter um posto atribuido pela fiscalizacao central';
    end if;
    if v_posto is null then raise exception 'Um ponto do tipo posto exige um posto de controlo'; end if;
    if not (v_posto = any(v_postos)) then raise exception 'So pode ligar pontos aos postos que lhe estao atribuidos'; end if;
    v_ctx := ' · posto(s) do fiscal: ' || array_to_string(v_postos, ',');
  else
    if p_tipo = 'posto' then
      raise exception 'Os pontos do tipo posto sao registados pelo fiscal do posto';
    end if;
    v_posto := null;
    v_ctx := ' · fiscalizacao central';
  end if;

  if exists (select 1 from public.pontos_pista where tag = v_tag) then raise exception 'Etiqueta ja registada'; end if;
  insert into public.pontos_pista (tag, nome, tipo, posto_codigo)
  values (v_tag, btrim(p_nome), p_tipo, case when p_tipo = 'posto' then v_posto end);
  perform public._auditar('Ponto da pista registado', v_tag || ' · ' || btrim(p_nome) || ' · ' || p_tipo || v_ctx);
  return v_tag;
end $$;

revoke all on function public.registar_ponto_pista(text, text, text, text) from public, anon;
grant execute on function public.registar_ponto_pista(text, text, text, text) to authenticated;

-- selos QR: gerados pela transportadora, nas suas operacoes, antes da partida
create or replace function public.aplicar_selos(p_operacao text, p_pontos text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  o public.operacoes%rowtype;
  v_pts text[]; v_cod text; v_out jsonb := '[]'::jsonb; i int;
begin
  if public.meu_perfil() is distinct from 'transportadora' then
    raise exception 'Sem permissao: os selos sao gerados pela transportadora';
  end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if o.transportadora_id is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: operacao de outra transportadora';
  end if;
  if o.estado <> 'autorizada' then raise exception 'Os selos aplicam-se antes da partida'; end if;
  select array_agg(btrim(x) order by n) into v_pts
    from unnest(string_to_array(coalesce(p_pontos, ''), ',')) with ordinality as t(x, n) where btrim(x) <> '';
  if v_pts is null then raise exception 'Indique pelo menos um ponto'; end if;
  if array_length(v_pts, 1) > 12 then raise exception 'No maximo 12 selos por operacao'; end if;
  for i in 1 .. array_length(v_pts, 1) loop
    if exists (select 1 from public.selos where operacao_id = o.id and ponto = v_pts[i]) then raise exception 'Ja existe selo em: %', v_pts[i]; end if;
    v_cod := 'S-' || upper(encode(gen_random_bytes(8), 'hex'));
    insert into public.selos (codigo, operacao_id, ponto, aplicado_por) values (v_cod, o.id, v_pts[i], auth.uid());
    v_out := v_out || jsonb_build_object('codigo', v_cod, 'ponto', v_pts[i]);
  end loop;
  perform public._auditar('Selos gerados', o.id || ' · ' || array_length(v_pts, 1)::text || ' selos');
  return v_out;
end $$;

revoke all on function public.aplicar_selos(text, text) from public, anon;
grant execute on function public.aplicar_selos(text, text) to authenticated;

notify pgrst, 'reload schema';