-- ===== VICTORIA360 · PARTE 18: PESAGENS, SELOS QR, INSPECAO, ALERTAS DO CAMIAO, PERFIS, CONSULTAS, CADASTROS POR FUNCOES =====
create extension if not exists pgcrypto with schema extensions;

-- seguranca: nenhuma funcao sem security definer pode escrever nos cadastros
do $$
declare r record; lista text := '';
begin
  for r in
    select p.oid::regprocedure as f from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and not p.prosecdef
       and p.prosrc ~* '(insert into|update|delete from)\s+public\.(transportadoras|viaturas|motoristas|dispositivos|postos|fiscais|perfis)\y'
  loop lista := lista || r.f || '; '; end loop;
  if lista <> '' then raise exception 'Funcoes sem security definer escrevem nos cadastros: %. Nada foi alterado.', lista; end if;
end $$;

-- perfis novos
do $$
declare v_dt text; v_udt text; c record; t text;
begin
  select data_type, udt_name into v_dt, v_udt from information_schema.columns
   where table_schema = 'public' and table_name = 'perfis' and column_name = 'perfil';
  if v_dt = 'USER-DEFINED' then
    foreach t in array array['instalacao','policia','antt'] loop
      execute format('alter type public.%I add value if not exists %L', v_udt, t);
    end loop;
  else
    for c in select conname from pg_constraint where conrelid = 'public.perfis'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%perfil%'
    loop execute format('alter table public.perfis drop constraint %I', c.conname); end loop;
    alter table public.perfis add constraint perfis_perfil_check
      check (perfil in ('admin','regulador','operador','transportadora','fiscal','instalacao','policia','antt'));
  end if;
end $$;

-- tipos de alerta novos
do $$
declare v_dt text; v_udt text; c record; t text;
begin
  select data_type, udt_name into v_dt, v_udt from information_schema.columns
   where table_schema = 'public' and table_name = 'alertas' and column_name = 'tipo';
  if v_dt = 'USER-DEFINED' then
    foreach t in array array['massa_acima_esperado','massa_abaixo_esperado','selo_violado','inspecao_nao_conforme','travagem_brusca','tombamento','paragem_nao_autorizada','gas_detetado','transferencia_suspeita'] loop
      execute format('alter type public.%I add value if not exists %L', v_udt, t);
    end loop;
  else
    for c in select conname from pg_constraint where conrelid = 'public.alertas'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tipo%'
    loop execute format('alter table public.alertas drop constraint %I', c.conname); end loop;
  end if;
end $$;

-- as funcoes que validam o perfil passam a aceitar os novos
do $$
declare d text; n text; f text;
begin
  foreach f in array array['public.atribuir_perfil(text,text,text,text)','public.criar_utilizador(text,text,text,text,text)'] loop
    d := pg_get_functiondef(f::regprocedure);
    n := replace(d, $a$p_perfil not in ('admin','regulador','operador','transportadora','fiscal')$a$,
                    $b$p_perfil not in ('admin','regulador','operador','transportadora','fiscal','instalacao','policia','antt')$b$);
    if n = d then raise exception '%: texto a substituir nao encontrado', f; end if;
    execute n;
  end loop;
end $$;

-- parametros
insert into public.parametros (chave, valor) values
  ('tolerancia_massa_pct', 2), ('limite_travagem_g', 0.45), ('limite_inclinacao_graus', 35),
  ('paragem_max_min', 15), ('limite_gas_lel', 10)
on conflict (chave) do nothing;

create or replace function public.definir_parametro(p_chave text, p_valor numeric) returns void
language plpgsql security definer set search_path = public as $$
declare v_min numeric; v_max numeric;
begin
  perform public._so_admin();
  v_min := case p_chave when 'tolerancia_peso_pct' then 0.1 when 'tolerancia_massa_pct' then 0.1 when 'limite_travagem_g' then 0.1
            when 'limite_inclinacao_graus' then 5 when 'paragem_max_min' then 1 when 'limite_gas_lel' then 1 when 'parar_no_desvio' then 0 end;
  v_max := case p_chave when 'tolerancia_peso_pct' then 50 when 'tolerancia_massa_pct' then 50 when 'limite_travagem_g' then 2
            when 'limite_inclinacao_graus' then 90 when 'paragem_max_min' then 240 when 'limite_gas_lel' then 100 when 'parar_no_desvio' then 1 end;
  if v_min is null then raise exception 'Parametro invalido'; end if;
  if p_valor is null or p_valor < v_min or p_valor > v_max then raise exception 'Valor fora do intervalo (% a %)', v_min, v_max; end if;
  if p_chave = 'parar_no_desvio' and p_valor not in (0, 1) then raise exception 'Valor invalido'; end if;
  insert into public.parametros (chave, valor) values (p_chave, p_valor)
  on conflict (chave) do update set valor = excluded.valor;
  perform public._auditar('Parametro alterado', p_chave || ' = ' || p_valor::text);
end $$;

-- a instalacao (terminal/receçao) ve as operacoes
drop policy if exists operacoes_ler on public.operacoes;
create policy operacoes_ler on public.operacoes for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao') or transportadora_id = public.minha_transportadora());

-- ---------- tabelas ----------
create sequence if not exists public.pesagens_seq start 1;
create table if not exists public.pesagens (
  id text primary key,
  operacao_id text not null references public.operacoes(id) on delete cascade,
  tipo text not null check (tipo in ('saida','posto','destino')),
  local_nome text not null,
  peso_kg numeric not null check (peso_kg > 0),
  registado_por uuid,
  observacoes text,
  criado_em timestamptz not null default now()
);

create table if not exists public.selos (
  codigo text primary key,
  operacao_id text not null references public.operacoes(id) on delete cascade,
  ponto text not null,
  estado text not null default 'aplicado' check (estado in ('aplicado','intacto','violado')),
  aplicado_por uuid,
  aplicado_em timestamptz not null default now(),
  verificado_por uuid,
  verificado_em timestamptz,
  verificado_posto text,
  observacoes text,
  unique (operacao_id, ponto)
);

create table if not exists public.selos_leituras (
  id bigint generated always as identity primary key,
  codigo text not null references public.selos(codigo) on delete cascade,
  operacao_id text,
  resultado text not null check (resultado in ('intacto','violado')),
  posto text, fiscal_id text, user_id uuid, observacoes text,
  criado_em timestamptz not null default now()
);

create table if not exists public.inspecoes (
  id bigint generated always as identity primary key,
  operacao_id text not null references public.operacoes(id) on delete cascade,
  posto text, fiscal_id text, user_id uuid,
  itens jsonb not null,
  conforme boolean not null,
  observacoes text,
  criado_em timestamptz not null default now()
);

create table if not exists public.consultas (
  id bigint generated always as identity primary key,
  user_id uuid not null, perfil text not null, nome text, entidade text,
  tipo text not null, alvo text,
  criado_em timestamptz not null default now()
);

alter table public.pesagens enable row level security;
alter table public.selos enable row level security;
alter table public.selos_leituras enable row level security;
alter table public.inspecoes enable row level security;
alter table public.consultas enable row level security;

drop policy if exists pesagens_ler on public.pesagens;
create policy pesagens_ler on public.pesagens for select to authenticated using (operacao_id in (select id from public.operacoes));
drop policy if exists selos_ler on public.selos;
create policy selos_ler on public.selos for select to authenticated using (operacao_id in (select id from public.operacoes));
drop policy if exists selos_leituras_ler on public.selos_leituras;
create policy selos_leituras_ler on public.selos_leituras for select to authenticated using (operacao_id in (select id from public.operacoes));
drop policy if exists inspecoes_ler on public.inspecoes;
create policy inspecoes_ler on public.inspecoes for select to authenticated using (operacao_id in (select id from public.operacoes));
drop policy if exists consultas_ler on public.consultas;
create policy consultas_ler on public.consultas for select to authenticated using (public.meu_perfil() in ('admin','regulador'));

revoke all on public.pesagens, public.selos, public.selos_leituras, public.inspecoes, public.consultas from anon, authenticated;
grant select on public.pesagens, public.selos, public.selos_leituras, public.inspecoes, public.consultas to authenticated;

-- ---------- pesagens ----------
create or replace function public.registar_pesagem(
  p_operacao text, p_tipo text, p_local text, p_peso_kg numeric, p_obs text default ''
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_demo boolean := (v_perfil = 'admin' and public._admin_pode_operar());
  o public.operacoes%rowtype;
  v_local text; v_saida numeric; v_tol numeric; v_dif numeric := null; v_alerta boolean := false; v_id text;
begin
  if p_tipo not in ('saida','posto','destino') then raise exception 'Tipo de pesagem invalido'; end if;
  if not (v_demo or (p_tipo in ('saida','destino') and v_perfil = 'instalacao') or (p_tipo = 'posto' and v_perfil = 'fiscal')) then
    raise exception 'Sem permissao para registar pesagens do tipo %', p_tipo;
  end if;
  if p_peso_kg is null or p_peso_kg <= 0 then raise exception 'Peso invalido'; end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if p_tipo = 'saida' and o.estado <> 'autorizada' then raise exception 'A pesagem de saida so se regista antes da partida'; end if;
  if p_tipo = 'saida' and exists (select 1 from public.pesagens where operacao_id = o.id and tipo = 'saida') then raise exception 'Esta operacao ja tem pesagem de saida'; end if;
  if p_tipo = 'posto' and o.estado not in ('em_transito','em_fiscalizacao','com_anomalia','retida') then raise exception 'A operacao nao esta em transito (estado: %)', o.estado; end if;
  if p_tipo = 'destino' and o.estado <> 'em_descarga' then raise exception 'A operacao nao esta no destino (estado: %)', o.estado; end if;

  v_local := coalesce(nullif(btrim(coalesce(p_local, '')), ''),
                      (select posto_codigo from public.fiscais where user_id = auth.uid() limit 1),
                      (select entidade from public.perfis where user_id = auth.uid()), '—');
  if p_tipo in ('posto','destino') then
    select peso_kg into v_saida from public.pesagens where operacao_id = o.id and tipo = 'saida' order by criado_em desc limit 1;
    select valor into v_tol from public.parametros where chave = 'tolerancia_massa_pct';
    v_tol := coalesce(v_tol, 2);
    if v_saida is not null then v_dif := round((p_peso_kg - v_saida) * 100 / v_saida, 2); end if;
  end if;

  v_id := 'PS-' || lpad(nextval('public.pesagens_seq')::text, 4, '0');
  insert into public.pesagens (id, operacao_id, tipo, local_nome, peso_kg, registado_por, observacoes)
  values (v_id, o.id, p_tipo, v_local, p_peso_kg, auth.uid(), nullif(btrim(coalesce(p_obs, '')), ''));

  if v_dif is not null and abs(v_dif) > v_tol then
    if not exists (select 1 from public.alertas where operacao_id = o.id and estado = 'nova'
                    and tipo = case when v_dif > 0 then 'massa_acima_esperado' else 'massa_abaixo_esperado' end
                    and coalesce(detalhe, '') like '%' || v_local || '%') then
      insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
      values (case when v_dif > 0 then 'massa_acima_esperado' else 'massa_abaixo_esperado' end,
              case when v_dif > 0 then 'Massa acima do esperado' else 'Massa abaixo do esperado' end,
              'Saída: ' || round(v_saida, 0) || ' kg; em ' || v_local || ': ' || round(p_peso_kg, 0) || ' kg (diferença ' || v_dif ||
              '%, tolerância ' || v_tol || '%). A diferença inclui o combustível gasto no percurso. Sinalizada para verificação fiscal.',
              o.matricula, o.id, 'elevado');
    end if;
    update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = o.id;
    v_alerta := true;
  end if;
  perform public._auditar('Pesagem registada', v_id || ' · ' || o.id || ' · ' || p_tipo || ' · ' || round(p_peso_kg, 0)::text || ' kg');
  return jsonb_build_object('id', v_id, 'diferenca_pct', v_dif, 'alerta', v_alerta);
end $$;

-- ---------- selos QR ----------
create or replace function public.aplicar_selos(p_operacao text, p_pontos text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_perfil text := public.meu_perfil();
  o public.operacoes%rowtype;
  v_pts text[]; v_cod text; v_out jsonb := '[]'::jsonb; i int;
begin
  if not (v_perfil = 'instalacao' or (v_perfil = 'admin' and public._admin_pode_operar())) then
    raise exception 'Sem permissao: os selos sao aplicados pela instalacao de origem';
  end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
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
  perform public._auditar('Selos aplicados', o.id || ' · ' || array_length(v_pts, 1)::text || ' selos');
  return v_out;
end $$;

create or replace function public.verificar_selo(p_codigo text, p_resultado text, p_posto text default '', p_obs text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_demo boolean := (v_perfil = 'admin' and public._admin_pode_operar());
  s public.selos%rowtype; o public.operacoes%rowtype; v_fiscal text; v_posto text;
begin
  if not (v_perfil in ('fiscal','instalacao') or v_demo) then raise exception 'Sem permissao para verificar selos'; end if;
  if p_resultado not in ('intacto','violado') then raise exception 'Resultado invalido'; end if;
  select * into s from public.selos where codigo = upper(btrim(coalesce(p_codigo, '')));
  if not found then raise exception 'Selo desconhecido'; end if;
  select * into o from public.operacoes where id = s.operacao_id;
  select id, posto_codigo into v_fiscal, v_posto from public.fiscais where user_id = auth.uid() limit 1;
  v_posto := coalesce(nullif(btrim(coalesce(p_posto, '')), ''), v_posto, '—');
  update public.selos set estado = p_resultado, verificado_por = auth.uid(), verificado_em = now(), verificado_posto = v_posto,
         observacoes = nullif(btrim(coalesce(p_obs, '')), '') where codigo = s.codigo;
  insert into public.selos_leituras (codigo, operacao_id, resultado, posto, fiscal_id, user_id, observacoes)
  values (s.codigo, s.operacao_id, p_resultado, v_posto, v_fiscal, auth.uid(), nullif(btrim(coalesce(p_obs, '')), ''));
  if p_resultado = 'violado' then
    if not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'selo_violado' and estado = 'nova' and coalesce(detalhe, '') like '%' || s.codigo || '%') then
      insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
      values ('selo_violado', 'Selo violado', 'Selo ' || s.ponto || ' (' || s.codigo || ') violado ou ilegível em ' || v_posto || '. Sinalizado para verificação fiscal.',
              o.matricula, o.id, 'critico');
    end if;
    update public.operacoes set risco = 'critico' where id = o.id;
  end if;
  perform public._auditar('Selo verificado', s.codigo || ' · ' || s.ponto || ' · ' || p_resultado || ' · ' || v_posto);
  return jsonb_build_object('operacao', o.id, 'ponto', s.ponto, 'resultado', p_resultado);
end $$;

-- ---------- inspecao fisica ----------
create or replace function public.registar_inspecao(p_operacao text, p_itens jsonb, p_obs text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_demo boolean := (v_perfil = 'admin' and public._admin_pode_operar());
  o public.operacoes%rowtype; v_fiscal text; v_posto text; v_conf boolean; v_irreg text; v_id bigint;
begin
  if not (v_perfil = 'fiscal' or v_demo) then raise exception 'Sem permissao para registar inspeccoes'; end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then raise exception 'Checklist vazia'; end if;
  select id, posto_codigo into v_fiscal, v_posto from public.fiscais where user_id = auth.uid() limit 1;
  v_conf := not exists (select 1 from jsonb_array_elements(p_itens) as t(e) where coalesce(e->>'resultado', '') <> 'ok');
  select string_agg(e->>'item', ', ') into v_irreg from jsonb_array_elements(p_itens) as t(e) where coalesce(e->>'resultado', '') <> 'ok';
  insert into public.inspecoes (operacao_id, posto, fiscal_id, user_id, itens, conforme, observacoes)
  values (o.id, v_posto, v_fiscal, auth.uid(), p_itens, v_conf, nullif(btrim(coalesce(p_obs, '')), '')) returning id into v_id;
  if not v_conf then
    insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
    values ('inspecao_nao_conforme', 'Inspecção com irregularidades', 'Itens com irregularidade: ' || v_irreg || '. Sinalizada para verificação fiscal.', o.matricula, o.id, 'elevado');
    update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = o.id;
  end if;
  perform public._auditar('Inspecção registada', o.id || ' · ' || coalesce(v_posto, '—') || ' · ' || case when v_conf then 'conforme' else 'com irregularidades' end);
  return jsonb_build_object('id', v_id, 'conforme', v_conf);
end $$;

-- ---------- eventos do camiao (IMU, paragens, gas): autentica com a chave do dispositivo ----------
create or replace function public.maquete_evento_extra(
  p_dispositivo text, p_chave text, p_tipo text,
  p_valor real default null, p_simulado boolean default false, p_detalhe text default ''
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_hash text; v_mat text; o public.operacoes%rowtype;
  v_origem text := case when p_simulado then 'simulado' else 'medido' end;
  v_lim numeric; v_tol numeric; v_alerta boolean := false; v_det text := null; v_abriu boolean; v_queda boolean;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  if p_tipo not in ('travagem','tombamento','paragem','gas','vibracao') then raise exception 'Tipo de evento invalido'; end if;
  if p_valor is null then return jsonb_build_object('erro', 'valor em falta'); end if;
  update public.dispositivos set ultima_comunicacao = now() where id = p_dispositivo;
  select matricula into v_mat from public.viaturas where dispositivo_id = p_dispositivo;
  if v_mat is null then return jsonb_build_object('erro', 'dispositivo sem viatura associada'); end if;
  select * into o from public.operacoes where matricula = v_mat and estado not in ('concluida','cancelada') order by criado_em desc limit 1;
  if not found then return jsonb_build_object('erro', 'sem operacao ativa'); end if;

  if p_tipo = 'travagem' then
    select valor into v_lim from public.parametros where chave = 'limite_travagem_g'; v_lim := coalesce(v_lim, 0.45);
    if p_valor >= v_lim then
      if not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'travagem_brusca' and criado_em > now() - interval '2 minutes') then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values ('travagem_brusca', 'Travagem brusca', 'Desaceleração de ' || round(p_valor::numeric, 2) || ' g (limite ' || v_lim || ' g). Dado ' || v_origem || '.', v_mat, o.id, 'moderado');
      end if;
      v_alerta := true; v_det := 'Travagem brusca: ' || round(p_valor::numeric, 2) || ' g';
    end if;
  elsif p_tipo = 'tombamento' then
    select valor into v_lim from public.parametros where chave = 'limite_inclinacao_graus'; v_lim := coalesce(v_lim, 35);
    if p_valor >= v_lim then
      if not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'tombamento' and estado = 'nova') then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values ('tombamento', 'Possível tombamento', 'Inclinação de ' || round(p_valor::numeric, 0) || '° (limite ' || v_lim || '°). Dado ' || v_origem || '.', v_mat, o.id, 'critico');
      end if;
      update public.operacoes set risco = 'critico', estado = case when estado = 'em_transito' then 'com_anomalia' else estado end where id = o.id;
      v_alerta := true; v_det := 'Inclinação: ' || round(p_valor::numeric, 0) || '°';
    end if;
  elsif p_tipo = 'paragem' then
    select valor into v_lim from public.parametros where chave = 'paragem_max_min'; v_lim := coalesce(v_lim, 15);
    if p_valor >= v_lim then
      if not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'paragem_nao_autorizada' and estado = 'nova') then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values ('paragem_nao_autorizada', 'Paragem não prevista', 'Parado há ' || round(p_valor::numeric, 0) || ' min fora de um ponto previsto (limite ' || v_lim || ' min). Dado ' || v_origem || '.', v_mat, o.id, 'elevado');
      end if;
      update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = o.id;
      v_alerta := true; v_det := 'Paragem de ' || round(p_valor::numeric, 0) || ' min';
      select valor into v_tol from public.parametros where chave = 'tolerancia_peso_pct'; v_tol := coalesce(v_tol, 10);
      v_abriu := exists (select 1 from public.eventos_maquete where operacao_id = o.id and tipo = 'abertura' and criado_em > now() - interval '30 minutes');
      v_queda := o.peso_ref_g is not null and o.peso_atual_g is not null and o.peso_atual_g < o.peso_ref_g * (1 - v_tol / 100);
      if (v_abriu or v_queda) and not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'transferencia_suspeita' and estado = 'nova') then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values ('transferencia_suspeita', 'Possível transferência de combustível',
                'Paragem fora de ponto previsto' || case when v_abriu then ' com abertura do tanque' else '' end || case when v_queda then ' e queda de carga' else '' end ||
                '. Sinalizada para verificação fiscal; não é classificada como desvio de combustível.', v_mat, o.id, 'elevado');
        update public.operacoes set estado = case when estado = 'em_transito' then 'com_anomalia' else estado end where id = o.id;
      end if;
    end if;
  elsif p_tipo = 'gas' then
    select valor into v_lim from public.parametros where chave = 'limite_gas_lel'; v_lim := coalesce(v_lim, 10);
    if p_valor >= v_lim then
      if not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'gas_detetado' and criado_em > now() - interval '5 minutes') then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values ('gas_detetado', 'Vapores detetados', 'Concentração de ' || round(p_valor::numeric, 0) || ' % LEL (limite ' || v_lim || ' %). Dado ' || v_origem || '.', v_mat, o.id, 'elevado');
      end if;
      update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = o.id;
      v_alerta := true; v_det := 'Gás: ' || round(p_valor::numeric, 0) || ' % LEL';
    end if;
  end if;

  insert into public.eventos_maquete (operacao_id, dispositivo_id, tipo, simulado, detalhe)
  values (o.id, p_dispositivo, p_tipo, p_simulado, coalesce(v_det, p_tipo || ': ' || round(p_valor::numeric, 2)));
  return jsonb_build_object('alerta', v_alerta);
end $$;

-- ---------- consultas (Policia Nacional e ANTT): cada acesso fica registado ----------
create or replace function public.consultar_operacao(p_alvo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_alvo text := upper(btrim(coalesce(p_alvo, '')));
  v_op text; v_nome text; v_ent text;
begin
  if v_perfil is null or v_perfil not in ('policia','antt','regulador','admin') then raise exception 'Sem permissao para consultar'; end if;
  if v_alvo = '' then raise exception 'Indique a matricula ou o codigo da operacao'; end if;
  select nome, entidade into v_nome, v_ent from public.perfis where user_id = auth.uid();
  insert into public.consultas (user_id, perfil, nome, entidade, tipo, alvo) values (auth.uid(), v_perfil, v_nome, v_ent, 'operacao', v_alvo);
  perform public._auditar('Consulta de operação', v_perfil || ' · ' || v_alvo);
  if v_alvo like 'OP-%' then
    select id into v_op from public.operacoes where id = v_alvo;
  else
    select id into v_op from public.operacoes where matricula = v_alvo order by criado_em desc limit 1;
  end if;
  if v_op is null then return null; end if;
  return public.relatorio_viagem(v_op);
end $$;

create or replace function public.listar_activas() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil(); v_nome text; v_ent text;
begin
  if v_perfil is null or v_perfil not in ('policia','antt','regulador','admin') then raise exception 'Sem permissao para consultar'; end if;
  select nome, entidade into v_nome, v_ent from public.perfis where user_id = auth.uid();
  insert into public.consultas (user_id, perfil, nome, entidade, tipo, alvo) values (auth.uid(), v_perfil, v_nome, v_ent, 'lista', 'operações activas');
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'matricula', matricula, 'estado', estado, 'risco', risco, 'origem', origem, 'destino', destino) order by criado_em desc)
                     from public.operacoes where estado not in ('concluida','cancelada')), '[]'::jsonb);
end $$;

-- ---------- relatorio da viagem com pesagens, selos e inspecoes ----------
create or replace function public.relatorio_viagem(p_operacao text) returns jsonb
language plpgsql stable set search_path = public as $$
declare o public.operacoes%rowtype;
begin
  select * into o from public.operacoes where id = p_operacao;
  if not found then return null; end if;
  return jsonb_build_object(
    'operacao', to_jsonb(o),
    'percurso', coalesce((
      select jsonb_agg(jsonb_build_object('ordem', rp.ordem, 'tag', rp.tag, 'nome', pp.nome, 'tipo', pp.tipo, 'passado_em', rp.passado_em) order by rp.ordem)
        from public.rota_pontos rp join public.pontos_pista pp on pp.tag = rp.tag where rp.operacao_id = o.id), '[]'::jsonb),
    'fiscalizacoes', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'posto', f.posto_codigo, 'resultado', f.resultado, 'observacoes', f.observacoes,
                                          'fisica', f.fisica, 'criado_em', f.criado_em, 'fiscal', fi.nome) order by f.criado_em)
        from public.fiscalizacoes f left join public.fiscais fi on fi.id = f.fiscal_id where f.operacao_id = o.id), '[]'::jsonb),
    'alertas', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'titulo', a.titulo, 'detalhe', a.detalhe, 'risco', a.risco,
                                          'estado', a.estado, 'criado_em', a.criado_em) order by a.criado_em)
        from public.alertas a where a.operacao_id = o.id), '[]'::jsonb),
    'eventos', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', e.tipo, 'tag', e.tag, 'peso_g', e.peso_g, 'simulado', e.simulado,
                                          'detalhe', e.detalhe, 'criado_em', e.criado_em) order by e.criado_em)
        from public.eventos_maquete e where e.operacao_id = o.id), '[]'::jsonb),
    'pesagens', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'tipo', p.tipo, 'local_nome', p.local_nome, 'peso_kg', p.peso_kg, 'criado_em', p.criado_em) order by p.criado_em)
        from public.pesagens p where p.operacao_id = o.id), '[]'::jsonb),
    'selos', coalesce((
      select jsonb_agg(jsonb_build_object('codigo', s.codigo, 'ponto', s.ponto, 'estado', s.estado, 'verificado_em', s.verificado_em, 'posto', s.verificado_posto) order by s.aplicado_em, s.ponto)
        from public.selos s where s.operacao_id = o.id), '[]'::jsonb),
    'inspecoes', coalesce((
      select jsonb_agg(jsonb_build_object('posto', i.posto, 'conforme', i.conforme, 'observacoes', i.observacoes, 'criado_em', i.criado_em) order by i.criado_em)
        from public.inspecoes i where i.operacao_id = o.id), '[]'::jsonb)
  );
end $$;

-- ---------- cadastros so por funcoes ----------
drop policy if exists transportadoras_admin on public.transportadoras;
drop policy if exists viaturas_admin on public.viaturas;
drop policy if exists motoristas_admin on public.motoristas;
drop policy if exists dispositivos_admin on public.dispositivos;
drop policy if exists postos_admin on public.postos;
drop policy if exists fiscais_admin on public.fiscais;
drop policy if exists perfis_admin on public.perfis;
revoke insert, update, delete, truncate on
  public.transportadoras, public.viaturas, public.motoristas, public.dispositivos, public.postos, public.fiscais, public.perfis
  from anon, authenticated;

-- ---------- permissoes de execucao ----------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('registar_pesagem','aplicar_selos','verificar_selo','registar_inspecao','definir_parametro','consultar_operacao','listar_activas')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
revoke all on function public.maquete_evento_extra(text, text, text, real, boolean, text) from public;
grant execute on function public.maquete_evento_extra(text, text, text, real, boolean, text) to anon, authenticated;

notify pgrst, 'reload schema';