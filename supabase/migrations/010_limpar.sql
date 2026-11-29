-- ===== VICTORIA360 · PARTE 10: REMOVER DADOS E SIMULADOR DE DEMONSTRACAO =====
do $$
declare
  demo text[] := array['admin@victoria360.ao','regulador@victoria360.ao','operador@victoria360.ao','transportadora@victoria360.ao','fiscal@victoria360.ao'];
begin
  if not exists (
    select 1 from public.perfis p join auth.users u on u.id = p.user_id
    where p.perfil = 'admin' and u.email <> all (demo)
  ) then
    raise exception 'Crie primeiro um administrador real (email que nao seja de demonstracao). Nada foi apagado.';
  end if;

  begin perform cron.unschedule('v360-simulador'); exception when others then null; end;
  drop function if exists public.simular_telemetria();

  delete from public.telemetria;
  delete from public.alertas;
  delete from public.fiscalizacoes;
  delete from public.rotas;
  delete from public.operacoes;

  alter table public.auditoria disable trigger auditoria_sem_alteracoes;
  delete from public.auditoria;
  alter table public.auditoria enable trigger auditoria_sem_alteracoes;

  delete from public.perfis where user_id in (select id from auth.users where email = any (demo));
  delete from public.fiscais;
  delete from public.motoristas;
  delete from public.viaturas;
  delete from public.dispositivos;
  delete from public.postos;
  delete from public.transportadoras;
  delete from auth.users where email = any (demo);

  alter sequence public.alertas_seq restart with 1;
  alter sequence public.fiscalizacoes_seq restart with 1000;
  alter sequence public.operacoes_seq restart with 1;

  insert into public.auditoria (ator, acao, detalhe)
  values ('Sistema', 'Dados de demonstracao removidos', 'Base limpa; estrutura e regras de seguranca mantidas');
end $$;