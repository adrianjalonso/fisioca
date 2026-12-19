import { Request, Response, NextFunction } from "express";
import { supabase } from "../database/supabase.js";

const METODOS_ESCRITA = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Bloqueia escrita de agendamentos, pacientes e evoluções quando o usuário
// não está em teste válido nem com assinatura ativa. Leituras e exportações
// continuam liberadas; nenhum dado é apagado ou oculto.
export async function exigirAssinaturaParaEscrita(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!METODOS_ESCRITA.has(req.method)) {
    return next();
  }

  const userId = (req as any).userId;
  if (!userId) {
    return res.status(401).json({ error: "Não autenticado" });
  }

  try {
    const { data, error } = await supabase
      .from("assinaturas")
      .select("status, trial_ends_at, isento_pagamento")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    // Isenção é controle manual (SQL); o webhook nunca mexe nela.
    if (data?.isento_pagamento) {
      return next();
    }

    // Status é definido pelo webhook do Stripe.
    if (data?.status === "ativa") {
      return next();
    }

    // O teste grátis começa no cadastro, sem Stripe; só o tempo o encerra.
    if (
      data?.status === "trial" &&
      data.trial_ends_at &&
      new Date(data.trial_ends_at).getTime() > Date.now()
    ) {
      return next();
    }

    return res.status(402).json({
      error:
        "Sua conta está em modo somente leitura. Assine para continuar criando e editando dados.",
      codigo: "ASSINATURA_REQUERIDA",
      modo: "somente-leitura",
    });
  } catch {
    return res
      .status(500)
      .json({ error: "Não foi possível verificar a assinatura" });
  }
}
