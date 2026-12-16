-- Diagnóstico (SOMENTE LEITURA): contas com e-mail divergente entre Auth e perfil.
-- NÃO executa nenhuma alteração. Rode manualmente no SQL Editor do Supabase.
--
-- Contexto: o login autentica no Supabase Auth (auth.users.email), enquanto a
-- aplicação exibe/atualizava o e-mail no perfil (public.users.user_email). Se a
-- troca de e-mail atualizou só o perfil, os dois ficam diferentes e o login
-- passa a aceitar apenas o e-mail do Auth.

-- 1) Perfis cujo e-mail difere do e-mail do Auth (caso principal do bug)
select
  u.user_id,
  u.auth_id,
  u.user_email as email_perfil,
  a.email      as email_auth
from public.users u
join auth.users a on a.id = u.auth_id
where lower(trim(u.user_email)) is distinct from lower(trim(a.email))
order by u.user_id;

-- 2) Perfis sem vínculo com Auth ou cujo auth_id não existe no Auth
--    (também merecem revisão manual)
select
  u.user_id,
  u.auth_id,
  u.user_email as email_perfil
from public.users u
left join auth.users a on a.id = u.auth_id
where u.auth_id is null
   or a.id is null
order by u.user_id;
