-- ===== VICTORIA360 · PARTE 6: ROTAS E SIMULADOR =====
create table if not exists public.rotas (
  operacao_id text primary key references public.operacoes(id) on delete cascade,
  pontos      jsonb not null
);
alter table public.rotas enable row level security;
drop policy if exists rotas_ler on public.rotas;
create policy rotas_ler on public.rotas for select to authenticated
  using (operacao_id in (select id from public.operacoes));
drop policy if exists rotas_admin on public.rotas;
create policy rotas_admin on public.rotas for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

insert into public.rotas (operacao_id, pontos) values
 ('OP-2026-0412', '[[-8.82,13.27],[-9.1,13.7],[-10.2,13.8],[-11.2,13.84],[-12.43,13.55],[-12.58,13.41]]'),
 ('OP-2026-0413', '[[-8.82,13.27],[-9.1,13.7],[-9.69,14.43],[-9.65,15.4],[-9.54,16.34]]'),
 ('OP-2026-0414', '[[-12.35,13.54],[-12.43,13.55],[-12.5,14.3],[-12.85,15.56],[-12.78,15.74]]'),
 ('OP-2026-0415', '[[-12.35,13.54],[-13.4,13.4],[-14.1,13.5],[-14.92,13.49]]'),
 ('OP-2026-0416', '[[-8.82,13.27],[-9.1,13.7],[-10.2,13.8],[-11.2,13.84]]'),
 ('OP-2026-0417', '[[-12.35,13.54],[-12.43,13.55],[-12.58,13.41]]'),
 ('OP-2026-0418', '[[-8.82,13.27],[-9.1,13.7],[-11.2,13.84],[-12.43,13.55],[-12.5,14.3],[-12.85,15.56],[-12.78,15.74]]')
on conflict (operacao_id) do update set pontos = excluded.pontos;

-- posição (lat, lng) a pct% de uma rota, por interpolação linear
create or replace function public.ponto_na_rota(pontos jsonb, pct numeric)
returns double precision[] language plpgsql immutable as $$
declare
  n int := jsonb_array_length(pontos);
  seg double precision[] := '{}';
  total double precision := 0;
  alvo double precision;
  k double precision;
  i int;
  la0 double precision; lo0 double precision; la1 double precision; lo1 double precision;
begin
  for i in 1 .. n - 1 loop
    la0 := (pontos -> (i - 1) ->> 0)::double precision;
    lo0 := (pontos -> (i - 1) ->> 1)::double precision;
    la1 := (pontos -> i ->> 0)::double precision;
    lo1 := (pontos -> i ->> 1)::double precision;
    seg[i] := sqrt(power(la1 - la0, 2) + power(lo1 - lo0, 2));
    total := total + seg[i];
  end loop;
  alvo := least(greatest(pct, 0), 100)::double precision / 100 * total;
  for i in 1 .. n - 1 loop
    if alvo <= seg[i] or i = n - 1 then
      la0 := (pontos -> (i - 1) ->> 0)::double precision;
      lo0 := (pontos -> (i - 1) ->> 1)::double precision;
      la1 := (pontos -> i ->> 0)::double precision;
      lo1 := (pontos -> i ->> 1)::double precision;
      k := case when seg[i] = 0 then 0 else least(alvo / seg[i], 1) end;
      return array[la0 + (la1 - la0) * k, lo0 + (lo1 - lo0) * k];
    end if;
    alvo := alvo - seg[i];
  end loop;
  return array[0, 0];
end $$;

-- um "tick" da simulação: faz avançar as viaturas em trânsito e emite telemetria
create or replace function public.simular_telemetria() returns void
language plpgsql security definer set search_path = public as $$
declare
  o record;
  o2 record;
  r jsonb;
  p double precision[];
  novo numeric;
  vel real;
begin
  for o in
    select op.id, op.estado, op.progresso, v.dispositivo_id
    from public.operacoes op
    join public.viaturas v on v.matricula = op.matricula
    where op.estado in ('autorizada','em_transito','com_anomalia','em_fiscalizacao','em_descarga')
  loop
    novo := o.progresso;
    vel := 0;
    if o.estado = 'em_transito' then
      novo := least(100, o.progresso + (0.6 + random() * 0.8));
      vel := 60 + random() * 25;
      update public.operacoes
         set progresso = round(novo, 2),
             estado = case when novo >= 100 then 'em_descarga' else estado end
       where id = o.id;
    end if;

    -- DV-1004, DV-1008 e DV-1009 ficam propositadamente sem comunicar (cenário de avaria/violação)
    if o.dispositivo_id is not null and o.dispositivo_id not in ('DV-1004','DV-1008','DV-1009') then
      select pontos into r from public.rotas where operacao_id = o.id;
      if r is not null then
        p := public.ponto_na_rota(r, novo);
        insert into public.telemetria (dispositivo_id, lat, lng, velocidade)
        values (o.dispositivo_id, p[1], p[2], vel);
      end if;
    end if;
  end loop;

  -- de vez em quando, um alerta simulado numa operação em curso
  if random() < 0.06 and (select count(*) from public.alertas where estado = 'nova') < 12 then
    select id, matricula into o2 from public.operacoes
     where estado in ('em_transito','em_fiscalizacao') order by random() limit 1;
    if found then
      insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
      values ('desvio_percurso', 'Desvio de percurso', 'Afastamento do corredor autorizado (evento simulado).', o2.matricula, o2.id, 'moderado');
    end if;
  end if;

  delete from public.telemetria where criado_em < now() - interval '6 hours';
end $$;

revoke all on function public.simular_telemetria() from public, anon, authenticated;
revoke all on function public.ponto_na_rota(jsonb, numeric) from public, anon;