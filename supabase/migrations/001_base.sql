-- ===== VICTORIA360 · PARTE 1: BASE (reconstruida) =====
create table if not exists public.transportadoras (
  id            text primary key,
  nome          text not null,
  nif           text not null,
  licenca       text,
  estado        text not null default 'valida' check (estado in ('valida','a_expirar','suspensa')),
  frota         int  not null default 0,
  operacoes_mes int  not null default 0,
  contacto      text
);

create table if not exists public.dispositivos (
  id                 text primary key,
  firmware           text,
  ultima_comunicacao timestamptz,
  sinal_gnss         boolean not null default true,
  integridade        text not null default 'integro' check (integridade in ('integro','suspeito','violado'))
);

create table if not exists public.viaturas (
  matricula         text primary key,
  marca             text,
  modelo            text,
  ano               int,
  chassis           text,
  capacidade        int not null default 0,
  transportadora_id text not null references public.transportadoras(id),
  dispositivo_id    text references public.dispositivos(id)
);

create table if not exists public.motoristas (
  id                text primary key,
  nome              text not null,
  carta             text,
  categoria         text,
  transportadora_id text not null references public.transportadoras(id),
  estado            text not null default 'autorizado' check (estado in ('autorizado','suspenso')),
  operacoes         int not null default 0
);

create table if not exists public.postos (
  codigo             text primary key,
  nome               text not null,
  lat                double precision not null,
  lng                double precision not null,
  estado             text not null default 'ativo' check (estado in ('ativo','indisponivel')),
  fiscalizacoes_hoje int not null default 0,
  fiscal_de_servico  text
);

create table if not exists public.fiscais (
  id            text primary key,
  nome          text not null,
  funcional     text,
  instituicao   text,
  posto_codigo  text references public.postos(codigo),
  turno         text,
  estado        text not null default 'ativo' check (estado in ('ativo','suspenso')),
  fiscalizacoes int not null default 0,
  user_id       uuid
);