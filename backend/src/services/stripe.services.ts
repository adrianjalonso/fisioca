import Stripe from "stripe";
import "dotenv/config";
import { supabase } from "../database/supabase.js";

// O Stripe exige trial_end com pelo menos 48h de antecedência no Checkout.
// Usamos 49h de margem para não rejeitar um teste que vence "agora".
const MARGEM_TRIAL_MS = 49 * 60 * 60 * 1000;

let instancia: Stripe | null = null;

export function obterStripe(): Stripe {
  const chave = process.env.STRIPE_SECRET_KEY;
  if (!chave) {
    throw new Error("STRIPE_SECRET_KEY não configurada");
  }
  if (!instancia) {
    instancia = new Stripe(chave);
  }
  return instancia;
}

function stripe(): Stripe {
  return obterStripe();
}

export async function garantirClienteStripe(userId: number) {
  const { data: assinatura, error } = await supabase
    .from("assinaturas")
    .select("stripe_customer_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (assinatura?.stripe_customer_id) {
    return assinatura.stripe_customer_id as string;
  }

  const { data: usuario, error: erroUsuario } = await supabase
    .from("users")
    .select("user_email, user_nome")
    .eq("user_id", userId)
    .maybeSingle();

  if (erroUsuario) throw new Error(erroUsuario.message);
  if (!usuario) throw new Error("Usuário não encontrado");

  const cliente = await stripe().customers.create(
    {
      email: usuario.user_email ?? undefined,
      name: usuario.user_nome ?? undefined,
      metadata: { user_id: String(userId) },
    },
    { idempotencyKey: `fisioca-customer-${userId}` }
  );

  const { error: erroGravacao } = await supabase
    .from("assinaturas")
    .update({
      stripe_customer_id: cliente.id,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);

  if (erroGravacao) throw new Error(erroGravacao.message);

  return cliente.id;
}

export async function criarSessaoCheckout(userId: number) {
  const priceId = process.env.STRIPE_PRICE_ID;
  const successUrl = process.env.STRIPE_SUCCESS_URL;
  const cancelUrl = process.env.STRIPE_CANCEL_URL;

  if (!priceId || !successUrl || !cancelUrl) {
    throw new Error(
      "Variáveis de ambiente do Checkout (STRIPE_PRICE_ID, STRIPE_SUCCESS_URL, STRIPE_CANCEL_URL) não configuradas"
    );
  }

  const clienteId = await garantirClienteStripe(userId);

  const { data: assinatura, error } = await supabase
    .from("assinaturas")
    .select("status, trial_ends_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);

  // Quem assina durante o teste não perde os dias restantes: o cartão é
  // cadastrado, mas a primeira cobrança só acontece no fim do teste.
  let trialEnd: number | null = null;
  if (assinatura?.status === "trial" && assinatura.trial_ends_at) {
    const fim = new Date(assinatura.trial_ends_at).getTime();
    if (fim - Date.now() >= MARGEM_TRIAL_MS) {
      trialEnd = Math.floor(fim / 1000);
    }
  }

  const sessao = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: clienteId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: String(userId),
    metadata: { user_id: String(userId) },
    subscription_data: {
      metadata: { user_id: String(userId) },
      ...(trialEnd ? { trial_end: trialEnd } : {}),
    },
  });

  if (!sessao.url) {
    throw new Error("Não foi possível gerar a sessão de checkout");
  }

  return { url: sessao.url };
}

export async function criarSessaoPortal(userId: number) {
  const frontendUrl = process.env.FRONTEND_URL;
  if (!frontendUrl) {
    throw new Error("FRONTEND_URL não configurada");
  }

  const clienteId = await garantirClienteStripe(userId);

  const sessao = await stripe().billingPortal.sessions.create({
    customer: clienteId,
    return_url: `${frontendUrl.replace(/\/+$/, "")}/settings`,
  });

  return { url: sessao.url };
}

export function construirEventoWebhook(
  payload: Buffer,
  assinatura: string
): Stripe.Event {
  const segredo = process.env.STRIPE_WEBHOOK_SECRET;
  if (!segredo) {
    throw new Error("STRIPE_WEBHOOK_SECRET não configurada");
  }
  return obterStripe().webhooks.constructEvent(payload, assinatura, segredo);
}
