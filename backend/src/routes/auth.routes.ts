import { Router } from "express";
import {
  register,
  login,
  refresh,
  getProfile,
  updateProfile,
  forgotPassword,
  resetPassword,
  alterarSenha,
} from "../controllers/auth.controller.js";
import { autenticar } from "../middlewares/auth.middleware.js";
import { limitarTentativas } from "../middlewares/rateLimit.middleware.js";

const router = Router()

const limiteLogin = limitarTentativas({
  chave: "login",
  limite: 5,
  janelaSegundos: 15 * 60,
  mensagem: "Muitas tentativas de login. Tente novamente em alguns minutos.",
});

const limiteRecuperacao = limitarTentativas({
  chave: "forgot-password",
  limite: 5,
  janelaSegundos: 15 * 60,
  mensagem:
    "Muitas solicitações de recuperação. Tente novamente em alguns minutos.",
});

const limiteRedefinicao = limitarTentativas({
  chave: "reset-password",
  limite: 5,
  janelaSegundos: 15 * 60,
  mensagem:
    "Muitas tentativas de redefinição. Tente novamente em alguns minutos.",
});

router.post("/register", register)
router.post("/login", limiteLogin, login)
router.post("/refresh", refresh)
router.post("/forgot-password", limiteRecuperacao, forgotPassword)
router.post("/reset-password", limiteRedefinicao, resetPassword)
router.get("/perfil", autenticar, getProfile)
router.patch("/perfil", autenticar, updateProfile)
router.patch("/alterar-senha", autenticar, alterarSenha)

export default router
