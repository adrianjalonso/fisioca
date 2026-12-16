import { createSupabaseAuthClient } from "../database/supabase.js";
import { supabase } from "../database/supabase.js";
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"

export async function registerService(
  nome: string,
  email: string,
  password: string,
  titulo: string,
  crefito: string
) {
  if (!nome || !email || !password) {
    throw new Error("Todos os campos são obrigatorios")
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

  const passwordHash = await bcrypt.hash(password, 10)

  // 1. Criar o usuário no Supabase Auth (a senha precisa vir em texto puro aqui)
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
      senha: passwordHash,
      titulo: titulo,
      crefito: crefito,
      auth_id: authId,
    })
    .select()
    .single()

  if (insertError) {
    // rollback: não deixa um usuário órfão no Auth
    await supabase.auth.admin.deleteUser(authId)
    throw new Error(insertError.message)
  }

  // não devolve o hash da senha
  const { senha, ...userSeguro } = newUser
  return userSeguro
}

export async function buscarPerfilService(userId: number) {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    throw new Error("Usuário não encontrado")
  }

  const { senha, ...userSeguro } = data
  return userSeguro
}

export async function atualizarPerfilService(
  userId: number,
  dados: { nome: string; titulo: string; email: string; crefito: string }
) {
  const nome = String(dados.nome ?? "").trim()
  const email = String(dados.email ?? "").trim()
  const titulo = String(dados.titulo ?? "").trim()
  const crefito = String(dados.crefito ?? "").trim()

  if (!nome || !email) {
    throw new Error("Nome e e-mail são obrigatórios")
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("E-mail inválido")
  }

  const { data: existente, error: erroBusca } = await supabase
    .from("users")
    .select("user_id")
    .eq("user_email", email)
    .neq("user_id", userId)
    .maybeSingle()

  if (erroBusca) {
    throw new Error(erroBusca.message)
  }

  if (existente) {
    throw new Error("Este e-mail já está em uso")
  }

  const { data, error } = await supabase
    .from("users")
    .update({
      user_nome: nome,
      user_email: email,
      titulo: titulo,
      crefito: crefito,
    })
    .eq("user_id", userId)
    .select()
    .single()

  if (error) {
    throw new Error(error.message)
  }

  const { senha, ...userSeguro } = data
  return userSeguro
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