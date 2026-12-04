-- ===== VICTORIA360 · PARTE 23: ELIMINAR MOTORISTA, TESTE DE HARDWARE, INICIAR VIAGEM, NOTIFICACOES, CLIENTE FINAL + SMS EM FILA =====
create extension if not exists pgcrypto with schema extensions;

do $$
begin
  if to_regprocedure('public.criar_conta_motorista(text,text,text)') is null then
    raise exception 'Aplique primeiro a 022. Nada foi alterado.';
  end if;
  if to_regprocedure('public._garantir_codigo(text,boolean)') is null then
    raise exception 'Aplique primeiro a 022 (falta _garantir_codigo). Nada foi alterado.';
  end if;
  if to_regprocedure('public.motorista_chegou(text,double precision,double precision)') is null then
    raise exception 'Aplique primeiro a 021. Nada foi alterado.';
  end if;
end $$;

-- ---------- colunas e tabelas ----------
alter table public.operacoes add column if not exists iniciada_em timestamptz;
alter table public.locais
  add column if not exists contacto_nome text,
  add column if not exists telefone text,
  add column if not exists nif text;

create table if not exists public.config (chave text primary key, valor text not null);
insert into public.config (chave, valor) values ('url_base', 'https://SEU-DOMINIO') on conflict (chave) do nothing;

create table if not exists public.sms_fila (
  id bigint generated always as identity primary key,
  operacao_id text references public.operacoes(id) on delete cascade,
  telefone text not null,
  mensagem text not null,
  estado text not null default 'pendente' check (estado in ('pendente','enviado','falhou')),
  tentativas int not null default 0,
  erro text,
  criado_em timestamptz not null default now(),
  enviado_em timestamptz
);

create table if not exists public.notificacoes (
  id bigint generated always as identity primary key,
  transportadora_id text,
  operacao_id text references public.operacoes(id) on delete cascade,
  tipo text not null,
  titulo text not null,
  detalhe text,
  criado_em timestamptz not null default now()
);
create index if not exists notificacoes_idx on public.notificacoes (transportadora_id, criado_em desc);
create table if not exists public.notif_visto (user_id uuid primary key, visto_em timestamptz not null default now());

alter table public.config enable row level security;
alter table public.sms_fila enable row level security;
alter table public.notificacoes enable row level security;
alter table public.notif_visto enable row level security;
revoke all on public.config, public.sms_fila, public.notificacoes, public.notif_visto from anon, authenticated;

-- ---------- eliminar motorista ----------
create or replace function public.eliminar_motorista(p_id text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_perfil text := public.meu_perfil(); m public.motoristas%rowtype;
begin
  if v_perfil is null or v_perfil not in ('admin','transportadora') then raise exception 'Sem permissao'; end if;
  select * into m from public.motoristas where id = p_id;
  if not found then raise exception 'Motorista inexistente'; end if;
  if v_perfil = 'transportadora' and m.transportadora_id is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: motorista de outra transportadora';
  end if;
  if exists (select 1 from public.operacoes where motorista_id = p_id) then
    raise exception 'Este motorista tem operacoes no historico e nao pode ser eliminado (o historico e prova). Suspenda-o.';
  end if;
  update public.viaturas set motorista_id = null where motorista_id = p_id;
  delete from public.motoristas where id = p_id;
  if m.user_id is not null then
    delete from public.perfis where user_id = m.user_id;
    delete from auth.users where id = m.user_id;
  end if;
  perform public._auditar('Motorista eliminado', p_id || ' · ' || m.nome);
end $$;

-- ---------- teste de hardware ----------
create or replace function public.dispositivo_ping(p_dispositivo text, p_chave text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  update public.dispositivos set ultima_comunicacao = now() where id = p_dispositivo;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.estado_hardware(p_matricula text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_vt text; v_disp text; v_ult timestamptz;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then raise exception 'Sem permissao'; end if;
  select transportadora_id, dispositivo_id into v_vt, v_disp from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' and v_vt is distinct from public.minha_transportadora() then raise exception 'Sem permissao: viatura de outra transportadora'; end if;
  select ultima_comunicacao into v_ult from public.dispositivos where id = v_disp;
  return jsonb_build_object('dispositivo', v_disp, 'ultima', v_ult, 'agora', now(),
                            'segundos', case when v_ult is null then null else extract(epoch from now() - v_ult)::int end);
end $$;

-- ---------- iniciar viagem (motorista) ----------
create or replace function public.motorista_iniciar_viagem(p_operacao text, p_lat double precision, p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_mt text; o public.operacoes%rowtype; v_ap text; lo record; v_km double precision;
begin
  if public.meu_perfil() is distinct from 'motorista' then raise exception 'Apenas o motorista inicia a sua viagem'; end if;
  v_mt := public._meu_motorista();
  select * into o from public.operacoes where id = p_operacao;
  if not found or o.motorista_id is distinct from v_mt then raise exception 'Esta operacao nao e sua'; end if;
  if o.estado <> 'autorizada' then raise exception 'A viagem ja foi iniciada ou a operacao nao esta pronta (estado: %)', o.estado; end if;
  select aprovacao into v_ap from public.viaturas where matricula = o.matricula;
  if v_ap is distinct from 'ativa' then raise exception 'A viatura nao esta ativa (estado: %)', coalesce(v_ap, 'inexistente'); end if;
  if not exists (select 1 from public.motoristas where id = v_mt and aprovacao = 'aprovado' and estado = 'autorizado') then
    raise exception 'O motorista nao esta autorizado';
  end if;
  if o.peso_ref_g is null and not exists (select 1 from public.pesagens where operacao_id = o.id and tipo = 'saida') then
    raise exception 'A carga ainda nao foi registada (pesagem de saida ou dispositivo). Aguarde o terminal.';
  end if;
  if p_lat is null or p_lng is null then raise exception 'Posicao em falta. Ative o GPS do telemovel.'; end if;
  select lat, lng into lo from public.locais where id = o.origem_id;
  if lo.lat is not null then
    v_km := public._km(lo.lat, lo.lng, p_lat, p_lng);
    if v_km > 2 then raise exception 'Esta a % km da origem. A viagem so se inicia no terminal.', round(v_km::numeric, 1); end if;
  end if;
  insert into public.posicoes (operacao_id, dispositivo_id, lat, lng, simulado) values (o.id, 'telemovel', p_lat, p_lng, false);
  update public.operacoes
     set estado = 'em_transito', motorista_confirmou_em = now(), motorista_confirmou_por = auth.uid(), iniciada_em = now()
   where id = o.id;
  perform public._auditar('Viagem iniciada pelo motorista', o.id || ' · ' || v_mt);
  return jsonb_build_object('ok', true);
end $$;

-- ---------- notificacoes e SMS em fila: trigger no estado da operacao ----------
create or replace function public._notificar_estado() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_mt text; v_tel text; v_token text; v_url text; v_titulo text; v_det text; v_tipo text;
begin
  if new.estado is not distinct from old.estado then return new; end if;
  select nome into v_mt from public.motoristas where id = new.motorista_id;

  if old.estado = 'autorizada' and new.estado = 'em_transito' then
    v_tipo := 'viagem_iniciada'; v_titulo := 'Viagem iniciada';
    v_det := coalesce(v_mt, 'O motorista') || ' iniciou a viagem ' || new.id || ' (' || new.matricula || '): ' || new.origem || ' → ' || new.destino;
  elsif new.estado = 'em_descarga' then
    v_tipo := 'chegada'; v_titulo := 'Camião chegou ao destino';
    v_det := new.matricula || ' chegou a ' || new.destino || '. O código de entrega foi gerado.';
  elsif new.estado = 'concluida' then
    v_tipo := 'entrega'; v_titulo := 'Entrega confirmada';
    v_det := 'Operação ' || new.id || ' (' || new.matricula || ') encerrada.';
  elsif new.estado = 'retida' then
    v_tipo := 'retida'; v_titulo := 'Operação retida';
    v_det := new.id || ' (' || new.matricula || ') foi retida num posto.';
  elsif new.estado = 'com_anomalia' then
    v_tipo := 'anomalia'; v_titulo := 'Operação com anomalia';
    v_det := new.id || ' (' || new.matricula || ') tem uma anomalia. Veja os alertas.';
  end if;

  if v_tipo is not null then
    insert into public.notificacoes (transportadora_id, operacao_id, tipo, titulo, detalhe)
    values (new.transportadora_id, new.id, v_tipo, v_titulo, v_det);
  end if;

  -- chegada: gera o link do recetor e poe o SMS na fila
  if new.estado = 'em_descarga' then
    begin
      v_tel := coalesce(new.recetor_telefone, (select telefone from public.locais where id = new.destino_id));
      perform public._garantir_codigo(new.id, false);
      v_token := encode(gen_random_bytes(16), 'hex');
      insert into public.entrega_links (operacao_id, token_hash, expira_em)
      values (new.id, encode(digest(v_token, 'sha256'), 'hex'), now() + interval '24 hours')
      on conflict (operacao_id) do update
        set token_hash = excluded.token_hash, expira_em = excluded.expira_em, criado_em = now(), visto_em = null;
      select valor into v_url from public.config where chave = 'url_base';
      if v_tel is not null and v_url is not null and v_url not like '%SEU-DOMINIO%' then
        insert into public.sms_fila (operacao_id, telefone, mensagem)
        values (new.id, v_tel, 'VICTORIA360: o camiao ' || new.matricula || ' chegou. Abra o link para ver o codigo de entrega: ' || rtrim(v_url, '/') || '/entrega/' || v_token);
        if new.recetor_telefone is null then update public.operacoes set recetor_telefone = v_tel where id = new.id; end if;
      end if;
    exception when others then
      raise warning 'notificar_estado (sms): %', sqlerrm;
    end;
  end if;
  return new;
end $$;
revoke all on function public._notificar_estado() from public, anon, authenticated;

drop trigger if exists operacoes_notificar on public.operacoes;
create trigger operacoes_notificar after update of estado on public.operacoes
  for each row execute function public._notificar_estado();

create or replace function public.minhas_notificacoes() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); v_tr text; v_visto timestamptz;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then
    return jsonb_build_object('nao_lidas', 0, 'itens', '[]'::jsonb);
  end if;
  v_tr := case when v_perfil = 'transportadora' then public.minha_transportadora() end;
  select visto_em into v_visto from public.notif_visto where user_id = auth.uid();
  v_visto := coalesce(v_visto, 'epoch'::timestamptz);
  return jsonb_build_object(
    'nao_lidas', (select count(*) from public.notificacoes n
                   where n.criado_em > v_visto and (v_perfil <> 'transportadora' or n.transportadora_id = v_tr)),
    'itens', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'tipo', x.tipo, 'titulo', x.titulo, 'detalhe', x.detalhe,
                                          'operacao', x.operacao_id, 'criado_em', x.criado_em, 'nova', x.criado_em > v_visto)
                       order by x.criado_em desc)
        from (select * from public.notificacoes n
               where (v_perfil <> 'transportadora' or n.transportadora_id = v_tr)
               order by n.criado_em desc limit 20) x), '[]'::jsonb));
end $$;

create or replace function public.marcar_notificacoes_vistas() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.notif_visto (user_id, visto_em) values (auth.uid(), now())
  on conflict (user_id) do update set visto_em = now();
end $$;

create or replace function public.estado_sms(p_operacao text) returns text
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); o public.operacoes%rowtype;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then raise exception 'Sem permissao'; end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if v_perfil = 'transportadora' and o.transportadora_id is distinct from public.minha_transportadora() then raise exception 'Sem permissao: operacao de outra transportadora'; end if;
  return (select estado from public.sms_fila where operacao_id = p_operacao order by id desc limit 1);
end $$;

-- ---------- locais: dados do cliente final ----------
drop function if exists public.registar_local(text, text, double precision, double precision, text);
create or replace function public.registar_local(
  p_nome text, p_tipo text, p_lat double precision, p_lng double precision, p_morada text default '',
  p_contacto text default '', p_telefone text default '', p_nif text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil(); v_transp text; v_id text;
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '[^0-9+]', '', 'g');
begin
  if v_perfil = 'admin' then v_transp := null;
  elsif v_perfil = 'transportadora' then v_transp := public.minha_transportadora();
  else raise exception 'Sem permissao para registar locais'; end if;
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Nome obrigatorio'; end if;
  if p_tipo not in ('terminal','cliente_final') then raise exception 'Tipo invalido'; end if;
  if p_lat is null or p_lng is null or p_lat not between -18.1 and -4.3 or p_lng not between 11.6 and 24.2 then
    raise exception 'Coordenadas invalidas ou fora de Angola';
  end if;
  if v_tel ~ '^9[0-9]{8}$' then v_tel := '+244' || v_tel;
  elsif v_tel ~ '^244[0-9]{9}$' then v_tel := '+' || v_tel; end if;
  if p_tipo = 'cliente_final' then
    if btrim(coalesce(p_contacto, '')) = '' then raise exception 'Indique a pessoa de contacto do cliente'; end if;
    if v_tel !~ '^\+[0-9]{8,15}$' then raise exception 'Indique o telefone do recetor (ex.: 9xx xxx xxx). E necessario para o codigo de entrega.'; end if;
  elsif v_tel <> '' and v_tel !~ '^\+[0-9]{8,15}$' then
    raise exception 'Telefone invalido';
  end if;
  if exists (select 1 from public.locais where aprovacao <> 'rejeitado' and abs(lat - p_lat) < 0.0003 and abs(lng - p_lng) < 0.0003
              and (transportadora_id is null or transportadora_id is not distinct from v_transp)) then
    raise exception 'Ja existe um local registado a menos de 30 m. Selecione-o na lista.';
  end if;
  v_id := 'LC-' || lpad(nextval('public.locais_seq')::text, 3, '0');
  insert into public.locais (id, nome, tipo, lat, lng, morada, transportadora_id, aprovacao, criado_por, contacto_nome, telefone, nif)
  values (v_id, btrim(p_nome), p_tipo, p_lat, p_lng, nullif(btrim(coalesce(p_morada, '')), ''), v_transp, 'aprovado', auth.uid(),
          nullif(btrim(coalesce(p_contacto, '')), ''), nullif(v_tel, ''), nullif(btrim(coalesce(p_nif, '')), ''));
  perform public._auditar('Local registado', v_id || ' · ' || btrim(p_nome) || ' · ' || p_tipo);
  return v_id;
end $$;

-- ---------- permissoes ----------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('eliminar_motorista','estado_hardware','motorista_iniciar_viagem','minhas_notificacoes','marcar_notificacoes_vistas','estado_sms','registar_local')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
revoke all on function public.dispositivo_ping(text, text) from public;
grant execute on function public.dispositivo_ping(text, text) to anon, authenticated;

notify pgrst, 'reload schema';