-- ===== VICTORIA360 · PARTE 48: CODIGO DO HARDWARE SEMPRE DISPONIVEL E EDICAO DE TRANSPORTADORAS =====
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.novo_codigo_emparelhamento(text)'::regprocedure);
  n := replace(d,
    $a$if v_ap not in ('pendente','ativa') or exists (select 1 from public.dispositivo_chaves where dispositivo_id = v_disp) then raise exception 'So se pode$a$,
    $b$if v_ap not in ('pendente','ligada','ativa','suspensa') then raise exception 'So se pode$b$);
  if n = d then raise exception 'novo_codigo_emparelhamento: texto a substituir nao encontrado. Nada foi alterado.'; end if;
  execute n;
end $$;

create or replace function public.editar_transportadora(
  p_id text, p_nome text, p_nif text, p_licenca text, p_estado text, p_contacto text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._so_admin();
  if not exists (select 1 from public.transportadoras where id = p_id) then raise exception 'Transportadora inexistente'; end if;
  if btrim(coalesce(p_nome,'')) = '' or btrim(coalesce(p_nif,'')) = '' then raise exception 'Nome e NIF sao obrigatorios'; end if;
  if p_estado not in ('valida','a_expirar','suspensa') then raise exception 'Estado invalido'; end if;
  if exists (select 1 from public.transportadoras where nif = btrim(p_nif) and id <> p_id) then raise exception 'Ja existe outra transportadora com este NIF'; end if;
  update public.transportadoras
     set nome = btrim(p_nome), nif = btrim(p_nif), licenca = nullif(btrim(coalesce(p_licenca,'')),''),
         estado = p_estado, contacto = nullif(btrim(coalesce(p_contacto,'')),'')
   where id = p_id;
  perform public._auditar('Transportadora editada', p_id || ' · ' || btrim(p_nome) || ' · ' || p_estado);
end $$;
revoke all on function public.editar_transportadora(text,text,text,text,text,text) from public, anon;
grant execute on function public.editar_transportadora(text,text,text,text,text,text) to authenticated;
notify pgrst, 'reload schema';