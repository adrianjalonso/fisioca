import { useEffect, useRef } from "react"
import type { ConflitoAgendamento } from "../lib/agendamentos"

type Props = {
  conflitos: ConflitoAgendamento[]
  processando: boolean
  onEscolherOutroHorario: () => void
  onAgendarMesmoAssim: () => void
}

function horarioDoConflito(conflito: ConflitoAgendamento) {
  return `${conflito.inicio.slice(11, 16)} às ${conflito.fim.slice(11, 16)}`
}

function dataDoConflito(inicio: string) {
  return new Date(inicio).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export default function ModalConflitoAgendamento({
  conflitos,
  processando,
  onEscolherOutroHorario,
  onAgendarMesmoAssim,
}: Props) {
  const fecharRef = useRef<HTMLButtonElement>(null)
  const aberto = conflitos.length > 0

  // Ao abrir: foca no botão de fechar e trava a rolagem da página.
  useEffect(() => {
    if (!aberto) return

    const elementoAnterior = document.activeElement as HTMLElement | null
    const overflowOriginal = document.body.style.overflow
    document.body.style.overflow = "hidden"
    fecharRef.current?.focus()

    return () => {
      document.body.style.overflow = overflowOriginal
      elementoAnterior?.focus()
    }
  }, [aberto])

  // Esc fecha o aviso, exceto enquanto o reenvio está em andamento.
  useEffect(() => {
    if (!aberto) return

    function aoPressionar(e: KeyboardEvent) {
      if (e.key === "Escape" && !processando) onEscolherOutroHorario()
    }

    window.addEventListener("keydown", aoPressionar)
    return () => window.removeEventListener("keydown", aoPressionar)
  }, [aberto, onEscolherOutroHorario, processando])

  if (!aberto) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !processando) {
          onEscolherOutroHorario()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflito-agendamento-titulo"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <span className="material-symbols-outlined">event_busy</span>
            </div>

            <div className="min-w-0">
              <h2
                id="conflito-agendamento-titulo"
                className="text-lg font-bold tracking-tight text-gray-900"
              >
                Já existe um agendamento neste horário
              </h2>
              <p className="mt-0.5 text-sm text-gray-500">
                O intervalo informado se sobrepõe a outro agendamento ativo.
              </p>
            </div>
          </div>

          <button
            ref={fecharRef}
            type="button"
            aria-label="Fechar aviso"
            disabled={processando}
            onClick={onEscolherOutroHorario}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Conflito encontrado
            </p>

            <ul className="flex flex-col gap-2">
              {conflitos.map((conflito) => (
                <li
                  key={conflito.id}
                  className="flex flex-col gap-0.5 rounded-lg bg-white px-3 py-2 ring-1 ring-amber-100"
                >
                  <span className="text-sm font-bold text-gray-900">
                    {conflito.paciente}
                  </span>
                  <span className="text-sm text-gray-600">
                    {dataDoConflito(conflito.inicio)} das{" "}
                    {horarioDoConflito(conflito)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-gray-500">
            Escolha outro horário ou confirme que deseja agendar mesmo assim.
          </p>
        </div>

        <div className="flex flex-col gap-2 border-t border-gray-100 bg-gray-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            disabled={processando}
            onClick={onEscolherOutroHorario}
            className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Escolher outro horário
          </button>

          <button
            type="button"
            disabled={processando}
            onClick={onAgendarMesmoAssim}
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {processando ? "Agendando..." : "Agendar mesmo assim"}
          </button>
        </div>
      </div>
    </div>
  )
}
