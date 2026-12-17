-- Passo 2 (rodar SOMENTE DEPOIS de testar em produção o código sem users.senha).
-- NÃO executado automaticamente. Rode manualmente no SQL Editor do Supabase.
--
-- Motivo: a coluna public.users.senha era um espelho redundante do hash da
-- senha; a autenticação é feita exclusivamente pelo Supabase Auth. Depois que
-- cadastro/login/redefinição/troca de senha forem confirmados em produção,
-- remova a coluna.

alter table public.users
  drop column if exists senha;
