-- ===== VICTORIA360 · PARTE 35: CONTA DA CENTRAL, LEITURAS E FISCAIS SO PELA CENTRAL =====
do $$ begin
  if to_regprocedure('public.central_monitor()') is null then raise exception 'Aplique primeiro a 034. Nada foi alterado.'; end if;
end $$;

-- o administrador pode criar a conta da central; os fiscais so a central cria
do $$
declare f record; d text; n text; q int := 0;
begin
  for f in select oid, oid::regprocedure::text as sig from pg_proc where pronamespace = 'public'::regnamespace and proname = 'criar_utilizador' loop
    d := pg_get_functiondef(f.oid);
    if position($t$'fiscalizacao'$t$ in d) > 0 then q := q + 1; continue; end if;
    n := replace(d, 'p_perfil not in (', $t$p_perfil not in ('fiscalizacao',$t$);
    n := replace(n, 'perform public._so_admin();',
         $t$perform public._so_admin();
  if p_perfil = 'fiscal' then raise exception 'Os fiscais sao criados pela Fiscalizacao central'; end if;$t$);
    if position($t$'fiscalizacao'$t$ in n) = 0 or position('criados pela Fiscalizacao' in n) = 0 then
      raise exception '%: texto a substituir nao encontrado', f.sig;
    end if;
    execute n; q := q + 1;
  end loop;
  if q = 0 then raise exception 'criar_utilizador nao existe'; end if;

  for f in select oid::regprocedure::text as sig from pg_proc where pronamespace = 'public'::regnamespace and proname = 'registar_fiscal' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- a central ve postos, operacoes, alertas e fiscalizacoes (so leitura)
do $$
declare t text;
begin
  foreach t in array array['postos','operacoes','alertas','fiscalizacoes'] loop
    execute format('drop policy if exists %I on public.%I', t || '_central', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.meu_perfil() = %L)', t || '_central', t, 'fiscalizacao');
  end loop;
end $$;

notify pgrst, 'reload schema';