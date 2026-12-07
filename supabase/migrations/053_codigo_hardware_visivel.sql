-- ===== VICTORIA360 · PARTE 53: VER OUTRA VEZ O CODIGO DO HARDWARE =====
-- O hash continua a validar o emparelhamento. Em paralelo guarda-se o codigo em claro,
-- so enquanto nao for usado nem expirar (apagado automaticamente).
alter table public.emparelhamentos add column if not exists codigo_claro text;

-- _gerar_codigo lembra o ultimo codigo gerado nesta transacao
create or replace function public._gerar_codigo() returns text
language plpgsql set search_path = public, extensions as $$
declare v text := ''; b int; r text;
begin
  while length(v) < 16 loop
    b := get_byte(gen_random_bytes(1), 0);
    if b < 250 then v := v || (b % 10)::text; end if;
  end loop;
  r := substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 4) || '-' || substr(v, 13, 4);
  perform set_config('victoria.ultimo_codigo', r, true);
  return r;
end $$;

-- ao criar um emparelhamento, guarda o codigo em claro (so se bater com o hash)
create or replace function public._codigo_claro_ao_criar() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v text := nullif(current_setting('victoria.ultimo_codigo', true), '');
begin
  if v is not null and new.usado_em is null
     and new.codigo_hash = encode(digest(replace(v, '-', ''), 'sha256'), 'hex') then
    new.codigo_claro := v;
  end if;
  return new;
end $$;
revoke all on function public._codigo_claro_ao_criar() from public, anon, authenticated;
drop trigger if exists emparelhamentos_claro_novo on public.emparelhamentos;
create trigger emparelhamentos_claro_novo before insert on public.emparelhamentos
  for each row execute function public._codigo_claro_ao_criar();

-- apaga o codigo em claro quando e usado ou expira
create or replace function public._codigo_claro_ao_fechar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.usado_em is not null or new.expira_em <= now() then new.codigo_claro := null; end if;
  return new;
end $$;
revoke all on function public._codigo_claro_ao_fechar() from public, anon, authenticated;
drop trigger if exists emparelhamentos_claro_fim on public.emparelhamentos;
create trigger emparelhamentos_claro_fim before update on public.emparelhamentos
  for each row execute function public._codigo_claro_ao_fechar();

-- lista para o admin (todas as viaturas) e para a transportadora (as suas)
create or replace function public.codigos_hardware() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); v_transp text;
begin
  if v_perfil is null or v_perfil not in ('admin', 'transportadora') then raise exception 'Sem permissao'; end if;
  if v_perfil = 'transportadora' then v_transp := public.minha_transportadora(); end if;
  update public.emparelhamentos set codigo_claro = null
   where codigo_claro is not null and (usado_em is not null or expira_em <= now());
  return coalesce((
    select jsonb_agg(s.x order by s.x->>'matricula') from (
      select jsonb_build_object(
        'matricula', v.matricula,
        'dispositivo', v.dispositivo_id,
        'transportadora', v.transportadora_id,
        'aprovacao', v.aprovacao,
        'associada', exists (select 1 from public.dispositivo_chaves k where k.dispositivo_id = v.dispositivo_id),
        'estado', case when e.id is null then 'nenhum'
                       when e.usado_em is not null then 'usado'
                       when e.expira_em > now() then 'valido'
                       else 'expirado' end,
        'codigo', case when e.usado_em is null and e.expira_em > now() then e.codigo_claro end,
        'expira_em', e.expira_em,
        'usado_em', e.usado_em
      ) as x
      from public.viaturas v
      left join lateral (
        select em.id, em.usado_em, em.expira_em, em.codigo_claro
          from public.emparelhamentos em where em.matricula = v.matricula order by em.id desc limit 1
      ) e on true
      where v.dispositivo_id is not null and v.aprovacao <> 'rejeitada'
        and (v_perfil = 'admin' or v.transportadora_id = v_transp)
    ) s
  ), '[]'::jsonb);
end $$;
revoke all on function public.codigos_hardware() from public, anon;
grant execute on function public.codigos_hardware() to authenticated;

notify pgrst, 'reload schema';