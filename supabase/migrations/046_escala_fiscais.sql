-- ===== VICTORIA360 · PARTE 46: ESCALA DOS FISCAIS (CALENDARIO) E REGISTO DE ENTRADA =====
create table if not exists public.turnos (
  codigo text primary key,
  nome text not null,
  inicio time not null,
  fim time not null
);
insert into public.turnos (codigo, nome, inicio, fim) values
  ('manha', 'Manhã', '06:00', '14:00'),
  ('tarde', 'Tarde', '14:00', '22:00'),
  ('noite', 'Noite', '22:00', '06:00')
on conflict (codigo) do nothing;

create table if not exists public.escalas (
  id bigint generated always as identity primary key,
  fiscal_id text not null references public.fiscais(id) on delete cascade,
  posto_codigo text not null references public.postos(codigo),
  data date not null,
  turno text not null references public.turnos(codigo),
  criado_por uuid,
  criado_em timestamptz not null default now(),
  unique (fiscal_id, data)
);
create index if not exists escalas_data_idx on public.escalas (data);

create table if not exists public.presencas (
  id bigint generated always as identity primary key,
  escala_id bigint not null unique references public.escalas(id) on delete cascade,
  fiscal_id text not null,
  user_id uuid not null,
  entrada_em timestamptz not null default now()
);

alter table public.turnos enable row level security;
alter table public.escalas enable row level security;
alter table public.presencas enable row level security;

drop policy if exists turnos_ler on public.turnos;
create policy turnos_ler on public.turnos for select to authenticated using (true);

drop policy if exists escalas_ler on public.escalas;
create policy escalas_ler on public.escalas for select to authenticated
  using (public.meu_perfil() in ('fiscalizacao','regulador','admin')
         or fiscal_id in (select id from public.fiscais where user_id = auth.uid()));

drop policy if exists presencas_ler on public.presencas;
create policy presencas_ler on public.presencas for select to authenticated
  using (public.meu_perfil() in ('fiscalizacao','regulador','admin')
         or fiscal_id in (select id from public.fiscais where user_id = auth.uid()));

revoke all on public.turnos, public.escalas, public.presencas from anon, authenticated;
grant select on public.turnos, public.escalas, public.presencas to authenticated;

-- escalar varios fiscais em varios dias (volta a escalar = altera o turno, se ainda sem entrada)
create or replace function public.central_escalar(p_fiscais text[], p_posto text, p_datas date[], p_turno text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_f text; v_d date; v_n int := 0; v_k int;
begin
  perform public._so_central();
  if coalesce(array_length(p_fiscais, 1), 0) = 0 then raise exception 'Escolha pelo menos um fiscal'; end if;
  if coalesce(array_length(p_datas, 1), 0) = 0 then raise exception 'Escolha pelo menos um dia'; end if;
  if array_length(p_fiscais, 1) > 50 or array_length(p_datas, 1) > 62 then raise exception 'Demasiados fiscais ou dias de uma vez'; end if;
  if not exists (select 1 from public.postos where codigo = p_posto) then raise exception 'Posto inexistente'; end if;
  if not exists (select 1 from public.turnos where codigo = p_turno) then raise exception 'Turno invalido'; end if;
  foreach v_d in array p_datas loop
    if v_d < v_hoje then raise exception 'Nao se escala em dias passados (%)', v_d; end if;
  end loop;
  foreach v_f in array p_fiscais loop
    if not exists (select 1 from public.fiscais where id = v_f and estado = 'ativo') then
      raise exception 'Fiscal inexistente ou inativo: %', v_f;
    end if;
    foreach v_d in array p_datas loop
      insert into public.escalas (fiscal_id, posto_codigo, data, turno, criado_por)
      values (v_f, p_posto, v_d, p_turno, auth.uid())
      on conflict (fiscal_id, data) do update
        set posto_codigo = excluded.posto_codigo, turno = excluded.turno, criado_por = auth.uid()
        where not exists (select 1 from public.presencas p where p.escala_id = public.escalas.id);
      get diagnostics v_k = row_count;
      v_n := v_n + v_k;
    end loop;
  end loop;
  perform public._auditar('Escala registada', p_posto || ' · ' || p_turno || ' · ' || array_length(p_fiscais, 1)::text || ' fiscais · ' || array_length(p_datas, 1)::text || ' dias');
  return v_n;
end $$;

create or replace function public.central_remover_escala(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare e public.escalas%rowtype; v_hoje date := (now() at time zone 'Africa/Luanda')::date;
begin
  perform public._so_central();
  select * into e from public.escalas where id = p_id;
  if not found then raise exception 'Escala inexistente'; end if;
  if e.data < v_hoje then raise exception 'Nao se remove uma escala de um dia passado'; end if;
  if exists (select 1 from public.presencas where escala_id = e.id) then raise exception 'O fiscal ja registou entrada neste turno'; end if;
  delete from public.escalas where id = e.id;
  perform public._auditar('Escala removida', e.fiscal_id || ' · ' || e.data::text || ' · ' || e.turno);
end $$;

-- o fiscal regista a entrada: hora do servidor, e so dentro do turno escalado
create or replace function public.fiscal_registar_entrada() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  f public.fiscais%rowtype; e record;
  v_agora timestamptz := now();
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_ini timestamptz; v_fim timestamptz; v_ok public.escalas%rowtype; v_ini_ok timestamptz; v_achou boolean := false;
begin
  if public.meu_perfil() is distinct from 'fiscal' then raise exception 'Sem permissao: so o fiscal regista entrada'; end if;
  select * into f from public.fiscais where user_id = auth.uid() limit 1;
  if not found then raise exception 'Esta conta nao esta ligada a uma ficha de fiscal'; end if;
  if f.estado <> 'ativo' then raise exception 'Fiscal inativo'; end if;
  for e in
    select es.*, td.inicio, td.fim from public.escalas es join public.turnos td on td.codigo = es.turno
     where es.fiscal_id = f.id and es.data between v_hoje - 1 and v_hoje order by es.data
  loop
    v_ini := (e.data + e.inicio) at time zone 'Africa/Luanda';
    v_fim := (e.data + e.fim) at time zone 'Africa/Luanda';
    if e.fim <= e.inicio then v_fim := v_fim + interval '1 day'; end if;
    if v_agora >= v_ini - interval '30 minutes' and v_agora < v_fim then
      v_achou := true; v_ini_ok := v_ini;
      select * into v_ok from public.escalas where id = e.id;
      exit;
    end if;
  end loop;
  if not v_achou then raise exception 'Nao tem turno escalado neste momento. A entrada abre 30 minutos antes do inicio.'; end if;
  if exists (select 1 from public.presencas where escala_id = v_ok.id) then raise exception 'A entrada deste turno ja foi registada'; end if;
  insert into public.presencas (escala_id, fiscal_id, user_id, entrada_em) values (v_ok.id, f.id, auth.uid(), v_agora);
  perform public._auditar('Entrada de fiscal', f.id || ' · ' || v_ok.posto_codigo || ' · ' || v_ok.turno);
  return jsonb_build_object('posto', v_ok.posto_codigo, 'turno', v_ok.turno, 'data', v_ok.data, 'entrada_em', v_agora,
                            'atraso_min', greatest(0, floor(extract(epoch from (v_agora - v_ini_ok)) / 60))::int);
end $$;

revoke all on function public.central_escalar(text[], text, date[], text) from public, anon;
revoke all on function public.central_remover_escala(bigint) from public, anon;
revoke all on function public.fiscal_registar_entrada() from public, anon;
grant execute on function public.central_escalar(text[], text, date[], text) to authenticated;
grant execute on function public.central_remover_escala(bigint) to authenticated;
grant execute on function public.fiscal_registar_entrada() to authenticated;

notify pgrst, 'reload schema';