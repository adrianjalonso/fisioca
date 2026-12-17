# Fisioca

Aplicação web para fisioterapeutas gerenciarem o dia a dia do consultório: cadastro e autenticação de profissionais, gestão de pacientes, agenda/agendamentos, evoluções clínicas e painel (dashboard) com resumo.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS (`frontend/`)
- **Backend:** Node.js + Express + TypeScript (`backend/`)
- **Banco/Auth:** Supabase (Postgres + Supabase Auth)
- **E-mail:** Nodemailer (SMTP) para recuperação de senha
- **Deploy:** Vercel

## Estrutura

- `frontend/` — aplicação web (React)
- `backend/` — API (Express)
- `backend/sql/` — scripts SQL para rodar manualmente no Supabase (migrações/diagnósticos)
- A raiz do repositório **não é um app**; instale dependências e execute comandos dentro de `frontend/` e `backend/`.

## Como rodar localmente

### Pré-requisitos

- Node.js e npm
- Um projeto Supabase configurado
- Variáveis de ambiente configuradas (ver abaixo)

### Backend (API)

```bash
cd backend
npm install
npm run dev
```

- Desenvolvimento: `npm run dev` (tsx watch)
- Build: `npm run build`
- Produção local: `npm start` (após build)

Por padrão a API sobe na porta `3000` (ou a porta definida em `PORT`).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

- Desenvolvimento: `npm run dev` (Vite)
- Build: `npm run build`
- Lint: `npm run lint`
- Preview do build: `npm run preview`

O frontend usa `VITE_API_URL` para apontar para a API (por padrão `http://localhost:3000`).

## Variáveis de ambiente

> Defina os valores no seu ambiente/local (`.env`) ou no provedor de deploy. **Não commite segredos.**

### Backend (`backend/`)

| Variável | Descrição |
|---|---|
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_ANON_KEY` | Chave anon do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave service_role do Supabase (usada pela API no servidor) |
| `FRONTEND_URL` | URL do frontend (usada em links, ex.: redefinição de senha) |
| `PORT` | Porta da API (opcional; padrão 3000) |
| `SMTP_HOST` | Host do servidor SMTP |
| `SMTP_PORT` | Porta do servidor SMTP |
| `SMTP_USER` | Usuário/conta SMTP |
| `SMTP_PASS` | Senha do SMTP |
| `VERCEL` | Definida pela Vercel; quando presente a API não chama `listen()` (execução serverless) |

### Frontend (`frontend/`)

| Variável | Descrição |
|---|---|
| `VITE_API_URL` | URL base da API (ex.: `http://localhost:3000` ou a URL do backend em produção) |

## Banco de dados / SQL

Os scripts em `backend/sql/` devem ser executados **manualmente** no SQL Editor do Supabase (não são executados pela aplicação). Exemplos:

- `001_adicionar_data_fim.sql` — ajuste de coluna `data_fim` em agendamentos.
- `2026-04-aceite-termos.sql` — adiciona colunas de aceite de termos em `users`.
- `2026-04-rate-limit.sql` — cria tabela/função de rate limit (login/recuperação/redefinição de senha).
- `2026-04-diagnostico-emails-divergentes.sql` — diagnóstico (somente leitura) de e-mails divergentes entre Auth e perfil.
- `2026-04-users-senha-drop-not-null.sql` — remover obrigatoriedade da coluna legada `users.senha` (**rodar antes** do deploy que remove o uso da coluna).
- `2026-04-users-senha-drop-column.sql` — remover a coluna legada `users.senha` (**rodar depois** de validar em produção).

Revise cada script antes de executar e rode na ordem adequada ao seu ambiente.

## Deploy

- Produção: https://fisioca.vercel.app
