-- ===== VICTORIA360 · PARTE 21: LOCAIS (2 TIPOS), APROVAR SEM HARDWARE, ROTAS ESCOLHIDAS, CODIGO DE ENTREGA =====
create extension if not exists pgcrypto with schema extensions;

-- ---------- locais: terminal ou cliente final ----------
do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'public.locais'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tipo%'
  loop execute format('alter table public.locais drop constraint %I', c.conname); end loop;
  update public.locais set tipo = case when tipo = 'terminal' then 'terminal' else 'cliente_final' end;
  alter table public.locais add constraint locais_tipo_check check (tipo in ('terminal','cliente_final'));
end $$;

create or replace function public._km(a double precision, b double precision, c double precision, d double precision)
returns double precision language sql immutable as $$
  select sqrt(power((c - a) * 110.574, 2) + power((d - b) * 111.32 * cos(radians((a + c) / 2)), 2))
$$;
revoke all on function public._km(double precision, double precision, double precision, double precision) from public, anon;
grant execute on function public._km(double precision, double precision, double precision, double precision) to authenticated;

-- a transportadora cria e aprova os seus proprios locais
create or replace function public.registar_local(
  p_nome text, p_tipo text, p_lat double precision, p_lng double precision, p_morada text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); v_transp text; v_id text;
begin
  if v_perfil = 'admin' then v_transp := null;
  elsif v_perfil = 'transportadora' then v_transp := public.minha_transportadora();
  else raise exception 'Sem permissao para registar locais'; end if;
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Nome obrigatorio'; end if;
  if p_tipo not in ('terminal','cliente_final') then raise exception 'Tipo invalido'; end if;
  if p_lat is null or p_lng is null or p_lat not between -18.1 and -4.3 or p_lng not between 11.6 and 24.2 then
    raise exception 'Coordenadas invalidas ou fora de Angola';
  end if;
  if exists (select 1 from public.locais where aprovacao <> 'rejeitado' and abs(lat - p_lat) < 0.0003 and abs(lng - p_lng) < 0.0003
              and (transportadora_id is null or transportadora_id is not distinct from v_transp)) then
    raise exception 'Ja existe um local registado a menos de 30 m. Selecione-o na lista.';
  end if;
  v_id := 'LC-' || lpad(nextval('public.locais_seq')::text, 3, '0');
  insert into public.locais (id, nome, tipo, lat, lng, morada, transportadora_id, aprovacao, criado_por)
  values (v_id, btrim(p_nome), p_tipo, p_lat, p_lng, nullif(btrim(coalesce(p_morada, '')), ''), v_transp, 'aprovado', auth.uid());
  perform public._auditar('Local registado', v_id || ' · ' || btrim(p_nome) || ' · ' || p_tipo);
  return v_id;
end $$;

-- ---------- aprovar viatura: tambem sem hardware (com aviso) ----------
drop function if exists public.decidir_viatura(text, text, text);
create or replace function public.decidir_viatura(p_matricula text, p_decisao text, p_obs text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_ap text; v_transp text; v_novo text; v_hw boolean;
begin
  perform public._so_admin();
  select aprovacao, transportadora_id into v_ap, v_transp from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  v_hw := exists (select 1 from public.viaturas v join public.dispositivos d on d.id = v.dispositivo_id
                   where v.matricula = v_mat and d.ultima_comunicacao is not null);
  if p_decisao = 'aprovar' then
    if v_ap not in ('pendente', 'ligada') then raise exception 'So se aprova uma viatura por aprovar (estado atual: %)', v_ap; end if;
    v_novo := 'ativa';
  elsif p_decisao = 'rejeitar' then
    if v_ap not in ('pendente', 'ligada') then raise exception 'So se rejeita uma viatura por aprovar (estado atual: %)', v_ap; end if;
    v_novo := 'rejeitada';
  elsif p_decisao = 'suspender' then
    if v_ap <> 'ativa' then raise exception 'So se suspende uma viatura ativa (estado atual: %)', v_ap; end if;
    v_novo := 'suspensa';
  elsif p_decisao = 'reativar' then
    if v_ap <> 'suspensa' then raise exception 'So se reativa uma viatura suspensa (estado atual: %)', v_ap; end if;
    v_novo := 'ativa';
  else
    raise exception 'Decisao invalida';
  end if;
  update public.viaturas
     set aprovacao = v_novo,
         aprovado_por = case when v_novo = 'ativa' then auth.uid() else aprovado_por end,
         aprovado_em = case when v_novo = 'ativa' then now() else aprovado_em end
   where matricula = v_mat;
  if p_decisao = 'rejeitar' then update public.transportadoras set frota = greatest(frota - 1, 0) where id = v_transp; end if;
  perform public._auditar('Viatura ' || case p_decisao when 'aprovar' then 'aprovada' when 'rejeitar' then 'rejeitada' when 'suspender' then 'suspensa' else 'reativada' end,
                          v_mat || case when p_decisao in ('aprovar','reativar') and not v_hw then ' · SEM HARDWARE ATIVO' else '' end ||
                          case when nullif(btrim(coalesce(p_obs, '')), '') is not null then ' · ' || btrim(p_obs) else '' end);
  return jsonb_build_object('hardware', v_hw, 'estado', v_novo);
end $$;

-- o emparelhamento depois da aprovacao nao a faz recuar
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.emparelhar_dispositivo(text,text)'::regprocedure);
  n := replace(d, $a$update public.viaturas set aprovacao = 'ligada' where matricula = e.matricula;$a$,
                  $b$update public.viaturas set aprovacao = 'ligada' where matricula = e.matricula and aprovacao = 'pendente';$b$);
  if n = d then raise exception 'emparelhar_dispositivo: texto a substituir nao encontrado'; end if;
  execute n;

  d := pg_get_functiondef('public.novo_codigo_emparelhamento(text)'::regprocedure);
  n := replace(d, $a$if v_ap <> 'pendente' then raise exception 'So se pode$a$,
                  $b$if v_ap not in ('pendente','ativa') or exists (select 1 from public.dispositivo_chaves where dispositivo_id = v_disp) then raise exception 'So se pode$b$);
  if n = d then raise exception 'novo_codigo_emparelhamento: texto a substituir nao encontrado'; end if;
  execute n;
end $$;

-- ---------- perda de comunicacao = risco ----------
create or replace function public.verificar_comunicacao() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select o.id, o.matricula, d.ultima_comunicacao as ult, d.id as disp
      from public.operacoes o
      join public.viaturas v on v.matricula = o.matricula
      left join public.dispositivos d on d.id = v.dispositivo_id
     where o.estado in ('em_transito','com_anomalia','em_fiscalizacao')
       and (d.id is null or d.ultima_comunicacao is null or d.ultima_comunicacao < now() - interval '15 minutes')
  loop
    if not exists (select 1 from public.alertas where operacao_id = r.id and tipo = 'perda_comunicacao' and criado_em > now() - interval '30 minutes') then
      insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
      values ('perda_comunicacao', 'Perda de comunicação do hardware',
              case when r.ult is null then 'A unidade ' || coalesce(r.disp, '—') || ' nunca comunicou com a plataforma. Sinalizado para verificação fiscal.'
                   else 'A unidade ' || r.disp || ' não comunica há mais de 15 minutos. Sinalizado para verificação fiscal.' end,
              r.matricula, r.id, 'elevado');
      update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = r.id;
    end if;
  end loop;
end $$;

-- ---------- criar operacao: rota existente ou escolhida entre as sugeridas ----------
create or replace function public.criar_operacao_completa(
  p_matricula text, p_combustivel text, p_litros int, p_origem_id text, p_destino_id text,
  p_rota text default '', p_trajeto jsonb default null, p_nome_rota text default ''
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_rota text := nullif(btrim(coalesce(p_rota, '')), '');
  lo public.locais%rowtype; ld public.locais%rowtype;
  e jsonb; v_n int; i int; v_len double precision := 0; v_reta double precision;
  v_prev_lat double precision; v_prev_lng double precision; v_la double precision; v_ln double precision;
  v_op text; v_disp text; v_hw boolean;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then raise exception 'Sem permissao para criar operacoes'; end if;
  if v_rota is null then
    select * into lo from public.locais where id = p_origem_id;
    select * into ld from public.locais where id = p_destino_id;
    if lo.id is null or ld.id is null or lo.aprovacao <> 'aprovado' or ld.aprovacao <> 'aprovado' then raise exception 'Origem e destino tem de ser locais aprovados'; end if;
    if p_trajeto is null or jsonb_typeof(p_trajeto) <> 'array' then raise exception 'Escolha uma rota'; end if;
    v_n := jsonb_array_length(p_trajeto);
    if v_n < 2 or v_n > 300 then raise exception 'A rota deve ter entre 2 e 300 pontos'; end if;
    v_prev_lat := lo.lat; v_prev_lng := lo.lng;
    for i in 0 .. v_n - 1 loop
      e := p_trajeto -> i;
      if jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 2 then raise exception 'Ponto invalido na rota'; end if;
      v_la := (e->>0)::double precision; v_ln := (e->>1)::double precision;
      if v_la not between -90 and 90 or v_ln not between -180 and 180 then raise exception 'Ponto invalido na rota'; end if;
      if i = 0 and public._km(lo.lat, lo.lng, v_la, v_ln) > 2 then raise exception 'A rota nao comeca junto da origem'; end if;
      v_len := v_len + public._km(v_prev_lat, v_prev_lng, v_la, v_ln);
      v_prev_lat := v_la; v_prev_lng := v_ln;
    end loop;
    if public._km(ld.lat, ld.lng, v_prev_lat, v_prev_lng) > 2 then raise exception 'A rota nao termina junto do destino'; end if;
    v_reta := public._km(lo.lat, lo.lng, ld.lat, ld.lng);
    if v_len > v_reta * 3 + 5 then raise exception 'A rota e demasiado longa em relacao a distancia entre origem e destino'; end if;
    v_rota := 'RT-' || lpad(nextval('public.rotas_modelo_seq')::text, 3, '0');
    insert into public.rota_modelos (id, nome, origem_id, destino_id, trajeto)
    values (v_rota, coalesce(nullif(btrim(coalesce(p_nome_rota, '')), ''), lo.nome || ' → ' || ld.nome) || ' (' || v_rota || ')', lo.id, ld.id,
            jsonb_build_array(jsonb_build_array(lo.lat, lo.lng)) || p_trajeto || jsonb_build_array(jsonb_build_array(ld.lat, ld.lng)));
    perform public._auditar('Trajeto escolhido', v_rota || ' · ' || lo.id || ' -> ' || ld.id);
  end if;

  v_op := public.criar_operacao_maquete(v_mat, p_combustivel, p_litros, p_origem_id, p_destino_id, v_rota);

  select dispositivo_id into v_disp from public.viaturas where matricula = v_mat;
  v_hw := exists (select 1 from public.dispositivos where id = v_disp and ultima_comunicacao > now() - interval '15 minutes');
  if not v_hw then
    insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
    values ('hardware_inconsistente', 'Operação sem hardware ativo',
            'A unidade ' || coalesce(v_disp, '—') || ' não está a comunicar com a plataforma. A operação segue com risco elevado. Sinalizado para verificação fiscal.',
            v_mat, v_op, 'elevado');
    update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = v_op;
  end if;
  return jsonb_build_object('id', v_op, 'hardware_ativo', v_hw);
end $$;

revoke all on function public.criar_operacao_maquete(text, text, int, text, text, text) from public, anon, authenticated;

-- ---------- codigo de entrega ----------
create table if not exists public.entrega_codigos (
  operacao_id text primary key references public.operacoes(id) on delete cascade,
  codigo text not null,
  tentativas int not null default 0,
  ref_lat double precision, ref_lng double precision,
  gerado_em timestamptz not null default now()
);
alter table public.entrega_codigos enable row level security;
revoke all on public.entrega_codigos from anon, authenticated;

create or replace function public._fechar_operacao(p_op text, p_obs text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.operacoes%rowtype; v_tol numeric; v_dif numeric := null; v_rec int := null; v_alerta boolean := false;
begin
  select * into o from public.operacoes where id = p_op;
  select valor into v_tol from public.parametros where chave = 'tolerancia_peso_pct'; v_tol := coalesce(v_tol, 10);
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
    update public.operacoes set risco = case when risco in ('baixo','moderado') then 'elevado' else risco end where id = o.id;
    v_alerta := true;
  end if;
  update public.transportadoras set operacoes_mes = operacoes_mes + 1 where id = o.transportadora_id;
  update public.motoristas set operacoes = operacoes + 1 where id = o.motorista_id;
  perform public._auditar('Entrega confirmada', o.id || ' · ' || o.matricula || coalesce(' · ' || p_obs, ''));
  return jsonb_build_object('alerta', v_alerta, 'diferenca_pct', v_dif);
end $$;
revoke all on function public._fechar_operacao(text, text) from public, anon, authenticated;

create or replace function public.ver_codigo_entrega(p_operacao text, p_regenerar boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_perfil text := public.meu_perfil(); o public.operacoes%rowtype; c public.entrega_codigos%rowtype;
  p record; v_cod text;
begin
  if v_perfil is null or v_perfil not in ('admin','operador','transportadora') then raise exception 'Sem permissao'; end if;
  select * into o from public.operacoes where id = p_operacao;
  if not found then raise exception 'Operacao inexistente'; end if;
  if v_perfil = 'transportadora' and o.transportadora_id is distinct from public.minha_transportadora() then raise exception 'Sem permissao: operacao de outra transportadora'; end if;
  if p_regenerar and v_perfil = 'transportadora' then raise exception 'So o operador ou o administrador geram um novo codigo'; end if;
  if o.estado <> 'em_descarga' then raise exception 'O codigo so existe quando o veiculo chega ao destino (estado: %)', o.estado; end if;
  select * into c from public.entrega_codigos where operacao_id = o.id;
  if not found or p_regenerar then
    select lat, lng into p from public.posicoes where operacao_id = o.id order by criado_em desc limit 1;
    v_cod := lpad(((('x' || substr(encode(digest(o.id || coalesce(p.lat::text, '') || coalesce(p.lng::text, '') || encode(gen_random_bytes(8), 'hex'), 'sha256'), 'hex'), 1, 8))::bit(32)::bigint) % 1000000)::text, 6, '0');
    insert into public.entrega_codigos (operacao_id, codigo, ref_lat, ref_lng) values (o.id, v_cod, p.lat, p.lng)
    on conflict (operacao_id) do update set codigo = excluded.codigo, tentativas = 0, ref_lat = excluded.ref_lat, ref_lng = excluded.ref_lng, gerado_em = now();
    perform public._auditar('Codigo de entrega gerado', o.id);
    return jsonb_build_object('codigo', v_cod, 'tentativas', 0);
  end if;
  return jsonb_build_object('codigo', c.codigo, 'tentativas', c.tentativas);
end $$;

create or replace function public.motorista_chegou(p_operacao text, p_lat double precision, p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_mt text; o public.operacoes%rowtype; d record; v_km double precision;
begin
  if public.meu_perfil() is distinct from 'motorista' then raise exception 'Apenas o motorista'; end if;
  v_mt := public._meu_motorista();
  select * into o from public.operacoes where id = p_operacao;
  if not found or o.motorista_id is distinct from v_mt then raise exception 'Esta operacao nao e sua'; end if;
  if o.estado not in ('em_transito','com_anomalia') then raise exception 'A operacao nao esta em transito (estado: %)', o.estado; end if;
  if p_lat is null or p_lng is null then raise exception 'Posicao em falta'; end if;
  select lat, lng into d from public.locais where id = o.destino_id;
  if d.lat is null then raise exception 'A operacao nao tem destino com localizacao'; end if;
  v_km := public._km(p_lat, p_lng, d.lat, d.lng);
  if v_km > 0.5 then raise exception 'Ainda esta a % km do destino', round(v_km::numeric, 1); end if;
  insert into public.posicoes (operacao_id, dispositivo_id, lat, lng, simulado) values (o.id, 'telemovel', p_lat, p_lng, false);
  update public.operacoes set estado = 'em_descarga', progresso = 100 where id = o.id;
  perform public._auditar('Motorista chegou ao destino', o.id || ' · ' || round(v_km::numeric * 1000)::text || ' m');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.motorista_confirmar_entrega(p_operacao text, p_codigo text, p_lat double precision, p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_mt text; o public.operacoes%rowtype; c public.entrega_codigos%rowtype; d record; v_km double precision; r jsonb;
begin
  if public.meu_perfil() is distinct from 'motorista' then raise exception 'Apenas o motorista'; end if;
  v_mt := public._meu_motorista();
  select * into o from public.operacoes where id = p_operacao;
  if not found or o.motorista_id is distinct from v_mt then raise exception 'Esta operacao nao e sua'; end if;
  if o.estado <> 'em_descarga' then raise exception 'A operacao nao esta no destino (estado: %)', o.estado; end if;
  select * into c from public.entrega_codigos where operacao_id = o.id for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'O codigo de entrega ainda nao foi gerado. Peca-o a transportadora ou a central.'); end if;
  if c.tentativas >= 5 then return jsonb_build_object('ok', false, 'erro', 'Demasiadas tentativas. A central tem de gerar um novo codigo.'); end if;
  if p_lat is null or p_lng is null then return jsonb_build_object('ok', false, 'erro', 'Posicao em falta. Ative o GPS do telemovel.'); end if;
  select lat, lng into d from public.locais where id = o.destino_id;
  v_km := public._km(p_lat, p_lng, d.lat, d.lng);
  if v_km > 0.5 then return jsonb_build_object('ok', false, 'erro', 'Esta a ' || round(v_km::numeric, 1) || ' km do destino. A entrega so se confirma no local.'); end if;
  if btrim(coalesce(p_codigo, '')) <> c.codigo then
    update public.entrega_codigos set tentativas = tentativas + 1 where operacao_id = o.id;
    return jsonb_build_object('ok', false, 'erro', 'Codigo incorreto. Restam ' || (4 - c.tentativas) || ' tentativa(s).');
  end if;
  insert into public.posicoes (operacao_id, dispositivo_id, lat, lng, simulado) values (o.id, 'telemovel', p_lat, p_lng, false);
  r := public._fechar_operacao(o.id, 'confirmada pelo motorista com codigo a ' || round(v_km::numeric * 1000)::text || ' m do destino');
  delete from public.entrega_codigos where operacao_id = o.id;
  return jsonb_build_object('ok', true) || r;
end $$;

-- ---------- permissoes ----------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('registar_local','decidir_viatura','verificar_comunicacao','criar_operacao_completa','ver_codigo_entrega','motorista_chegou','motorista_confirmar_entrega')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';