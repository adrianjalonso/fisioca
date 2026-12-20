import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Menu from "../components/Menu";
import { useAssinatura } from "../lib/assinatura";
import { criarCheckout, abrirPortalAssinatura } from "../services/stripe.service";

export default function Assinatura() {
  const { perfil, somenteLeitura } = useAssinatura();
  const [carregando, setCarregando] = useState<"checkout" | "portal" | null>(null);
  const [erro, setErro] = useState("");
  const [params] = useSearchParams();
  const cancelado = params.get("checkout") === "cancel";

  async function irParaCheckout() {
    setErro("");
    setCarregando("checkout");
    try {
      const { url } = await criarCheckout();
      window.location.href = url;
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível abrir o checkout.");
      setCarregando(null);
    }
  }

  async function irParaPortal() {
    setErro("");
    setCarregando("portal");
    try {
      const { url } = await abrirPortalAssinatura();
      window.location.href = url;
    } catch (e) {
      setErro(
        e instanceof Error ? e.message : "Não foi possível abrir o portal da assinatura."
      );
      setCarregando(null);
    }
  }

  const status = perfil?.status_assinatura;
  const dias = perfil?.dias_restantes_teste ?? 0;
  const ativa = status === "ativa";

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      <Menu />
      <main className="flex flex-1 flex-col overflow-y-auto bg-primary/10">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-green-100 bg-white/80 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4 lg:px-8">
          <Link
            to="/settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-primary-dark"
            aria-label="Voltar"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-gray-900">Assinatura</h1>
            <p className="text-sm text-gray-500">Acesso ao Fisioca</p>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
          {cancelado && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Checkout cancelado. Você pode tentar novamente quando quiser.
            </div>
          )}

          {somenteLeitura && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
              <p className="font-semibold">Sua conta está em modo somente leitura.</p>
              <p className="mt-1">
                Você pode ver e exportar seus dados, mas não pode criar ou editar
                agendamentos, pacientes ou evoluções. Nenhum dado foi apagado.
              </p>
            </div>
          )}

          <section className="overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
            <div className="border-b border-green-100 bg-primary/5 px-6 py-5">
              <p className="text-sm font-medium text-primary-dark">Plano mensal</p>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-gray-900">R$ 34,99</span>
                <span className="text-sm text-gray-500">/mês</span>
              </div>
            </div>
            <div className="space-y-4 px-6 py-5">
              <ul className="space-y-2 text-sm text-gray-700">
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">check_circle</span>
                  Pacientes, agenda e evoluções sem limite
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">check_circle</span>
                  Exportação dos seus dados sempre liberada
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">check_circle</span>
                  Cancele quando quiser pelo portal
                </li>
              </ul>

              {status === "trial" && dias > 0 && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  Você ainda tem <strong>{dias}</strong>{" "}
                  {dias === 1 ? "dia" : "dias"} de teste grátis. Se assinar agora,
                  o cartão será cadastrado e a primeira cobrança só acontece quando o
                  teste acabar.
                </p>
              )}

              {erro && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{erro}</p>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                {!ativa && (
                  <button
                    type="button"
                    onClick={irParaCheckout}
                    disabled={carregando !== null}
                    className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {carregando === "checkout" ? "Abrindo checkout..." : "Assinar por R$ 34,99/mês"}
                  </button>
                )}
                {perfil?.status_assinatura && perfil.status_assinatura !== "trial" && (
                  <button
                    type="button"
                    onClick={irParaPortal}
                    disabled={carregando !== null}
                    className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {carregando === "portal" ? "Abrindo portal..." : "Gerenciar assinatura"}
                  </button>
                )}
              </div>

              {ativa && (
                <p className="text-sm text-emerald-700">Sua assinatura está ativa.</p>
              )}
            </div>
          </section>

          <p className="text-xs text-gray-500">
            O pagamento é processado com segurança pelo Stripe. O status da assinatura é
            confirmado pelo Stripe (webhook), não por esta tela.
          </p>
        </div>
      </main>
    </div>
  );
}
