-- ===== VICTORIA360 · PARTE 17: TABELAS DE PROVA SO ESCRITAS POR FUNCOES =====

-- seguranca: aborta se alguma funcao sem security definer escreve nestas tabelas
do $$
declare r record; lista text := '';
begin
  for r in
    select p.oid::regprocedure as f from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and not p.prosecdef
       and p.prosrc ~* '(insert into|update|delete from)\s+public\.(operacoes|fiscalizacoes|alertas|telemetria|rotas|auditoria|rota_pontos|eventos_maquete)\y'
  loop lista := lista || r.f || '; '; end loop;
  if lista <> '' then
    raise exception 'Funcoes sem security definer que escrevem nas tabelas de prova: %. Nada foi alterado.', lista;
  end if;
end $$;

drop policy if exists operacoes_admin on public.operacoes;
drop policy if exists operacoes_criar_transportadora on public.operacoes;
drop policy if exists fiscalizacoes_admin on public.fiscalizacoes;
drop policy if exists alertas_gerir on public.alertas;
drop policy if exists alertas_admin on public.alertas;
drop policy if exists telemetria_admin on public.telemetria;
drop policy if exists rotas_admin on public.rotas;

revoke insert, update, delete, truncate on
  public.operacoes, public.fiscalizacoes, public.alertas, public.telemetria, public.rotas,
  public.auditoria, public.rota_pontos, public.eventos_maquete
  from anon, authenticated;

-- dispositivos: a transportadora volta a ver so os da sua frota
drop policy if exists dispositivos_ler on public.dispositivos;
create policy dispositivos_ler on public.dispositivos for select to authenticated
  using (
    public.meu_perfil() <> 'transportadora'
    or id in (select dispositivo_id from public.viaturas
               where transportadora_id = (select transportadora_id from public.perfis where user_id = auth.uid()))
  );

notify pgrst, 'reload schema';