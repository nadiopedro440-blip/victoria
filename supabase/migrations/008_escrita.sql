-- ===== VICTORIA360 · PARTE 8: ESCRITA POR FUNÇÕES =====
create sequence if not exists public.operacoes_seq start 419;

-- escreve na auditoria (hash encadeado calculado pelo gatilho) e devolve o código AUD-xxxxxx
create or replace function public._auditar(p_acao text, p_detalhe text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_nome text; v_hash text;
begin
  select p.nome into v_nome from public.perfis p where p.user_id = auth.uid();
  insert into public.auditoria (ator, acao, detalhe)
  values (coalesce(v_nome, 'Sistema'), p_acao, p_detalhe)
  returning hash into v_hash;
  return 'AUD-' || left(v_hash, 6);
end $$;
revoke all on function public._auditar(text, text) from public, anon, authenticated;

-- fiscal (ou admin) regista uma fiscalização
create or replace function public.registar_fiscalizacao(
  p_matricula text, p_posto text, p_resultado text,
  p_observacoes text default '', p_fisica boolean default false
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_fiscal text;
  v_op text;
  v_id text;
  v_aud text;
begin
  if v_perfil is null or v_perfil not in ('fiscal', 'admin') then
    raise exception 'Sem permissao para registar fiscalizacoes';
  end if;
  if p_resultado not in ('aprovada', 'aprovada_obs', 'retida', 'encaminhada') then
    raise exception 'Resultado invalido: %', p_resultado;
  end if;
  if not exists (select 1 from public.postos where codigo = p_posto) then
    raise exception 'Posto inexistente: %', p_posto;
  end if;

  select id into v_fiscal from public.fiscais where user_id = auth.uid();
  if v_fiscal is null and v_perfil = 'admin' then
    select id into v_fiscal from public.fiscais where posto_codigo = p_posto and estado = 'ativo' order by id limit 1;
  end if;
  if v_fiscal is null then
    raise exception 'Utilizador sem ficha de fiscal';
  end if;

  select id into v_op from public.operacoes
   where matricula = p_matricula and estado not in ('concluida', 'cancelada')
   order by criado_em desc limit 1;

  v_id := 'RF-' || nextval('public.fiscalizacoes_seq')::text;
  v_aud := public._auditar('Fiscalização registada', v_id || ' · ' || p_matricula || ' · ' || p_posto || ' · ' || p_resultado);

  insert into public.fiscalizacoes (id, operacao_id, matricula, posto_codigo, fiscal_id, resultado, observacoes, fisica, auditoria_hash)
  values (v_id, v_op, p_matricula, p_posto, v_fiscal, p_resultado, nullif(p_observacoes, ''), coalesce(p_fisica, false), v_aud);

  update public.fiscais set fiscalizacoes = fiscalizacoes + 1 where id = v_fiscal;
  update public.postos set fiscalizacoes_hoje = fiscalizacoes_hoje + 1 where codigo = p_posto;

  if v_op is not null then
    if p_resultado in ('aprovada', 'aprovada_obs') then
      update public.operacoes
         set postos_validados = least(postos_total, postos_validados + 1),
             estado = case when estado in ('autorizada', 'em_fiscalizacao') then 'em_transito' else estado end
       where id = v_op;
    elsif p_resultado = 'retida' then
      update public.operacoes set estado = 'retida', risco = 'critico' where id = v_op;
    else
      update public.operacoes
         set estado = 'em_fiscalizacao',
             risco = case when risco in ('baixo', 'moderado') then 'elevado' else risco end
       where id = v_op;
    end if;
  elsif not exists (select 1 from public.viaturas where matricula = p_matricula) then
    insert into public.alertas (tipo, titulo, detalhe, matricula, risco)
    values ('viatura_nao_registada', 'Viatura não registada', 'Fiscalizada em ' || p_posto || ' sem operação nem equipamento associado.', p_matricula, 'critico');
  end if;

  return v_id;
end $$;

-- central (admin, regulador, operador) trata um alerta
create or replace function public.tratar_alerta(p_id text, p_estado text) returns void
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil();
begin
  if v_perfil is null or v_perfil not in ('admin', 'regulador', 'operador') then
    raise exception 'Sem permissao para tratar alertas';
  end if;
  if p_estado not in ('em_analise', 'encaminhada') then
    raise exception 'Estado invalido: %', p_estado;
  end if;
  update public.alertas set estado = p_estado where id = p_id;
  if not found then
    raise exception 'Alerta inexistente: %', p_id;
  end if;
  perform public._auditar('Alerta ' || p_id || ' actualizado', 'Novo estado: ' || p_estado);
end $$;

-- transportadora (ou admin) cria uma operação autorizada
create or replace function public.criar_operacao(
  p_matricula text, p_motorista text, p_combustivel text, p_litros int,
  p_origem text, p_destino text, p_postos_total int default 2
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_transp text;
  v_estado_transp text;
  v_id text;
begin
  if v_perfil is null or v_perfil not in ('transportadora', 'admin') then
    raise exception 'Sem permissao para criar operacoes';
  end if;
  select transportadora_id into v_transp from public.viaturas where matricula = p_matricula;
  if v_transp is null then
    raise exception 'Viatura inexistente ou sem transportadora: %', p_matricula;
  end if;
  if v_perfil = 'transportadora' and v_transp is distinct from public.minha_transportadora() then
    raise exception 'A viatura nao pertence a sua transportadora';
  end if;
  select estado into v_estado_transp from public.transportadoras where id = v_transp;
  if v_estado_transp = 'suspensa' then
    raise exception 'Transportadora suspensa: nao pode criar operacoes';
  end if;
  if not exists (select 1 from public.motoristas where id = p_motorista and transportadora_id = v_transp and estado = 'autorizado') then
    raise exception 'Motorista inexistente, suspenso ou de outra transportadora';
  end if;
  if p_combustivel not in ('Gasolina', 'Gasóleo', 'Petróleo iluminante') then
    raise exception 'Combustivel invalido';
  end if;
  if p_litros is null or p_litros <= 0 then
    raise exception 'Quantidade invalida';
  end if;

  v_id := 'OP-2026-' || lpad(nextval('public.operacoes_seq')::text, 4, '0');
  insert into public.operacoes (id, matricula, transportadora_id, motorista_id, combustivel, litros, origem, destino, postos_total)
  values (v_id, p_matricula, v_transp, p_motorista, p_combustivel, p_litros, p_origem, p_destino, greatest(coalesce(p_postos_total, 2), 1));
  perform public._auditar('Operação criada', v_id || ' · ' || p_matricula || ' · ' || p_combustivel || ' · ' || p_litros || ' L');
  return v_id;
end $$;

revoke all on function public.registar_fiscalizacao(text, text, text, text, boolean) from public, anon;
revoke all on function public.tratar_alerta(text, text) from public, anon;
revoke all on function public.criar_operacao(text, text, text, int, text, text, int) from public, anon;
grant execute on function public.registar_fiscalizacao(text, text, text, text, boolean) to authenticated;
grant execute on function public.tratar_alerta(text, text) to authenticated;
grant execute on function public.criar_operacao(text, text, text, int, text, text, int) to authenticated;