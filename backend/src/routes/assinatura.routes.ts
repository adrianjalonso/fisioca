import { Router } from "express";
import { autenticar } from "../middlewares/auth.middleware.js";
import {
  criarSessaoCheckout,
  criarSessaoPortal,
} from "../services/stripe.services.js";

const router = Router();
router.use(autenticar);

// Cria (ou reaproveita) o Customer e abre o Checkout de assinatura.
router.post("/checkout", async (req, res) => {
  try {
    const userId = (req as any).userId;
    const resultado = await criarSessaoCheckout(userId);
    res.json(resultado);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Abre o Customer Portal para cartão e cancelamento.
router.post("/portal", async (req, res) => {
  try {
    const userId = (req as any).userId;
    const resultado = await criarSessaoPortal(userId);
    res.json(resultado);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
