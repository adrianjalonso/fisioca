import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProfile, type Perfil } from "../services/auth.service";

export const EVENTO_ASSINATURA_402 = "fisioca:assinatura-402";
export const EVENTO_ASSINATURA_ATUALIZADA = "fisioca:assinatura-atualizada";

export type AcessoAssinatura = "ok" | "leitura";

export function acessoDaAssinatura(perfil: Perfil): AcessoAssinatura {
  if (perfil.isento_pagamento) return "ok";
  if (perfil.status_assinatura === "ativa") return "ok";
  if (perfil.status_assinatura === "trial") {
    return (perfil.dias_restantes_teste ?? 0) > 0 ? "ok" : "leitura";
  }
  return "leitura";
}

export default function AvisoAssinatura() {
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  const carregar = useCallback(async () => {
    try {
      const dados = await getProfile();
      setPerfil(dados);
      window.dispatchEvent(
        new CustomEvent(EVENTO_ASSINATURA_ATUALIZADA, { detail: dados })
      );
    } catch {
      // Se falhar (ex.: sessão expirada), o fluxo normal de auth cuida.
    }
  }, []);

  useEffect(() => {
    carregar();
    const aoFocar = () => carregar();
    const aoBloquear = () => carregar();
    window.addEventListener("focus", aoFocar);
    window.addEventListener(EVENTO_ASSINATURA_402, aoBloquear);
    return () => {
      window.removeEventListener("focus", aoFocar);
      window.removeEventListener(EVENTO_ASSINATURA_402, aoBloquear);
    };
  }, [carregar]);

  if (!perfil) return null;
  if (perfil.isento_pagamento) return null;

  const acesso = acessoDaAssinatura(perfil);

  if (acesso === "ok" && perfil.status_assinatura === "ativa") {
    return (
      <div className="border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-sm text-emerald-900">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">verified</span>
            Assinatura ativa.
          </span>
          <Link
            to="/assinatura"
            className="font-semibold text-primary-dark underline decoration-primary/40 underline-offset-2 hover:text-primary"
          >
            Gerenciar assinatura
          </Link>
        </div>
      </div>
    );
  }

  if (acesso === "ok" && perfil.status_assinatura === "trial") {
    const dias = perfil.dias_restantes_teste ?? 0;
    return (
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">schedule</span>
            <span>
              <strong>{dias}</strong>{" "}
              {dias === 1 ? "dia restante" : "dias restantes"} de teste grátis.
            </span>
          </span>
          <Link
            to="/assinatura"
            className="inline-flex items-center rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark"
          >
            Assinar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-900">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">lock</span>
          <span>
            Sua conta está em <strong>modo somente leitura</strong>: você pode
            ver e exportar seus dados, mas não pode criar ou editar. Assine para
            continuar.
          </span>
        </span>
        <Link
          to="/assinatura"
          className="inline-flex items-center rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark"
        >
          Assinar
        </Link>
      </div>
    </div>
  );
}
