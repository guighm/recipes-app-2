# Relatório de qualidade — Entrega Única (10/12/2026)

Consolidação de métricas, defeitos encontrados no projeto durante a rodada de
revisão pela matriz de rastreabilidade ([`docs/rastreabilidade/`](./rastreabilidade/))
com o status de correção de cada um, e a análise crítica do conjunto.

## 1. Métricas consolidadas

| Métrica | Valor | Fonte |
|---|---|---|
| Testes unitários (backend, Vitest) | 44 testes · 7 arquivos — verdes | `pnpm test` |
| Testes e2e (backend, Vitest + supertest) | 72 testes — verdes | `pnpm test:e2e` (JUnit: [`postman/evidence/rf04-api-e2e.junit.xml`](../apps/backend/postman/evidence/rf04-api-e2e.junit.xml)) |
| Testes de UI (Playwright) | 36 testes × chromium/firefox = 72 execuções — verdes | [`apps/frontend/evidence/`](../apps/frontend/evidence) |
| Suíte de API (Newman) | 33 requisições · 42 asserções — 0 falhas | [`apps/backend/postman/evidence/`](../apps/backend/postman/evidence) |
| Cobertura (V8, suíte e2e) | **90,93%** statements · 78% branches global | [`apps/backend/evidence/cobertura/`](../apps/backend/evidence/cobertura) |
| Cobertura por módulo testado | users.service 91% · recipes.service 96% · friends.service 71% · guard 100% · auth.service 86% | idem |
| Testes de mutação | Não executados (fora do escopo desta rodada) | — |

## 2. Defeitos encontrados (pelos testes) e status de correção

Os testes e2e do backend codificavam as expectativas da matriz, mas o app não
atendia a 7 comportamentos — a rodada abriu com **13 testes vermelhos**. A
seguir, cada defeito, o caso de teste da matriz que o sinalizou e a correção.

| # | Defeito | Sinalizado por | Status |
|---|---|---|---|
| 1 | Senha com espaço no meio, no início ou no fim era ACEITA no cadastro (201) | CT-03-13 | ✅ Corrigido — `PASSWORD_PATTERN` rejeita qualquer whitespace; paridade replicada no frontend |
| 2 | E-mail era identidade case-sensitive: `RITA@email.com` e ` rita@email.com ` criava segunda conta (201) em vez de 409 | CT-03-18, CT-04-07 | ✅ Corrigido — DTOs normalizam e-mail (trim + caixa baixa) antes da validação; variante colide na unicidade (409) |
| 3 | Nome de perfil composto só de espaços era aceito no `PATCH /users/me` (200) | CT-04-02 | ✅ Corrigido — `name` é trimmed antes de `IsNotEmpty` (400) |
| 4 | Schema OpenAPI do registro não expunha `confirmPassword`; o teste não conseguia nem inspecionar `/docs-json` no e2e | CT-03-20 | ✅ Corrigido — campo no `CreateUserDto` (opcional, validado quando enviado) e Swagger montado também no app de teste |
| 5 | Tokens emitidos antes de uma troca de senha continuavam válidos | CT-04-14 | ✅ Corrigido — coluna `token_version` (migration `0003`), claim `ver` no JWT e conferência no guard em toda rota protegida |
| 6 | Token de conta excluída respondia 404 (do ponto de vista do guard) em vez de 401 | CT-04-23 | ✅ Corrigido — o mesmo guard recusa (401) token de usuário inexistente |
| 7 | Upload de avatar com EXATAMENTE 5 MB era recusado com 413 | CT-04-15 | ✅ Corrigido — limite de 5 MB ficou inclusivo (413 só acima); o `limits.fileSize` do busboy virou backstop (~6 MB), pois corta ao ATINGIR o limite |
| 8 | `GET /recipes/abc` (id não numérico) não estava coberto pela suíte e2e | CT-05-18 | ✅ Corrigido — caso adicionado ao teste de listagem/detalhe (400 via `ParseIntPipe`) |

Status de execução após as correções: **unitários 44/44 · e2e 72/72 ·
UI 72/72 · Newman 42/42 asserções**.

## 3. Análise crítica

- **O principal achado da rodada**: suíte vermelha era sintoma de que os testes
  tinham crescido mais rápido que o app. A disciplina de rodar `pnpm test:e2e`
  com a matriz aberta em paralelo foi o que revelou os itens 1–6 — nenhum dos
  13 erros apareceria nos cenários “felizes” da suíte de UI.
- **Semântica de limites é uma fonte silenciosa de defeitos** (itens 5 e 7): o
  `MaxFileSizeValidator` do Nest usa `size < maxSize` (exclusivo) e o
  `limits.fileSize` do busboy corta no limite exato — os dois lados precisavam
  ser combinados deliberadamente para o 5 MB fechado ser aceito. O caso
  documentado em `users.controller.ts` evita regressão.
- **Invalidação de sessão custa ergonomia**: com `token_version`, qualquer troca
  de senha encerra a sessão vigente (comportamento exigido por CT-04-14).
  O cliente hoje se recupera pelo logout automático em 401, mas um flow de
  “trocar senha sem ser deslogado” (rotação de token na resposta 204) seria a
  evolução natural.
- **Tradeoff do guard**: conferir `token_version` em toda requisição adiciona
  um `SELECT` por chamada. Para o volume do sistema é irrelevante; em escala,
  um cache curto ou a troca para JWT de curta vida + refresh token valeria o
  custo.
- **Divergência intencional documentada**: a tela de login/recadastro ainda
  rejeita visualmente e-mails com caixa alta (padrão client-side), enquanto a
  API normaliza e aceita — a matriz exige 409 na API (CT-03-18) e o bloco
  client-side permanece nos fluxos de RF-01; a discrepância está consciente e
  coberta de ambos os lados.
- **Radar para entregas futuras**: mutation testing (PIT/Stryker) é o único
  critério de qualidade da matriz sem evidência — a cobertura alta da suíte e2e
  (91%) indica bom alvo para rodar.
