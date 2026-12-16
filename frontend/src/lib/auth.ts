const CHAVES_SESSAO = [
  "token",
  "refreshToken",
  "titulo",
  "nome",
  "email",
  "IdUser",
];

export type TokensSessao = {
  token: string;
  refreshToken: string;
};

export function limparSessao() {
  CHAVES_SESSAO.forEach((chave) => localStorage.removeItem(chave));
}

export function salvarSessao(tokens: TokensSessao) {
  localStorage.setItem("token", tokens.token);
  localStorage.setItem("refreshToken", tokens.refreshToken);
}

export function lerRefreshToken() {
  return localStorage.getItem("refreshToken");
}

export function logout() {
  limparSessao();
  window.location.href = "/login";
}
