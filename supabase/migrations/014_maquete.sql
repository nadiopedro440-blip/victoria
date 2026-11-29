-- ===== VICTORIA360 · PARTE 14: MAQUETE (rotas por pontos da pista e eventos do ESP32) =====
create extension if not exists pgcrypto with schema extensions;
create sequence if not exists public.rotas_modelo_seq start 1;

create table if not exists public.parametros (
  chave text primary key,
  valor numeric not null
);
insert into public.parametros (chave, valor) values ('tolerancia_peso_pct', 10), ('parar_no_desvio', 1)
on conflict (chave) do nothing;

create table if not exists public.pontos_pista (
  tag          text primary key,
  nome         text not null,
  tipo         text not null check (tipo in ('origem','posto','bifurcacao','desvio','destino','outro')),
  posto_codigo text references public.postos(codigo)
);

create table if not exists public.rota_modelos (
  id   text primary key,
  nome text not null unique
);

create table if not exists public.rota_modelo_pontos (
  modelo_id text not null references public.rota_modelos(id) on delete cascade,
  ordem     int  not null,
  tag       text not null references public.pontos_pista(tag),
  primary key (modelo_id, ordem)
);

create table if not exists public.rota_pontos (
  operacao_id text not null references public.operacoes(id) on delete cascade,
  ordem       int  not null,
  tag         text not null references public.pontos_pista(tag),
  passado_em  timestamptz,
  primary key (operacao_id, ordem)
);

create table if not exists public.eventos_maquete (
  id             bigint generated always as identity primary key,
  operacao_id    text references public.operacoes(id) on delete cascade,
  dispositivo_id text not null references public.dispositivos(id),
  tipo           text not null,
  tag            text,
  peso_g         real,
  simulado       boolean not null default false,
  detalhe        text,
  criado_em      timestamptz not null default now()
);
create index if not exists eventos_maquete_op_idx on public.eventos_maquete (operacao_id, criado_em);

-- a chave do dispositivo fica numa tabela que a API nao deixa ler (so hash)
create table if not exists public.dispositivo_chaves (
  dispositivo_id text primary key references public.dispositivos(id) on delete cascade,
  chave_hash     text not null
);

alter table public.operacoes
  add column if not exists peso_ref_g real,
  add column if not exists peso_atual_g real,
  add column if not exists ponto_atual int not null default 0,
  add column if not exists carregada_em timestamptz,
  add column if not exists dados_simulados boolean not null default false;

alter table public.parametros          enable row level security;
alter table public.pontos_pista        enable row level security;
alter table public.rota_modelos        enable row level security;
alter table public.rota_modelo_pontos  enable row level security;
alter table public.rota_pontos         enable row level security;
alter table public.eventos_maquete     enable row level security;
alter table public.dispositivo_chaves  enable row level security;
revoke all on public.dispositivo_chaves from anon, authenticated;

drop policy if exists parametros_ler on public.parametros;
create policy parametros_ler on public.parametros for select to authenticated using (true);
drop policy if exists pontos_pista_ler on public.pontos_pista;
create policy pontos_pista_ler on public.pontos_pista for select to authenticated using (true);
drop policy if exists rota_modelos_ler on public.rota_modelos;
create policy rota_modelos_ler on public.rota_modelos for select to authenticated using (true);
drop policy if exists rota_modelo_pontos_ler on public.rota_modelo_pontos;
create policy rota_modelo_pontos_ler on public.rota_modelo_pontos for select to authenticated using (true);
drop policy if exists rota_pontos_ler on public.rota_pontos;
create policy rota_pontos_ler on public.rota_pontos for select to authenticated
  using (operacao_id in (select id from public.operacoes));
drop policy if exists eventos_maquete_ler on public.eventos_maquete;
create policy eventos_maquete_ler on public.eventos_maquete for select to authenticated
  using (operacao_id in (select id from public.operacoes));

grant select on public.parametros, public.pontos_pista, public.rota_modelos, public.rota_modelo_pontos,
  public.rota_pontos, public.eventos_maquete to authenticated;

-- ---------- registos (so administrador) ----------
create or replace function public.registar_ponto_pista(
  p_tag text, p_nome text, p_tipo text, p_posto text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_tag text := upper(btrim(coalesce(p_tag,'')));
  v_posto text := nullif(btrim(coalesce(p_posto,'')),'');
begin
  perform public._so_admin();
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

create or replace function public.registar_rota_modelo(p_nome text, p_tags text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id text;
  v_tags text[];
  v_tipo text;
  i int;
begin
  perform public._so_admin();
  if btrim(coalesce(p_nome,'')) = '' then raise exception 'Nome obrigatorio'; end if;
  if exists (select 1 from public.rota_modelos where nome = btrim(p_nome)) then raise exception 'Ja existe uma rota com este nome'; end if;
  select array_agg(upper(btrim(x)) order by n) into v_tags
    from unnest(string_to_array(coalesce(p_tags,''), ',')) with ordinality as t(x, n)
   where btrim(x) <> '';
  if v_tags is null or array_length(v_tags, 1) < 2 then raise exception 'A rota precisa de pelo menos 2 pontos'; end if;
  for i in 1 .. array_length(v_tags, 1) loop
    select tipo into v_tipo from public.pontos_pista where tag = v_tags[i];
    if v_tipo is null then raise exception 'Ponto inexistente: %', v_tags[i]; end if;
    if v_tipo = 'desvio' then raise exception 'O ponto % e um percurso de desvio e nao pode fazer parte da rota autorizada', v_tags[i]; end if;
    if i = 1 and v_tipo <> 'origem' then raise exception 'O primeiro ponto deve ser do tipo origem'; end if;
    if i = array_length(v_tags, 1) and v_tipo <> 'destino' then raise exception 'O ultimo ponto deve ser do tipo destino'; end if;
  end loop;
  v_id := 'RT-' || lpad(nextval('public.rotas_modelo_seq')::text, 3, '0');
  insert into public.rota_modelos (id, nome) values (v_id, btrim(p_nome));
  for i in 1 .. array_length(v_tags, 1) loop
    insert into public.rota_modelo_pontos (modelo_id, ordem, tag) values (v_id, i - 1, v_tags[i]);
  end loop;
  perform public._auditar('Rota autorizada registada', v_id || ' · ' || btrim(p_nome));
  return v_id;
end $$;

create or replace function public.gerar_chave_dispositivo(p_dispositivo text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_chave text;
begin
  perform public._so_admin();
  if not exists (select 1 from public.dispositivos where id = p_dispositivo) then raise exception 'Dispositivo inexistente'; end if;
  v_chave := encode(gen_random_bytes(16), 'hex');
  insert into public.dispositivo_chaves (dispositivo_id, chave_hash)
  values (p_dispositivo, encode(digest(v_chave, 'sha256'), 'hex'))
  on conflict (dispositivo_id) do update set chave_hash = excluded.chave_hash;
  perform public._auditar('Chave de dispositivo gerada', p_dispositivo);
  return v_chave;
end $$;

-- cria a operacao e copia a rota autorizada para ela
create or replace function public.criar_operacao_maquete(
  p_matricula text, p_motorista text, p_combustivel text, p_litros int,
  p_origem text, p_destino text, p_rota text
) returns text
language plpgsql security definer set search_path = public as $$
declare v_op text; v_postos int;
begin
  if not exists (select 1 from public.rota_modelos where id = p_rota) then raise exception 'Rota inexistente'; end if;
  v_op := public.criar_operacao(p_matricula, p_motorista, p_combustivel, p_litros, p_origem, p_destino, 2);
  select count(*) into v_postos
    from public.rota_modelo_pontos m join public.pontos_pista p on p.tag = m.tag
   where m.modelo_id = p_rota and p.tipo = 'posto';
  insert into public.rota_pontos (operacao_id, ordem, tag)
  select v_op, ordem, tag from public.rota_modelo_pontos where modelo_id = p_rota;
  update public.operacoes set postos_total = greatest(v_postos, 1), ponto_atual = 0 where id = v_op;
  perform public._auditar('Rota atribuida', v_op || ' · ' || p_rota);
  return v_op;
end $$;

-- autorizacao de partida: so depois de o dispositivo registar a carga
create or replace function public.autorizar_partida(p_operacao text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  o public.operacoes%rowtype;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then
    raise exception 'Sem permissao para autorizar a partida';
  end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if v_perfil = 'transportadora' and o.transportadora_id is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: operacao de outra transportadora';
  end if;
  if o.estado <> 'autorizada' then raise exception 'A operacao nao esta a aguardar partida'; end if;
  if o.peso_ref_g is null then raise exception 'A carga ainda nao foi registada pelo dispositivo'; end if;
  update public.operacoes set estado = 'em_transito' where id = o.id;
  perform public._auditar('Partida autorizada', o.id || ' · ' || o.matricula);
end $$;

-- ---------- receção de eventos do ESP32 (sem login; autentica com a chave do dispositivo) ----------
create or replace function public.maquete_evento(
  p_dispositivo text, p_chave text, p_tipo text,
  p_tag text default null, p_peso_g real default null,
  p_simulado boolean default false, p_aberto boolean default false
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_hash text;
  v_mat text;
  o public.operacoes%rowtype;
  v_tag text := upper(btrim(coalesce(p_tag, '')));
  v_pt public.pontos_pista%rowtype;
  v_ordem int;
  v_ultimo int;
  v_pct double precision;
  v_parar boolean;
  v_saltados text;
  v_saltou_posto boolean;
  v_estado text;
  v_ponto int;
  v_log boolean := true;
  v_det text := null;
  v_origem text := case when p_simulado then 'simulado' else 'medido' end;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then
    raise exception 'Dispositivo ou chave invalidos';
  end if;
  if p_tipo not in ('estado','carga','posto','peso','abertura') then
    raise exception 'Tipo de evento invalido';
  end if;

  update public.dispositivos set ultima_comunicacao = now() where id = p_dispositivo;

  select matricula into v_mat from public.viaturas where dispositivo_id = p_dispositivo;
  if v_mat is null then
    return jsonb_build_object('seguir', false, 'erro', 'dispositivo sem viatura associada');
  end if;
  select * into o from public.operacoes
   where matricula = v_mat and estado not in ('concluida','cancelada')
   order by criado_em desc limit 1;
  if not found then
    return jsonb_build_object('seguir', false, 'erro', 'sem operacao ativa');
  end if;

  select valor into v_pct from public.parametros where chave = 'tolerancia_peso_pct';
  v_pct := coalesce(v_pct, 10);
  select valor = 1 into v_parar from public.parametros where chave = 'parar_no_desvio';
  v_parar := coalesce(v_parar, true);

  if p_tipo = 'carga' then
    if p_peso_g is null or p_peso_g <= 0 then
      return jsonb_build_object('seguir', false, 'erro', 'peso invalido');
    end if;
    if o.estado <> 'autorizada' then
      return jsonb_build_object('seguir', false, 'erro', 'a operacao ja saiu da origem', 'estado', o.estado);
    end if;
    update public.operacoes
       set peso_ref_g = p_peso_g, peso_atual_g = p_peso_g, carregada_em = now(),
           dados_simulados = dados_simulados or p_simulado
     where id = o.id;
    v_det := 'Carga de referencia registada: ' || round(p_peso_g::numeric, 1) || ' g (' || v_origem || ')';
    perform public._auditar('Carga registada pelo dispositivo', o.id || ' · ' || p_dispositivo || ' · ' || round(p_peso_g::numeric, 1) || ' g (' || v_origem || ')');

  elsif p_tipo = 'peso' then
    if p_peso_g is null or p_peso_g < 0 then
      return jsonb_build_object('seguir', o.estado in ('em_transito','com_anomalia'), 'erro', 'peso invalido');
    end if;
    if o.peso_atual_g is null or abs(p_peso_g - o.peso_atual_g) >= 5 then
      update public.operacoes set peso_atual_g = p_peso_g, dados_simulados = dados_simulados or p_simulado where id = o.id;
    else
      v_log := false;
    end if;
    if o.peso_ref_g is not null
       and o.estado in ('em_transito','em_fiscalizacao','com_anomalia')
       and abs(p_peso_g - o.peso_ref_g) > o.peso_ref_g * v_pct / 100
       and not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'alteracao_peso' and estado = 'nova') then
      insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
      values ('alteracao_peso', 'Alteração de carga detetada',
        'Referência ' || round(o.peso_ref_g::numeric, 1) || ' g; medida ' || round(p_peso_g::numeric, 1) ||
        ' g (diferença ' || round((p_peso_g - o.peso_ref_g)::numeric, 1) || ' g, tolerância ' || v_pct ||
        '%). Dado ' || v_origem || '. Sinalizada para verificação fiscal.',
        v_mat, o.id, 'elevado');
      update public.operacoes
         set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end,
             estado = case when estado = 'em_transito' then 'com_anomalia' else estado end
       where id = o.id;
      v_det := 'Alteracao de carga: ' || round(o.peso_ref_g::numeric, 1) || ' g -> ' || round(p_peso_g::numeric, 1) || ' g';
      v_log := true;
    end if;

  elsif p_tipo = 'abertura' then
    v_log := p_aberto;
    if p_aberto and o.estado in ('em_transito','em_fiscalizacao','com_anomalia')
       and not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'abertura_nao_autorizada' and estado = 'nova') then
      insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
      values ('abertura_nao_autorizada', 'Abertura do tanque não prevista',
        'Sensor de abertura ativado durante o transporte. Dado ' || v_origem || '. Sinalizada para verificação fiscal.',
        v_mat, o.id, 'elevado');
      update public.operacoes
         set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end,
             estado = case when estado = 'em_transito' then 'com_anomalia' else estado end
       where id = o.id;
      v_det := 'Abertura do tanque detetada';
    end if;

  elsif p_tipo = 'posto' then
    select * into v_pt from public.pontos_pista where tag = v_tag;
    if not found then
      insert into public.eventos_maquete (operacao_id, dispositivo_id, tipo, tag, simulado, detalhe)
      values (o.id, p_dispositivo, 'posto', v_tag, p_simulado, 'Etiqueta desconhecida');
      return jsonb_build_object('seguir', o.estado in ('em_transito','com_anomalia'), 'erro', 'etiqueta desconhecida', 'estado', o.estado);
    end if;
    if o.estado in ('autorizada','retida','em_descarga')
       or exists (select 1 from public.rota_pontos where operacao_id = o.id and ordem = o.ponto_atual and tag = v_tag) then
      -- ainda nao partiu, esta retida, ja chegou, ou e a leitura repetida do ponto atual
      return jsonb_build_object('seguir', o.estado in ('em_transito','com_anomalia'), 'estado', o.estado, 'operacao', o.id, 'ponto', o.ponto_atual);
    end if;

    select min(ordem) into v_ordem from public.rota_pontos where operacao_id = o.id and tag = v_tag and ordem > o.ponto_atual;
    select max(ordem) into v_ultimo from public.rota_pontos where operacao_id = o.id;

    if v_ordem is null then
      -- ponto fora da rota autorizada: desvio
      if not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'desvio_percurso' and estado = 'nova'
                      and position('(' || v_tag || ')' in coalesce(detalhe, '')) > 0) then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values ('desvio_percurso', 'Desvio de percurso',
          'Ponto ' || v_pt.nome || ' (' || v_tag || ') fora da rota autorizada. Dado ' || v_origem || '. Sinalizado para verificação fiscal.',
          v_mat, o.id, 'elevado');
      end if;
      update public.operacoes
         set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end,
             estado = case when v_parar then 'em_fiscalizacao' else 'com_anomalia' end
       where id = o.id;
      v_det := 'Desvio: ' || v_pt.nome;
    else
      select string_agg(p.nome, ', ' order by rp.ordem), coalesce(bool_or(p.tipo = 'posto'), false)
        into v_saltados, v_saltou_posto
        from public.rota_pontos rp join public.pontos_pista p on p.tag = rp.tag
       where rp.operacao_id = o.id and rp.ordem > o.ponto_atual and rp.ordem < v_ordem;
      if v_saltados is not null then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values (
          case when v_saltou_posto then 'posto_sem_validacao' else 'desvio_percurso' end,
          case when v_saltou_posto then 'Posto sem validação' else 'Desvio de percurso' end,
          'Pontos não registados antes de ' || v_pt.nome || ': ' || v_saltados || '. Sinalizado para verificação fiscal.',
          v_mat, o.id, 'elevado');
        update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = o.id;
      end if;
      update public.rota_pontos set passado_em = now() where operacao_id = o.id and ordem = v_ordem;
      update public.operacoes
         set ponto_atual = v_ordem,
             progresso = round(v_ordem::numeric * 100 / v_ultimo, 2),
             estado = case
               when v_ordem >= v_ultimo then 'em_descarga'
               when v_pt.tipo = 'posto' then 'em_fiscalizacao'
               else estado end
       where id = o.id;
      v_det := 'Ponto atingido: ' || v_pt.nome;
    end if;
  end if;

  if v_log and p_tipo <> 'estado' then
    insert into public.eventos_maquete (operacao_id, dispositivo_id, tipo, tag, peso_g, simulado, detalhe)
    values (o.id, p_dispositivo, p_tipo, nullif(v_tag, ''), p_peso_g, p_simulado, v_det);
  end if;

  select estado, ponto_atual into v_estado, v_ponto from public.operacoes where id = o.id;
  return jsonb_build_object('seguir', v_estado in ('em_transito','com_anomalia'), 'estado', v_estado, 'operacao', o.id, 'ponto', v_ponto);
end $$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('registar_ponto_pista','registar_rota_modelo','gerar_chave_dispositivo','criar_operacao_maquete','autorizar_partida')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

revoke all on function public.maquete_evento(text, text, text, text, real, boolean, boolean) from public;
grant execute on function public.maquete_evento(text, text, text, text, real, boolean, boolean) to anon, authenticated;

notify pgrst, 'reload schema';