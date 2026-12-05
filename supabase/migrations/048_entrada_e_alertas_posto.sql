-- ===== VICTORIA360 · PARTE 48: FISCAL SO TRABALHA COM ENTRADA REGISTADA; ALERTAS POR POSTO =====

-- posto do turno a decorrer em que o fiscal ja registou entrada (null se nao houver)
create or replace function public.entrada_posto() returns text
language plpgsql stable security definer set search_path = public as $$
declare
  f text; e record;
  v_agora timestamptz := now();
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_ini timestamptz; v_fim timestamptz;
begin
  select id into f from public.fiscais where user_id = auth.uid() and estado = 'ativo' limit 1;
  if f is null then return null; end if;
  for e in
    select es.data, es.posto_codigo, td.inicio, td.fim
      from public.escalas es
      join public.turnos td on td.codigo = es.turno
      join public.presencas p on p.escala_id = es.id
     where es.fiscal_id = f and es.data between v_hoje - 1 and v_hoje
  loop
    v_ini := (e.data + e.inicio) at time zone 'Africa/Luanda';
    v_fim := (e.data + e.fim) at time zone 'Africa/Luanda';
    if e.fim <= e.inicio then v_fim := v_fim + interval '1 day'; end if;
    if v_agora >= v_ini - interval '30 minutes' and v_agora < v_fim then return e.posto_codigo; end if;
  end loop;
  return null;
end $$;

create or replace function public._exige_entrada() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if public.meu_perfil() = 'fiscal' and public.entrada_posto() is null then
    raise exception 'Registe primeiro a entrada no seu turno (O meu turno) para poder trabalhar';
  end if;
end $$;

revoke all on function public.entrada_posto() from public, anon;
revoke all on function public._exige_entrada() from public, anon;
grant execute on function public.entrada_posto() to authenticated;
grant execute on function public._exige_entrada() to authenticated;

-- injeta a verificacao no inicio das funcoes do fiscal (sem reescrever o corpo)
do $$
declare f text; d text; n text;
begin
  foreach f in array array[
    'public.registar_fiscalizacao(text,text,text,text,boolean)',
    'public.registar_pesagem(text,text,text,numeric,text)',
    'public.registar_inspecao(text,jsonb,text)'
  ] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('_exige_entrada' in d) = 0 then
      n := regexp_replace(d, '\mbegin\M', 'begin perform public._exige_entrada();', 'i');
      if n = d then raise exception '%: nao encontrei o inicio do corpo. Nada foi alterado.', f; end if;
      execute n;
    end if;
  end loop;
end $$;

-- alertas guardam o posto
alter table public.alertas add column if not exists posto_codigo text references public.postos(codigo);

create or replace function public._posto_da_operacao(p_op text) returns text
language sql stable security definer set search_path = public as $$
  select pp.posto_codigo
    from public.rota_pontos rp join public.pontos_pista pp on pp.tag = rp.tag
   where rp.operacao_id = p_op and pp.tipo = 'posto' and pp.posto_codigo is not null
   order by (rp.passado_em is not null), case when rp.passado_em is null then rp.ordem else -rp.ordem end
   limit 1
$$;
revoke all on function public._posto_da_operacao(text) from public, anon, authenticated;

create or replace function public._alerta_posto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.posto_codigo is null and new.operacao_id is not null then
    new.posto_codigo := public._posto_da_operacao(new.operacao_id);
  end if;
  return new;
end $$;
revoke all on function public._alerta_posto() from public, anon, authenticated;

drop trigger if exists alertas_posto on public.alertas;
create trigger alertas_posto before insert on public.alertas for each row execute function public._alerta_posto();

update public.alertas set posto_codigo = public._posto_da_operacao(operacao_id)
 where posto_codigo is null and operacao_id is not null;

-- o fiscal so ve os alertas do posto da sua entrada, mais os que ele assumiu (restritiva: soma-se as politicas existentes)
drop policy if exists alertas_fiscal_posto on public.alertas;
create policy alertas_fiscal_posto on public.alertas as restrictive for select to authenticated
  using (
    public.meu_perfil() is distinct from 'fiscal'
    or assumido_por = auth.uid()
    or (posto_codigo is not null and posto_codigo = public.entrada_posto())
  );

-- alerta_acao: entrada obrigatoria e so alertas do posto onde esta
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
  perform public._exige_entrada();
  if p_acao not in ('assumir','encaminhar','fechar') then raise exception 'Acao invalida'; end if;
  select * into a from public.alertas where id = p_id for update;
  if not found then raise exception 'Alerta inexistente'; end if;
  select coalesce(nome, 'Fiscal') into v_nome from public.perfis where user_id = auth.uid();
  v_nome := coalesce(v_nome, 'Fiscal');

  if p_acao = 'assumir' then
    if a.estado <> 'nova' then raise exception 'O alerta ja foi assumido ou tratado'; end if;
    if a.posto_codigo is distinct from public.entrada_posto() then
      raise exception 'Este alerta pertence ao posto %, nao ao posto onde registou entrada', coalesce(a.posto_codigo, 'sem posto');
    end if;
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