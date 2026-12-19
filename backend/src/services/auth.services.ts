import { createSupabaseAuthClient } from "../database/supabase.js";
import { supabase } from "../database/supabase.js";
import { SENHA_MIN_LENGTH } from "./passwordReset.services.js"

export async function registerService(
  nome: string,
  email: string,
  password: string,
  titulo: string,
  crefito: string,
  termosVersao: string
) {
  if (!nome || !email || !password) {
    throw new Error("Todos os campos são obrigatorios")
  }

  if (String(password).length < SENHA_MIN_LENGTH) {
    throw new Error(`A senha deve ter pelo menos ${SENHA_MIN_LENGTH} caracteres`)
  }

  const versaoTermos = String(termosVersao ?? "").trim()
  if (!versaoTermos) {
    throw new Error("É necessário aceitar os termos de uso")
  }

  const emailNormalizado = email.trim().toLowerCase()

  const { data, error } = await supabase
    .from("users")
    .select()
    .eq("user_email", emailNormalizado)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (data) {
    throw new Error("Usuário ja cadastrado!")
  }

  // 1. Criar o usuário no Supabase Auth (a senha é gerenciada pelo Auth)
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: emailNormalizado,
    password,
    email_confirm: true,
    user_metadata: { nome, titulo, crefito },
  })

  if (authError || !authData.user) {
    if (authError?.message?.toLowerCase().includes("already")) {
      throw new Error("Usuário ja cadastrado!")
    }
    throw new Error(authError?.message ?? "Não foi possível criar o usuário no Auth")
  }

  const authId = authData.user.id

  // 2. Inserir o perfil ligado ao UUID do Auth
  const { data: newUser, error: insertError } = await supabase
    .from("users")
    .insert({
      user_nome: nome,
      user_email: emailNormalizado,
      titulo: titulo,
      crefito: crefito,
      auth_id: authId,
      termos_versao: versaoTermos,
      termos_aceitos_em: new Date().toISOString(),
    })
    .select("user_id, user_nome, user_email, titulo, crefito, auth_id, termos_versao, termos_aceitos_em")
    .single()

  if (insertError) {
    // rollback: não deixa um usuário órfão no Auth
    await supabase.auth.admin.deleteUser(authId)
    throw new Error(insertError.message)
  }

  // 3. Teste grátis de 15 dias, sem passar pelo Stripe.
  // O default de assinaturas.trial_ends_at já é now() + 15 dias.
  const { error: assinaturaError } = await supabase
    .from("assinaturas")
    .insert({ user_id: newUser.user_id })

  if (assinaturaError) {
    // rollback: sem assinatura o perfil não serve; remove perfil e Auth
    await supabase.from("users").delete().eq("user_id", newUser.user_id)
    await supabase.auth.admin.deleteUser(authId)
    throw new Error(assinaturaError.message)
  }

  return newUser
}

export async function buscarPerfilService(userId: number) {
  const { data, error } = await supabase
    .from("users")
    .select("user_id, user_nome, user_email, titulo, crefito")
    .eq("user_id", userId)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error("Usuário não encontrado")
  }

  const { data: assinatura, error: erroAssinatura } = await supabase
    .from("assinaturas")
    .select("status, trial_ends_at, current_period_end, isento_pagamento")
    .eq("user_id", userId)
    .maybeSingle()

  if (erroAssinatura) {
    throw new Error(erroAssinatura.message)
  }

  const umDiaEmMs = 24 * 60 * 60 * 1000
  const diasRestantesTeste =
    assinatura?.status === "trial" && assinatura.trial_ends_at
      ? Math.max(
          0,
          Math.ceil(
            (new Date(assinatura.trial_ends_at).getTime() - Date.now()) /
              umDiaEmMs
          )
        )
      : 0

  return {
    ...data,
    status_assinatura: assinatura?.status ?? "trial",
    trial_ends_at: assinatura?.trial_ends_at ?? null,
    dias_restantes_teste: diasRestantesTeste,
    current_period_end: assinatura?.current_period_end ?? null,
    isento_pagamento: assinatura?.isento_pagamento ?? false,
  }
}

export async function atualizarPerfilService(
  userId: number,
  authId: string,
  dados: { nome: string; titulo: string; email: string; crefito: string }
) {
  const nome = String(dados.nome ?? "").trim()
  const emailNormalizado = String(dados.email ?? "").trim().toLowerCase()
  const titulo = String(dados.titulo ?? "").trim()
  const crefito = String(dados.crefito ?? "").trim()

  if (!nome || !emailNormalizado) {
    throw new Error("Nome e e-mail são obrigatórios")
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)) {
    throw new Error("E-mail inválido")
  }

  if (!authId) {
    throw new Error("Usuário não autenticado")
  }

  const { data: usuarioAtual, error: erroUsuarioAtual } = await supabase
    .from("users")
    .select("user_id, user_email, auth_id")
    .eq("user_id", userId)
    .maybeSingle()

  if (erroUsuarioAtual) {
    throw new Error(erroUsuarioAtual.message)
  }

  if (!usuarioAtual || usuarioAtual.auth_id !== authId) {
    throw new Error("Usuário não encontrado")
  }

  const { data: existente, error: erroBusca } = await supabase
    .from("users")
    .select("user_id")
    .eq("user_email", emailNormalizado)
    .neq("user_id", userId)
    .maybeSingle()

  if (erroBusca) {
    throw new Error(erroBusca.message)
  }

  if (existente) {
    throw new Error("Este e-mail já está em uso")
  }

  const emailAtualNormalizado = String(usuarioAtual.user_email ?? "")
    .trim()
    .toLowerCase()
  const emailMudou = emailNormalizado !== emailAtualNormalizado

  if (emailMudou) {
    const { data: authUser, error: authUserError } =
      await supabase.auth.admin.getUserById(authId)

    if (authUserError || !authUser.user) {
      throw new Error("Usuário do Auth não encontrado")
    }

    const emailAnteriorAuth = authUser.user.email ?? usuarioAtual.user_email

    const { error: authUpdateError } =
      await supabase.auth.admin.updateUserById(authId, {
        email: emailNormalizado,
        email_confirm: true,
      })

    if (authUpdateError) {
      if (authUpdateError.message?.toLowerCase().includes("already")) {
        throw new Error("Este e-mail já está em uso")
      }
      throw new Error(authUpdateError.message)
    }

    const { data, error } = await supabase
      .from("users")
      .update({
        user_nome: nome,
        user_email: emailNormalizado,
        titulo: titulo,
        crefito: crefito,
      })
      .eq("user_id", userId)
      .select("user_id, user_nome, user_email, titulo, crefito")
      .single()

    if (error) {
      // rollback: restaura o e-mail anterior no Auth para não divergir
      await supabase.auth.admin.updateUserById(authId, {
        email: emailAnteriorAuth,
        email_confirm: true,
      })
      throw new Error(error.message)
    }

    return data
  }

  const { data, error } = await supabase
    .from("users")
    .update({
      user_nome: nome,
      user_email: emailNormalizado,
      titulo: titulo,
      crefito: crefito,
    })
    .eq("user_id", userId)
    .select("user_id, user_nome, user_email, titulo, crefito")
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data
}

export async function loginService(
  email: string,
  password: string
) {
  if (!email || !password) {
    throw new Error("E-mail e senha são obrigatórios");
  }

  const authClient = createSupabaseAuthClient();

  // 1. Autenticar pelo Supabase Auth
  const { data: authData, error: authError } =
    await authClient.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

  if (authError || !authData.user || !authData.session) {
    throw new Error("E-mail ou senha inválidos");
  }

  // 2. Buscar o perfil correspondente
  const { data: user, error: profileError } = await supabase
    .from("users")
    .select(
      "user_id, user_nome, user_email, titulo, crefito, auth_id"
    )
    .eq("auth_id", authData.user.id)
    .maybeSingle();

  if (profileError || !user) {
    throw new Error("Perfil do usuário não encontrado");
  }

  // 3. Devolver o token oficial e os dados do perfil
  const { auth_id, ...userSeguro } = user;

  return {
    token: authData.session.access_token,
    refreshToken: authData.session.refresh_token,
    expiresAt: authData.session.expires_at,
    user: userSeguro,
  };
}

export async function refreshSessionService(refreshToken: string) {
  if (!refreshToken) {
    throw new Error("Sessão expirada");
  }

  const authClient = createSupabaseAuthClient();
  const { data, error } = await authClient.auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (error || !data.session) {
    throw new Error("Sessão expirada");
  }

  return {
    token: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresAt: data.session.expires_at,
  };
}