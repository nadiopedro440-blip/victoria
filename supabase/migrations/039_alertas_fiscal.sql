-- ===== VICTORIA360 · PARTE 39: SO O FISCAL TRATA ALERTAS, COM HISTORICO =====
alter table public.alertas
  add column if not exists assumido_por uuid,
  add column if not exists assumido_nome text,
  add column if not exists assumido_em timestamptz;

-- o estado "fechada" passa a existir (remove qualquer restricao antiga sobre o estado)
do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.alertas'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%estado%'
  loop execute format('alter table public.alertas drop constraint %I', c.conname); end loop;
  alter table public.alertas add constraint alertas_estado_check
    check (estado in ('nova','em_analise','encaminhada','fechada'));
end $$;

create table if not exists public.alerta_historico (
  id bigint generated always as identity primary key,
  alerta_id text not null references public.alertas(id) on delete cascade,
  acao text not null check (acao in ('assumir','encaminhar','fechar')),
  detalhe text,
  nota text,
  por_user uuid,
  por_nome text,
  criado_em timestamptz not null default now()
);
alter table public.alerta_historico enable row level security;
drop policy if exists alerta_historico_ler on public.alerta_historico;
create policy alerta_historico_ler on public.alerta_historico for select to authenticated
  using (alerta_id in (select id from public.alertas));
revoke all on public.alerta_historico from anon, authenticated;
grant select on public.alerta_historico to authenticated;

-- a funcao antiga (admin, regulador, operador) deixa de ser chamavel
revoke execute on function public.tratar_alerta(text, text) from public, anon, authenticated;

create or replace function public.alerta_acao(p_id text, p_acao text, p_detalhe text default '', p_nota text default '')
returns void
language plpgsql security definer set search_path = public as $$
declare
  a public.alertas%rowtype;
  v_nome text;
  v_det text := btrim(coalesce(p_detalhe, ''));
  v_nota text := btrim(coalesce(p_nota, ''));
begin
  if public.meu_perfil() is distinct from 'fiscal' then
    raise exception 'Sem permissao: so o fiscal trata alertas';
  end if;
  if p_acao not in ('assumir','encaminhar','fechar') then raise exception 'Acao invalida'; end if;
  select * into a from public.alertas where id = p_id for update;
  if not found then raise exception 'Alerta inexistente'; end if;
  select coalesce(nome, 'Fiscal') into v_nome from public.perfis where user_id = auth.uid();
  v_nome := coalesce(v_nome, 'Fiscal');

  if p_acao = 'assumir' then
    if a.estado <> 'nova' then raise exception 'O alerta ja foi assumido ou tratado'; end if;
    update public.alertas set estado = 'em_analise', assumido_por = auth.uid(), assumido_nome = v_nome, assumido_em = now() where id = a.id;
  else
    if a.estado <> 'em_analise' then raise exception 'So se trata um alerta em analise'; end if;
    if a.assumido_por is distinct from auth.uid() then
      raise exception 'Este alerta foi assumido por %', coalesce(a.assumido_nome, 'outro fiscal');
    end if;
    if v_nota = '' then raise exception 'A nota e obrigatoria'; end if;
    if p_acao = 'encaminhar' then
      if v_det not in ('central','policia','transportadora') then raise exception 'Destino invalido'; end if;
      update public.alertas set estado = 'encaminhada' where id = a.id;
    else
      if v_det not in ('confirmado','falso_alarme','sem_irregularidade') then raise exception 'Conclusao invalida'; end if;
      update public.alertas set estado = 'fechada' where id = a.id;
    end if;
  end if;

  insert into public.alerta_historico (alerta_id, acao, detalhe, nota, por_user, por_nome)
  values (a.id, p_acao, nullif(v_det, ''), nullif(v_nota, ''), auth.uid(), v_nome);
  perform public._auditar('Alerta ' || a.id || ': ' || p_acao, coalesce(nullif(v_det, ''), '-') || ' · ' || v_nome);
end $$;

revoke all on function public.alerta_acao(text, text, text, text) from public, anon;
grant execute on function public.alerta_acao(text, text, text, text) to authenticated;

notify pgrst, 'reload schema';