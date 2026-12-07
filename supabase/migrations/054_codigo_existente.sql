-- ===== VICTORIA360 · PARTE 54: O BOTAO "CODIGO DO HARDWARE" MOSTRA O CODIGO QUE JA EXISTE =====
-- Sem p_regenerar devolve o codigo valido ja gerado. Com p_regenerar = true anula-o e cria outro.
drop function if exists public.novo_codigo_emparelhamento(text);

create or replace function public.novo_codigo_emparelhamento(p_matricula text, p_regenerar boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_perfil text := public.meu_perfil();
  v_mat text := upper(btrim(coalesce(p_matricula, '')));
  v_transp text; v_ap text; v_disp text; v_cod text; v_exp timestamptz;
begin
  if v_perfil is null or v_perfil not in ('admin', 'transportadora') then raise exception 'Sem permissao'; end if;
  select transportadora_id, aprovacao, dispositivo_id into v_transp, v_ap, v_disp from public.viaturas where matricula = v_mat;
  if not found then raise exception 'Viatura inexistente'; end if;
  if v_perfil = 'transportadora' then
    if v_transp is distinct from public.minha_transportadora() then raise exception 'Sem permissao: viatura de outra transportadora'; end if;
    if v_ap not in ('pendente', 'ligada', 'ativa', 'suspensa') then raise exception 'Nao se pode pedir codigo para esta viatura (estado: %)', v_ap; end if;
  elsif v_ap = 'rejeitada' then
    raise exception 'Viatura rejeitada';
  end if;
  if v_disp is null then raise exception 'A viatura nao tem unidade associada'; end if;

  if not coalesce(p_regenerar, false) then
    select e.codigo_claro, e.expira_em into v_cod, v_exp
      from public.emparelhamentos e
     where e.matricula = v_mat and e.usado_em is null and e.expira_em > now() and e.codigo_claro is not null
     order by e.id desc limit 1;
    if v_cod is not null then
      return jsonb_build_object('matricula', v_mat, 'dispositivo', v_disp, 'codigo', v_cod, 'existente', true, 'expira_em', v_exp);
    end if;
  end if;

  update public.emparelhamentos set expira_em = now() where matricula = v_mat and usado_em is null and expira_em > now();
  v_cod := public._gerar_codigo();
  insert into public.emparelhamentos (dispositivo_id, matricula, codigo_hash, expira_em, criado_por)
  values (v_disp, v_mat, encode(digest(replace(v_cod, '-', ''), 'sha256'), 'hex'), now() + interval '30 days', auth.uid());
  perform public._auditar('Novo codigo de emparelhamento', v_mat || ' · ' || v_disp);
  return jsonb_build_object('matricula', v_mat, 'dispositivo', v_disp, 'codigo', v_cod, 'existente', false);
end $$;

revoke all on function public.novo_codigo_emparelhamento(text, boolean) from public, anon;
grant execute on function public.novo_codigo_emparelhamento(text, boolean) to authenticated;

notify pgrst, 'reload schema';