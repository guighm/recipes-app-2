# 🍴 Recipes App

[![CI](https://github.com/guighm/recipes-app-2/actions/workflows/ci.yml/badge.svg?branch=trunk)](https://github.com/guighm/recipes-app-2/actions/workflows/ci.yml)

Monorepo de um app de gerenciamento de receitas: SPA em **React** no frontend e API REST em **NestJS** no backend.

> Reescrita completa de um projeto original em Java/Angular (removido do repositório).

## 🛠️ Tecnologias

| | Frontend ([`apps/frontend/`](./apps/frontend)) | Backend ([`apps/backend/`](./apps/backend)) |
|---|---|---|
| Base | React 19 + TypeScript + Vite 8 | NestJS 12 + TypeScript (ESM) |
| Roteamento | React Router v8 (`createBrowserRouter`) | — |
| Dados servidor | TanStack Query v5 | — |
| Estado | Zustand (autenticação) | — |
| Formulários | react-hook-form + Zod | class-validator + class-transformer |
| UI / Estilo | `@base-ui/react` + Tailwind CSS v4 | — |
| ORM / Banco | — | Drizzle ORM + PostgreSQL 17 (migrations em `drizzle/`) |
| Auth | — | JWT (global guard) + bcrypt |
| Docs / API | — | Swagger em `/docs` |
| Lint | oxlint | oxlint + Prettier |
| Testes | — | Vitest (unitários + e2e) |
| Containerização | Docker + Docker Compose (nginx-unprivileged) | Docker + Docker Compose |

## ✨ Funcionalidades

- **Autenticação (JWT)** — login e registro de novo usuário; o token fica no `localStorage` via store Zustand, com logout automático em 401 de `/auth/me`.
- **Receitas** — listagem das próprias receitas na home, criação de receita (dados gerais: título, descrição, tempo, porções, dificuldade e `imageUrl`), detalhe e exclusão (nos cards da home; **só o próprio autor** — o backend responde 403). `ingredients` e `steps` não entram no ato de criação: são adicionados depois, em dialogs na página de detalhe.
- **Conta** — edição de perfil, troca de senha (com histórico para impedir reuso), upload de avatar (foto de perfil, máx. 5MB — validação de tamanho/tipo é só no backend; o cliente apenas informa o limite) e exclusão da conta (cascade de todos os dados).
- **Amigos** — gerenciamento de amizades na página de conta.
- **API documentada** — Swagger interativo em [`http://localhost:3000/docs`](http://localhost:3000/docs).

> Ao subir o backend, um usuário admin é criado automaticamente (seed idempotente), usado para o primeiro login:
>
> ```text
> E-mail: admin@email.com
> Senha:  123
> ```

## ⚙️ Como rodar

Pré-requisitos: Node.js 24, pnpm (fixado via corepack) e Docker.

### Opção A — Stack completa com Docker

Na raiz do monorepo:

```bash
cp .env.example .env    # defina DB_USERNAME, DB_PASSWORD e JWT_SECRET
docker compose up -d --wait
```

Sobe tudo de uma vez: frontend em `http://localhost:5173`, backend (Swagger em `/docs`) em `http://localhost:3000` e PostgreSQL em `localhost:5432`. Migrations e seed do admin rodam no boot do backend. Para encerrar: `docker compose down`.

> Não suba o compose standalone de um app (`docker compose up` dentro de `apps/<app>/`) junto com a stack da raiz — o frontend dos dois disputa a mesma porta 5173 do host.

### Opção B — Desenvolvimento local (app por app)

**Banco de dados** — em `apps/backend/`:

```bash
cd apps/backend
docker compose up -d postgres        # só o Postgres de dev (5432) — sem o
                                     #   serviço backend, que disputaria a
                                     #   porta 3000 com o pnpm start:dev
cp .env.example .env
```

**Backend** — ainda em `apps/backend/`:

```bash
pnpm install
pnpm start:dev                        # http://localhost:3000
```

**Frontend** — em outro terminal, em `apps/frontend/`:

```bash
cd ../frontend                        # ou abra apps/frontend em outro terminal
pnpm install
pnpm dev                              # http://localhost:5173
```

Comandos úteis por app (rodar dentro de `apps/<app>/`): `pnpm lint`, `pnpm build`; no backend também `pnpm format`, `pnpm test` (unitários) e `pnpm test:e2e` — este exige o Postgres efêmero da porta 5433, que sobe com `docker compose --profile test up -d --wait postgres-test` (nunca rode e2e contra o Postgres de dev da 5432; os testes fazem `TRUNCATE`). Para migrations e Drizzle Studio via `pnpm db:*`, exporte `DATABASE_URL` antes (ver [AGENTS.md do backend](./apps/backend/AGENTS.md)).

## 🧪 Testes funcionais automatizados (Entrega Única)

Duas suítes cobrem o sistema — interface (UI) e API — sobre a stack descrita em "Como rodar" (o backend precisa estar de pé; a suíte de UI sobe o frontend sozinha):

| Suíte | Ferramenta | Onde fica | Cobre |
|---|---|---|---|
| **Interface (UI)** | Playwright | `apps/frontend/tests/` | **3 fluxos críticos** — cadastro/login/logout, criação de receita e detalhe/exclusão (com ingredientes, passos) — em 36 testes com cenários negativos, chromium + firefox |
| **API** | Postman + Newman | `apps/backend/postman/` | **16 endpoints** em 33 requisições, com verificação de status, corpo e headers, incluindo 7 cenários de erro (400, 401, 403, 404, 409) |

```bash
# 0. Stack de pé (uma vez): na raiz do monorepo
docker compose up -d --wait

# 1. Suíte de UI — em apps/frontend/ (instalação uma-vez:
#    pnpm install && pnpm exec playwright install --with-deps)
cd apps/frontend && pnpm test:e2e            # o Playwright sobe o frontend sozinho

# 2. Suíte de API — em apps/backend/postman/
cd ../backend/postman
pnpm dlx newman run recipes-app.postman_collection.json \
  --environment recipes-app.postman_environment.json \
  --reporters cli,junit --reporter-junit-export evidence/junit.xml
```

Detalhes completos de cada suíte (pré-requisitos, variáveis, relatório HTML, cenários e rastreabilidade): [README do frontend](./apps/frontend/README.md) e [README da suíte de API](./apps/backend/postman/README.md).

A **tabela de rastreabilidade** completa (Caso de teste → técnica, risco, pré-condições, passos, resultado esperado e o teste automatizado associado) está em [`docs/rastreabilidade/Matriz - CT's - TestesAutomaticos.xlsx`](./docs/rastreabilidade) — as tabelas resumidas da cobertura por suite estão nos READMEs das suítes e o relatório consolidado de qualidade em [`docs/relatorio-qualidade.md`](./docs/relatorio-qualidade.md).

### Evidência de execução

Versionadas no repositório, com a última execução local (10/12/2026, todas verdes):

- [`apps/frontend/evidence/`](./apps/frontend/evidence) — JUnit XML + log da suíte de UI: **72 execuções, 0 falhas** (36 testes × chromium/firefox).
- [`apps/backend/postman/evidence/`](./apps/backend/postman/evidence) — JUnit XML + log do Newman: **33/33 requisições, 42/42 asserções, 0 falhas**.
- `postman/evidence/rf04-api-e2e.junit.xml` — JUnit XML da suíte e2e do backend (Vitest + supertest): **72 testes, 0 falhas**.
- [`apps/backend/evidence/cobertura/`](./apps/backend/evidence/cobertura) — relatório de cobertura (V8) da suíte e2e: **90,93% de statements** global, ≥ 71% em cada módulo testado ([resumo](./apps/backend/evidence/cobertura/README.md)).

## 🎁 Extras (itens opcionais da Entrega Única)

Bônus entregues, cada um com evidência versionada (a nota base + extras fica limitada a 10):

| Item extra | Bônus | Evidência onde está |
|---|---|---|
| Testes de unidade | +0,5 | Suíte Vitest do backend — **44 testes em 7 arquivos** cobrindo ≥ 3 módulos (`AuthService`, `UsersService`, `RecipesService`, `JwtAuthGuard`, validadores de DTO): `pnpm test` em `apps/backend/`; specs ao lado do código (`*.spec.ts`). |
| Cobertura de código | +0,5 | Relatório V8 da suíte e2e: **90,93% de statements** global, todos os módulos testados ≥ 71% — [`apps/backend/evidence/cobertura/`](./apps/backend/evidence/cobertura) (com instruções de reprodução no `README.md` interno). |
| Mocks ou stubs | +0,25 | Os specs unitários isolam a dependência externa: o banco (`DRIZZLE`) é substituído por stubs encadeados em `users.service.spec.ts`, `recipes.service.spec.ts`, `auth.service.spec.ts` e `jwt-auth.guard.spec.ts` — nenhum Postgres no teste unitário. |
| Pipeline de CI/CD | +0,75 | GitHub Actions (`.github/workflows/ci.yml`) executando as **duas suítes** (Newman + Playwright) a cada push/PR, com o [badge de status](https://github.com/guighm/recipes-app-2/actions/workflows/ci.yml/badge.svg?branch=trunk) no topo deste README e relatórios publicados como artefatos. |
| TDD | +0,5 | Histórico de commits mostra os ciclos red→green nas funcionalidades: os testes e2e entraram primeiro alinhados à matriz (`test: alinha as suítes ... aos fluxos da matriz` — **13 testes vermelhos** nos 7 comportamentos divergentes) e, na sequência, um commit por correção (`fix(backend): sanidade de registro…` e `feat(backend): invalidação de sessão com token_version…`); o padrão também aparece nas entregas anteriores (ex.: `test(backend): atualiza testes do modulo 4` → `fix: escopo da listagem de receitas…`). |
| Relatório de qualidade | +0,5 | [`docs/relatorio-qualidade.md`](./docs/relatorio-qualidade.md) — métricas consolidadas das quatro suítes + cobertura, 8 defeitos encontrados pelos testes com status de correção e análise crítica dos tradeoffs. |

As **duas suítes** também rodam no CI a cada push/PR — GitHub Actions (`.github/workflows/ci.yml`), com badge de status no topo deste README: o job `ui-tests` (Playwright) publica o relatório HTML como artefato e o job `api-tests` (Newman) publica o JUnit XML.

## 📁 Estrutura do projeto

```
.
├── apps/
│   ├── backend/        # API REST (NestJS + Drizzle ORM + PostgreSQL)
│   └── frontend/       # SPA (React 19 + Vite)
├── compose.yaml        # stack completa — inclui os composes dos dois apps
├── .env.example        # variáveis de ambiente da stack Docker (raiz)
├── AGENTS.md           # convenções do monorepo (leia junto com os AGENTS.md dos apps)
└── docs/               # matriz de rastreabilidade (rastreabilidade/) e
                         #   relatório de qualidade (relatorio-qualidade.md)
```

Cada app tem seu próprio `README.md`, `AGENTS.md`, `compose.yaml`, `.env.example` e `pnpm-lock.yaml` — detalhes de comandos, módulos, rotas e Docker estão neles:

- [`apps/backend/AGENTS.md`](./apps/backend/AGENTS.md) — módulos, mapa de rotas, auth, env, migrations, uploads, testes, Docker.
- [`apps/frontend/AGENTS.md`](./apps/frontend/AGENTS.md) — estrutura `core/` + `features/`, cliente HTTP, estado, formulários, tema, rotas.

## 👨‍💻 Autor

<table>
  <tr>
    <td align="center">
    <a href="https://github.com/guighm">
        <img src="https://avatars.githubusercontent.com/guighm" width="100px;" alt="Foto de Guilherme Moraes"/><br />
        <sub><b>Guilherme Moraes</b></sub>
        </a>
    </td>
  </tr>
</table>
