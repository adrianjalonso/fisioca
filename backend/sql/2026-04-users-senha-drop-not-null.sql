-- Passo 1 (rodar ANTES do deploy do código que para de gravar users.senha).
-- NÃO executado automaticamente. Rode manualmente no SQL Editor do Supabase.
--
-- Motivo: o Supabase Auth é a única fonte de verdade da senha. O código novo
-- não grava mais a coluna public.users.senha, então ela não pode continuar
-- obrigatória (NOT NULL). Este passo apenas remove a obrigatoriedade; mantém a
-- coluna e os dados existentes para rollback seguro.

alter table public.users
  alter column senha drop not null;

-- Observação: se a coluna já for anulável, este comando é inofensivo.
