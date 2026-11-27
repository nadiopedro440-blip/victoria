-- ===== VICTORIA360 · PARTE 2: OPERAÇÃO, FISCALIZAÇÃO, TELEMETRIA, AUDITORIA =====
create extension if not exists pgcrypto with schema extensions;

create sequence if not exists public.alertas_seq start 940;
create sequence if not exists public.fiscalizacoes_seq start 100300;

create table if not exists public.operacoes (
  id                text primary key,
  matricula         text not null references public.viaturas(matricula),
  transportadora_id text not null references public.transportadoras(id),
  motorista_id      text references public.motoristas(id),
  combustivel       text not null check (combustivel in ('Gasolina','Gasóleo','Petróleo iluminante')),
  litros            int  not null check (litros > 0),
  origem            text not null,
  destino           text not null,
  estado            text not null default 'autorizada'
                    check (estado in ('autorizada','em_transito','em_fiscalizacao','retida','com_anomalia','em_descarga','concluida','cancelada')),
  risco             text not null default 'baixo' check (risco in ('baixo','moderado','elevado','critico')),
  progresso         numeric(5,2) not null default 0 check (progresso between 0 and 100),
  postos_validados  int not null default 0,
  postos_total      int not null default 0,
  litros_recebidos  int,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);
create index if not exists operacoes_matricula_idx on public.operacoes (matricula);
create index if not exists operacoes_transportadora_idx on public.operacoes (transportadora_id);

create table if not exists public.fiscalizacoes (
  id             text primary key default ('RF-' || nextval('public.fiscalizacoes_seq')::text),
  operacao_id    text references public.operacoes(id),
  matricula      text not null,
  posto_codigo   text not null references public.postos(codigo),
  fiscal_id      text not null references public.fiscais(id),
  resultado      text not null check (resultado in ('aprovada','aprovada_obs','retida','encaminhada')),
  observacoes    text,
  fisica         boolean not null default false,
  auditoria_hash text,
  criado_em      timestamptz not null default now()
);
create index if not exists fiscalizacoes_operacao_idx on public.fiscalizacoes (operacao_id);

create table if not exists public.alertas (
  id          text primary key default ('AL-' || lpad(nextval('public.alertas_seq')::text, 4, '0')),
  tipo        text not null check (tipo in ('desvio_percurso','abertura_nao_autorizada','alteracao_peso','perda_comunicacao','posto_sem_validacao','hardware_inconsistente','viatura_nao_registada','diferenca_entrega')),
  titulo      text not null,
  detalhe     text,
  matricula   text not null,
  operacao_id text references public.operacoes(id),
  risco       text not null check (risco in ('baixo','moderado','elevado','critico')),
  estado      text not null default 'nova' check (estado in ('nova','em_analise','encaminhada')),
  criado_em   timestamptz not null default now()
);
create index if not exists alertas_operacao_idx on public.alertas (operacao_id);

create table if not exists public.telemetria (
  id                  bigint generated always as identity primary key,
  dispositivo_id      text not null references public.dispositivos(id),
  lat                 double precision not null,
  lng                 double precision not null,
  velocidade          real,
  compartimento_aberto boolean not null default false,
  peso_kg             real,
  criado_em           timestamptz not null default now()
);
create index if not exists telemetria_disp_idx on public.telemetria (dispositivo_id, criado_em desc);

create table if not exists public.auditoria (
  id      bigint generated always as identity primary key,
  hora    timestamptz not null default now(),
  ator    text not null,
  acao    text not null,
  detalhe text,
  prev    text not null,
  hash    text not null
);

alter table public.operacoes     enable row level security;
alter table public.fiscalizacoes enable row level security;
alter table public.alertas       enable row level security;
alter table public.telemetria    enable row level security;
alter table public.auditoria     enable row level security;

-- actualizar "atualizado_em" nas operações
create or replace function public.tg_atualizado_em() returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists operacoes_atualizado on public.operacoes;
create trigger operacoes_atualizado before update on public.operacoes
  for each row execute function public.tg_atualizado_em();

-- cada ponto de telemetria actualiza a última comunicação do equipamento
create or replace function public.tg_telemetria_ultima() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.dispositivos set ultima_comunicacao = new.criado_em, sinal_gnss = true where id = new.dispositivo_id;
  return new;
end $$;
drop trigger if exists telemetria_ultima on public.telemetria;
create trigger telemetria_ultima after insert on public.telemetria
  for each row execute function public.tg_telemetria_ultima();

-- auditoria com hash encadeado, calculado no servidor
create or replace function public.auditoria_encadear() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare ultimo text;
begin
  perform pg_advisory_xact_lock(360360);
  select hash into ultimo from public.auditoria order by id desc limit 1;
  new.prev := coalesce(ultimo, repeat('0', 64));
  new.hash := encode(digest(
    new.prev || '|' || to_char(new.hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') || '|' ||
    new.ator || '|' || new.acao || '|' || coalesce(new.detalhe, ''), 'sha256'), 'hex');
  return new;
end $$;
drop trigger if exists auditoria_encadeia on public.auditoria;
create trigger auditoria_encadeia before insert on public.auditoria
  for each row execute function public.auditoria_encadear();

-- a auditoria não pode ser alterada nem apagada
create or replace function public.auditoria_imutavel() returns trigger language plpgsql as $$
begin
  raise exception 'A auditoria e imutavel: operacao % bloqueada', tg_op;
end $$;
drop trigger if exists auditoria_sem_alteracoes on public.auditoria;
create trigger auditoria_sem_alteracoes before update or delete on public.auditoria
  for each row execute function public.auditoria_imutavel();
drop trigger if exists auditoria_sem_truncate on public.auditoria;
create trigger auditoria_sem_truncate before truncate on public.auditoria
  for each statement execute function public.auditoria_imutavel();
revoke update, delete, truncate on public.auditoria from anon, authenticated;

-- verifica a cadeia: devolve o id do primeiro registo adulterado, ou null se íntegra
create or replace function public.verificar_auditoria() returns bigint
language plpgsql stable security definer set search_path = public, extensions as $$
declare r record; anterior text := repeat('0', 64); h text;
begin
  for r in select * from public.auditoria order by id loop
    if r.prev <> anterior then return r.id; end if;
    h := encode(digest(
      r.prev || '|' || to_char(r.hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') || '|' ||
      r.ator || '|' || r.acao || '|' || coalesce(r.detalhe, ''), 'sha256'), 'hex');
    if h <> r.hash then return r.id; end if;
    anterior := r.hash;
  end loop;
  return null;
end $$;

-- tempo real para telemetria, alertas e operações
do $$
declare t text;
begin
  foreach t in array array['telemetria','alertas','operacoes'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;