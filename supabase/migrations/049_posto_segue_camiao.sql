-- ===== VICTORIA360 · PARTE 49: ALERTA SEGUE O CAMIAO =====
create or replace function public._alertas_seguem_camiao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.passado_em is not null and (tg_op = 'INSERT' or old.passado_em is distinct from new.passado_em) then
    update public.alertas
       set posto_codigo = coalesce(public._posto_da_operacao(new.operacao_id), posto_codigo)
     where operacao_id = new.operacao_id and estado = 'nova';
  end if;
  return new;
end $$;
revoke all on function public._alertas_seguem_camiao() from public, anon, authenticated;

drop trigger if exists rota_pontos_alertas on public.rota_pontos;
create trigger rota_pontos_alertas after insert or update of passado_em on public.rota_pontos
  for each row execute function public._alertas_seguem_camiao();

notify pgrst, 'reload schema';