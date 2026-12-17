import type { NextFunction, Request, Response } from "express";
import { supabase } from "../database/supabase.js";

type RateLimitOptions = {
  chave: string;
  limite: number;
  janelaSegundos: number;
  mensagem: string;
};

function ipDoCliente(req: Request) {
  const forwarded = req.headers["x-forwarded-for"];
  const valor = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ip = (valor?.split(",")[0] ?? req.ip ?? "desconhecido").trim();
  return ip || "desconhecido";
}

export function limitarTentativas({
  chave,
  limite,
  janelaSegundos,
  mensagem,
}: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const identificador = `${chave}:${ipDoCliente(req)}`;

    try {
      const { data, error } = await supabase.rpc(
        "registrar_tentativa_rate_limit",
        {
          p_chave: identificador,
          p_limite: limite,
          p_janela_segundos: janelaSegundos,
        }
      );

      if (error) {
        console.error("Erro no rate limit:", error.message);
        return next();
      }

      const resultado = Array.isArray(data) ? data[0] : data;
      if (!resultado) {
        return next();
      }

      if (!resultado.permitido) {
        const retryAfter = Math.max(1, Number(resultado.retry_after_segundos) || 1);
        res.setHeader("Retry-After", String(retryAfter));
        return res.status(429).json({ error: mensagem });
      }

      return next();
    } catch (e) {
      console.error("Falha no rate limit:", e);
      return next();
    }
  };
}
