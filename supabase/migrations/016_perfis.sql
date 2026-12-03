-- ===== VICTORIA360 · PARTE 16: SEPARACAO DE FUNCOES POR PERFIL =====
insert into public.parametros (chave, valor) values ('separacao_funcoes', 0)
on conflict (chave) do nothing;

-- 0 = demonstracao (o administrador tambem pode operar); 1 = producao (so cada perfil na sua funcao)
create or replace function public._admin_pode_operar() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select valor from public.parametros where chave = 'separacao_funcoes'), 0) = 0
$$;
revoke all on function public._admin_pode_operar() from public, anon, authenticated;

-- a partida e autorizada pelo operador da central (nunca pela transportadora)
create or replace function public.autorizar_partida(p_operacao text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  o public.operacoes%rowtype;
begin
  if v_perfil is null or not (v_perfil = 'operador' or (v_perfil = 'admin' and public._admin_pode_operar())) then
    raise exception 'Sem permissao: a partida e autorizada pelo operador da central';
  end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if o.estado <> 'autorizada' then raise exception 'A operacao nao esta a aguardar partida'; end if;
  if o.peso_ref_g is null then raise exception 'A carga ainda nao foi registada pelo dispositivo'; end if;
  update public.operacoes set estado = 'em_transito' where id = o.id;
  perform public._auditar('Partida autorizada', o.id || ' · ' || o.matricula);
end $$;

-- criar operacao: admin, operador ou transportadora (esta so com viaturas suas)
create or replace function public.criar_operacao_maquete(
  p_matricula text, p_motorista text, p_combustivel text, p_litros int,
  p_origem text, p_destino text, p_rota text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_op text; v_postos int;
  v_perfil text := public.meu_perfil();
begin
  if v_perfil is null or v_perfil not in ('admin', 'operador', 'transportadora') then
    raise exception 'Sem permissao para criar operacoes';
  end if;
  if v_perfil = 'transportadora' and not exists (
       select 1 from public.viaturas
        where matricula = upper(btrim(coalesce(p_matricula, ''))) and transportadora_id = public.minha_transportadora()) then
    raise exception 'Sem permissao: viatura de outra transportadora';
  end if;
  if not exists (select 1 from public.rota_modelos where id = p_rota) then raise exception 'Rota inexistente'; end if;
  v_op := public.criar_operacao(p_matricula, p_motorista, p_combustivel, p_litros, p_origem, p_destino, 2);
  select count(*) into v_postos
    from public.rota_modelo_pontos m join public.pontos_pista p on p.tag = m.tag
   where m.modelo_id = p_rota and p.tipo = 'posto';
  insert into public.rota_pontos (operacao_id, ordem, tag)
  select v_op, ordem, tag from public.rota_modelo_pontos where modelo_id = p_rota;
  update public.operacoes set postos_total = greatest(v_postos, 1), ponto_atual = 0 where id = v_op;
  perform public._auditar('Rota atribuida', v_op || ' · ' || p_rota);
  return v_op;
end $$;

-- fiscalizar e confirmar entrega: o administrador so quando separacao_funcoes = 0
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.registar_fiscalizacao(text,text,text,text,boolean)'::regprocedure);
  n := replace(d, $a$v_perfil not in ('fiscal', 'admin')$a$,
    $b$not (v_perfil = 'fiscal' or (v_perfil = 'admin' and public._admin_pode_operar()))$b$);
  if n = d then raise exception 'registar_fiscalizacao: texto a substituir nao encontrado'; end if;
  execute n;

  d := pg_get_functiondef('public.confirmar_entrega(text,text)'::regprocedure);
  n := replace(d, $a$v_perfil not in ('admin', 'operador', 'fiscal')$a$,
    $b$(v_perfil not in ('operador', 'fiscal') and not (v_perfil = 'admin' and public._admin_pode_operar()))$b$);
  if n = d then raise exception 'confirmar_entrega: texto a substituir nao encontrado'; end if;
  execute n;
end $$;

notify pgrst, 'reload schema';