-- ===== VICTORIA360 · PARTE 3: PERFIS E REGRAS DE ACESSO =====
create table if not exists public.perfis (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  nome              text not null,
  perfil            text not null check (perfil in ('admin','regulador','operador','transportadora','fiscal')),
  transportadora_id text references public.transportadoras(id),
  entidade          text,
  criado_em         timestamptz not null default now()
);
alter table public.perfis enable row level security;

create or replace function public.meu_perfil() returns text
language sql stable security definer set search_path = public as $$
  select perfil from public.perfis where user_id = auth.uid()
$$;

create or replace function public.minha_transportadora() returns text
language sql stable security definer set search_path = public as $$
  select transportadora_id from public.perfis where user_id = auth.uid()
$$;

revoke all on function public.meu_perfil() from public, anon;
revoke all on function public.minha_transportadora() from public, anon;
grant execute on function public.meu_perfil() to authenticated;
grant execute on function public.minha_transportadora() to authenticated;
revoke all on function public.verificar_auditoria() from public, anon;
grant execute on function public.verificar_auditoria() to authenticated;

-- limpar regras anteriores para poder repetir este ficheiro sem erros
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- perfis
create policy perfis_ler on public.perfis for select to authenticated
  using (user_id = auth.uid() or public.meu_perfil() = 'admin');
create policy perfis_admin on public.perfis for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- transportadoras
create policy transportadoras_ler on public.transportadoras for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal') or id = public.minha_transportadora());
create policy transportadoras_admin on public.transportadoras for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- viaturas
create policy viaturas_ler on public.viaturas for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal') or transportadora_id = public.minha_transportadora());
create policy viaturas_admin on public.viaturas for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- motoristas
create policy motoristas_ler on public.motoristas for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','fiscal') or transportadora_id = public.minha_transportadora());
create policy motoristas_admin on public.motoristas for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- dispositivos
create policy dispositivos_ler on public.dispositivos for select to authenticated
  using (
    public.meu_perfil() in ('admin','regulador','operador','fiscal')
    or id in (select dispositivo_id from public.viaturas where transportadora_id = public.minha_transportadora())
  );
create policy dispositivos_admin on public.dispositivos for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- postos
create policy postos_ler on public.postos for select to authenticated using (true);
create policy postos_admin on public.postos for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- fiscais
create policy fiscais_ler on public.fiscais for select to authenticated
  using (public.meu_perfil() in ('admin','regulador') or user_id = auth.uid());
create policy fiscais_admin on public.fiscais for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- operações
create policy operacoes_ler on public.operacoes for select to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador','fiscal') or transportadora_id = public.minha_transportadora());
create policy operacoes_admin on public.operacoes for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');
create policy operacoes_criar_transportadora on public.operacoes for insert to authenticated
  with check (
    public.meu_perfil() = 'transportadora'
    and transportadora_id = public.minha_transportadora()
    and estado = 'autorizada' and risco = 'baixo'
  );

-- fiscalizações (a escrita faz-se por funções próprias, na fase seguinte)
create policy fiscalizacoes_ler on public.fiscalizacoes for select to authenticated
  using (
    public.meu_perfil() in ('admin','regulador','fiscal')
    or operacao_id in (select id from public.operacoes)
  );
create policy fiscalizacoes_admin on public.fiscalizacoes for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- alertas
create policy alertas_ler on public.alertas for select to authenticated
  using (
    public.meu_perfil() in ('admin','regulador','operador','fiscal')
    or operacao_id in (select id from public.operacoes)
  );
create policy alertas_gerir on public.alertas for update to authenticated
  using (public.meu_perfil() in ('admin','regulador','operador'))
  with check (public.meu_perfil() in ('admin','regulador','operador'));
create policy alertas_admin on public.alertas for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- telemetria
create policy telemetria_ler on public.telemetria for select to authenticated
  using (
    public.meu_perfil() in ('admin','regulador','operador')
    or dispositivo_id in (select dispositivo_id from public.viaturas where transportadora_id = public.minha_transportadora())
  );
create policy telemetria_admin on public.telemetria for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- auditoria: só leitura para admin e regulador; a escrita é feita só por funções do servidor
create policy auditoria_ler on public.auditoria for select to authenticated
  using (public.meu_perfil() in ('admin','regulador'));