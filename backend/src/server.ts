import express from "express";
import cors from "cors"
import router from "./routes/auth.routes.js";
import pacientesRouter from "./routes/pacientes.routes.js";
import agendamentosRouter from "./routes/agendamentos.routes.js";
import dashboardRouter from "./routes/dashboard.routes.js";
import evolucoesRouter from "./routes/evolucoes.routes.js"
import assinaturaRouter from "./routes/assinatura.routes.js"
import stripeWebhookRouter from "./routes/stripe-webhook.routes.js"

const app = express();

// FRONTEND_URL aceita uma ou várias origens separadas por vírgula.
// Sem a variável, o CORS fica liberado (útil para previews da Vercel).
app.use(cors({
  origin: ["https://fisioca.vercel.app", "http://localhost:5173"],
  credentials: true,
}));

// Webhook do Stripe: precisa do body cru (Buffer) para validar a assinatura.
// Deve vir ANTES do express.json(), que consumiria o body.
app.use("/webhooks/stripe", express.raw({ type: "application/json" }), stripeWebhookRouter);

app.use(express.json())

app.use("/pacientes", pacientesRouter)
app.use("/agendamentos", agendamentosRouter)
app.use("/dashboard", dashboardRouter)
app.use("/evolucoes", evolucoesRouter)
app.use("/assinatura", assinaturaRouter)

app.get("/", (req,res)=>{
  res.send("API do Fisioca funcionando!")
})

app.use("/auth",router)

const porta = Number(process.env.PORT ?? 3000)

// Na Vercel o app é executado como função serverless; o listen só roda
// em ambiente local ou em hosts com processo persistente.
if (!process.env.VERCEL) {
  app.listen(porta,()=>{
    console.log(`Servidor rodando na porta ${porta}!`)
  })
}

export default app;
