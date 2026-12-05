-- ===== VICTORIA360 · PARTE 27: A TRANSPORTADORA DECLARA O PESO DE SAIDA =====
create or replace function public.declarar_carga(p_operacao text, p_peso_kg numeric) returns text
language plpgsql security definer set search_path = public as $$
declare o public.operacoes%rowtype; v_id text;
begin
  if public.meu_perfil() is distinct from 'transportadora' then raise exception 'So a transportadora declara a carga'; end if;
  if p_peso_kg is null or p_peso_kg <= 0 or p_peso_kg > 100000 then raise exception 'Indique o peso de saida em kg'; end if;
  select * into o from public.operacoes where id = p_operacao for update;
  if not found or o.transportadora_id is distinct from public.minha_transportadora() then raise exception 'Operacao inexistente ou de outra transportadora'; end if;
  if o.estado <> 'autorizada' then raise exception 'O peso de saida so se declara antes da partida'; end if;
  if exists (select 1 from public.pesagens where operacao_id = o.id and tipo = 'saida') then raise exception 'Esta operacao ja tem peso de saida'; end if;
  v_id := 'PS-' || lpad(nextval('public.pesagens_seq')::text, 4, '0');
  insert into public.pesagens (id, operacao_id, tipo, local_nome, peso_kg, registado_por, observacoes)
  values (v_id, o.id, 'saida', coalesce(o.origem, '—'), p_peso_kg, auth.uid(), 'Declarado pela transportadora');
  perform public._auditar('Peso de saida declarado pela transportadora', v_id || ' · ' || o.id || ' · ' || round(p_peso_kg, 0)::text || ' kg');
  return v_id;
end $$;

-- criar a operacao e declarar o peso no mesmo passo (ou ficam os dois, ou nenhum)
create or replace function public.criar_operacao_declarada(
  p_matricula text, p_combustivel text, p_litros int, p_origem_id text, p_destino_id text,
  p_rota text default '', p_trajeto jsonb default null, p_nome_rota text default '', p_peso_kg numeric default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := public.criar_operacao_completa(p_matricula, p_combustivel, p_litros, p_origem_id, p_destino_id, p_rota, p_trajeto, p_nome_rota);
  perform public.declarar_carga(r->>'id', p_peso_kg);
  return r;
end $$;

revoke all on function public.criar_operacao_completa(text,text,int,text,text,text,jsonb,text) from public, anon, authenticated;
revoke all on function public.declarar_carga(text,numeric) from public, anon;
revoke all on function public.criar_operacao_declarada(text,text,int,text,text,text,jsonb,text,numeric) from public, anon;
grant execute on function public.declarar_carga(text,numeric) to authenticated;
grant execute on function public.criar_operacao_declarada(text,text,int,text,text,text,jsonb,text,numeric) to authenticated;

do $$
declare d text; n text;
begin
  -- o fiscal deixa de registar a saida; continua a pesar no posto e no destino
  d := pg_get_functiondef('public.registar_pesagem(text,text,text,numeric,text)'::regprocedure);
  n := replace(d, $a$v_demo or v_perfil = 'fiscal' or$a$, $b$v_demo or (p_tipo = 'destino' and v_perfil = 'fiscal') or$b$);
  if n = d then raise exception 'registar_pesagem: texto a substituir nao encontrado'; end if;
  execute n;

  d := pg_get_functiondef('public.motorista_iniciar_viagem(text,double precision,double precision)'::regprocedure);
  n := replace(d, 'Aguarde o terminal.', 'A transportadora tem de declarar o peso de saida.');
  n := replace(n, 'Peca ao fiscal no terminal que registe a pesagem de saida.', 'A transportadora tem de declarar o peso de saida.');
  execute n;
end $$;

notify pgrst, 'reload schema';