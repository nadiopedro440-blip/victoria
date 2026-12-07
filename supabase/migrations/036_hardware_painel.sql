-- ===== VICTORIA360 · PARTE 36: ESTADO DO HARDWARE E PAINEL PARA OS PERFIS =====
create table if not exists public.dispositivo_estados (
  id bigint generated always as identity primary key,
  dispositivo_id text not null references public.dispositivos(id),
  rede text check (rede in ('wifi','4g','outra')),
  rssi int,
  bateria_pct int check (bateria_pct between 0 and 100),
  satelites int,
  gnss_ok boolean,
  simulado boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists dispositivo_estados_idx on public.dispositivo_estados (dispositivo_id, criado_em desc);
alter table public.dispositivo_estados enable row level security;
revoke all on public.dispositivo_estados from anon, authenticated;

drop trigger if exists dispositivo_estados_imutavel on public.dispositivo_estados;
create trigger dispositivo_estados_imutavel before update or delete on public.dispositivo_estados
  for each row execute function public._imutavel();

-- o dispositivo reporta o estado da ligacao (autentica com a chave)
create or replace function public.dispositivo_estado(
  p_dispositivo text, p_chave text, p_rede text default 'wifi', p_rssi int default null,
  p_bateria int default null, p_satelites int default null, p_gnss_ok boolean default null,
  p_simulado boolean default false
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text;
begin
  select chave_hash into v_hash from public.dispositivo_chaves where dispositivo_id = p_dispositivo;
  if v_hash is null or encode(digest(coalesce(p_chave, ''), 'sha256'), 'hex') <> v_hash then raise exception 'Dispositivo ou chave invalidos'; end if;
  if p_rede is not null and p_rede not in ('wifi','4g','outra') then raise exception 'Rede invalida'; end if;
  update public.dispositivos
     set ultima_comunicacao = now(), sinal_gnss = coalesce(p_gnss_ok, sinal_gnss)
   where id = p_dispositivo;
  insert into public.dispositivo_estados (dispositivo_id, rede, rssi, bateria_pct, satelites, gnss_ok, simulado)
  values (p_dispositivo, p_rede, p_rssi, p_bateria, p_satelites, p_gnss_ok, p_simulado);
  return jsonb_build_object('ok', true);
end $$;

-- tudo o que o hardware de uma viatura reportou
create or replace function public.hardware_viatura(p_matricula text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_disp text; v_vt text; v_op text; v_pos boolean;
begin
  if v_perfil is null or v_perfil not in ('admin','regulador','fiscalizacao','fiscal','transportadora') then
    raise exception 'Sem permissao';
  end if;
  select dispositivo_id, transportadora_id into v_disp, v_vt from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' and v_vt is distinct from public.minha_transportadora() then
    raise exception 'Sem permissao: viatura de outra transportadora';
  end if;
  v_pos := v_perfil <> 'regulador';   -- o regulador ve posicoes na Sala de controlo
  select id into v_op from public.operacoes where matricula = v_mat order by criado_em desc limit 1;

  return jsonb_build_object(
    'dispositivo', (select to_jsonb(d) from public.dispositivos d where d.id = v_disp),
    'estado', (select to_jsonb(e) from public.dispositivo_estados e where e.dispositivo_id = v_disp order by e.criado_em desc limit 1),
    'historico_estado', coalesce((select jsonb_agg(to_jsonb(x) order by x.criado_em desc)
        from (select rede, rssi, bateria_pct, satelites, gnss_ok, simulado, criado_em from public.dispositivo_estados
               where dispositivo_id = v_disp order by criado_em desc limit 20) x), '[]'::jsonb),
    'posicao_visivel', v_pos,
    'posicoes', case when v_pos then coalesce((select jsonb_agg(to_jsonb(p) order by p.criado_em desc)
        from (select lat, lng, simulado, criado_em from public.posicoes
               where dispositivo_id = v_disp or operacao_id = v_op order by criado_em desc limit 20) p), '[]'::jsonb) else '[]'::jsonb end,
    'leituras', coalesce((select jsonb_agg(to_jsonb(l) order by l.criado_em desc)
        from (select tipo, valor, compartimento, simulado, criado_em from public.leituras
               where dispositivo_id = v_disp order by criado_em desc limit 100) l), '[]'::jsonb),
    'eventos', coalesce((select jsonb_agg(to_jsonb(ev) order by ev.criado_em desc)
        from (select tipo, tag, peso_g, simulado, detalhe, criado_em from public.eventos_maquete
               where dispositivo_id = v_disp order by criado_em desc limit 50) ev), '[]'::jsonb),
    'alertas', coalesce((select jsonb_agg(to_jsonb(a) order by a.criado_em desc)
        from (select titulo, detalhe, risco, estado, criado_em from public.alertas
               where matricula = v_mat order by criado_em desc limit 20) a), '[]'::jsonb),
    'operacao', v_op
  );
end $$;

revoke all on function public.dispositivo_estado(text, text, text, int, int, int, boolean, boolean) from public;
grant execute on function public.dispositivo_estado(text, text, text, int, int, int, boolean, boolean) to anon, authenticated;
revoke all on function public.hardware_viatura(text) from public, anon;
grant execute on function public.hardware_viatura(text) to authenticated;
notify pgrst, 'reload schema';