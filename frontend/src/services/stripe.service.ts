import { api } from "../lib/api";

export function criarCheckout() {
  return api<{ url: string }>("/assinatura/checkout", { method: "POST" });
}

export function abrirPortalAssinatura() {
  return api<{ url: string }>("/assinatura/portal", { method: "POST" });
}
