-- ===== VICTORIA360 · PARTE 51: ESCALAS CRIADAS PRIMEIRO, FISCAIS ATRIBUIDOS DEPOIS =====
create table if not exists public.escala_modelos (
  id bigint generated always as identity primary key,
  nome text not null,
  posto_codigo text not null references public.postos(codigo),
  turno text not null references public.turnos(codigo),
  datas date[] not null,
  criado_por uuid,
  criado_em timestamptz not null default now()
);
alter table public.escalas add column if not exists modelo_id bigint references public.escala_modelos(id) on delete set null;

alter table public.escala_modelos enable row level security;
drop policy if exists escala_modelos_ler on public.escala_modelos;
create policy escala_modelos_ler on public.escala_modelos for select to authenticated
  using (public.meu_perfil() in ('fiscalizacao','regulador','admin'));
revoke all on public.escala_modelos from anon, authenticated;
grant select on public.escala_modelos to authenticated;

create or replace function public.central_criar_escala(p_nome text, p_posto text, p_turno text, p_datas date[]) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_datas date[]; v_id bigint;
begin
  perform public._so_central();
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Indique o nome da escala'; end if;
  if not exists (select 1 from public.postos where codigo = p_posto) then raise exception 'Posto inexistente'; end if;
  if not exists (select 1 from public.turnos where codigo = p_turno) then raise exception 'Turno invalido'; end if;
  select array_agg(distinct d order by d) into v_datas from unnest(coalesce(p_datas, '{}')) as d;
  if v_datas is null then raise exception 'Escolha pelo menos um dia'; end if;
  if array_length(v_datas, 1) > 62 then raise exception 'No maximo 62 dias por escala'; end if;
  if v_datas[1] < v_hoje then raise exception 'Nao se cria uma escala com dias passados (%)', v_datas[1]; end if;
  insert into public.escala_modelos (nome, posto_codigo, turno, datas, criado_por)
  values (btrim(p_nome), p_posto, p_turno, v_datas, auth.uid()) returning id into v_id;
  perform public._auditar('Escala criada', v_id::text || ' · ' || btrim(p_nome) || ' · ' || p_posto || ' · ' || p_turno || ' · ' || array_length(v_datas, 1)::text || ' dias');
  return v_id;
end $$;

create or replace function public.central_atribuir_escala(p_escala bigint, p_fiscais text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m public.escala_modelos%rowtype;
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_f text; v_d date; v_k int; v_at int := 0; v_ja int := 0; v_conf text[] := '{}';
begin
  perform public._so_central();
  select * into m from public.escala_modelos where id = p_escala;
  if not found then raise exception 'Escala inexistente'; end if;
  if coalesce(array_length(p_fiscais, 1), 0) = 0 then raise exception 'Escolha pelo menos um fiscal'; end if;
  if array_length(p_fiscais, 1) > 50 then raise exception 'Demasiados fiscais de uma vez'; end if;
  foreach v_f in array p_fiscais loop
    if not exists (select 1 from public.fiscais where id = v_f and estado = 'ativo') then
      raise exception 'Fiscal inexistente ou inativo: %', v_f;
    end if;
    foreach v_d in array m.datas loop
      continue when v_d < v_hoje;
      insert into public.escalas (fiscal_id, posto_codigo, data, turno, criado_por, modelo_id)
      values (v_f, m.posto_codigo, v_d, m.turno, auth.uid(), m.id)
      on conflict (fiscal_id, data) do nothing;
      get diagnostics v_k = row_count;
      if v_k = 1 then v_at := v_at + 1;
      elsif exists (select 1 from public.escalas where fiscal_id = v_f and data = v_d and modelo_id = m.id) then v_ja := v_ja + 1;
      elsif coalesce(array_length(v_conf, 1), 0) < 20 then v_conf := v_conf || (v_f || ' em ' || to_char(v_d, 'DD/MM'));
      end if;
    end loop;
  end loop;
  perform public._auditar('Escala atribuida', m.id::text || ' · ' || m.nome || ' · ' || array_length(p_fiscais, 1)::text || ' fiscais · ' || v_at::text || ' dias');
  return jsonb_build_object('atribuidas', v_at, 'ja', v_ja, 'conflitos', to_jsonb(v_conf));
end $$;

create or replace function public.central_retirar_fiscal_escala(p_escala bigint, p_fiscal text) returns int
language plpgsql security definer set search_path = public as $$
declare v_hoje date := (now() at time zone 'Africa/Luanda')::date; v_n int;
begin
  perform public._so_central();
  delete from public.escalas e
   where e.modelo_id = p_escala and e.fiscal_id = p_fiscal and e.data >= v_hoje
     and not exists (select 1 from public.presencas p where p.escala_id = e.id);
  get diagnostics v_n = row_count;
  perform public._auditar('Fiscal retirado da escala', p_escala::text || ' · ' || p_fiscal || ' · ' || v_n::text || ' dias');
  return v_n;
end $$;

create or replace function public.central_apagar_escala(p_escala bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v_hoje date := (now() at time zone 'Africa/Luanda')::date; v_nome text;
begin
  perform public._so_central();
  select nome into v_nome from public.escala_modelos where id = p_escala;
  if not found then raise exception 'Escala inexistente'; end if;
  delete from public.escalas e
   where e.modelo_id = p_escala and e.data >= v_hoje
     and not exists (select 1 from public.presencas p where p.escala_id = e.id);
  delete from public.escala_modelos where id = p_escala;
  perform public._auditar('Escala apagada', p_escala::text || ' · ' || v_nome);
end $$;

revoke all on function public.central_criar_escala(text, text, text, date[]) from public, anon;
revoke all on function public.central_atribuir_escala(bigint, text[]) from public, anon;
revoke all on function public.central_retirar_fiscal_escala(bigint, text) from public, anon;
revoke all on function public.central_apagar_escala(bigint) from public, anon;
grant execute on function public.central_criar_escala(text, text, text, date[]) to authenticated;
grant execute on function public.central_atribuir_escala(bigint, text[]) to authenticated;
grant execute on function public.central_retirar_fiscal_escala(bigint, text) to authenticated;
grant execute on function public.central_apagar_escala(bigint) to authenticated;

notify pgrst, 'reload schema';