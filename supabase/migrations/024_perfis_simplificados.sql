-- ===== VICTORIA360 · PARTE 24: MENOS PERFIS (policia -> fiscal, antt -> regulador) =====
update public.perfis set perfil = 'fiscal', entidade = coalesce(entidade, 'Polícia Nacional') where perfil = 'policia';
update public.perfis set perfil = 'regulador' where perfil = 'antt';
notify pgrst, 'reload schema';