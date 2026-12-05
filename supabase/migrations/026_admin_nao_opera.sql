-- ===== VICTORIA360 · PARTE 26: ADMINISTRADOR NAO OPERA =====
insert into public.parametros (chave, valor) values ('separacao_funcoes', 1)
on conflict (chave) do update set valor = 1;

do $$
declare f text; d text; n text;
begin
  foreach f in array array['public.criar_operacao_completa(text,text,int,text,text,text,jsonb,text)',
                           'public.criar_operacao_maquete(text,text,int,text,text,text)'] loop
    d := pg_get_functiondef(f::regprocedure);
    n := replace(d, $a$('admin','operador','transportadora') then raise exception 'Sem permissao para criar$a$,
                    $b$('transportadora') then raise exception 'Sem permissao para criar$b$);
    if n = d then raise exception '%: texto a substituir nao encontrado', f; end if;
    execute n;
  end loop;

  d := pg_get_functiondef('public.motorista_iniciar_viagem(text,double precision,double precision)'::regprocedure);
  n := replace(d, 'Aguarde o terminal.', 'Peca ao fiscal no terminal que registe a pesagem de saida.');
  if n = d then raise exception 'motorista_iniciar_viagem: texto a substituir nao encontrado'; end if;
  execute n;
end $$;

notify pgrst, 'reload schema';