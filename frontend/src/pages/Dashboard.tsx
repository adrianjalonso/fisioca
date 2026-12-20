import Menu from "../components/Menu";
import { Skeleton } from "../components/Skeleton";
import {api} from "../lib/api";
import { useEffect, useState, useRef } from "react";
import type { Agendamento } from "../types/types";
import { useUser } from "../context/useUser";
import { primeiroNome } from "../lib/nome";
import {
  chaveDiaDoAgendamento,
  STATUS_CANCELADO,
} from "../lib/agendamentos";
import { Link, useNavigate } from "react-router-dom";


interface AgendamentoPendente {
  id: number;
  data_hora: string;
  status: string | null;
  evolucoes: {
    id: number;
  }[];
}

interface Pacientes {
  id: number;
  nome_paciente: string | null;
  telefone: string | null;
  email: string | null;
  agendamentos: AgendamentoPendente[];
}

interface ResumoDashboard {
  atendimentosHoje: number;
  atendimentosOntem: number;
  totalPacientes: number;
  novosPacientesSemana: number;
  novosPacientesSemanaPassada: number;
  agendamentosHoje: Agendamento[];
  pendentes: Pacientes[];
  totalPendentes: number;
}

function localNaive(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];


export default function Dashboard() {
  const { titulo, nome, IdUser } = useUser();

  const hoje = new Date();
  const dia = hoje.getDate();
  const mesNum = hoje.getMonth();
  const ano = hoje.getFullYear();
  const hora = hoje.getHours();
  const mes = MESES[mesNum];
  const diaSemana = hoje.toLocaleDateString("pt-BR", { weekday: "long" });
  const diaSemanaCapitalizado =
    diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1);

  let saudacao;
  if (hora < 12) {
    saudacao = "Bom dia";
  } else if (hora < 18) {
    saudacao = "Boa tarde";
  } else {
    saudacao = "Boa noite";
  }

  const [atendimentosHoje, setAtendimentosHoje] = useState(0);
  const [agendamentosHoje, setAgendamentosHoje] = useState<Agendamento[]>([]);
  const [comparacao, setComparacao] = useState("");
  const [tendenciaAtendimentos, setTendenciaAtendimentos] = useState<
    "up" | "down" | "flat"
  >("flat");
  const [totalPacientes, setTotalPacientes] = useState(0);
  const [ComparacaoPacientes, setComparacaoPacientes] = useState("");
  const [listaPacientes, setListaPacientes] = useState<Pacientes[]>([]);
  const [evolucoesDoDia, setEvolucoesDoDia] = useState(0);
  const [carregandoResumo, setCarregandoResumo] = useState(true);

  useEffect(() => {
  if (!IdUser) return;

  async function carregarDados() {
    setCarregandoResumo(true);
    try {
      const agoraRef = new Date();

      // Inicio da semana
      const inicioSemana = new Date(agoraRef);
      const primerDia = inicioSemana.getDay();
      const diferenca = primerDia === 0 ? 6 : primerDia - 1;
      inicioSemana.setDate(inicioSemana.getDate() - diferenca);
      inicioSemana.setHours(0, 0, 0, 0);

      // Fim da semana
      const fimSemana = new Date(inicioSemana);
      fimSemana.setDate(fimSemana.getDate() + 6);
      fimSemana.setHours(23, 59, 59, 999);

      // Semana passada
      const inicioSemanaPassada = new Date(inicioSemana);
      inicioSemanaPassada.setDate(inicioSemanaPassada.getDate() - 7);

      const fimSemanaPassada = new Date(fimSemana);
      fimSemanaPassada.setDate(fimSemanaPassada.getDate() - 7);

      const params = new URLSearchParams({
        agora: localNaive(agoraRef),
        iniSem: inicioSemana.toISOString(),
        fimSem: fimSemana.toISOString(),
        iniSemPass: inicioSemanaPassada.toISOString(),
        fimSemPass: fimSemanaPassada.toISOString(),
      });

      const r = await api<ResumoDashboard>(`/dashboard/resumo?${params}`);

      const totalHoje = r.atendimentosHoje;
      const totalOntem = r.atendimentosOntem;

      if (totalHoje > totalOntem) {
        setComparacao(`${totalHoje - totalOntem} a mais que ontem`);
        setTendenciaAtendimentos("up");
      } else if (totalHoje < totalOntem) {
        setComparacao(`${totalOntem - totalHoje} a menos que ontem`);
        setTendenciaAtendimentos("down");
      } else {
        setComparacao("Mesmo número de atendimentos que ontem");
        setTendenciaAtendimentos("flat");
      }

      setAtendimentosHoje(totalHoje);
      setAgendamentosHoje(r.agendamentosHoje);
      setTotalPacientes(r.totalPacientes);

      const atual = r.novosPacientesSemana;
      const anterior = r.novosPacientesSemanaPassada;

      if (atual > anterior) {
        setComparacaoPacientes(`+${atual - anterior} novos esta semana`);
      } else if (atual < anterior) {
        setComparacaoPacientes(
          `${anterior - atual} a menos que na semana passada`,
        );
      } else {
        setComparacaoPacientes(
          "Mesmo número de novos pacientes da semana passada",
        );
      }

      setListaPacientes(r.pendentes);
      setEvolucoesDoDia(r.totalPendentes);
    } catch (e) {
      console.error("Erro ao carregar o painel:", e);
    } finally {
      setCarregandoResumo(false);
    }
  }

  carregarDados();
}, [IdUser]);

  // Índice do próximo atendimento de hoje (primeiro ativo que ainda não passou)
  const agora = new Date();
  const indiceProximo = agendamentosHoje.findIndex(
    (a) =>
      a.status !== STATUS_CANCELADO && new Date(a.data_hora) >= agora,
  );

  // Cancelados continuam visíveis na lista, mas não contam como horários ativos.
  const agendamentosAtivosHoje = agendamentosHoje.filter(
    (a) => a.status !== STATUS_CANCELADO,
  ).length;

  const resumoDia = carregandoResumo
    ? "Carregando seu resumo de hoje..."
    : atendimentosHoje === 0
      ? "Você não tem atendimentos agendados para hoje."
      : atendimentosHoje === 1
        ? "Você tem 1 atendimento hoje."
        : `Você tem ${atendimentosHoje} atendimentos hoje.`;

  const iconeTendencia =
    tendenciaAtendimentos === "up"
      ? "trending_up"
      : tendenciaAtendimentos === "down"
        ? "trending_down"
        : "trending_flat";

        const navigate = useNavigate();

const [busca, setBusca] = useState("");
const [resultados, setResultados] = useState<
  { id: number; nome_paciente: string | null }[]
>([]);
const [buscando, setBuscando] = useState(false);
const [abrirResultados, setAbrirResultados] = useState(false);
const buscaRef = useRef<HTMLDivElement>(null);

// Buscar pacientes (con debounce de 300ms)
useEffect(() => {
  const termo = busca.trim();

  if (!IdUser || termo.length < 2) {
    setResultados([]);
    setBuscando(false);
    return;
  }

  setBuscando(true);

  const timer = setTimeout(async () => {
  try {
    const data = await api<
      { id: number; nome_paciente: string | null }[]
    >(`/pacientes?busca=${encodeURIComponent(termo)}`);
    setResultados(data);
  } catch (e) {
    console.error(e);
    setResultados([]);
  }
  setBuscando(false);
}, 300);

  return () => clearTimeout(timer);
}, [busca, IdUser]);

// Cerrar el desplegable al hacer clic fuera
useEffect(() => {
  function aoClicarFora(e: MouseEvent) {
    if (buscaRef.current && !buscaRef.current.contains(e.target as Node)) {
      setAbrirResultados(false);
    }
  }
  document.addEventListener("mousedown", aoClicarFora);
  return () => document.removeEventListener("mousedown", aoClicarFora);
}, []);

function abrirFicha(id: number) {
  setAbrirResultados(false);
  setBusca("");
  navigate(`/pacientes/${id}`);
}

function completarNota(paciente: Pacientes, agendamento: AgendamentoPendente) {
  navigate("/novaevolucao", {
    state: {
      idPaciente: paciente.id,
      idAgendamento: agendamento.id,
    },
  });
}

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      <Menu />
      <main className="flex flex-1 flex-col overflow-y-auto bg-primary/10">
        {/* Header */}
        <header className="sticky top-0 z-10 flex w-full flex-col gap-3 border-b border-green-100 bg-white/80 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4 md:flex-row md:items-center md:justify-between md:gap-4 lg:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
              <span className="material-symbols-outlined">calendar_today</span>
            </div>
            <div className="flex flex-col leading-tight">
              <h2 className="text-lg font-bold tracking-tight">
                {dia} de {mes}, {ano}
              </h2>
              <p className="text-sm text-gray-500">{diaSemanaCapitalizado}</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div ref={buscaRef} className="relative w-full md:w-80">
  <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
    search
  </span>
  <input
    className="h-10 w-full rounded-xl border border-transparent bg-gray-50 pl-10 pr-4 text-sm placeholder-gray-400 outline-none transition focus:border-primary/40 focus:bg-white focus:ring-2 focus:ring-primary/30"
    type="text"
    placeholder="Buscar pacientes..."
    value={busca}
    onChange={(e) => {
      setBusca(e.target.value);
      setAbrirResultados(true);
    }}
    onFocus={() => setAbrirResultados(true)}
    onKeyDown={(e) => {
      if (e.key === "Escape") setAbrirResultados(false);
      if (e.key === "Enter" && resultados.length > 0) {
        abrirFicha(resultados[0].id);
      }
    }}
  />

  {abrirResultados && busca.trim().length >= 2 && (
    <div className="absolute left-0 right-0 top-12 z-20 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-black/10">
      {buscando ? (
        <p className="px-4 py-3 text-sm text-gray-500">Buscando...</p>
      ) : resultados.length === 0 ? (
        <p className="px-4 py-3 text-sm text-gray-500">
          Ningún paciente encontrado
        </p>
      ) : (
        <ul className="max-h-80 overflow-y-auto py-1">
          {resultados.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => abrirFicha(p.id)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-primary/5 focus:bg-primary/5 focus:outline-none"
              >
                 <img
                                className="size-11 rounded-full bg-gray-100 object-cover ring-2 ring-white"
                                src={`https://api.dicebear.com/10.x/personas/svg?seed=${p.id}`}
                                alt=""
                              />
                <span className="truncate text-sm font-medium">
                  {[p.nome_paciente]
                    .filter(Boolean)
                    .join(" ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )}
</div>
            
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 pb-28 sm:gap-8 sm:p-6 sm:pb-28 md:p-8 md:pb-28 lg:pb-8">
          {/* Saudação */}
          <div className="flex flex-col gap-1">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              {saudacao}, {titulo} {primeiroNome(nome)}
            </h2>
            <p className="text-gray-600">{resumoDia}</p>
          </div>

          {/* Cards de resumo */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3" aria-busy={carregandoResumo}>
            {/* Atendimentos hoje */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 transition hover:shadow-md">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
                  <span className="material-symbols-outlined">
                    event_available
                  </span>
                </div>
                <p className="text-sm font-medium text-gray-600">
                  Atendimentos hoje
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {carregandoResumo ? (
                  <>
                    <Skeleton className="h-12 w-20" />
                    <Skeleton className="h-4 w-40" />
                  </>
                ) : (
                  <>
                    <h3 className="text-5xl font-bold tabular-nums">
                      {atendimentosHoje}
                    </h3>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-primary-dark">
                      <span className="material-symbols-outlined text-base">
                        {iconeTendencia}
                      </span>
                      {comparacao}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Evoluções pendentes */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 transition hover:shadow-md">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                  <span className="material-symbols-outlined">edit_note</span>
                </div>
                <p className="text-sm font-medium text-gray-600">
                  Evoluções pendentes
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {carregandoResumo ? (
                  <>
                    <Skeleton className="h-12 w-20" />
                    <Skeleton className="h-4 w-32" />
                  </>
                ) : (
                  <>
                    <h3 className="text-5xl font-bold tabular-nums">
                      {evolucoesDoDia}
                    </h3>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-amber-600">
                      <span className="material-symbols-outlined text-base">
                        {evolucoesDoDia > 0 ? "priority_high" : "check_circle"}
                      </span>
                      {evolucoesDoDia > 0 ? "Ação necessária" : "Tudo em dia"}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Total de pacientes */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 transition hover:shadow-md">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-500">
                  <span className="material-symbols-outlined">diversity_1</span>
                </div>
                <p className="text-sm font-medium text-gray-600">
                  Total de pacientes
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {carregandoResumo ? (
                  <>
                    <Skeleton className="h-12 w-20" />
                    <Skeleton className="h-4 w-44" />
                  </>
                ) : (
                  <>
                    <h3 className="text-5xl font-bold tabular-nums">
                      {totalPacientes}
                    </h3>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-blue-600">
                      <span className="material-symbols-outlined text-base">
                        group_add
                      </span>
                      {ComparacaoPacientes}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Conteúdo principal */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Agenda de hoje */}
            <section className="flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">Agenda de hoje</h3>
                  {carregandoResumo ? (
                    <Skeleton className="mt-1 h-4 w-40" />
                  ) : (
                    <p className="text-sm text-gray-500">
                      {agendamentosAtivosHoje === 0
                        ? "Sem horários ativos"
                        : `${agendamentosAtivosHoje} ${
                            agendamentosAtivosHoje === 1
                              ? "horário marcado"
                              : "horários marcados"
                          }`}
                    </p>
                  )}
                </div>
                <Link to={"/novoagendamento"} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2">
                  <span className="material-symbols-outlined text-lg">add</span>
                  Novo agendamento
                </Link>
              </div>

              {carregandoResumo ? (
                <div className="flex flex-col gap-3" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 rounded-xl border border-gray-100 p-4 sm:gap-4"
                    >
                      <Skeleton className="h-14 w-16 shrink-0 sm:w-20" />
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <Skeleton className="h-4 w-40 max-w-full" />
                        <Skeleton className="h-3 w-56 max-w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : agendamentosHoje.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-200 bg-gray-50/60 px-6 py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary-dark">
                    <span className="material-symbols-outlined">
                      event_available
                    </span>
                  </div>
                  <p className="font-semibold">Nenhum atendimento hoje</p>
                  <p className="max-w-xs text-sm text-gray-500">
                    Quando você marcar um horário, ele aparece aqui.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {agendamentosHoje.map((agendamento, i) => {
                    const cancelado = agendamento.status === STATUS_CANCELADO;
                    const passou = new Date(agendamento.data_hora) < agora;
                    const ehProximo = !cancelado && i === indiceProximo;
                    const nomeCompleto = [
                      agendamento.pacientes?.nome_paciente,
                      agendamento.pacientes?.sobrenome_paciente,
                    ]
                      .filter(Boolean)
                      .join(" ");
                    const detalhes = [
                      agendamento.tipo,
                      agendamento.observacao,
                    ]
                      .filter(Boolean)
                      .join(" • ");

                    return (
                      <div
                        key={agendamento.id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition ${
                          ehProximo
                            ? "border-primary/40 bg-primary/5 shadow-sm"
                            : "border-gray-100 hover:border-primary/30 hover:bg-primary/5"
                        } ${cancelado || passou ? "opacity-60" : ""}`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                          <div
                            className={`flex w-16 shrink-0 flex-col items-center justify-center rounded-xl px-2 py-2 sm:w-20 sm:px-3 ${
                              cancelado
                                ? "bg-gray-100 text-gray-400"
                                : ehProximo
                                  ? "bg-primary text-white"
                                  : "bg-primary/10 text-primary-dark"
                            }`}
                          >
                            <p className="text-lg font-bold tabular-nums">
                              {new Date(
                                agendamento.data_hora,
                              ).toLocaleTimeString("pt-BR", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>

                          <div className="flex min-w-0 flex-col">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4
                                className={`truncate font-bold ${
                                  cancelado ? "text-gray-400 line-through" : ""
                                }`}
                              >
                                {nomeCompleto || "Paciente sem nome"}
                              </h4>
                              {cancelado ? (
                                <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-500">
                                  Cancelado
                                </span>
                              ) : (
                                <>
                                  {ehProximo && (
                                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary-dark">
                                      Próximo
                                    </span>
                                  )}
                                  {passou && (
                                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                                      Concluído
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                            {detalhes && (
                              <p className="truncate text-sm text-gray-500">
                                {detalhes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="hidden shrink-0 items-center gap-3 sm:flex">
                          <button
                            onClick={() =>
                              navigate(
                                `/agenda?data=${chaveDiaDoAgendamento(agendamento.data_hora)}&agendamento=${agendamento.id}`,
                              )
                            }
                            className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                          >
                            Ver detalhes
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Evoluções pendentes */}
            <section className="flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">Evoluções pendentes</h3>
                {carregandoResumo ? (
                  <Skeleton className="h-7 w-7 rounded-full" />
                ) : (
                  <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-amber-100 px-2 text-xs font-bold text-amber-600">
                    {evolucoesDoDia}
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500">
                Anotações das sessões anteriores que precisam ser concluídas.
              </p>

              <div className="flex flex-col gap-3" aria-busy={carregandoResumo}>
                {carregandoResumo ? (
                  [0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="flex flex-col gap-3 rounded-xl border border-amber-100 bg-amber-50/50 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <Skeleton className="size-11 rounded-full" />
                        <Skeleton className="h-4 w-32" />
                      </div>
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-3 w-28" />
                        <Skeleton className="h-4 w-24" />
                      </div>
                    </div>
                  ))
                ) : listaPacientes.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-xl bg-gray-50/60 px-4 py-8 text-center">
                    <span className="material-symbols-outlined text-primary-dark">
                      task_alt
                    </span>
                    <p className="text-sm font-medium">Nenhuma nota pendente</p>
                  </div>
                ) : (
                  listaPacientes.map((paciente) => {
                    const pendente = paciente.agendamentos
    .filter((a) => a.evolucoes.length === 0)
    .sort(
      (a, b) =>
        new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime(),
    )[0];
    return (
                    
                    <div
                      key={paciente.id}
                      className="flex flex-col gap-3 rounded-xl border border-amber-100 bg-amber-50/50 p-4 transition hover:border-amber-200"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                                className="size-11 rounded-full bg-gray-100 object-cover ring-2 ring-white"
                                src={`https://api.dicebear.com/10.x/personas/svg?seed=${paciente.id}`}
                                alt=""
                              />
                          <p className="truncate font-medium">
                            {[
                              paciente.nome_paciente,
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                       <p className="shrink-0 text-xs text-gray-500">
        {pendente?.data_hora
          ? new Date(pendente.data_hora).toLocaleString("pt-BR", {
              day: "2-digit",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Data indisponível"}
      </p>

      {/* ...e o botão fica assim: */}
      <button
        type="button"
        onClick={() => pendente && completarNota(paciente, pendente)}
        className="flex items-center gap-1 text-xs font-bold text-primary-dark hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        Completar nota
        <span className="material-symbols-outlined text-sm">arrow_forward</span>
      </button>
    </div>
                    </div>
                  )})
                )}
              </div>

              <button
  onClick={() => navigate("/evolucoespendentes")}
  className="mt-2 w-full rounded-xl border border-dashed ..."
>
  Ver todas as tarefas pendentes
</button>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}