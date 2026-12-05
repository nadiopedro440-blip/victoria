-- ===== VICTORIA360 · PARTE 50: FISCALIZACAO SO NO POSTO DO TURNO COM ENTRADA =====
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.registar_fiscalizacao(text,text,text,text,boolean)'::regprocedure);
  if position('entrada_posto' in d) > 0 then
    raise notice 'registar_fiscalizacao ja usa o posto da escala. Nada a fazer.';
    return;
  end if;
  n := replace(d,
    $a$v_perfil = 'fiscal' and v_posto_fiscal is not null and v_posto_fiscal <> p_posto$a$,
    $b$v_perfil = 'fiscal' and public.entrada_posto() is distinct from p_posto$b$);
  if n = d then raise exception 'Condicao do posto nao encontrada. Nada foi alterado.'; end if;
  d := n;
  n := replace(d,
    $a$'Este fiscal esta atribuido ao posto %', v_posto_fiscal$a$,
    $b$'Registou entrada no posto %, nao no posto %', coalesce(public.entrada_posto(), 'nenhum'), p_posto$b$);
  if n = d then raise exception 'Mensagem do posto nao encontrada. Nada foi alterado.'; end if;
  execute n;
end $$;

notify pgrst, 'reload schema';