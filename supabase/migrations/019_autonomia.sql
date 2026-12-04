-- ===== VICTORIA360 · PARTE 19: AUTONOMIA DA TRANSPORTADORA, EMPARELHAMENTO DE HARDWARE E APROVACOES =====
create extension if not exists pgcrypto with schema extensions;

-- estados de aprovacao (colunas novas, sem mexer nas existentes)
alter table public.viaturas
  add column if not exists aprovacao text not null default 'ativa',
  add column if not exists criado_por uuid,
  add column if not exists aprovado_por uuid,
  add column if not exists aprovado_em timestamptz;
alter table public.motoristas
  add column if not exists aprovacao text not null default 'aprovado';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'viaturas_aprovacao_check') then
    alter table public.viaturas add constraint viaturas_aprovacao_check
      check (aprovacao in ('pendente','ligada','ativa','suspensa','rejeitada'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'motoristas_aprovacao_check') then
    alter table public.motoristas add constraint motoristas_aprovacao_check
      check (aprovacao in ('pendente','aprovado','rejeitado'));
  end if;
end $$;

-- codigos de emparelhamento (so hash; a API nao os deixa ler)
create table if not exists public.emparelhamentos (
  id bigint generated always as identity primary key,
  dispositivo_id text not null,
  matricula text not null,
  codigo_hash text not null unique,
  expira_em timestamptz not null,
  usado_em timestamptz,
  criado_por uuid,
  criado_em timestamptz not null default now()
);
create table if not exists public.emparelhamento_falhas (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now()
);
alter table public.emparelhamentos enable row level security;
alter table public.emparelhamento_falhas enable row level security;
revoke all on public.emparelhamentos, public.emparelhamento_falhas from anon, authenticated;

create or replace function public._gerar_codigo() returns text
language plpgsql set search_path = public, extensions as $$
declare v text := ''; b int;
begin
  while length(v) < 16 loop
    b := get_byte(gen_random_bytes(1), 0);
    if b < 250 then v := v || (b % 10)::text; end if;
  end loop;
  return substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 4) || '-' || substr(v, 13, 4);
end $$;
revoke all on function public._gerar_codigo() from public, anon, authenticated;

-- ---------- transportadora (ou admin) pede o registo de uma viatura ----------
create or replace function public.pedir_viatura(
  p_matricula text, p_chassis text, p_marca text default '', p_modelo text default '',
  p_ano int default null, p_capacidade int default 0, p_transportadora text default ''
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_perfil text := public.meu_perfil();
  v_transp text;
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_vin text := upper(btrim(coalesce(p_chassis, '')));
  v_disp text; v_cod text;
begin
  if v_perfil = 'transportadora' then v_transp := public.minha_transportadora();
  elsif v_perfil = 'admin' then v_transp := nullif(btrim(coalesce(p_transportadora, '')), '');
  else raise exception 'Sem permissao para pedir o registo de viaturas'; end if;
  if v_transp is null or not exists (select 1 from public.transportadoras where id = v_transp and estado = 'valida') then
    raise exception 'Transportadora invalida ou com licenca nao valida';
  end if;
  if v_mat = '' then raise exception 'Matricula obrigatoria'; end if;
  if v_vin = '' then raise exception 'Chassis obrigatorio'; end if;
  if p_capacidade is null or p_capacidade <= 0 then raise exception 'Capacidade invalida'; end if;
  if exists (select 1 from public.viaturas where matricula = v_mat) then raise exception 'Matricula ja registada'; end if;
  if exists (select 1 from public.viaturas where upper(chassis) = v_vin) then
    raise exception 'Este chassis ja esta associado a outra matricula (possivel clonagem)';
  end if;
  if (select count(*) from public.viaturas where transportadora_id = v_transp and aprovacao in ('pendente','ligada')) >= 20 then
    raise exception 'Demasiados pedidos por aprovar. Aguarde a aprovacao dos anteriores.';
  end if;

  v_disp := 'DV-' || nextval('public.dispositivos_seq')::text;
  insert into public.dispositivos (id, firmware) values (v_disp, null);
  insert into public.viaturas (matricula, marca, modelo, ano, chassis, capacidade, transportadora_id, dispositivo_id, aprovacao, criado_por)
  values (v_mat, nullif(btrim(coalesce(p_marca, '')), ''), nullif(btrim(coalesce(p_modelo, '')), ''),
          case when p_ano is not null and p_ano > 1900 then p_ano end, v_vin, p_capacidade, v_transp, v_disp, 'pendente', auth.uid());
  update public.transportadoras set frota = frota + 1 where id = v_transp;

  v_cod := public._gerar_codigo();
  insert into public.emparelhamentos (dispositivo_id, matricula, codigo_hash, expira_em, criado_por)
  values (v_disp, v_mat, encode(digest(replace(v_cod, '-', ''), 'sha256'), 'hex'), now() + interval '30 days', auth.uid());
  perform public._auditar('Viatura pedida', v_mat || ' · ' || v_transp || ' · ' || v_disp);
  return jsonb_build_object('matricula', v_mat, 'dispositivo', v_disp, 'codigo', v_cod);
end $$;

-- novo codigo: a transportadora so antes do 1.o emparelhamento; o admin tambem para trocar hardware
create or replace function public.novo_codigo_emparelhamento(p_matricula text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_transp text; v_ap text; v_disp text; v_cod text;
begin
  if v_perfil is null or v_perfil not in ('admin', 'transportadora') then raise exception 'Sem permissao'; end if;
  select transportadora_id, aprovacao, dispositivo_id into v_transp, v_ap, v_disp from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' then
    if v_transp is distinct from public.minha_transportadora() then raise exception 'Sem permissao: viatura de outra transportadora'; end if;
    if v_ap <> 'pendente' then raise exception 'So se pode pedir um novo codigo antes do primeiro emparelhamento. Peca ao administrador.'; end if;
  elsif v_ap = 'rejeitada' then
    raise exception 'Viatura rejeitada';
  end if;
  if v_disp is null then raise exception 'A viatura nao tem unidade associada'; end if;
  update public.emparelhamentos set expira_em = now() where matricula = v_mat and usado_em is null and expira_em > now();
  v_cod := public._gerar_codigo();
  insert into public.emparelhamentos (dispositivo_id, matricula, codigo_hash, expira_em, criado_por)
  values (v_disp, v_mat, encode(digest(replace(v_cod, '-', ''), 'sha256'), 'hex'), now() + interval '30 days', auth.uid());
  perform public._auditar('Novo codigo de emparelhamento', v_mat || ' · ' || v_disp);
  return jsonb_build_object('matricula', v_mat, 'dispositivo', v_disp, 'codigo', v_cod);
end $$;

-- ---------- o hardware chama isto uma vez, so com o codigo (sem login) ----------
create or replace function public.emparelhar_dispositivo(p_codigo text, p_firmware text default '') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_dig text := regexp_replace(coalesce(p_codigo, ''), '[^0-9]', '', 'g');
  e public.emparelhamentos%rowtype;
  v_ap text; v_chave text;
begin
  delete from public.emparelhamento_falhas where criado_em < now() - interval '1 day';
  if (select count(*) from public.emparelhamento_falhas where criado_em > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('erro', 'demasiadas tentativas, aguarde alguns minutos');
  end if;
  if length(v_dig) <> 16 then
    insert into public.emparelhamento_falhas default values;
    return jsonb_build_object('erro', 'codigo invalido ou expirado');
  end if;
  select * into e from public.emparelhamentos
   where codigo_hash = encode(digest(v_dig, 'sha256'), 'hex') and usado_em is null and expira_em > now() for update;
  if not found then
    insert into public.emparelhamento_falhas default values;
    return jsonb_build_object('erro', 'codigo invalido ou expirado');
  end if;
  select aprovacao into v_ap from public.viaturas where matricula = e.matricula;
  if v_ap is null or v_ap in ('suspensa', 'rejeitada') then
    return jsonb_build_object('erro', 'viatura nao pode ser emparelhada (estado: ' || coalesce(v_ap, 'inexistente') || ')');
  end if;
  v_chave := encode(gen_random_bytes(16), 'hex');
  insert into public.dispositivo_chaves (dispositivo_id, chave_hash)
  values (e.dispositivo_id, encode(digest(v_chave, 'sha256'), 'hex'))
  on conflict (dispositivo_id) do update set chave_hash = excluded.chave_hash;
  update public.emparelhamentos set usado_em = now() where id = e.id;
  update public.dispositivos
     set firmware = coalesce(nullif(btrim(coalesce(p_firmware, '')), ''), firmware), ultima_comunicacao = now()
   where id = e.dispositivo_id;
  update public.viaturas set aprovacao = 'ligada' where matricula = e.matricula;
  perform public._auditar('Dispositivo emparelhado', e.dispositivo_id || ' · ' || e.matricula);
  return jsonb_build_object('dispositivo', e.dispositivo_id, 'chave', v_chave, 'matricula', e.matricula);
end $$;

-- ---------- o administrador decide ----------
create or replace function public.decidir_viatura(p_matricula text, p_decisao text, p_obs text default '') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_ap text; v_transp text; v_novo text;
begin
  perform public._so_admin();
  select aprovacao, transportadora_id into v_ap, v_transp from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if p_decisao = 'aprovar' then
    if v_ap <> 'ligada' then raise exception 'So se aprova uma viatura cujo hardware ja comunicou com a plataforma (estado atual: %)', v_ap; end if;
    v_novo := 'ativa';
  elsif p_decisao = 'rejeitar' then
    if v_ap not in ('pendente', 'ligada') then raise exception 'So se rejeita uma viatura por aprovar (estado atual: %)', v_ap; end if;
    v_novo := 'rejeitada';
  elsif p_decisao = 'suspender' then
    if v_ap <> 'ativa' then raise exception 'So se suspende uma viatura ativa (estado atual: %)', v_ap; end if;
    v_novo := 'suspensa';
  elsif p_decisao = 'reativar' then
    if v_ap <> 'suspensa' then raise exception 'So se reativa uma viatura suspensa (estado atual: %)', v_ap; end if;
    v_novo := 'ativa';
  else
    raise exception 'Decisao invalida';
  end if;
  update public.viaturas
     set aprovacao = v_novo,
         aprovado_por = case when v_novo = 'ativa' then auth.uid() else aprovado_por end,
         aprovado_em = case when v_novo = 'ativa' then now() else aprovado_em end
   where matricula = v_mat;
  if p_decisao = 'rejeitar' then update public.transportadoras set frota = greatest(frota - 1, 0) where id = v_transp; end if;
  perform public._auditar('Viatura ' || case p_decisao when 'aprovar' then 'aprovada' when 'rejeitar' then 'rejeitada' when 'suspender' then 'suspensa' else 'reativada' end,
                          v_mat || case when nullif(btrim(coalesce(p_obs, '')), '') is not null then ' · ' || btrim(p_obs) else '' end);
end $$;

-- ---------- motoristas ----------
create or replace function public.pedir_motorista(
  p_nome text, p_carta text, p_categoria text default '', p_transportadora text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); v_transp text; v_id text;
begin
  if v_perfil = 'transportadora' then v_transp := public.minha_transportadora();
  elsif v_perfil = 'admin' then v_transp := nullif(btrim(coalesce(p_transportadora, '')), '');
  else raise exception 'Sem permissao para pedir o registo de motoristas'; end if;
  if v_transp is null or not exists (select 1 from public.transportadoras where id = v_transp and estado = 'valida') then
    raise exception 'Transportadora invalida ou com licenca nao valida';
  end if;
  if btrim(coalesce(p_nome, '')) = '' or btrim(coalesce(p_carta, '')) = '' then raise exception 'Nome e carta de conducao sao obrigatorios'; end if;
  if exists (select 1 from public.motoristas where upper(btrim(carta)) = upper(btrim(p_carta))) then
    raise exception 'Ja existe um motorista com esta carta de conducao';
  end if;
  if (select count(*) from public.motoristas where transportadora_id = v_transp and aprovacao = 'pendente') >= 20 then
    raise exception 'Demasiados pedidos por aprovar. Aguarde a aprovacao dos anteriores.';
  end if;
  v_id := 'MT-' || lpad(nextval('public.motoristas_seq')::text, 3, '0');
  insert into public.motoristas (id, nome, carta, categoria, transportadora_id, estado, aprovacao)
  values (v_id, btrim(p_nome), btrim(p_carta), nullif(btrim(coalesce(p_categoria, '')), ''), v_transp, 'suspenso', 'pendente');
  perform public._auditar('Motorista pedido', v_id || ' · ' || btrim(p_nome) || ' · ' || v_transp);
  return v_id;
end $$;

create or replace function public.decidir_motorista(p_id text, p_decisao text) returns void
language plpgsql security definer set search_path = public as $$
declare v_ap text; v_est text;
begin
  perform public._so_admin();
  select aprovacao, estado into v_ap, v_est from public.motoristas where id = p_id;
  if not found then raise exception 'Motorista inexistente'; end if;
  if p_decisao = 'aprovar' then
    if v_ap <> 'pendente' then raise exception 'So se aprova um motorista por aprovar'; end if;
    update public.motoristas set aprovacao = 'aprovado', estado = 'autorizado' where id = p_id;
  elsif p_decisao = 'rejeitar' then
    if v_ap <> 'pendente' then raise exception 'So se rejeita um motorista por aprovar'; end if;
    update public.motoristas set aprovacao = 'rejeitado' where id = p_id;
  elsif p_decisao = 'suspender' then
    if v_ap <> 'aprovado' or v_est <> 'autorizado' then raise exception 'So se suspende um motorista autorizado'; end if;
    update public.motoristas set estado = 'suspenso' where id = p_id;
  elsif p_decisao = 'reativar' then
    if v_ap <> 'aprovado' or v_est <> 'suspenso' then raise exception 'So se reativa um motorista suspenso'; end if;
    update public.motoristas set estado = 'autorizado' where id = p_id;
  else
    raise exception 'Decisao invalida';
  end if;
  perform public._auditar('Motorista ' || case p_decisao when 'aprovar' then 'aprovado' when 'rejeitar' then 'rejeitado' when 'suspender' then 'suspenso' else 'reativado' end, p_id);
end $$;

-- ---------- operacao: so com viatura ativa, motorista autorizado e licenca valida ----------
create or replace function public.criar_operacao_maquete(
  p_matricula text, p_motorista text, p_combustivel text, p_litros int,
  p_origem text, p_destino text, p_rota text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_op text; v_postos int;
  v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_vt text; v_ap text; v_mt_tr text; v_mt_ap text; v_mt_est text;
begin
  if v_perfil is null or v_perfil not in ('admin', 'operador', 'transportadora') then
    raise exception 'Sem permissao para criar operacoes';
  end if;
  select transportadora_id, aprovacao into v_vt, v_ap from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' and v_vt is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: viatura de outra transportadora';
  end if;
  if v_ap <> 'ativa' then
    raise exception 'A viatura nao esta ativa (estado: %). So transporta depois de o hardware comunicar e o administrador aprovar.', v_ap;
  end if;
  if not exists (select 1 from public.transportadoras where id = v_vt and estado = 'valida') then
    raise exception 'A licenca da transportadora nao esta valida';
  end if;
  select transportadora_id, aprovacao, estado into v_mt_tr, v_mt_ap, v_mt_est from public.motoristas where id = p_motorista;
  if not found then raise exception 'Motorista inexistente'; end if;
  if v_mt_ap <> 'aprovado' or v_mt_est <> 'autorizado' then raise exception 'O motorista nao esta autorizado'; end if;
  if v_mt_tr is distinct from v_vt then raise exception 'O motorista pertence a outra transportadora'; end if;
  if not exists (select 1 from public.rota_modelos where id = p_rota) then raise exception 'Rota inexistente'; end if;

  v_op := public.criar_operacao(v_mat, p_motorista, p_combustivel, p_litros, p_origem, p_destino, 2);
  select count(*) into v_postos
    from public.rota_modelo_pontos m join public.pontos_pista p on p.tag = m.tag
   where m.modelo_id = p_rota and p.tipo = 'posto';
  insert into public.rota_pontos (operacao_id, ordem, tag)
  select v_op, ordem, tag from public.rota_modelo_pontos where modelo_id = p_rota;
  update public.operacoes set postos_total = greatest(v_postos, 1), ponto_atual = 0 where id = v_op;
  perform public._auditar('Rota atribuida', v_op || ' · ' || p_rota);
  return v_op;
end $$;

-- a funcao antiga de criar operacao deixa de ser chamavel de fora (so pela funcao acima)
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'criar_operacao'
  loop execute format('revoke all on function %s from public, anon, authenticated', f.sig); end loop;
end $$;

-- ---------- permissoes de execucao ----------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('pedir_viatura','novo_codigo_emparelhamento','decidir_viatura','pedir_motorista','decidir_motorista','criar_operacao_maquete')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
revoke all on function public.emparelhar_dispositivo(text, text) from public;
grant execute on function public.emparelhar_dispositivo(text, text) to anon, authenticated;

notify pgrst, 'reload schema';