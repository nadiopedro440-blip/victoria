-- ===== VICTORIA360 · PARTE 4: DADOS INICIAIS =====
insert into public.transportadoras (id, nome, nif, licenca, estado, frota, operacoes_mes, contacto) values
 ('TR-001','Kwanza Cargas, Lda','5417002931','LIC-0192/2025','valida',14,62,'+244 900 000 101'),
 ('TR-002','TransPetro Angola, Lda','5417008842','LIC-0233/2025','valida',18,71,'+244 900 000 102'),
 ('TR-003','Atlântico Logística, SA','5417011570','LIC-0087/2024','a_expirar',11,44,'+244 900 000 103'),
 ('TR-004','Huíla Transportes, Lda','5417015309','LIC-0310/2025','suspensa',7,9,'+244 900 000 104'),
 ('TR-005','Cunene Fuel Transport, Lda','5417019984','LIC-0154/2025','valida',9,33,'+244 900 000 105'),
 ('TR-006','Benguela Oil Logistics, Lda','5417023716','LIC-0276/2025','valida',10,38,'+244 900 000 106'),
 ('TR-007','Malanje Combustíveis, Lda','5417027455','LIC-0121/2024','a_expirar',6,19,'+244 900 000 107'),
 ('TR-008','Namibe Cargo, SA','5417031208','LIC-0348/2025','valida',9,27,'+244 900 000 108')
on conflict (id) do nothing;

insert into public.dispositivos (id, firmware, ultima_comunicacao, sinal_gnss, integridade) values
 ('DV-1001','1.4.2', now() - interval '1 minute',   true,  'integro'),
 ('DV-1002','1.4.2', now() - interval '2 minutes',  true,  'suspeito'),
 ('DV-1003','1.4.1', now() - interval '1 minute',   true,  'integro'),
 ('DV-1004','1.3.9', now() - interval '38 minutes', false, 'suspeito'),
 ('DV-1005','1.4.2', now() - interval '1 minute',   true,  'integro'),
 ('DV-1006','1.4.2', now() - interval '3 minutes',  true,  'integro'),
 ('DV-1007','1.4.1', now() - interval '6 minutes',  true,  'integro'),
 ('DV-1008','1.4.0', now() - interval '214 minutes',false, 'integro'),
 ('DV-1009','1.3.9', now() - interval '95 minutes', true,  'violado')
on conflict (id) do nothing;

insert into public.viaturas (matricula, marca, modelo, ano, chassis, capacidade, transportadora_id, dispositivo_id) values
 ('LD-41-27-AC','Volvo','FH 460',2021,'YV2A4C0A8LB412701',30000,'TR-001','DV-1001'),
 ('LD-18-90-FD','Scania','R450',2020,'YS2R4X20005189002',20000,'TR-002','DV-1002'),
 ('BA-07-33-KL','Mercedes-Benz','Actros 2646',2019,'WDB9634031L073303',25000,'TR-003','DV-1003'),
 ('HU-22-14-MN','MAN','TGS 26.440',2018,'WMAN26ZZ5JY221404',15000,'TR-004','DV-1004'),
 ('LD-63-05-GH','DAF','XF 480',2022,'XLRTE47MS0E630505',30000,'TR-001','DV-1005'),
 ('BA-31-76-PQ','Iveco','Stralis 440',2019,'ZCFC440C605317606',28000,'TR-005','DV-1006'),
 ('LD-52-48-JB','Volvo','FM 440',2021,'YV2XT40C9MA524808',32000,'TR-002','DV-1007'),
 ('LD-09-61-RT','Scania','G410',2017,'YS2G4X20005096103',24000,'TR-006','DV-1008'),
 ('BA-12-44-UV','MAN','TGX 26.480',2020,'WMA26XZZ0LP124404',26000,'TR-007',null),
 ('HU-55-02-XY','Mercedes-Benz','Axor 2540',2016,'WDB9402031L550202',18000,'TR-008','DV-1009')
on conflict (matricula) do nothing;

insert into public.motoristas (id, nome, carta, categoria, transportadora_id, estado, operacoes) values
 ('MT-001','Manuel Tomás','CC-0012345','C+E','TR-001','autorizado',38),
 ('MT-002','Joaquim Neto','CC-0012871','C+E','TR-002','autorizado',41),
 ('MT-003','Domingos Paulo','CC-0013306','C+E','TR-003','autorizado',29),
 ('MT-004','António Kapinala','CC-0013952','C','TR-004','suspenso',12),
 ('MT-005','Fernando Dias','CC-0014418','C+E','TR-001','autorizado',34),
 ('MT-006','Pedro Samakuva','CC-0014780','C+E','TR-005','autorizado',22),
 ('MT-007','Adelino Cassoma','CC-0015129','C+E','TR-002','autorizado',27),
 ('MT-008','Isabel Chipenda','CC-0015563','C','TR-006','autorizado',18)
on conflict (id) do nothing;

insert into public.postos (codigo, nome, lat, lng, estado, fiscalizacoes_hoje, fiscal_de_servico) values
 ('PC-001','Posto de Catete',-9.1,13.7,'ativo',24,'Sara Mendes'),
 ('PC-002','Posto do Sumbe',-11.2,13.84,'ativo',17,'Paulo Lourenço'),
 ('PC-003','Posto da Catumbela',-12.43,13.55,'ativo',21,'Helena Baptista'),
 ('PC-004','Posto de Benguela',-12.58,13.41,'ativo',13,'Rui Cardoso'),
 ('PC-005','Posto da Caála',-12.85,15.56,'indisponivel',0,'—'),
 ('PC-006','Posto do Huambo',-12.78,15.74,'ativo',9,'Ana Quissanga')
on conflict (codigo) do nothing;

insert into public.fiscais (id, nome, funcional, instituicao, posto_codigo, turno, estado, fiscalizacoes) values
 ('FS-01','Sara Mendes','F-2031','IRDP','PC-001','Manhã · 06h–14h','ativo',412),
 ('FS-02','Paulo Lourenço','F-2044','IRDP','PC-002','Manhã · 06h–14h','ativo',338),
 ('FS-03','Helena Baptista','F-2058','ANTT','PC-003','Manhã · 06h–14h','ativo',377),
 ('FS-04','Rui Cardoso','F-2067','ANTT','PC-004','Tarde · 14h–22h','ativo',291),
 ('FS-05','Ana Quissanga','F-2073','IRDP','PC-006','Manhã · 06h–14h','ativo',254),
 ('FS-06','Mário Kiala','F-2081','ANTT','PC-005','Tarde · 14h–22h','suspenso',133),
 ('FS-07','Teresa Bento','F-2095','IRDP','PC-001','Noite · 22h–06h','ativo',188)
on conflict (id) do nothing;

insert into public.operacoes (id, matricula, transportadora_id, motorista_id, combustivel, litros, origem, destino, estado, risco, progresso, postos_validados, postos_total) values
 ('OP-2026-0412','LD-41-27-AC','TR-001','MT-001','Gasóleo',30000,'Terminal de Luanda','Depósito de Benguela','em_transito','baixo',46,1,3),
 ('OP-2026-0413','LD-18-90-FD','TR-002','MT-002','Gasolina',20000,'Terminal de Luanda','Depósito de Malanje','com_anomalia','elevado',62,1,2),
 ('OP-2026-0414','BA-07-33-KL','TR-003','MT-003','Gasóleo',25000,'Terminal do Lobito','Depósito do Huambo','em_fiscalizacao','moderado',71,2,3),
 ('OP-2026-0415','HU-22-14-MN','TR-004','MT-004','Petróleo iluminante',15000,'Terminal do Lobito','Depósito do Lubango','retida','critico',54,1,3),
 ('OP-2026-0416','LD-63-05-GH','TR-001','MT-005','Gasolina',30000,'Terminal de Luanda','Depósito do Sumbe','autorizada','baixo',4,0,2),
 ('OP-2026-0417','BA-31-76-PQ','TR-005','MT-006','Gasóleo',28000,'Terminal do Lobito','Depósito de Benguela','em_descarga','baixo',100,1,1),
 ('OP-2026-0418','LD-52-48-JB','TR-002','MT-007','Gasóleo',32000,'Terminal de Luanda','Depósito do Huambo','em_transito','moderado',28,1,4)
on conflict (id) do nothing;

insert into public.alertas (id, tipo, titulo, detalhe, matricula, operacao_id, risco, estado, criado_em) values
 ('AL-0931','viatura_nao_registada','Viatura não registada','Matrícula sem operação nem equipamento associado.','LD-77-12-ZZ',null,'critico','nova', now() - interval '9 minutes'),
 ('AL-0930','perda_comunicacao','Perda de comunicação','Equipamento sem transmitir há 38 minutos.','HU-22-14-MN','OP-2026-0415','elevado','em_analise', now() - interval '38 minutes'),
 ('AL-0929','abertura_nao_autorizada','Abertura não prevista','Compartimento 2 aberto durante o trânsito.','LD-18-90-FD','OP-2026-0413','elevado','em_analise', now() - interval '52 minutes'),
 ('AL-0928','desvio_percurso','Desvio de percurso','Afastamento de 3,2 km do corredor autorizado.','LD-18-90-FD','OP-2026-0413','moderado','encaminhada', now() - interval '64 minutes'),
 ('AL-0927','posto_sem_validacao','Posto ultrapassado sem validação','Passagem não validada no posto de Catumbela.','BA-07-33-KL','OP-2026-0414','moderado','nova', now() - interval '118 minutes'),
 ('AL-0926','alteracao_peso','Alteração de peso','Variação incompatível com o padrão esperado.','LD-52-48-JB','OP-2026-0418','moderado','em_analise', now() - interval '171 minutes')
on conflict (id) do nothing;

insert into public.fiscalizacoes (id, operacao_id, matricula, posto_codigo, fiscal_id, resultado, observacoes, fisica, auditoria_hash, criado_em) values
 ('RF-100231','OP-2026-0412','LD-41-27-AC','PC-001','FS-01','aprovada','Sem observações. Selos e documentação conformes.',false,'AUD-8f21c0','2026-11-04 07:52:00+01'),
 ('RF-100232','OP-2026-0413','LD-18-90-FD','PC-001','FS-07','aprovada_obs','Selo do compartimento 2 com marcas de desgaste. Registado para acompanhamento.',true,'AUD-3be9a7','2026-11-04 07:31:00+01'),
 ('RF-100233','OP-2026-0414','BA-07-33-KL','PC-003','FS-03','aprovada','Conforme.',false,'AUD-d70412','2026-11-04 08:14:00+01'),
 ('RF-100234','OP-2026-0415','HU-22-14-MN','PC-004','FS-04','retida','Equipamento sem comunicação. Viatura retida para inspecção física.',true,'AUD-61ac5e','2026-11-04 06:58:00+01'),
 ('RF-100235','OP-2026-0418','LD-52-48-JB','PC-001','FS-01','aprovada','Conforme.',false,'AUD-c4472d','2026-11-04 08:03:00+01'),
 ('RF-100236','OP-2026-0417','BA-31-76-PQ','PC-003','FS-03','aprovada','Conforme.',false,'AUD-92e0b8','2026-11-04 06:40:00+01'),
 ('RF-100237','OP-2026-0414','BA-07-33-KL','PC-002','FS-02','encaminhada','Passagem anterior sem validação identificada. Ocorrência encaminhada à autoridade.',true,'AUD-57d3f1','2026-11-03 16:47:00+01')
on conflict (id) do nothing;

insert into public.auditoria (ator, acao, detalhe)
select 'Sistema', 'Dados iniciais importados', 'Migracao 004: cadastros, operacoes, alertas e fiscalizacoes'
where not exists (select 1 from public.auditoria where acao = 'Dados iniciais importados');