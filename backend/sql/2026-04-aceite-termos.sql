-- Migração (NÃO executada automaticamente): registrar aceite dos termos no cadastro.
-- Rode manualmente no SQL Editor do Supabase.

alter table public.users
  add column if not exists termos_versao text;

alter table public.users
  add column if not exists termos_aceitos_em timestamptz;

comment on column public.users.termos_versao is
  'Versão dos termos de uso aceita no cadastro (ex.: "1.0").';

comment on column public.users.termos_aceitos_em is
  'Data/hora (servidor) em que o usuário aceitou os termos no cadastro.';

-- Observação: colunas ficam anuláveis para não quebrar usuários já existentes.
-- A obrigatoriedade do aceite passa a ser garantida pelo backend nos novos cadastros.
