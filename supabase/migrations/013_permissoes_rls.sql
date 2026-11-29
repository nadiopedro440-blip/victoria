-- RLS nas seis tabelas de cadastro
alter table public.transportadoras enable row level security;
alter table public.viaturas        enable row level security;
alter table public.motoristas      enable row level security;
alter table public.dispositivos    enable row level security;
alter table public.postos          enable row level security;
alter table public.fiscais         enable row level security;

drop policy if exists transportadoras_ler on public.transportadoras;
drop policy if exists transportadoras_admin on public.transportadoras;
create policy transportadoras_ler on public.transportadoras for select to authenticated
  using (public.meu_perfil() <> 'transportadora'
         or id = (select transportadora_id from public.perfis where user_id = auth.uid()));
create policy transportadoras_admin on public.transportadoras for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

drop policy if exists viaturas_ler on public.viaturas;
drop policy if exists viaturas_admin on public.viaturas;
create policy viaturas_ler on public.viaturas for select to authenticated
  using (public.meu_perfil() <> 'transportadora'
         or transportadora_id = (select transportadora_id from public.perfis where user_id = auth.uid()));
create policy viaturas_admin on public.viaturas for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

drop policy if exists motoristas_ler on public.motoristas;
drop policy if exists motoristas_admin on public.motoristas;
create policy motoristas_ler on public.motoristas for select to authenticated
  using (public.meu_perfil() <> 'transportadora'
         or transportadora_id = (select transportadora_id from public.perfis where user_id = auth.uid()));
create policy motoristas_admin on public.motoristas for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

drop policy if exists dispositivos_ler on public.dispositivos;
drop policy if exists dispositivos_admin on public.dispositivos;
create policy dispositivos_ler on public.dispositivos for select to authenticated using (true);
create policy dispositivos_admin on public.dispositivos for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

drop policy if exists postos_ler on public.postos;
drop policy if exists postos_admin on public.postos;
create policy postos_ler on public.postos for select to authenticated using (true);
create policy postos_admin on public.postos for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

drop policy if exists fiscais_ler on public.fiscais;
drop policy if exists fiscais_admin on public.fiscais;
create policy fiscais_ler on public.fiscais for select to authenticated
  using (public.meu_perfil() <> 'transportadora');
create policy fiscais_admin on public.fiscais for all to authenticated
  using (public.meu_perfil() = 'admin') with check (public.meu_perfil() = 'admin');

-- Permissoes (a RLS filtra linhas; o GRANT deixa o pedido chegar la)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
