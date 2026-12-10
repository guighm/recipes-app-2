# Testes de API (Entrega Única) — Postman/Newman

Suíte de testes funcionais automatizados da API do backend NestJS, construída como
collection Postman v2.1 com asserções embutidas em cada requisição (`pm.test`).
Cobre **16 endpoints/operações** em **32 requisições**, com verificação de *status*,
de corpo da resposta e de headers (`Location`), incluindo **7 cenários de erro**
(400, 401, 403, 404 e 409).

## Pré-requisitos

- Backend da aplicação em pé em `http://localhost:3000` (variável `baseUrl` do
  environment). Duas formas:
  - **Stack Docker** (raiz do monorepo): `docker compose up -d --wait`
  - **Dev local** (`apps/backend/`): `pnpm start:dev` (exige o Postgres de dev na 5432)
- Para rodar via CLI: **Postman CLI** (`postman`) ou **Newman**
  (`pnpm dlx newman` / `npm i -g newman`).

## Executando no Postman (desktop)

1. Importe `recipes-app.postman_collection.json` e
   `recipes-app.postman_environment.json` (**Import → Files**).
2. Selecione o environment `recipes-app — dev local`.
3. Rode a collection inteira (**Runner** ou botão ▶ na collection) — **não rode
   requisições isoladas**: cada teste guarda ids/tokens em variáveis de coleção
   que os testes seguintes consomem.

A suíte é **idempotente**: cria dois usuários com e-mails derivados do timestamp
atual, exercita todos os fluxos e remove os dois no fim via `DELETE /users/me`.
Não depende de dados pré-existentes nem altera dados de terceiros.

## Executando via Postman CLI

```bash
cd apps/backend/postman
postman collection run recipes-app.postman_collection.json \
  --environment recipes-app.postman_environment.json
```

## Executando via Newman

```bash
cd apps/backend/postman
pnpm dlx newman run recipes-app.postman_collection.json \
  --environment recipes-app.postman_environment.json \
  --reporters cli,junit \
  --reporter-junit-export evidence/junit.xml
```

## Rastreabilidade — teste → requisito

Como a Entrega Única não mapeou casos manuais pré-existentes para a API, cada
teste é rastreado ao **requisito do sistema que ele cobre**, sendo os casos
novos (implementam diretamente o requisito). Requisitos derivados das
funcionalidades documentadas no README e no Swagger (`/docs`):

| Requisito | Descrição |
|---|---|
| REQ-01 | Cadastro de usuário (com validações e e-mail único) |
| REQ-02 | Autenticação (login com JWT, sessão do usuário, proteção de rotas) |
| REQ-03 | Perfil do usuário (edição de nome/e-mail, troca de senha) |
| REQ-04 | Receitas (CRUD, propriedade por usuário, listagem global) |
| REQ-05 | Ingredientes de uma receita |
| REQ-06 | Passos de preparo de uma receita |
| REQ-07 | Amizades entre usuários |
| REQ-08 | Segurança transversal (sem token, recurso alheio, inexistente) |

| Teste (collection) | Endpoint | Verificações | Requisito |
|---|---|---|---|
| R01 | `POST /users/register` | 201, corpo conforme `UserDto`, header `Location: /users/:id` | REQ-01 |
| R02 | `POST /users/register` | 201, usuário B para os testes REQ-07/REQ-08 | REQ-01 |
| R03 | `POST /auth/login` | 200, JWT do usuário B (token para o cenário F06 e Z03) | REQ-02 |
| U04 | `POST /users/register` (e-mail duplicado) | **409** + corpo `ErrorResponseDto` | REQ-01, REQ-08 |
| R04 | `POST /auth/login` | 200, corpo `{id, accessToken}` JWT de 3 partes, id do token = usuário criado | REQ-02 |
| R05 | `POST /auth/login` (senha errada) | **401** + corpo `ErrorResponseDto` | REQ-02 |
| R06 | `GET /auth/me` | 200, todos os campos do perfil, id/e-mail coerentes | REQ-02 |
| G01 | `GET /auth/me` (sem token) | **401** e nenhum dado de usuário exposto | REQ-02, REQ-08 |
| R07 | `PATCH /users/me` | 200, nome alterado, e-mail preservado | REQ-03 |
| P01 | `PATCH /users/me/password` (senha atual errada) | **401** | REQ-03 |
| P02 | `PATCH /users/me/password` (senha repetida) | **409** (histórico/igual à atual) | REQ-03 |
| P03 | `PATCH /users/me/password` | 204 sem corpo | REQ-03 |
| P04 | `POST /auth/login` (nova senha) | 200 — confirma a troca e repassa o novo `accessToken` (a troca de senha invalida a sessão anterior) | REQ-03 |
| F01 | `POST /recipes` | 201, header `Location: /recipes/:id`, `userId` do dono | REQ-04 |
| F02 | `POST /recipes` (`imageUrl` vazio) | **400** apontando o campo `imageUrl` | REQ-04, REQ-08 |
| F03 | `GET /recipes` | 200, lista contém a receita criada (listagem global) | REQ-04 |
| F04 | `GET /recipes/:id` | 200, receita correta por id | REQ-04 |
| F05 | `GET /recipes/99999999` | **404** + corpo `ErrorResponseDto` | REQ-04, REQ-08 |
| F06 | `DELETE /recipes/:id` (outro usuário) | **403** — dono distinto tentando apagar | REQ-04, REQ-08 |
| F07 | `DELETE /recipes/:id` (dono) | 204 sem corpo | REQ-04 |
| F08 | `GET /recipes/:id` (pós-delete) | **404** — exclusão efetivada | REQ-04 |
| I01 | `POST /ingredients` | 201, header `Location: /ingredients/:id`, `recipeId` coerente | REQ-05 |
| I02 | `GET /recipes/:id/ingredients` | 200, ingrediente criado presente, só da receita | REQ-05 |
| S01 | `POST /steps` | 201, header `Location: /steps/:id`, `stepNumber` | REQ-06 |
| S02 | `GET /recipes/:id/steps` | 200, passo criado presente | REQ-06 |
| A01 | `POST /users/me/friends` | 201, perfil do amigo (id/nome/avatar) | REQ-07 |
| A02 | `POST /users/me/friends` (auto-amizade) | **400** (não pode se adicionar) | REQ-07 |
| A03 | `GET /users/me/friends` | 200, exatamente a amizade criada | REQ-07 |
| A04 | `DELETE /users/me/friends/:friendId` | 204 sem corpo | REQ-07 |
| A05 | `GET /users/me/friends` (pós-delete) | 200, lista vazia | REQ-07 |
| Z01 | `DELETE /users/me` | 204 (cleanup do usuário A) | REQ-03 |
| Z02 | `GET /auth/me` (pós-delete) | **401** — o guard recusa o token de um usuário que não existe mais | REQ-02, REQ-08 |
| Z03 | `DELETE /users/me` (usuário B) | 204 (cleanup do usuário B) | REQ-03 |

## Cobertura de endpoints

`POST /auth/login`, `GET /auth/me`, `POST /users/register`, `PATCH /users/me`,
`PATCH /users/me/password`, `DELETE /users/me`, `POST /recipes`, `GET /recipes`,
`GET /recipes/:id`, `DELETE /recipes/:id`, `POST /ingredients`,
`GET /recipes/:id/ingredients`, `POST /steps`, `GET /recipes/:id/steps`,
`POST /users/me/friends`, `GET /users/me/friends`, `DELETE /users/me/friends/:friendId`.

## Evidência de execução

O relatório executável fica em `evidence/`, versionado no repositório:

- `evidence/junit.xml` — JUnit XML da run via Newman (**33 requisições, 0
  falhas e 0 erros**, 42 asserções), executada em 2026-12-09 contra o backend
  Docker local (`http://localhost:3000`).
- `evidence/postman-cli-run.log` — saída completa do Postman CLI na mesma
  collection (33/33 requisições, 42/42 asserções), em 2026-12-09.

No Postman desktop, o Runner mostra o resultado por requisição e também
exporta o relatório de execução.

## Limitações conhecidas

- A suíte depende da ordem das requisições dentro da collection (cada teste
  alimenta variáveis usadas pelos seguintes) — rode sempre a collection
  inteira, e não requisições isoladas.
- `POST /ingredients` e `POST /steps` verificam apenas a existência da receita,
  não o dono (comportamento documentado do backend); a suíte testou o fluxo
  legítimo e o de propriedade fica no `DELETE /recipes/:id`, que é o endpoint
  onde a regra existe.
