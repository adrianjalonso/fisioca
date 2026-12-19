-- Migração (NÃO executada automaticamente): controle de acesso por assinatura.
-- Rode manualmente no SQL Editor do Supabase.

-- Controle de assinatura: 1:1 com users. O webhook do Stripe é a única
-- fonte de status; este script apenas cria a estrutura e o teste inicial.
create table if not exists public.assinaturas (
  user_id bigint primary key
    references public.users (user_id) on delete cascade,
  status text not null default 'trial'
    check (status in ('trial', 'ativa', 'inadimplente', 'cancelada')),
  trial_ends_at timestamptz not null default (now() + interval '15 days'),
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  isento_pagamento boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists assinaturas_stripe_customer_id_key
  on public.assinaturas (stripe_customer_id);

create unique index if not exists assinaturas_stripe_subscription_id_key
  on public.assinaturas (stripe_subscription_id);

-- Idempotência do webhook: event_id recebido do Stripe.
create table if not exists public.stripe_webhook_eventos (
  evento_id text primary key,
  tipo text,
  processado_em timestamptz not null default now()
);

-- RLS ativo, sem policies (padrão do projeto; o backend usa service_role).
alter table public.assinaturas enable row level security;
alter table public.stripe_webhook_eventos enable row level security;

comment on table public.assinaturas is
  'Status de acesso por assinatura (1:1 com users).';

comment on column public.assinaturas.isento_pagamento is
  'Isenção manual via SQL: libera escrita sem assinatura. Webhook nunca altera.';

-- Backfill: quem já cadastrou ganha 15 dias a partir desta migração.
insert into public.assinaturas (user_id, trial_ends_at)
select user_id, now() + interval '15 days'
from public.users
on conflict (user_id) do nothing;

-- Controle manual (substitua os e-mails e rode à parte, quando quiser):
--
-- Isentar um e-mail específico (ex.: esposa):
-- update public.assinaturas set isento_pagamento = true, updated_at = now()
--  where user_id = (select user_id from public.users
--                   where user_email = 'esposa@exemplo.com');
--
-- Forçar cobrança na conta de testes (teste vence agora; a escrita bloqueia):
-- update public.assinaturas set trial_ends_at = now(), updated_at = now()
--  where user_id = (select user_id from public.users
--                   where user_email = 'teste@exemplo.com');
--
-- Depois, liberar a conta de testes sem cobrar:
-- update public.assinaturas set isento_pagamento = true, updated_at = now()
--  where user_id = (select user_id from public.users
--                   where user_email = 'teste@exemplo.com');
