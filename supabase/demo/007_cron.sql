-- ===== VICTORIA360 · PARTE 7: AGENDAR O SIMULADOR (todos os minutos) =====
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'v360-simulador';
select cron.schedule('v360-simulador', '* * * * *', 'select public.simular_telemetria()');