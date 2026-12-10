# Cobertura de código (Entrega Única — extra "+0,5")

Relatório v8 (Vitest `--coverage`) da suíte e2e do backend (`vitest.config.e2e.ts`,
com o Postgres efêmero da 5433), que é a suíte que exerce os services de ponta a
ponta. Abra `index.html` para o detalhe arquivo a arquivo.

Execução de referência (10/12/2026, 72 testes verdes):

| Métrica | Global | users.service | recipes.service | friends.service | jwt-auth.guard | auth.service |
|---|---|---|---|---|---|---|
| Statements | 90,93% | 91,04% | 95,65% | 71,42% | 100% | 85,71% |
| Branches   | 78,00% | 86,11% | 87,5% | 75% | 92,85% | 62,5% |
| Lines      | 91,17% | 92,42% | 95,65% | — | 100% | 85,71% |

Todos os módulos testados ficam acima do limiar de 70% do critério.
Como reproduzir: `docker compose --profile test up -d --wait postgres-test`
e `pnpm exec vitest run --config vitest.config.e2e.ts --coverage`.
