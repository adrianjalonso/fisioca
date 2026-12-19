import Stripe from "stripe";
import { supabase } from "../database/supabase.js";
import { obterStripe } from "./stripe.services.js";

type StatusAssinatura = "trial" | "ativa" | "inadimplente" | "cancelada";

function mapearStatus(status: Stripe.Subscription.Status): StatusAssinatura {
  switch (status) {
    case "trialing":
      return "trial";
    case "active":
      return "ativa";
    case "past_due":
    case "unpaid":
    case "incomplete":
      return "inadimplente";
    case "canceled":
    case "incomplete_expired":
    case "paused":
      return "cancelada";
    default:
      return "inadimplente";
  }
}

function epochParaIso(segundos: number | null | undefined): string | null {
  return typeof segundos === "number" ? new Date(segundos * 1000).toISOString() : null;
}

function idDe(valor: string | { id: string } | null | undefined): string | null {
  if (!valor) return null;
  return typeof valor === "string" ? valor : valor.id;
}

function userIdDeMetadata(meta: Stripe.Metadata | null | undefined): number | null {
  const bruto = meta?.user_id;
  if (!bruto) return null;
  const id = Number(bruto);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function aplicarAssinatura(
  userId: number | null,
  customerId: string | null,
  dados: Record<string, unknown>
) {
  if (userId) {
    const { error } = await supabase
      .from("assinaturas")
      .update({ ...dados, updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return;
  }

  if (customerId) {
    const { error } = await supabase
      .from("assinaturas")
      .update({ ...dados, updated_at: new Date().toISOString() })
      .eq("stripe_customer_id", customerId);
    if (error) throw new Error(error.message);
  }
}

async function processarCheckoutConcluido(session: Stripe.Checkout.Session) {
  const customerId = idDe(session.customer);
  const subscriptionId = idDe(session.subscription);
  const userId = userIdDeMetadata(session.metadata) ??
    (session.client_reference_id ? userIdDeMetadata({ user_id: session.client_reference_id }) : null);

  let status: StatusAssinatura | null = null;
  let currentPeriodEnd: string | null = null;
  let cancelAtPeriodEnd = false;
  let trialEndsAt: string | null = null;

  if (subscriptionId) {
    const assinatura = await obterStripe().subscriptions.retrieve(subscriptionId);
    status = mapearStatus(assinatura.status);
    // Stripe API mudou a localização de current_period_end; lemos com tolerância.
    const anySub = assinatura as any;
    currentPeriodEnd =
      epochParaIso(anySub.current_period_end) ??
      epochParaIso(anySub.items?.data?.[0]?.current_period_end);
    cancelAtPeriodEnd = Boolean(assinatura.cancel_at_period_end);
    trialEndsAt = epochParaIso(assinatura.trial_end);
  }

  const dados: Record<string, unknown> = {};
  if (customerId) dados.stripe_customer_id = customerId;
  if (subscriptionId) dados.stripe_subscription_id = subscriptionId;
  if (status) dados.status = status;
  if (currentPeriodEnd !== null) dados.current_period_end = currentPeriodEnd;
  if (trialEndsAt !== null) dados.trial_ends_at = trialEndsAt;
  dados.cancel_at_period_end = cancelAtPeriodEnd;

  await aplicarAssinatura(userId, customerId, dados);
}

async function processarAssinaturaAtualizada(subscription: Stripe.Subscription) {
  const customerId = idDe(subscription.customer);
  const userId = userIdDeMetadata(subscription.metadata);
  const anySub = subscription as any;
  const currentPeriodEnd =
    epochParaIso(anySub.current_period_end) ??
    epochParaIso(anySub.items?.data?.[0]?.current_period_end);

  const dados: Record<string, unknown> = {
    status: mapearStatus(subscription.status),
    stripe_subscription_id: subscription.id,
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
  };
  if (customerId) dados.stripe_customer_id = customerId;
  if (currentPeriodEnd) dados.current_period_end = currentPeriodEnd;

  // Não mexemos em isento_pagamento; é controle manual.
  await aplicarAssinatura(userId, customerId, dados);
}

async function processarAssinaturaCancelada(subscription: Stripe.Subscription) {
  const customerId = idDe(subscription.customer);
  const userId = userIdDeMetadata(subscription.metadata);

  const dados: Record<string, unknown> = {
    status: "cancelada",
    stripe_subscription_id: subscription.id,
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
  };
  if (customerId) dados.stripe_customer_id = customerId;

  await aplicarAssinatura(userId, customerId, dados);
}

async function processarPagamentoFalhou(invoice: Stripe.Invoice) {
  // Invoice de valor zero (ex.: início de trial) não deve marcar inadimplente.
  if ((invoice.amount_due ?? 0) <= 0) return;

  const customerId = idDe(invoice.customer);
  const anyInvoice = invoice as any;
  const subscriptionId =
    idDe(anyInvoice.subscription) ??
    idDe(anyInvoice.parent?.subscription_details?.subscription);
  if (!subscriptionId) return;

  const subscription = await obterStripe().subscriptions.retrieve(subscriptionId);
  const userId = userIdDeMetadata(subscription.metadata);

  const dados: Record<string, unknown> = {
    status: "inadimplente",
    stripe_subscription_id: subscription.id,
  };
  if (customerId) dados.stripe_customer_id = customerId;

  await aplicarAssinatura(userId, customerId, dados);
}

export async function processarEventoStripe(event: Stripe.Event): Promise<void> {
  // Idempotência: registra o evento antes de processar. Duplicata (23505) é ignorada.
  const { error: erroRegistro } = await supabase
    .from("stripe_webhook_eventos")
    .insert({ evento_id: event.id, tipo: event.type });

  if (erroRegistro) {
    if (erroRegistro.code === "23505") return; // já processado
    throw new Error(erroRegistro.message);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await processarCheckoutConcluido(event.data.object as Stripe.Checkout.Session);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await processarAssinaturaAtualizada(event.data.object as Stripe.Subscription);
        break;
      case "customer.subscription.deleted":
        await processarAssinaturaCancelada(event.data.object as Stripe.Subscription);
        break;
      case "invoice.payment_failed":
        await processarPagamentoFalhou(event.data.object as Stripe.Invoice);
        break;
      default:
        // Eventos desconhecidos são recebidos sem erro.
        break;
    }
  } catch (erro) {
    // Remove o registro para o Stripe reenviar e tentarmos de novo.
    await supabase.from("stripe_webhook_eventos").delete().eq("evento_id", event.id);
    throw erro;
  }
}
