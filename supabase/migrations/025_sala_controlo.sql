-- ===== VICTORIA360 · PARTE 25: SALA DE CONTROLO (regulador), PERFIS FUNDIDOS, DADOS IMUTAVEIS =====
create extension if not exists pgcrypto with schema extensions;

do $$
begin
  if to_regprocedure('public.minhas_notificacoes()') is null then raise exception 'Aplique primeiro a 023. Nada foi alterado.'; end if;
  if to_regprocedure('public.registar_pesagem(text,text,text,numeric,text)') is null
     or to_regprocedure('public.aplicar_selos(text,text)') is null then
    raise exception 'Aplique primeiro a 018. Nada foi alterado.';
  end if;
end $$;

-- ---------- perfis fundidos ----------
update public.perfis set perfil = 'regulador' where perfil = 'operador';
update public.perfis set perfil = 'fiscal' where perfil = 'instalacao';

-- o fiscal passa a pesar na saida/destino e a aplicar selos; o regulador recebe as notificacoes
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.registar_pesagem(text,text,text,numeric,text)'::regprocedure);
  n := replace(d, $a$(p_tipo in ('saida','destino') and v_perfil = 'instalacao')$a$, $b$v_perfil = 'fiscal'$b$);
  if n = d then raise exception 'registar_pesagem: texto a substituir nao encontrado'; end if;
  execute n;

  d := pg_get_functiondef('public.aplicar_selos(text,text)'::regprocedure);
  n := replace(d, $a$v_perfil = 'instalacao' or$a$, $b$v_perfil = 'fiscal' or$b$);
  if n = d then raise exception 'aplicar_selos: texto a substituir nao encontrado'; end if;
  execute n;

  d := pg_get_functiondef('public.minhas_notificacoes()'::regprocedure);
  n := replace(d, $a$'admin','operador','transportadora'$a$, $b$'admin','regulador','transportadora'$b$);
  if n = d then raise exception 'minhas_notificacoes: texto a substituir nao encontrado'; end if;
  execute n;
end $$;

-- ---------- codigo e sessao da sala ----------
create table if not exists public.sala_codigos (
  user_id uuid primary key,
  codigo_hash text not null,
  falhas int not null default 0,
  bloqueado_ate timestamptz,
  criado_em timestamptz not null default now()
);
create table if not exists public.sala_sessoes (
  user_id uuid primary key,
  expira_em timestamptz not null
);
alter table public.sala_codigos enable row level security;
alter table public.sala_sessoes enable row level security;
revoke all on public.sala_codigos, public.sala_sessoes from anon, authenticated;

create or replace function public._sala_ativa() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sala_sessoes where user_id = auth.uid() and expira_em > now())
$$;

-- posicoes em tempo real: o regulador so as le com a sessao da sala ativa
drop policy if exists posicoes_ler on public.posicoes;
create policy posicoes_ler on public.posicoes for select to authenticated
  using (operacao_id in (select id from public.operacoes)
         and (public.meu_perfil() is distinct from 'regulador' or public._sala_ativa()));

create or replace function public.gerar_codigo_sala(p_email text) returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_uid uuid; v_pf text; v_cod text := ''; v_alf text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  perform public._so_admin();
  select id into v_uid from auth.users where lower(email) = lower(btrim(coalesce(p_email, '')));
  if v_uid is null then raise exception 'Utilizador inexistente'; end if;
  select perfil::text into v_pf from public.perfis where user_id = v_uid;
  if v_pf is distinct from 'regulador' and v_pf is distinct from 'admin' then raise exception 'So o regulador (e o administrador) tem acesso a sala'; end if;
  while length(v_cod) < 10 loop
    v_cod := v_cod || substr(v_alf, (get_byte(gen_random_bytes(1), 0) % 32) + 1, 1);
  end loop;
  insert into public.sala_codigos (user_id, codigo_hash) values (v_uid, crypt(v_cod, gen_salt('bf')))
  on conflict (user_id) do update set codigo_hash = excluded.codigo_hash, falhas = 0, bloqueado_ate = null, criado_em = now();
  delete from public.sala_sessoes where user_id = v_uid;
  perform public._auditar('Codigo da sala gerado', lower(btrim(p_email)));
  return substr(v_cod, 1, 5) || '-' || substr(v_cod, 6, 5);
end $$;

create or replace function public.sala_estado() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is null or public.meu_perfil() not in ('regulador','admin') then raise exception 'Sem permissao'; end if;
  return jsonb_build_object('ativa', public._sala_ativa(),
    'tem_codigo', exists (select 1 from public.sala_codigos where user_id = auth.uid()));
end $$;

create or replace function public.sala_entrar(p_codigo text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  c public.sala_codigos%rowtype; v_nome text; v_ent text; v_perfil text := public.meu_perfil();
  v_in text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if v_perfil is null or v_perfil not in ('regulador','admin') then raise exception 'Sem permissao'; end if;
  select * into c from public.sala_codigos where user_id = auth.uid() for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'Ainda nao tem codigo de acesso. Peca-o ao administrador.'); end if;
  if c.bloqueado_ate is not null and c.bloqueado_ate > now() then
    return jsonb_build_object('ok', false, 'erro', 'Acesso bloqueado por tentativas erradas. Tente de novo dentro de alguns minutos.');
  end if;
  select nome, entidade into v_nome, v_ent from public.perfis where user_id = auth.uid();
  if c.codigo_hash = crypt(v_in, c.codigo_hash) then
    update public.sala_codigos set falhas = 0, bloqueado_ate = null where user_id = auth.uid();
    insert into public.sala_sessoes (user_id, expira_em) values (auth.uid(), now() + interval '2 hours')
    on conflict (user_id) do update set expira_em = excluded.expira_em;
    insert into public.consultas (user_id, perfil, nome, entidade, tipo, alvo) values (auth.uid(), v_perfil, v_nome, v_ent, 'sala', 'entrada');
    perform public._auditar('Entrada na sala de controlo', coalesce(v_nome, '—'));
    return jsonb_build_object('ok', true);
  end if;
  update public.sala_codigos
     set falhas = case when falhas + 1 >= 5 then 0 else falhas + 1 end,
         bloqueado_ate = case when falhas + 1 >= 5 then now() + interval '15 minutes' else bloqueado_ate end
   where user_id = auth.uid();
  insert into public.consultas (user_id, perfil, nome, entidade, tipo, alvo) values (auth.uid(), v_perfil, v_nome, v_ent, 'sala', 'codigo errado');
  perform public._auditar('Codigo da sala errado', coalesce(v_nome, '—'));
  return jsonb_build_object('ok', false, 'erro', 'Codigo incorreto.');
end $$;

create or replace function public.sala_sair() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.sala_sessoes where user_id = auth.uid();
end $$;

create or replace function public.sala_dados() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is null or public.meu_perfil() not in ('regulador','admin') or not public._sala_ativa() then
    raise exception 'Sessao da sala terminada. Introduza o codigo outra vez.';
  end if;
  return jsonb_build_object(
    'operacoes', coalesce((
      select jsonb_agg(s.x order by s.x->>'criado_em' desc) from (
        select jsonb_build_object(
          'id', o.id, 'matricula', o.matricula, 'transportadora', t.nome, 'motorista', m.nome,
          'origem', o.origem, 'destino', o.destino, 'estado', o.estado, 'risco', o.risco,
          'progresso', o.progresso, 'criado_em', o.criado_em,
          'hw_segundos', case when d.ultima_comunicacao is null then null else extract(epoch from now() - d.ultima_comunicacao)::int end,
          'pos', (select jsonb_build_object('lat', p.lat, 'lng', p.lng, 'vel', p.velocidade_kmh, 'simulado', p.simulado, 'em', p.criado_em)
                    from public.posicoes p where p.operacao_id = o.id order by p.criado_em desc limit 1)) as x
          from public.operacoes o
          left join public.transportadoras t on t.id = o.transportadora_id
          left join public.motoristas m on m.id = o.motorista_id
          left join public.viaturas v on v.matricula = o.matricula
          left join public.dispositivos d on d.id = v.dispositivo_id
         where o.estado not in ('concluida','cancelada')) s), '[]'::jsonb),
    'alertas', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'titulo', a.titulo, 'detalhe', a.detalhe, 'matricula', a.matricula,
                                          'operacao_id', a.operacao_id, 'risco', a.risco, 'criado_em', a.criado_em) order by a.criado_em desc)
        from (select * from public.alertas where estado in ('nova','em_analise','encaminhada') order by criado_em desc limit 50) a), '[]'::jsonb),
    'eventos', coalesce((
      select jsonb_agg(jsonb_build_object('operacao_id', e.operacao_id, 'tipo', e.tipo, 'detalhe', e.detalhe, 'simulado', e.simulado, 'criado_em', e.criado_em) order by e.criado_em desc)
        from (select * from public.eventos_maquete order by criado_em desc limit 60) e), '[]'::jsonb));
end $$;

-- ---------- dados de prova imutaveis ----------
create or replace function public._imutavel() returns trigger
language plpgsql as $$
begin
  raise exception 'Registo imutavel: nao pode ser alterado nem apagado (%).', tg_table_name;
end $$;

do $$
declare t text;
begin
  foreach t in array array['posicoes','eventos_maquete','selos_leituras','inspecoes','pesagens','consultas'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_imutavel', t);
    execute format('create trigger %I before update or delete on public.%I for each row execute function public._imutavel()', t || '_imutavel', t);
  end loop;
end $$;

-- ---------- permissoes ----------
revoke all on function public._sala_ativa() from public, anon;
grant execute on function public._sala_ativa() to authenticated;
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('gerar_codigo_sala','sala_estado','sala_entrar','sala_sair','sala_dados')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';