-- Rate limit para rotas sensíveis (login / recuperação de senha).
-- NÃO executado automaticamente. Rode manualmente no SQL Editor do Supabase.
--
-- Estratégia: contador por chave (ex.: "login:<ip>") em janela fixa.
-- A função é atômica (upsert + UPDATE ... WHERE window_start = janela_atual)
-- para funcionar com múltiplas instâncias serverless.

create table if not exists public.rate_limits (
  chave text primary key,
  tentativas integer not null default 0,
  janela_inicio timestamptz not null,
  atualizado_em timestamptz not null default now()
);

comment on table public.rate_limits is
  'Contadores de rate limit por chave/janela (uso interno do backend).';

create or replace function public.registrar_tentativa_rate_limit(
  p_chave text,
  p_limite integer,
  p_janela_segundos integer
)
returns table (
  permitido boolean,
  tentativas integer,
  retry_after_segundos integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agora timestamptz := now();
  v_janela_inicio timestamptz;
  v_tentativas integer;
  v_retry integer;
begin
  if p_limite < 1 or p_janela_segundos < 1 then
    permitido := true;
    tentativas := 0;
    retry_after_segundos := 0;
    return next;
    return;
  end if;

  v_janela_inicio := to_timestamp(
    floor(extract(epoch from v_agora) / p_janela_segundos) * p_janela_segundos
  );

  insert into public.rate_limits as rl (chave, tentativas, janela_inicio, atualizado_em)
  values (p_chave, 1, v_janela_inicio, v_agora)
  on conflict (chave) do update
    set tentativas = case
          when rl.janela_inicio = v_janela_inicio then rl.tentativas + 1
          else 1
        end,
        janela_inicio = v_janela_inicio,
        atualizado_em = v_agora
  returning rl.tentativas, rl.janela_inicio
  into v_tentativas, v_janela_inicio;

  v_retry := greatest(
    0,
    ceil(
      extract(
        epoch from ((v_janela_inicio + make_interval(secs => p_janela_segundos)) - v_agora)
      )
    )::integer
  );

  permitido := v_tentativas <= p_limite;
  tentativas := v_tentativas;
  retry_after_segundos := v_retry;
  return next;
end;
$$;

-- Permite que a chave service_role (backend) execute a função.
grant execute on function public.registrar_tentativa_rate_limit(text, integer, integer)
  to service_role;

-- (Opcional) limpeza manual de registros antigos:
-- delete from public.rate_limits where atualizado_em < now() - interval '1 day';
