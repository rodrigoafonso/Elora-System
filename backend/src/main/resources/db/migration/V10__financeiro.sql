-- =====================================================================
-- Financeiro: telefone para cobrança e aviso, repasse ao proprietário, despesas da empresa.
-- Recebimento e repasse são imutáveis (correção por estorno, como o livro de participações).
-- =====================================================================

alter table app.pessoa add column if not exists telefone text check (telefone is null or telefone ~ '^\+?[0-9]{10,13}$');

-- Um recebimento por cobrança (pagamento parcial entra como valor menor, sem segundo registro).
create unique index if not exists um_recebimento_por_cobranca on app.recebimento (cobranca_id);

create table app.repasse (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    text not null default 'elora',
  cobranca_id  uuid not null unique references app.cobranca(id),
  pago_em      date not null,
  valor        numeric(12,2) not null check (valor >= 0),
  criado_em    timestamptz not null default now()
);
create index on app.repasse (tenant_id);

-- Repasse só existe depois do recebimento (participação e repasse nascem do mesmo recebimento).
create or replace function app.tg_repasse_exige_recebimento() returns trigger
language plpgsql as $$
begin
  if not exists (select 1 from app.recebimento where cobranca_id = new.cobranca_id) then
    raise exception 'Repasse só depois do recebimento.';
  end if;
  return new;
end $$;
create trigger repasse_exige_recebimento before insert on app.repasse
  for each row execute function app.tg_repasse_exige_recebimento();
create trigger repasse_imutavel before update or delete on app.repasse
  for each row execute function app.tg_sem_alteracao();
create trigger auditar after insert on app.repasse
  for each row execute function app.tg_auditar();
create trigger auditar after insert on app.recebimento
  for each row execute function app.tg_auditar();

create table app.despesa (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    text not null default 'elora',
  descricao    text not null check (length(trim(descricao)) > 0),
  categoria    text not null check (categoria in ('sede','sistemas','contabilidade','marketing','pessoal','impostos','outros')),
  valor        numeric(12,2) not null check (valor > 0),
  vencimento   date not null,
  recorrente   boolean not null default true,
  criado_em    timestamptz not null default now()
);
create index on app.despesa (tenant_id);

create table app.despesa_pagamento (
  despesa_id   uuid not null references app.despesa(id),
  tenant_id    text not null default 'elora',
  mes          char(7) not null check (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  pago_em      date not null,
  primary key (despesa_id, mes)
);

create trigger auditar after insert or update or delete on app.despesa
  for each row execute function app.tg_auditar();
