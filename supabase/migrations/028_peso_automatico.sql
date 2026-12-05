-- ===== VICTORIA360 · PARTE 28: PESO DE SAIDA CALCULADO AUTOMATICAMENTE =====
do $$ begin
  if to_regprocedure('public.declarar_carga(text,numeric)') is null then raise exception 'Aplique primeiro a 027. Nada foi alterado.'; end if;
end $$;

alter table public.viaturas add column if not exists tara_kg numeric;

create or replace function public._calcular_peso(p_matricula text, p_combustivel text, p_litros numeric) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_cap numeric; v_tara numeric; v_real boolean; v_dens numeric; v_l numeric;
begin
  select capacidade, tara_kg into v_cap, v_tara from public.viaturas where matricula = p_matricula;
  if v_cap is null or v_cap <= 0 then raise exception 'A viatura nao tem capacidade registada'; end if;
  v_l := coalesce(p_litros, v_cap);
  if v_l <= 0 or v_l > v_cap then raise exception 'Os litros tem de estar entre 1 e a capacidade da viatura (% L)', v_cap; end if;
  v_dens := case when p_combustivel ilike 'gas_leo' then 0.84 when p_combustivel ilike 'gasolina' then 0.745 when p_combustivel ilike 'petr%' then 0.80 end;
  if v_dens is null then raise exception 'Combustivel sem densidade definida: %', p_combustivel; end if;
  v_real := v_tara is not null;
  v_tara := coalesce(v_tara, round(2500 + 0.35 * v_cap, -2));
  return jsonb_build_object('carga_kg', round(v_l * v_dens), 'tara_kg', v_tara, 'tara_real', v_real,
                            'total_kg', round(v_tara + v_l * v_dens), 'densidade', v_dens);
end $$;

create or replace function public.estimar_peso(p_matricula text, p_combustivel text, p_litros numeric default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil();
begin
  if v_perfil is null or v_perfil not in ('admin','regulador','fiscal','transportadora') then raise exception 'Sem permissao'; end if;
  if v_perfil = 'transportadora' and not exists (select 1 from public.viaturas where matricula = p_matricula and transportadora_id = public.minha_transportadora()) then
    raise exception 'Sem permissao: viatura de outra transportadora';
  end if;
  return public._calcular_peso(p_matricula, p_combustivel, p_litros);
end $$;

create or replace function public.definir_tara(p_matricula text, p_tara numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is distinct from 'transportadora' then raise exception 'So a transportadora regista a tara'; end if;
  if p_tara is null or p_tara < 1000 or p_tara > 40000 then raise exception 'Tara invalida (1000 a 40000 kg)'; end if;
  update public.viaturas set tara_kg = p_tara where matricula = p_matricula and transportadora_id = public.minha_transportadora();
  if not found then raise exception 'Viatura inexistente ou de outra transportadora'; end if;
  perform public._auditar('Tara registada', p_matricula || ' · ' || p_tara::text || ' kg');
end $$;

create or replace function public.estimar_carga(p_operacao text) returns text
language plpgsql security definer set search_path = public as $$
declare o public.operacoes%rowtype; c jsonb; v_id text;
begin
  if public.meu_perfil() is distinct from 'transportadora' then raise exception 'Sem permissao'; end if;
  select * into o from public.operacoes where id = p_operacao for update;
  if not found or o.transportadora_id is distinct from public.minha_transportadora() then raise exception 'Operacao inexistente ou de outra transportadora'; end if;
  if o.estado <> 'autorizada' then raise exception 'O peso de saida so se regista antes da partida'; end if;
  if exists (select 1 from public.pesagens where operacao_id = o.id and tipo = 'saida') then raise exception 'Esta operacao ja tem peso de saida'; end if;
  c := public._calcular_peso(o.matricula, o.combustivel::text, o.litros);
  v_id := 'PS-' || lpad(nextval('public.pesagens_seq')::text, 4, '0');
  insert into public.pesagens (id, operacao_id, tipo, local_nome, peso_kg, registado_por, observacoes)
  values (v_id, o.id, 'saida', coalesce(o.origem, '—'), (c->>'total_kg')::numeric, auth.uid(),
          'Calculado: carga ' || (c->>'carga_kg') || ' kg + ' || case when (c->>'tara_real')::boolean then 'tara do livrete ' else 'tara estimada ' end || (c->>'tara_kg') || ' kg');
  perform public._auditar('Peso de saida calculado', v_id || ' · ' || o.id || ' · ' || (c->>'total_kg') || ' kg');
  return v_id;
end $$;

create or replace function public.criar_operacao_estimada(
  p_matricula text, p_combustivel text, p_litros int, p_origem_id text, p_destino_id text,
  p_rota text default '', p_trajeto jsonb default null, p_nome_rota text default ''
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := public.criar_operacao_completa(p_matricula, p_combustivel, p_litros, p_origem_id, p_destino_id, p_rota, p_trajeto, p_nome_rota);
  perform public.estimar_carga(r->>'id');
  return r;
end $$;

-- o peso manual deixa de existir
revoke all on function public.declarar_carga(text,numeric) from public, anon, authenticated;
revoke all on function public.criar_operacao_declarada(text,text,int,text,text,text,jsonb,text,numeric) from public, anon, authenticated;
revoke all on function public._calcular_peso(text,text,numeric) from public, anon, authenticated;
revoke all on function public.estimar_peso(text,text,numeric), public.definir_tara(text,numeric), public.estimar_carga(text),
  public.criar_operacao_estimada(text,text,int,text,text,text,jsonb,text) from public, anon;
grant execute on function public.estimar_peso(text,text,numeric), public.definir_tara(text,numeric), public.estimar_carga(text),
  public.criar_operacao_estimada(text,text,int,text,text,text,jsonb,text) to authenticated;

-- com tara apenas estimada, a tolerancia nas pesagens sobe para 15%
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.registar_pesagem(text,text,text,numeric,text)'::regprocedure);
  n := replace(d, $a$v_tol := coalesce(v_tol, 2);$a$,
    $b$v_tol := coalesce(v_tol, 2);
    if exists (select 1 from public.pesagens where operacao_id = o.id and tipo = 'saida' and observacoes like '%tara estimada%') then v_tol := greatest(v_tol, 15); end if;$b$);
  if n = d then raise exception 'registar_pesagem: texto a substituir nao encontrado'; end if;
  execute n;
end $$;

notify pgrst, 'reload schema';