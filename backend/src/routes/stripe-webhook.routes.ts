import { Router } from "express";
import { construirEventoWebhook } from "../services/stripe.services.js";
import { processarEventoStripe } from "../services/stripe-webhook.services.js";

const router = Router();

// O body precisa ser cru (Buffer) para a verificação da assinatura do Stripe.
// O server.ts registra express.raw() só neste caminho, antes do express.json().
router.post("/", async (req, res) => {
  const assinatura = req.headers["stripe-signature"];
  if (typeof assinatura !== "string") {
    return res.status(400).json({ error: "Assinatura do webhook ausente" });
  }

  try {
    const event = construirEventoWebhook(req.body as Buffer, assinatura);
    await processarEventoStripe(event);
    return res.json({ received: true });
  } catch (e: any) {
    const mensagem = e?.message ?? "Erro no webhook";
    const invalido =
      typeof e?.type === "string" && e.type.includes("SignatureVerification");
    return res.status(invalido ? 400 : 500).json({ error: mensagem });
  }
});

export default router;
