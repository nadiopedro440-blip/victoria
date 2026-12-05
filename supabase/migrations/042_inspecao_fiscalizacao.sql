-- ===== VICTORIA360 · PARTE 42: POSTOS, FISCAIS E PONTOS DA PISTA SO COM A FISCALIZACAO CENTRAL =====

-- pontos da pista: so a fiscalizacao central
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.registar_ponto_pista(text,text,text,text)'::regprocedure);
  n := replace(d, 'perform public._so_admin();',
    $b$if public.meu_perfil() is distinct from 'fiscalizacao' then raise exception 'Sem permissao: os pontos da pista sao registados pela fiscalizacao central'; end if;$b$);
  if n = d then raise exception 'registar_ponto_pista: texto a substituir nao encontrado. Nada foi alterado.'; end if;
  execute n;
end $$;

-- posto: reforco (se a 041 ja foi aplicada, nao muda nada)
do $$
declare d text;
begin
  d := pg_get_functiondef('public.registar_posto(text,double precision,double precision)'::regprocedure);
  if position('fiscalizacao' in d) = 0 then
    raise exception 'registar_posto ainda aceita o admin: aplique primeiro a 041. Nada foi alterado.';
  end if;
end $$;

-- a ficha do fiscal passa a ser criada por central_criar_fiscal; a funcao antiga do admin deixa de ser chamavel
revoke execute on function public.registar_fiscal(text, text, text, text, text, text) from public, anon, authenticated;

notify pgrst, 'reload schema';