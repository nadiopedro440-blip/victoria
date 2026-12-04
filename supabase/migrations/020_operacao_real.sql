-- ===== VICTORIA360 · PARTE 20: LOCAIS NO MAPA, TRAJETOS, MOTORISTA POR VIATURA, GPS EM TEMPO REAL, PERFIL MOTORISTA =====
create extension if not exists pgcrypto with schema extensions;

-- ---------- perfil motorista ----------
do $$
declare v_dt text; v_udt text; c record;
begin
  select data_type, udt_name into v_dt, v_udt from information_schema.columns
   where table_schema = 'public' and table_name = 'perfis' and column_name = 'perfil';
  if v_dt = 'USER-DEFINED' then
    execute format('alter type public.%I add value if not exists %L', v_udt, 'motorista');
  else
    for c in select conname from pg_constraint where conrelid = 'public.perfis'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%perfil%'
    loop execute format('alter table public.perfis drop constraint %I', c.conname); end loop;
    alter table public.perfis add constraint perfis_perfil_check
      check (perfil in ('admin','regulador','operador','transportadora','fiscal','instalacao','policia','antt','motorista'));
  end if;
end $$;

do $$
declare d text; n text; f text;
begin
  foreach f in array array['public.atribuir_perfil(text,text,text,text)','public.criar_utilizador(text,text,text,text,text)'] loop
    d := pg_get_functiondef(f::regprocedure);
    n := replace(d, $a$'instalacao','policia','antt')$a$, $b$'instalacao','policia','antt','motorista')$b$);
    n := replace(n, $a$p_perfil = 'transportadora'$a$, $b$p_perfil in ('transportadora','motorista')$b$);
    if n = d then raise exception '%: texto a substituir nao encontrado', f; end if;
    execute n;
  end loop;
end $$;

-- ---------- tabelas e colunas ----------
create sequence if not exists public.locais_seq start 1;
create table if not exists public.locais (
  id text primary key,
  nome text not null,
  tipo text not null check (tipo in ('terminal','deposito','posto_abastecimento','outro')),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  morada text,
  transportadora_id text references public.transportadoras(id),
  aprovacao text not null default 'pendente' check (aprovacao in ('pendente','aprovado','rejeitado')),
  criado_por uuid,
  criado_em timestamptz not null default now()
);

alter table public.motoristas add column if not exists user_id uuid;
create unique index if not exists motoristas_user_uni on public.motoristas (user_id) where user_id is not null;
alter table public.viaturas add column if not exists motorista_id text references public.motoristas(id);
create unique index if not exists viaturas_motorista_uni on public.viaturas (motorista_id) where motorista_id is not null;

create table if not exists public.atribuicoes (
  id bigint generated always as identity primary key,
  matricula text not null,
  motorista_id text not null,
  de timestamptz not null default now(),
  ate timestamptz,
  por uuid
);

alter table public.rota_modelos
  add column if not exists origem_id text references public.locais(id),
  add column if not exists destino_id text references public.locais(id),
  add column if not exists trajeto jsonb;

alter table public.operacoes
  add column if not exists origem_id text references public.locais(id),
  add column if not exists destino_id text references public.locais(id),
  add column if not exists trajeto jsonb,
  add column if not exists fora_rota_contagem int not null default 0,
  add column if not exists motorista_confirmou_em timestamptz,
  add column if not exists motorista_confirmou_por uuid;

create table if not exists public.posicoes (
  id bigint generated always as identity primary key,
  operacao_id text not null references public.operacoes(id) on delete cascade,
  dispositivo_id text not null,
  lat double precision not null,
  lng double precision not null,
  velocidade_kmh real,
  simulado boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists posicoes_op_idx on public.posicoes (operacao_id, criado_em desc);

insert into public.parametros (chave, valor) values ('desvio_km', 3) on conflict (chave) do nothing;

alter table public.locais enable row level security;
alter table public.atribuicoes enable row level security;
alter table public.posicoes enable row level security;

create or replace function public._meu_motorista() returns text
language sql stable security definer set search_path = public as $$
  select id from public.motoristas where user_id = auth.uid() limit 1
$$;
revoke all on function public._meu_motorista() from public, anon;
grant execute on function public._meu_motorista() to authenticated;

-- ---------- politicas de leitura: listas explicitas (substituem o "tudo menos transportadora") ----------
drop policy if exists transportadoras_ler on public.transportadoras;
create policy transportadoras_ler on public.transportadoras for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao')
         or (public.meu_perfil() in ('transportadora','motorista') and id = public.minha_transportadora()));

drop policy if exists viaturas_ler on public.viaturas;
create policy viaturas_ler on public.viaturas for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao')
         or (public.meu_perfil() = 'transportadora' and transportadora_id = public.minha_transportadora())
         or (public.meu_perfil() = 'motorista' and motorista_id = public._meu_motorista()));

drop policy if exists motoristas_ler on public.motoristas;
create policy motoristas_ler on public.motoristas for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal')
         or (public.meu_perfil() = 'transportadora' and transportadora_id = public.minha_transportadora())
         or (public.meu_perfil() = 'motorista' and user_id = auth.uid()));

drop policy if exists dispositivos_ler on public.dispositivos;
create policy dispositivos_ler on public.dispositivos for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao')
         or (public.meu_perfil() = 'transportadora' and id in (select dispositivo_id from public.viaturas where transportadora_id = public.minha_transportadora())));

drop policy if exists fiscais_ler on public.fiscais;
create policy fiscais_ler on public.fiscais for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal') or user_id = auth.uid());

drop policy if exists postos_ler on public.postos;
create policy postos_ler on public.postos for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao'));

drop policy if exists pontos_pista_ler on public.pontos_pista;
create policy pontos_pista_ler on public.pontos_pista for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao'));

drop policy if exists rota_modelo_pontos_ler on public.rota_modelo_pontos;
create policy rota_modelo_pontos_ler on public.rota_modelo_pontos for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao'));

drop policy if exists telemetria_ler on public.telemetria;
create policy telemetria_ler on public.telemetria for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador')
         or (public.meu_perfil() = 'transportadora' and dispositivo_id in (select dispositivo_id from public.viaturas where transportadora_id = public.minha_transportadora())));

drop policy if exists operacoes_ler on public.operacoes;
create policy operacoes_ler on public.operacoes for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao')
         or (public.meu_perfil() = 'transportadora' and transportadora_id = public.minha_transportadora())
         or (public.meu_perfil() = 'motorista' and motorista_id = public._meu_motorista()));

drop policy if exists locais_ler on public.locais;
create policy locais_ler on public.locais for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal','instalacao')
         or (public.meu_perfil() in ('transportadora','motorista')
             and (transportadora_id = public.minha_transportadora() or (aprovacao = 'aprovado' and transportadora_id is null))));

drop policy if exists atribuicoes_ler on public.atribuicoes;
create policy atribuicoes_ler on public.atribuicoes for select to authenticated
  using (public.meu_perfil() in ('admin','regulador') or matricula in (select matricula from public.viaturas));

drop policy if exists posicoes_ler on public.posicoes;
create policy posicoes_ler on public.posicoes for select to authenticated
  using (operacao_id in (select id from public.operacoes));

revoke all on public.locais, public.atribuicoes, public.posicoes from anon, authenticated;
grant select on public.locais, public.atribuicoes, public.posicoes to authenticated;
revoke insert, update, delete, truncate on public.viaturas, public.motoristas from anon, authenticated;

-- ---------- locais ----------
create or replace function public.registar_local(
  p_nome text, p_tipo text, p_lat double precision, p_lng double precision, p_morada text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); v_transp text; v_apr text; v_id text;
begin
  if v_perfil = 'admin' then v_transp := null; v_apr := 'aprovado';
  elsif v_perfil = 'transportadora' then v_transp := public.minha_transportadora(); v_apr := 'pendente';
  else raise exception 'Sem permissao para registar locais'; end if;
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Nome obrigatorio'; end if;
  if p_tipo not in ('terminal','deposito','posto_abastecimento','outro') then raise exception 'Tipo invalido'; end if;
  if p_lat is null or p_lng is null or p_lat not between -18.1 and -4.3 or p_lng not between 11.6 and 24.2 then
    raise exception 'Coordenadas invalidas ou fora de Angola';
  end if;
  if exists (select 1 from public.locais where aprovacao <> 'rejeitado' and abs(lat - p_lat) < 0.0003 and abs(lng - p_lng) < 0.0003
              and (transportadora_id is null or transportadora_id is not distinct from v_transp)) then
    raise exception 'Ja existe um local registado a menos de 30 m';
  end if;
  v_id := 'LC-' || lpad(nextval('public.locais_seq')::text, 3, '0');
  insert into public.locais (id, nome, tipo, lat, lng, morada, transportadora_id, aprovacao, criado_por)
  values (v_id, btrim(p_nome), p_tipo, p_lat, p_lng, nullif(btrim(coalesce(p_morada, '')), ''), v_transp, v_apr, auth.uid());
  perform public._auditar('Local registado', v_id || ' · ' || btrim(p_nome) || ' · ' || v_apr);
  return v_id;
end $$;

create or replace function public.decidir_local(p_id text, p_decisao text) returns void
language plpgsql security definer set search_path = public as $$
declare v_ap text;
begin
  perform public._so_admin();
  select aprovacao into v_ap from public.locais where id = p_id;
  if not found then raise exception 'Local inexistente'; end if;
  if v_ap <> 'pendente' then raise exception 'So se decide sobre locais por aprovar'; end if;
  if p_decisao not in ('aprovar','rejeitar') then raise exception 'Decisao invalida'; end if;
  update public.locais set aprovacao = case p_decisao when 'aprovar' then 'aprovado' else 'rejeitado' end where id = p_id;
  perform public._auditar('Local ' || case p_decisao when 'aprovar' then 'aprovado' else 'rejeitado' end, p_id);
end $$;

-- ---------- trajeto autorizado (desenhado no mapa) ----------
create or replace function public.registar_trajeto(p_nome text, p_origem text, p_destino text, p_pontos jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil(); lo public.locais%rowtype; ld public.locais%rowtype;
  e jsonb; v_id text; v_traj jsonb;
begin
  if v_perfil is null or v_perfil not in ('admin','operador') then raise exception 'Sem permissao para definir trajetos'; end if;
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Nome obrigatorio'; end if;
  if exists (select 1 from public.rota_modelos where nome = btrim(p_nome)) then raise exception 'Ja existe uma rota com este nome'; end if;
  select * into lo from public.locais where id = p_origem;
  select * into ld from public.locais where id = p_destino;
  if lo.id is null or ld.id is null or lo.aprovacao <> 'aprovado' or ld.aprovacao <> 'aprovado' then raise exception 'Origem e destino tem de ser locais aprovados'; end if;
  if lo.id = ld.id then raise exception 'Origem e destino iguais'; end if;
  if p_pontos is null or jsonb_typeof(p_pontos) <> 'array' then raise exception 'Pontos invalidos'; end if;
  if jsonb_array_length(p_pontos) > 300 then raise exception 'No maximo 300 pontos'; end if;
  for e in select * from jsonb_array_elements(p_pontos) loop
    if jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 2
       or (e->>0)::double precision not between -90 and 90 or (e->>1)::double precision not between -180 and 180 then
      raise exception 'Ponto invalido no trajeto';
    end if;
  end loop;
  v_traj := jsonb_build_array(jsonb_build_array(lo.lat, lo.lng)) || p_pontos || jsonb_build_array(jsonb_build_array(ld.lat, ld.lng));
  v_id := 'RT-' || lpad(nextval('public.rotas_modelo_seq')::text, 3, '0');
  insert into public.rota_modelos (id, nome, origem_id, destino_id, trajeto) values (v_id, btrim(p_nome), lo.id, ld.id, v_traj);
  perform public._auditar('Trajeto registado', v_id || ' · ' || btrim(p_nome) || ' · ' || lo.id || ' -> ' || ld.id);
  return v_id;
end $$;

-- ---------- motorista atribuido a uma viatura ----------
create or replace function public.atribuir_motorista(p_matricula text, p_motorista text default '') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_demo boolean := (v_perfil = 'admin' and public._admin_pode_operar());
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_mt text := nullif(btrim(coalesce(p_motorista, '')), '');
  v_vt text; v_ap text; v_atual text; m public.motoristas%rowtype;
begin
  if v_perfil is null or v_perfil not in ('admin','transportadora') then raise exception 'Sem permissao'; end if;
  select transportadora_id, aprovacao, motorista_id into v_vt, v_ap, v_atual from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' and v_vt is distinct from public.minha_transportadora() then raise exception 'Sem permissao: viatura de outra transportadora'; end if;
  if v_ap = 'rejeitada' then raise exception 'Viatura rejeitada'; end if;
  if not v_demo and exists (select 1 from public.operacoes where matricula = v_mat and estado not in ('concluida','cancelada','autorizada')) then
    raise exception 'A viatura tem uma operacao em curso. So se troca o motorista antes da partida ou depois de concluida.';
  end if;
  if v_mt is null and exists (select 1 from public.operacoes where matricula = v_mat and estado = 'autorizada') then
    raise exception 'Ha uma operacao a aguardar partida: atribua outro motorista em vez de o retirar';
  end if;
  if v_mt is not null then
    select * into m from public.motoristas where id = v_mt;
    if not found then raise exception 'Motorista inexistente'; end if;
    if m.transportadora_id is distinct from v_vt then raise exception 'O motorista pertence a outra transportadora'; end if;
    if m.aprovacao <> 'aprovado' or m.estado <> 'autorizado' then raise exception 'O motorista nao esta autorizado'; end if;
    if exists (select 1 from public.viaturas where motorista_id = v_mt and matricula <> v_mat) then
      raise exception 'O motorista ja esta atribuido a outra viatura. Retire-o de la primeiro.';
    end if;
  end if;
  if v_atual is not distinct from v_mt then return; end if;
  update public.atribuicoes set ate = now() where matricula = v_mat and ate is null;
  update public.viaturas set motorista_id = null where matricula = v_mat;
  update public.viaturas set motorista_id = v_mt where matricula = v_mat;
  if v_mt is not null then insert into public.atribuicoes (matricula, motorista_id, por) values (v_mat, v_mt, auth.uid()); end if;
  update public.operacoes set motorista_id = v_mt, motorista_confirmou_em = null, motorista_confirmou_por = null
   where matricula = v_mat and estado = 'autorizada' and v_mt is not null;
  perform public._auditar('Motorista atribuido', v_mat || ' · ' || coalesce(v_mt, 'nenhum'));
end $$;

create or replace function public.ligar_conta_motorista(p_motorista text, p_email text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_perfil text := public.meu_perfil(); m public.motoristas%rowtype; v_uid uuid; v_pf text; v_pt text;
begin
  if v_perfil is null or v_perfil not in ('admin','transportadora') then raise exception 'Sem permissao'; end if;
  select * into m from public.motoristas where id = p_motorista;
  if not found then raise exception 'Motorista inexistente'; end if;
  if v_perfil = 'transportadora' and m.transportadora_id is distinct from public.minha_transportadora() then raise exception 'Sem permissao: motorista de outra transportadora'; end if;
  if m.aprovacao <> 'aprovado' then raise exception 'O motorista ainda nao foi aprovado'; end if;
  select id into v_uid from auth.users where lower(email) = lower(btrim(coalesce(p_email, '')));
  if v_uid is not null then select perfil::text, transportadora_id into v_pf, v_pt from public.perfis where user_id = v_uid; end if;
  if v_uid is null or v_pf is distinct from 'motorista' or v_pt is distinct from m.transportadora_id then
    raise exception 'Conta invalida: tem de existir, ter o perfil motorista e pertencer a esta transportadora (o administrador cria a conta)';
  end if;
  if exists (select 1 from public.motoristas where user_id = v_uid and id <> m.id) then raise exception 'Esta conta ja esta ligada a outro motorista'; end if;
  update public.motoristas set user_id = v_uid where id = m.id;
  perform public._auditar('Conta de motorista ligada', m.id);
end $$;

create or replace function public.motorista_confirmar(p_operacao text) returns void
language plpgsql security definer set search_path = public as $$
declare v_mt text; o public.operacoes%rowtype;
begin
  if public.meu_perfil() is distinct from 'motorista' then raise exception 'Apenas o motorista confirma a sua operacao'; end if;
  v_mt := public._meu_motorista();
  if v_mt is null then raise exception 'Esta conta nao esta ligada a um motorista'; end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found or o.motorista_id is distinct from v_mt then raise exception 'Esta operacao nao e sua'; end if;
  if o.estado <> 'autorizada' then raise exception 'A operacao ja saiu da origem'; end if;
  update public.operacoes set motorista_confirmou_em = now(), motorista_confirmou_por = auth.uid() where id = o.id;
  perform public._auditar('Motorista confirmou a operacao', o.id || ' · ' || v_mt);
end $$;

-- ---------- criar operacao: motorista da viatura, origem e destino do mapa ----------
drop function if exists public.criar_operacao_maquete(text, text, text, int, text, text, text);
create or replace function public.criar_operacao_maquete(
  p_matricula text, p_combustivel text, p_litros int, p_origem_id text, p_destino_id text, p_rota text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_op text; v_postos int; v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_vt text; v_ap text; v_mt text; m public.motoristas%rowtype;
  lo public.locais%rowtype; ld public.locais%rowtype; rm public.rota_modelos%rowtype;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then raise exception 'Sem permissao para criar operacoes'; end if;
  select transportadora_id, aprovacao, motorista_id into v_vt, v_ap, v_mt from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' and v_vt is distinct from public.minha_transportadora() then raise exception 'Sem permissao: viatura de outra transportadora'; end if;
  if v_ap <> 'ativa' then raise exception 'A viatura nao esta ativa (estado: %). So transporta depois de o hardware comunicar e o administrador aprovar.', v_ap; end if;
  if not exists (select 1 from public.transportadoras where id = v_vt and estado = 'valida') then raise exception 'A licenca da transportadora nao esta valida'; end if;
  if v_mt is null then raise exception 'A viatura nao tem motorista atribuido'; end if;
  select * into m from public.motoristas where id = v_mt;
  if m.aprovacao <> 'aprovado' or m.estado <> 'autorizado' then raise exception 'O motorista atribuido nao esta autorizado'; end if;
  if p_litros is null or p_litros <= 0 then raise exception 'Quantidade invalida'; end if;
  select * into lo from public.locais where id = p_origem_id;
  select * into ld from public.locais where id = p_destino_id;
  if lo.id is null or ld.id is null then raise exception 'Origem ou destino inexistente'; end if;
  if lo.aprovacao <> 'aprovado' or ld.aprovacao <> 'aprovado' then raise exception 'Origem e destino tem de ser locais aprovados'; end if;
  if (lo.transportadora_id is not null and lo.transportadora_id <> v_vt) or (ld.transportadora_id is not null and ld.transportadora_id <> v_vt) then
    raise exception 'Local pertencente a outra transportadora';
  end if;
  if lo.id = ld.id then raise exception 'Origem e destino iguais'; end if;
  select * into rm from public.rota_modelos where id = p_rota;
  if not found then raise exception 'Rota inexistente'; end if;
  if rm.origem_id is not null and (rm.origem_id <> lo.id or rm.destino_id <> ld.id) then
    raise exception 'A rota escolhida nao liga esta origem a este destino';
  end if;

  v_op := public.criar_operacao(v_mat, v_mt, p_combustivel, p_litros, lo.nome, ld.nome, 2);
  select count(*) into v_postos
    from public.rota_modelo_pontos mp join public.pontos_pista pp on pp.tag = mp.tag
   where mp.modelo_id = p_rota and pp.tipo = 'posto';
  insert into public.rota_pontos (operacao_id, ordem, tag)
  select v_op, ordem, tag from public.rota_modelo_pontos where modelo_id = p_rota;
  update public.operacoes
     set postos_total = greatest(v_postos, 1), ponto_atual = 0, origem_id = lo.id, destino_id = ld.id,
         trajeto = rm.trajeto, motorista_confirmou_em = null, fora_rota_contagem = 0
   where id = v_op;
  perform public._auditar('Rota atribuida', v_op || ' · ' || p_rota);
  return v_op;
end $$;

-- ---------- partida: o motorista tem de ter confirmado ----------
create or replace function public.autorizar_partida(p_operacao text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_demo boolean := (v_perfil = 'admin' and public._admin_pode_operar());
  o public.operacoes%rowtype;
begin
  if v_perfil is null or not (v_perfil = 'operador' or v_demo) then
    raise exception 'Sem permissao: a partida e autorizada pelo operador da central';
  end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if o.estado <> 'autorizada' then raise exception 'A operacao nao esta a aguardar partida'; end if;
  if o.motorista_confirmou_em is null and not v_demo then raise exception 'O motorista ainda nao confirmou que e o condutor desta operacao'; end if;
  if o.peso_ref_g is null and not exists (select 1 from public.pesagens where operacao_id = o.id and tipo = 'saida') then
    raise exception 'A carga ainda nao foi registada (pesagem de saida ou dispositivo)';
  end if;
  update public.operacoes set estado = 'em_transito' where id = o.id;
  perform public._auditar('Partida autorizada', o.id || ' · ' || o.matricula);
end $$;

-- ---------- parametros ----------
create or replace function public.definir_parametro(p_chave text, p_valor numeric) returns void
language plpgsql security definer set search_path = public as $$
declare v_min numeric; v_max numeric;
begin
  perform public._so_admin();
  v_min := case p_chave when 'tolerancia_peso_pct' then 0.1 when 'tolerancia_massa_pct' then 0.1 when 'limite_travagem_g' then 0.1
            when 'limite_inclinacao_graus' then 5 when 'paragem_max_min' then 1 when 'limite_gas_lel' then 1 when 'parar_no_desvio' then 0 when 'desvio_km' then 0.5 end;
  v_max := case p_chave when 'tolerancia_peso_pct' then 50 when 'tolerancia_massa_pct' then 50 when 'limite_travagem_g' then 2
            when 'limite_inclinacao_graus' then 90 when 'paragem_max_min' then 240 when 'limite_gas_lel' then 100 when 'parar_no_desvio' then 1 when 'desvio_km' then 20 end;
  if v_min is null then raise exception 'Parametro invalido'; end if;
  if p_valor is null or p_valor < v_min or p_valor > v_max then raise exception 'Valor fora do intervalo (% a %)', v_min, v_max; end if;
  if p_chave = 'parar_no_desvio' and p_valor not in (0, 1) then raise exception 'Valor invalido'; end if;
  insert into public.parametros (chave, valor) values (p_chave, p_valor) on conflict (chave) do update set valor = excluded.valor;
  perform public._auditar('Parametro alterado', p_chave || ' = ' || p_valor::text);
end $$;

-- ---------- GPS: distancia a rota e progresso ----------
create or replace function public._projecao_trajeto(p_traj jsonb, p_lat double precision, p_lng double precision)
returns table(dist_km double precision, progresso double precision)
language plpgsql stable as $$
declare
  n int := coalesce(jsonb_array_length(p_traj), 0);
  i int; k double precision := 111.32 * cos(radians(p_lat));
  x1 double precision; y1 double precision; x2 double precision; y2 double precision;
  px double precision; py double precision; dx double precision; dy double precision;
  t double precision; seg double precision; d double precision;
  total double precision := 0; acum double precision := 0; melhor double precision := null; pos double precision := 0;
begin
  if n < 2 then return; end if;
  px := p_lng * k; py := p_lat * 110.574;
  for i in 0 .. n - 2 loop
    y1 := (p_traj->i->>0)::double precision * 110.574; x1 := (p_traj->i->>1)::double precision * k;
    y2 := (p_traj->(i+1)->>0)::double precision * 110.574; x2 := (p_traj->(i+1)->>1)::double precision * k;
    total := total + sqrt(power(x2 - x1, 2) + power(y2 - y1, 2));
  end loop;
  for i in 0 .. n - 2 loop
    y1 := (p_traj->i->>0)::double precision * 110.574; x1 := (p_traj->i->>1)::double precision * k;
    y2 := (p_traj->(i+1)->>0)::double precision * 110.574; x2 := (p_traj->(i+1)->>1)::double precision * k;
    dx := x2 - x1; dy := y2 - y1; seg := sqrt(dx * dx + dy * dy);
    if seg < 0.0001 then t := 0; else t := greatest(0, least(1, ((px - x1) * dx + (py - y1) * dy) / (seg * seg))); end if;
    d := sqrt(power(px - (x1 + t * dx), 2) + power(py - (y1 + t * dy), 2));
    if melhor is null or d < melhor then melhor := d; pos := acum + t * seg; end if;
    acum := acum + seg;
  end loop;
  dist_km := melhor;
  progresso := case when total > 0 then least(100, (pos / total) * 100) else 0 end;
  return next;
end $$;
revoke all on function public._projecao_trajeto(jsonb, double precision, double precision) from public, anon, authenticated;

-- ---------- o hardware envia a posicao (autentica com a chave do dispositivo) ----------
create or replace function public.dispositivo_posicao(
  p_dispositivo text, p_chave text, p_lat double precision, p_lng double precision,
  p_vel real default null, p_simulado boolean default false
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_hash text; v_mat text; o public.operacoes%rowtype; r record;
  v_lim numeric; v_cont int := 0; v_fora boolean := false;
  v_dlat double precision; v_dlng double precision; v_dd double precision;
  v_origem text := case when p_simulado then 'simulado' else 'medido' end;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return jsonb_build_object('erro', 'posicao invalida');
  end if;
  update public.dispositivos set ultima_comunicacao = now() where id = p_dispositivo;
  select matricula into v_mat from public.viaturas where dispositivo_id = p_dispositivo;
  if v_mat is null then return jsonb_build_object('erro', 'dispositivo sem viatura associada'); end if;
  select * into o from public.operacoes where matricula = v_mat and estado not in ('concluida','cancelada') order by criado_em desc limit 1;
  if not found then return jsonb_build_object('erro', 'sem operacao ativa'); end if;

  insert into public.posicoes (operacao_id, dispositivo_id, lat, lng, velocidade_kmh, simulado)
  values (o.id, p_dispositivo, p_lat, p_lng, p_vel, p_simulado);
  if p_simulado and not o.dados_simulados then update public.operacoes set dados_simulados = true where id = o.id; end if;

  if o.trajeto is not null and o.estado in ('em_transito','com_anomalia','em_fiscalizacao') then
    select * into r from public._projecao_trajeto(o.trajeto, p_lat, p_lng);
    if r.dist_km is not null then
      select valor into v_lim from public.parametros where chave = 'desvio_km'; v_lim := coalesce(v_lim, 3);
      if r.dist_km > v_lim then v_cont := o.fora_rota_contagem + 1; end if;
      update public.operacoes
         set fora_rota_contagem = v_cont,
             progresso = case when v_cont = 0 then least(100, round(r.progresso::numeric, 2)) else progresso end
       where id = o.id;
      if v_cont >= 3 then
        v_fora := true;
        if not exists (select 1 from public.alertas where operacao_id = o.id and tipo = 'desvio_percurso' and criado_em > now() - interval '10 minutes') then
          insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
          values ('desvio_percurso', 'Desvio de percurso',
                  'A viatura esta a ' || round(r.dist_km::numeric, 1) || ' km da rota autorizada (limite ' || v_lim || ' km). Dado ' || v_origem || '. Sinalizado para verificação fiscal.',
                  v_mat, o.id, 'elevado');
          update public.operacoes
             set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end,
                 estado = case when estado = 'em_transito' then 'com_anomalia' else estado end
           where id = o.id;
        end if;
      end if;
    end if;
  end if;

  if o.destino_id is not null and o.estado in ('em_transito','com_anomalia') then
    select lat, lng into v_dlat, v_dlng from public.locais where id = o.destino_id;
    if v_dlat is not null then
      v_dd := sqrt(power((p_lat - v_dlat) * 110.574, 2) + power((p_lng - v_dlng) * 111.32 * cos(radians(p_lat)), 2));
      if v_dd < 0.3 then
        update public.operacoes set estado = 'em_descarga', progresso = 100 where id = o.id and estado in ('em_transito','com_anomalia');
        perform public._auditar('Chegada ao destino detetada por GPS', o.id || ' · ' || v_mat);
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'fora_rota', v_fora);
end $$;

-- ---------- permissoes de execucao ----------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('registar_local','decidir_local','registar_trajeto','atribuir_motorista','ligar_conta_motorista','motorista_confirmar',
                         'criar_operacao_maquete','autorizar_partida','definir_parametro')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
revoke all on function public.dispositivo_posicao(text, text, double precision, double precision, real, boolean) from public;
grant execute on function public.dispositivo_posicao(text, text, double precision, double precision, real, boolean) to anon, authenticated;

notify pgrst, 'reload schema';