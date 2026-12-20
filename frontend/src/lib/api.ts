import { lerRefreshToken, logout, salvarSessao } from "./auth"

export const API_URL = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000"
).replace(/\/+$/, "")

let refreshEmAndamento: Promise<string> | null = null

function ehRotaDeAutenticacao(caminho: string) {
  return (
    caminho.startsWith("/auth/login") ||
    caminho.startsWith("/auth/register") ||
    caminho.startsWith("/auth/refresh") ||
    caminho.startsWith("/auth/forgot-password") ||
    caminho.startsWith("/auth/reset-password")
  )
}

async function renovarSessao() {
  const refreshToken = lerRefreshToken()
  if (!refreshToken) {
    throw new Error("Sessão expirada")
  }

  const resp = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  })

  const corpo = await resp.json().catch(() => null)
  if (!resp.ok || !corpo?.token || !corpo?.refreshToken) {
    throw new Error(corpo?.error ?? "Sessão expirada")
  }

  salvarSessao({ token: corpo.token, refreshToken: corpo.refreshToken })
  return corpo.token as string
}

function obterNovoAccessToken() {
  if (!refreshEmAndamento) {
    refreshEmAndamento = renovarSessao().finally(() => {
      refreshEmAndamento = null
    })
  }
  return refreshEmAndamento
}

// Mantém status e corpo da resposta para quem precisa tratar 409 (conflito de horário).
export class ApiError extends Error {
  readonly status: number
  readonly corpo: unknown

  constructor(status: number, corpo: unknown) {
    const mensagem = (corpo as { error?: unknown } | null)?.error
    super(typeof mensagem === "string" ? mensagem : "Erro na requisição")
    this.name = "ApiError"
    this.status = status
    this.corpo = corpo
  }
}

async function requisitar(caminho: string, opcoes: RequestInit, token: string | null) {
  return fetch(`${API_URL}${caminho}`, {
    ...opcoes,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opcoes.headers,
    },
  })
}

export async function api<T = unknown>(
  caminho: string,
  opcoes: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem("token")
  let resp = await requisitar(caminho, opcoes, token)
  let corpo = await resp.json().catch(() => null)

  if (resp.status === 401 && !ehRotaDeAutenticacao(caminho)) {
    try {
      const novoToken = await obterNovoAccessToken()
      resp = await requisitar(caminho, opcoes, novoToken)
      corpo = await resp.json().catch(() => null)
    } catch {
      logout()
      throw new Error("Sessão expirada")
    }

    if (resp.status === 401) {
      logout()
      throw new Error("Sessão expirada")
    }
  } else if (resp.status === 401) {
    logout()
  }

  if (!resp.ok) {
    if (resp.status === 402) {
      window.dispatchEvent(new CustomEvent("fisioca:assinatura-402"))
    }
    throw new ApiError(resp.status, corpo)
  }
  return corpo as T
}

// Data/hora local sem fuso, no mesmo formato gravado em agendamentos.data_hora
export function agoraLocal() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}