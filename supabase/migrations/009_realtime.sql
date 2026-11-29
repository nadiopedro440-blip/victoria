-- tempo real para o painel (dados.ts escuta estas tabelas)
do $$ begin
  begin alter publication supabase_realtime add table public.operacoes;  exception when others then null; end;
  begin alter publication supabase_realtime add table public.alertas;    exception when others then null; end;
  begin alter publication supabase_realtime add table public.telemetria; exception when others then null; end;
end $$;