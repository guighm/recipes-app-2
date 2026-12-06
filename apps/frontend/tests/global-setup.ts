import { API_URL } from './support/api';

/**
 * Falha cedo — com instrução clara — se o backend não estiver de pé, em vez
 * de deixar cada teste reclamar de rede. O frontend quem cuida é o `webServer`
 * da config (`pnpm dev`). O `/docs` (Swagger) é público e responde sem auth.
 */
export default async function globalSetup(): Promise<void> {
  let backendOk = false;
  try {
    backendOk = (await fetch(`${API_URL}/docs`)).ok;
  } catch {
    // backend offline
  }
  if (!backendOk) {
    throw new Error(
      [
        `Backend indisponível em ${API_URL}. A suíte E2E precisa da stack rodando:`,
        '  • Postgres dev + backend:  cd apps/backend && pnpm start:dev',
        '    (o backend roda as migrations e o seed do admin no boot)',
        '  • ou a stack completa via Docker, da raiz do monorepo:',
        '    docker compose up -d --wait',
      ].join('\n'),
    );
  }
}
