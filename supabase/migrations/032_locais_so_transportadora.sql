-- ===== VICTORIA360 · PARTE 32: O ADMINISTRADOR SO CONSULTA OS LOCAIS =====
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.registar_local(text,text,double precision,double precision,text,text,text,text)'::regprocedure);
  n := replace(d, $a$if v_perfil = 'admin' then v_transp := null;$a$,
                  $b$if v_perfil = 'admin' then raise exception 'O administrador so consulta os locais: sao as transportadoras que os criam';$b$);
  if n = d then raise exception 'registar_local: texto a substituir nao encontrado'; end if;
  execute n;
end $$;
notify pgrst, 'reload schema';