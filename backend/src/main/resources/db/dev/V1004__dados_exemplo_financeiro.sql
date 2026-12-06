-- Dados FICTÍCIOS do Financeiro (perfil dev): telefones, cobranças do mês passado e despesas da empresa.
update app.pessoa set telefone = '12992220001' where id = '00000000-0000-0000-0000-0000000000f1';
update app.pessoa set telefone = '12994440002' where id = '00000000-0000-0000-0000-0000000000f2';
update app.pessoa set telefone = '12991110001' where id = '00000000-0000-0000-0000-0000000000f3';
update app.pessoa set telefone = '12993330002' where id = '00000000-0000-0000-0000-0000000000f4';

-- Mês passado: o apartamento foi pago e repassado; o galpão ficou em aberto (aparece como atraso).
insert into app.cobranca (id, contrato_id, competencia, vencimento)
select '00000000-0000-0000-0000-00000000cb01'::uuid, '00000000-0000-0000-0000-0000000000d1'::uuid,
       date_trunc('month', current_date - interval '1 month')::date, (date_trunc('month', current_date - interval '1 month') + interval '4 days')::date
union all
select '00000000-0000-0000-0000-00000000cb02'::uuid, '00000000-0000-0000-0000-0000000000d2'::uuid,
       date_trunc('month', current_date - interval '1 month')::date, (date_trunc('month', current_date - interval '1 month') + interval '9 days')::date;

insert into app.cobranca_item (cobranca_id, tipo, descricao, valor) values
  ('00000000-0000-0000-0000-00000000cb01', 'aluguel', 'Aluguel', 2400),
  ('00000000-0000-0000-0000-00000000cb01', 'condominio_ordinario', 'Condomínio', 480),
  ('00000000-0000-0000-0000-00000000cb02', 'aluguel', 'Aluguel', 18500);

insert into app.recebimento (cobranca_id, recebido_em, aluguel_recebido, total_recebido)
select '00000000-0000-0000-0000-00000000cb01'::uuid, (date_trunc('month', current_date - interval '1 month') + interval '3 days')::date, 2400, 2880;
insert into app.repasse (cobranca_id, pago_em, valor)
select '00000000-0000-0000-0000-00000000cb01'::uuid, (date_trunc('month', current_date - interval '1 month') + interval '9 days')::date, 2688;

insert into app.despesa (id, descricao, categoria, valor, vencimento, recorrente) values
  ('00000000-0000-0000-0000-00000000de01', 'Aluguel da sede', 'sede', 3200, (date_trunc('month', current_date - interval '3 months') + interval '9 days')::date, true),
  ('00000000-0000-0000-0000-00000000de02', 'Contabilidade', 'contabilidade', 890, (date_trunc('month', current_date - interval '3 months') + interval '14 days')::date, true);
