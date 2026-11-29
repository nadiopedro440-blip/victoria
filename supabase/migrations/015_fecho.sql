-- ===== VICTORIA360 · PARTE 15: AUTORIZACAO NO POSTO, ENTREGA, RELATORIO, UTILIZADORES =====

create or replace function public.meu_posto() returns text
language sql stable security definer set search_path = public as $$
  select posto_codigo from public.fiscais where user_id = auth.uid() limit 1
$$;

-- autorizacao so quando o camiao esta parado no posto
create or replace function public.registar_fiscalizacao(
  p_matricula text, p_posto text, p_resultado text,
  p_observacoes text default '', p_fisica boolean default false
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_fiscal text; v_posto_fiscal text; v_estado_fiscal text;
  v_op text; v_estado text; v_ponto int;
  v_tag_posto text; v_ja boolean := false; v_valida boolean := false;
  v_id text; v_aud text;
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

  select id, posto_codigo, estado into v_fiscal, v_posto_fiscal, v_estado_fiscal
    from public.fiscais where user_id = auth.uid();
  if v_fiscal is null and v_perfil = 'admin' then
    select id, posto_codigo, estado into v_fiscal, v_posto_fiscal, v_estado_fiscal
      from public.fiscais where posto_codigo = p_posto and estado = 'ativo' order by id limit 1;
  end if;
  if v_fiscal is null then raise exception 'Utilizador sem ficha de fiscal'; end if;
  if v_estado_fiscal <> 'ativo' then raise exception 'Fiscal suspenso'; end if;
  if v_perfil = 'fiscal' and v_posto_fiscal is not null and v_posto_fiscal <> p_posto then
    raise exception 'Este fiscal esta atribuido ao posto %', v_posto_fiscal;
  end if;

  select id, estado, ponto_atual into v_op, v_estado, v_ponto from public.operacoes
   where matricula = v_mat and estado not in ('concluida', 'cancelada')
   order by criado_em desc limit 1;

  if v_op is not null and p_resultado in ('aprovada', 'aprovada_obs') then
    if not (v_estado = 'em_fiscalizacao' or (v_estado = 'retida' and v_perfil = 'admin')) then
      raise exception 'A operacao % nao esta retida num posto (estado: %). A autorizacao so e aceite quando o camiao para no posto.', v_op, v_estado;
    end if;
    select pp.posto_codigo into v_tag_posto
      from public.rota_pontos rp join public.pontos_pista pp on pp.tag = rp.tag
     where rp.operacao_id = v_op and rp.ordem = v_ponto;
    if v_tag_posto is not null then
      select exists (select 1 from public.fiscalizacoes
                      where operacao_id = v_op and posto_codigo = v_tag_posto and resultado in ('aprovada','aprovada_obs'))
        into v_ja;
      if not v_ja and v_tag_posto <> p_posto and v_estado = 'em_fiscalizacao' then
        raise exception 'O camiao esta retido no posto %, nao em %', v_tag_posto, p_posto;
      end if;
      v_valida := (not v_ja) and v_tag_posto = p_posto;
    end if;
  end if;

  v_id := 'RF-' || nextval('public.fiscalizacoes_seq')::text;
  v_aud := public._auditar('Fiscalização registada', v_id || ' · ' || v_mat || ' · ' || p_posto || ' · ' || p_resultado);

  insert into public.fiscalizacoes (id, operacao_id, matricula, posto_codigo, fiscal_id, resultado, observacoes, fisica, auditoria_hash)
  values (v_id, v_op, v_mat, p_posto, v_fiscal, p_resultado, nullif(p_observacoes, ''), coalesce(p_fisica, false), v_aud);

  update public.fiscais set fiscalizacoes = fiscalizacoes + 1 where id = v_fiscal;
  update public.postos set fiscalizacoes_hoje = fiscalizacoes_hoje + 1 where codigo = p_posto;

  if v_op is not null then
    if p_resultado in ('aprovada', 'aprovada_obs') then
      update public.operacoes
         set postos_validados = least(postos_total, postos_validados + case when v_valida then 1 else 0 end),
             estado = 'em_transito'
       where id = v_op;
    elsif p_resultado = 'retida' then
      update public.operacoes set estado = 'retida', risco = 'critico' where id = v_op;
    else
      update public.operacoes
         set estado = case when estado in ('em_transito', 'com_anomalia') then 'em_fiscalizacao' else estado end,
             risco = case when risco in ('baixo', 'moderado') then 'elevado' else risco end
       where id = v_op;
    end if;
  elsif not exists (select 1 from public.viaturas where matricula = v_mat) then
    insert into public.alertas (tipo, titulo, detalhe, matricula, risco)
    values ('viatura_nao_registada', 'Viatura não registada', 'Fiscalizada em ' || p_posto || ' sem operação nem equipamento associado.', v_mat, 'critico');
  end if;

  return v_id;
end $$;

-- confirmacao de entrega no destino
create or replace function public.confirmar_entrega(p_operacao text, p_observacoes text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  o public.operacoes%rowtype;
  v_tol numeric;
  v_dif numeric := null;
  v_rec int := null;
  v_alerta boolean := false;
begin
  if v_perfil is null or v_perfil not in ('admin', 'operador', 'fiscal') then
    raise exception 'Sem permissao para confirmar entregas';
  end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if o.estado <> 'em_descarga' then
    raise exception 'A operacao nao esta no destino (estado: %)', o.estado;
  end if;
  select valor into v_tol from public.parametros where chave = 'tolerancia_peso_pct';
  v_tol := coalesce(v_tol, 10);

  if o.peso_ref_g is not null and o.peso_ref_g > 0 and o.peso_atual_g is not null then
    v_dif := round(abs(o.peso_atual_g - o.peso_ref_g)::numeric * 100 / o.peso_ref_g::numeric, 2);
    v_rec := round(o.litros * o.peso_atual_g::numeric / o.peso_ref_g::numeric);
  end if;

  update public.operacoes set estado = 'concluida', progresso = 100, litros_recebidos = v_rec where id = o.id;

  if v_dif is not null and v_dif > v_tol then
    insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
    values ('diferenca_entrega', 'Diferença na entrega',
      'Referência ' || round(o.peso_ref_g::numeric, 1) || ' g; medida no destino ' || round(o.peso_atual_g::numeric, 1) ||
      ' g (diferença ' || v_dif || '%, tolerância ' || v_tol || '%). Sinalizada para verificação fiscal; não é classificada como desvio de combustível.',
      o.matricula, o.id, 'elevado');
    update public.operacoes set risco = case when risco in ('baixo', 'moderado') then 'elevado' else risco end where id = o.id;
    v_alerta := true;
  end if;

  update public.transportadoras set operacoes_mes = operacoes_mes + 1 where id = o.transportadora_id;
  update public.motoristas set operacoes = operacoes + 1 where id = o.motorista_id;
  perform public._auditar('Entrega confirmada', o.id || ' · ' || o.matricula ||
    case when v_dif is not null then ' · diferenca ' || v_dif || '%' else '' end ||
    case when nullif(btrim(coalesce(p_observacoes, '')), '') is not null then ' · ' || btrim(p_observacoes) else '' end);

  return jsonb_build_object('operacao', o.id, 'diferenca_pct', v_dif, 'litros_recebidos', v_rec, 'alerta', v_alerta);
end $$;

-- relatorio da viagem (respeita a RLS de quem chama)
create or replace function public.relatorio_viagem(p_operacao text) returns jsonb
language plpgsql stable set search_path = public as $$
declare o public.operacoes%rowtype;
begin
  select * into o from public.operacoes where id = p_operacao;
  if not found then return null; end if;
  return jsonb_build_object(
    'operacao', to_jsonb(o),
    'percurso', coalesce((
      select jsonb_agg(jsonb_build_object('ordem', rp.ordem, 'tag', rp.tag, 'nome', pp.nome, 'tipo', pp.tipo, 'passado_em', rp.passado_em) order by rp.ordem)
        from public.rota_pontos rp join public.pontos_pista pp on pp.tag = rp.tag where rp.operacao_id = o.id), '[]'::jsonb),
    'fiscalizacoes', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'posto', f.posto_codigo, 'resultado', f.resultado, 'observacoes', f.observacoes,
                                          'fisica', f.fisica, 'criado_em', f.criado_em, 'fiscal', fi.nome) order by f.criado_em)
        from public.fiscalizacoes f left join public.fiscais fi on fi.id = f.fiscal_id where f.operacao_id = o.id), '[]'::jsonb),
    'alertas', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'titulo', a.titulo, 'detalhe', a.detalhe, 'risco', a.risco,
                                          'estado', a.estado, 'criado_em', a.criado_em) order by a.criado_em)
        from public.alertas a where a.operacao_id = o.id), '[]'::jsonb),
    'eventos', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', e.tipo, 'tag', e.tag, 'peso_g', e.peso_g, 'simulado', e.simulado,
                                          'detalhe', e.detalhe, 'criado_em', e.criado_em) order by e.criado_em)
        from public.eventos_maquete e where e.operacao_id = o.id), '[]'::jsonb)
  );
end $$;

-- criar_utilizador (012) corrigido: todas as colunas de token a '' para o login funcionar
create or replace function public.criar_utilizador(
  p_email text, p_nome text, p_perfil text, p_senha text, p_transportadora text default ''
) returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_uid uuid := gen_random_uuid();
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_transp text := nullif(btrim(coalesce(p_transportadora,'')),'');
begin
  perform public._so_admin();
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email invalido'; end if;
  if btrim(coalesce(p_nome,'')) = '' then raise exception 'Nome obrigatorio'; end if;
  if length(coalesce(p_senha,'')) < 10 then raise exception 'A palavra-passe deve ter pelo menos 10 caracteres'; end if;
  if p_perfil not in ('admin','regulador','operador','transportadora','fiscal') then raise exception 'Perfil invalido'; end if;
  if p_perfil = 'transportadora' and (v_transp is null or not exists (select 1 from public.transportadoras where id = v_transp)) then
    raise exception 'O perfil transportadora exige uma transportadora existente';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'Ja existe um utilizador com este email'; end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
    crypt(p_senha, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', '', '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid, v_uid::text,
    jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  insert into public.perfis (user_id, nome, perfil, transportadora_id, entidade)
  values (v_uid, btrim(p_nome), p_perfil, case when p_perfil = 'transportadora' then v_transp end, null);
  perform public._auditar('Utilizador criado', v_email || ' · ' || p_perfil);
  return v_email;
end $$;

revoke all on function public.meu_posto() from public, anon;
revoke all on function public.confirmar_entrega(text, text) from public, anon;
revoke all on function public.relatorio_viagem(text) from public, anon;
grant execute on function public.meu_posto() to authenticated;
grant execute on function public.confirmar_entrega(text, text) to authenticated;
grant execute on function public.relatorio_viagem(text) to authenticated;

notify pgrst, 'reload schema';