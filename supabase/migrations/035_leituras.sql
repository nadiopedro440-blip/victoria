-- ===== VICTORIA360 · PARTE 35: TEMPERATURA, NIVEL E VALVULA =====
create extension if not exists pgcrypto with schema extensions;

insert into public.parametros (chave, valor) values ('limite_temperatura_c', 45) on conflict (chave) do nothing;

-- leituras de sensores (so por funcao; imutaveis)
create table if not exists public.leituras (
  id bigint generated always as identity primary key,
  dispositivo_id text not null references public.dispositivos(id),
  operacao_id text references public.operacoes(id),
  tipo text not null check (tipo in ('temperatura','nivel','valvula')),
  valor real not null,
  compartimento int,
  simulado boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists leituras_disp_idx on public.leituras (dispositivo_id, tipo, criado_em desc);
alter table public.leituras enable row level security;
revoke all on public.leituras from anon, authenticated;
grant select on public.leituras to authenticated;
drop policy if exists leituras_ler on public.leituras;
create policy leituras_ler on public.leituras for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','fiscalizacao')
         or (public.meu_perfil() = 'transportadora' and dispositivo_id in
             (select dispositivo_id from public.viaturas where transportadora_id = public.minha_transportadora())));

drop trigger if exists leituras_imutavel on public.leituras;
create trigger leituras_imutavel before update or delete on public.leituras
  for each row execute function public._imutavel();

-- o dispositivo envia uma leitura (autentica com a chave)
create or replace function public.dispositivo_leitura(
  p_dispositivo text, p_chave text, p_tipo text, p_valor real,
  p_compartimento int default null, p_simulado boolean default false
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_hash text; v_mat text; v_op text; v_lim numeric; v_alerta boolean := false;
  v_origem text := case when p_simulado then 'simulado' else 'medido' end;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  if p_tipo not in ('temperatura','nivel','valvula') then raise exception 'Tipo de leitura invalido'; end if;
  if p_valor is null then return jsonb_build_object('erro', 'valor em falta'); end if;
  if p_tipo = 'temperatura' and (p_valor < -40 or p_valor > 125) then return jsonb_build_object('erro', 'temperatura fora do intervalo do sensor'); end if;

  update public.dispositivos set ultima_comunicacao = now() where id = p_dispositivo;
  select matricula into v_mat from public.viaturas where dispositivo_id = p_dispositivo;
  if v_mat is not null then
    select id into v_op from public.operacoes where matricula = v_mat and estado not in ('concluida','cancelada') order by criado_em desc limit 1;
  end if;

  insert into public.leituras (dispositivo_id, operacao_id, tipo, valor, compartimento, simulado)
  values (p_dispositivo, v_op, p_tipo, p_valor, p_compartimento, p_simulado);

  if p_tipo = 'temperatura' and v_op is not null then
    select valor into v_lim from public.parametros where chave = 'limite_temperatura_c'; v_lim := coalesce(v_lim, 45);
    if p_valor >= v_lim then
      if not exists (select 1 from public.alertas where operacao_id = v_op and titulo = 'Temperatura acima do limite' and criado_em > now() - interval '10 minutes') then
        insert into public.alertas (tipo, titulo, detalhe, matricula, operacao_id, risco)
        values ('gas_detetado', 'Temperatura acima do limite',
                'Temperatura de ' || round(p_valor::numeric, 1) || ' °C (limite ' || v_lim || ' °C). Dado ' || v_origem || '. Sinalizado para verificação fiscal.',
                v_mat, v_op, 'moderado');
      end if;
      v_alerta := true;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'alerta', v_alerta);
end $$;

-- ultimas leituras de uma viatura (para o painel)
create or replace function public.ultimas_leituras(p_matricula text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_perfil text := public.meu_perfil(); v_mat text := upper(btrim(coalesce(p_matricula,''))); v_disp text; v_vt text;
begin
  if v_perfil is null or v_perfil not in ('admin','regulador','fiscalizacao','transportadora') then raise exception 'Sem permissao'; end if;
  select dispositivo_id, transportadora_id into v_disp, v_vt from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' and v_vt is distinct from public.minha_transportadora() then raise exception 'Sem permissao: viatura de outra transportadora'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('tipo', l.tipo, 'valor', l.valor, 'compartimento', l.compartimento, 'simulado', l.simulado, 'em', l.criado_em) order by l.criado_em desc)
                     from (select * from public.leituras where dispositivo_id = v_disp order by criado_em desc limit 60) l), '[]'::jsonb);
end $$;

-- definir_parametro: aceitar o novo limite
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.definir_parametro(text,numeric)'::regprocedure);
  n := replace(d, $a$when 'desvio_km' then 0.5 end;$a$, $b$when 'desvio_km' then 0.5 when 'limite_temperatura_c' then 20 end;$b$);
  n := replace(n, $a$when 'desvio_km' then 20 end;$a$, $b$when 'desvio_km' then 20 when 'limite_temperatura_c' then 80 end;$b$);
  if n = d then raise exception 'definir_parametro: texto a substituir nao encontrado. Nada foi alterado.'; end if;
  execute n;
end $$;

revoke all on function public.dispositivo_leitura(text, text, text, real, int, boolean) from public;
grant execute on function public.dispositivo_leitura(text, text, text, real, int, boolean) to anon, authenticated;
revoke all on function public.ultimas_leituras(text) from public, anon;
grant execute on function public.ultimas_leituras(text) to authenticated;
notify pgrst, 'reload schema';