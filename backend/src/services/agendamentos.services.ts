import { supabase } from "../database/supabase.js"

const STATUS_CANCELADO = "Cancelado"

export type ParametrosVerificacaoConflito = {
  userId: number
  pacienteId: number
  dataHora: string
  dataFim: string
  idIgnorar?: number
}

export type ConflitoAgendamento = {
  id: number
  paciente: string
  inicio: string
  fim: string
}

type LinhaConflito = {
  id: number
  data_hora: string
  data_fim: string
  pacientes: { nome_paciente?: string | null } | null
}

function consultaConflitante(
  dataHora: string,
  dataFim: string,
  idIgnorar?: number
) {
  // Intervalos que só se encostam não entram: início < fim novo e fim > início novo.
  let consulta = supabase
    .from("agendamentos")
    .select("id, data_hora, data_fim, status, pacientes!inner(nome_paciente)")
    .neq("status", STATUS_CANCELADO)
    .lt("data_hora", dataFim)
    .gt("data_fim", dataHora)

  if (idIgnorar) consulta = consulta.neq("id", idIgnorar)

  return consulta
}

function paraConflito(item: LinhaConflito): ConflitoAgendamento {
  return {
    id: item.id,
    paciente: item.pacientes?.nome_paciente || "Paciente desconhecido",
    inicio: item.data_hora,
    fim: item.data_fim,
  }
}

// Verifica sobreposições do fisioterapeuta (dono dos pacientes) e do próprio paciente.
export async function verificarConflitoAgendamento({
  userId,
  pacienteId,
  dataHora,
  dataFim,
  idIgnorar,
}: ParametrosVerificacaoConflito): Promise<ConflitoAgendamento[]> {
  const [doFisioterapeuta, doPaciente] = await Promise.all([
    consultaConflitante(dataHora, dataFim, idIgnorar).eq(
      "pacientes.id_user",
      userId
    ),
    consultaConflitante(dataHora, dataFim, idIgnorar).eq(
      "paciente_id",
      pacienteId
    ),
  ])

  if (doFisioterapeuta.error) throw new Error(doFisioterapeuta.error.message)
  if (doPaciente.error) throw new Error(doPaciente.error.message)

  const conflitos = new Map<number, ConflitoAgendamento>()
  const linhas = [
    ...((doFisioterapeuta.data ?? []) as LinhaConflito[]),
    ...((doPaciente.data ?? []) as LinhaConflito[]),
  ]

  for (const linha of linhas) {
    conflitos.set(linha.id, paraConflito(linha))
  }

  return [...conflitos.values()]
}
