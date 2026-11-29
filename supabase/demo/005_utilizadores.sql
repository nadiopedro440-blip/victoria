-- ===== VICTORIA360 · PARTE 5: UTILIZADORES DE DEMONSTRAÇÃO =====
do $$
declare
  d record;
  uid uuid;
  pw text := 'Victoria360#Demo';
begin
  for d in
    select * from (values
      ('admin@victoria360.ao',          'Administrador',       'admin',          null::text, 'Webtec Solution'),
      ('regulador@victoria360.ao',      'Inspector Regulador', 'regulador',      null,       'IRDP'),
      ('operador@victoria360.ao',       'Operador de Turno',   'operador',       null,       'Central de monitorização'),
      ('transportadora@victoria360.ao', 'Gestor de Frota',     'transportadora', 'TR-001',   'Kwanza Cargas, Lda'),
      ('fiscal@victoria360.ao',         'Sara Mendes',         'fiscal',         null,       'IRDP · Posto de Catete')
    ) as t(email, nome, perfil, transp, entidade)
  loop
    select id into uid from auth.users where email = d.email;

    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change
      ) values (
        '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', d.email,
        extensions.crypt(pw, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
        '', '', '', ''
      );
      insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), uid,
              jsonb_build_object('sub', uid::text, 'email', d.email, 'email_verified', true),
              'email', uid::text, now(), now(), now());
    end if;

    insert into public.perfis (user_id, nome, perfil, transportadora_id, entidade)
    values (uid, d.nome, d.perfil, d.transp, d.entidade)
    on conflict (user_id) do update
      set nome = excluded.nome, perfil = excluded.perfil,
          transportadora_id = excluded.transportadora_id, entidade = excluded.entidade;

    if d.perfil = 'fiscal' then
      update public.fiscais set user_id = uid where id = 'FS-01';
    end if;
  end loop;
end $$;