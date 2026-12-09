# Frontend — Recipe Notebook

SPA em React 19 + TypeScript + Vite, frontend do monorepo `recipes-app-2` (API NestJS em `../backend`). Detalhes de arquitetura e comandos de dev/build/lint: [`AGENTS.md`](./AGENTS.md).

## Testes E2E (Playwright)

Suíte de testes funcionais de UI cobrindo **3 fluxos críticos** do sistema (com cenários negativos em cada um):

| Arquivo | Fluxo |
| --- | --- |
| `tests/auth.spec.ts` | **Cadastro, login e logout** — criação de conta via UI, login válido + logout pelo menu, recusa de senha incorreta, validação client-side do login/senha fraca, e-mail duplicado (409) e proteção de rota (`PrivateRoute`). |
| `tests/recipes.spec.ts` | **Criar receita** — publicação via formulário, persistência visível no caderno, bloqueio de envio com campos vazios. |
| `tests/recipes.spec.ts` | **Detalhe, ingredientes, passos e exclusão** — adicionar ingrediente/passo pelos dialogs, exclusão com confirmação destrutiva (verificada também no backend) e aviso de *sign in* para visitantes na `/recipe/:id`. |

### Pré-requisitos

Os testes exercitam a stack inteira (frontend + API + banco), então precisam dela rodando:

1. **Postgres dev + backend**
   ```bash
   # pela raiz do monorepo (Postgres 5432 + backend 3000)
   docker compose up -d --wait backend
   # ou, sem Docker: Postgres na 5432 e depois
   cd apps/backend && pnpm start:dev   # roda migrations + seed do admin no boot
   ```
2. **Frontend** — não precisa subir manualmente: o `webServer` da config Playwright executa `pnpm dev` sozinho (e reusa um servidor já rodando na 5173, fora de CI). Se o `VITE_API_URL` do `.env` apontar para outra porta, ajuste — em dev há fallback para `http://localhost:3000`.

Variáveis de ambiente opcionais (defaults entre parênteses):

- `E2E_BASE_URL` (`http://localhost:5173`) — URL do frontend visível ao navegador.
- `E2E_API_URL` (`http://localhost:3000`) — URL do backend visível ao navegador.

### Execução

```bash
pnpm install
pnpm exec playwright install --with-deps   # apenas na primeira vez: baixa os browsers
pnpm test:e2e          # roda a suíte (chromium + firefox)
pnpm test:e2e --headed # vendo o browser
pnpm exec playwright show-report   # relatório HTML detalhado
```

Filtros úteis: `pnpm test:e2e tests/auth.spec.ts` (um arquivo), `--project=chromium` (um browser), `-g "exclui"` (um teste pelo nome).

### O que a suíte garante

- **Isolamento**: cada teste cria (via API) um usuário com e-mail único e o **apaga no fim** — em sucesso ou falha — junto de receitas/ingredientes/passos em cascata. Os testes são independentes e rodam em paralelo.
- **Mensagens amigáveis**: se o backend não estiver de pé, a suíte falha no `globalSetup` com as instruções para subir a stack.
- **Seletor estável e sem esperas fixas**: forms são escopados pelo botão que só existe neles (os dois painéis de auth ficam montados), cards por título gerado, diálogos por `role` — e todas as asserções usam auto-waiting do Playwright.
- **Evidência**: a cada execução são gerados relatório HTML (`playwright-report/`) e JUnit XML (`test-results/e2e-junit.xml`); em falhas, trace e screenshot são capturados automaticamente. Cópias versionadas da última execução — JUnit XML (**24 testes, 0 falhas** em chromium + firefox) e log completo — ficam em [`evidence/`](./evidence), conforme exigido pela Entrega Única.

### CI

`.github/workflows/ci.yml` (raiz do monorepo) roda a suíte a cada push/PR (badge de status no README da raiz): sobe um serviço Postgres, inicia o backend com migrations, instala os browsers e publica o relatório HTML como artefato do job `ui-tests` — junto do job `api-tests`, que roda a suíte de API (Newman).

## Rastreabilidade (Entrega Única)

Tabela que liga cada teste automatizado desta suíte ao requisito funcional (RF) que ele verifica — os casos são novos em relação à Entrega 1, então vinculam ao requisito, conforme o enunciado da Entrega Única.

| # | Teste automatizado | Requisito verificado | Arquivo |
| --- | --- | --- | --- |
| T01 | Cadastra uma conta nova e cai na tela de login | RF-01 Cadastro de usuário (com redirecionamento para o login, sem auto-login) | `tests/auth.spec.ts` |
| T02 | Bloqueia cadastro com senha abaixo da política | RF-01 Cadastro de usuário (validação client-side da senha) | `tests/auth.spec.ts` |
| T03 | Recusa cadastro de e-mail já registrado | RF-01 Cadastro de usuário (cenário negativo: e-mail duplicado → 409) | `tests/auth.spec.ts` |
| T04 | Entra com credenciais válidas e desloga pelo menu da conta | RF-02 Login · RF-03 Logout | `tests/auth.spec.ts` |
| T05 | Recusa senha incorreta com mensagem clara | RF-02 Login (cenário negativo: credencial inválida) | `tests/auth.spec.ts` |
| T06 | Valida o login: sem envio vazio e erros por campo ao tocar | RF-02 Login (validação client-side do formulário) | `tests/auth.spec.ts` |
| T07 | Redireciona rota protegida para o login quando deslogado | RF-04 Proteção de rotas autenticadas (`PrivateRoute`) | `tests/auth.spec.ts` |
| T08 | Publica uma receita nova e a vê no caderno | RF-06 Criar receita · RF-05 Listar receitas no caderno | `tests/recipes.spec.ts` |
| T09 | Impede publicar receita com campos obrigatórios vazios | RF-06 Criar receita (validação client-side do formulário) | `tests/recipes.spec.ts` |
| T10 | Adiciona ingrediente e passo à receita criada | RF-07 Registrar ingredientes e passos da receita | `tests/recipes.spec.ts` |
| T11 | Exclui uma receita com confirmação explícita | RF-08 Excluir receita (confirmação destrutiva; 404 depois da exclusão) | `tests/recipes.spec.ts` |
| T12 | Página de detalhe pede login para visitantes | RF-04 Proteção de rotas (auto-proteção de `/recipe/:id`) | `tests/recipes.spec.ts` |

> A suíte de **API** (≥5 endpoints) desta cobertura é feita em ferramenta própria (Postman/Newman ou pytest) — esta tabela rastreia somente a suíte de UI em Playwright.

