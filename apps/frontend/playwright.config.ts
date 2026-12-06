import { defineConfig, devices } from '@playwright/test';

/**
 * Suíte E2E do frontend (Playwright).
 *
 * Pré-requisitos (detalhes no README.md):
 * - Frontend: subido automaticamente pelo `webServer` abaixo (`pnpm dev`, 5173);
 *   fora de CI, um servidor já rodando é reusado.
 * - Backend: precisa estar de pé em `E2E_API_URL` (default 3000) com um
 *   Postgres acessível. O `globalSetup` valida isso e falha cedo com
 *   instruções em vez de acumular erros confusos em cada teste.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';

export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/global-setup.ts',
  fullyParallel: true,
  /* Falha o build em CI se sobrar um `test.only` esquecido. */
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  /* Em CI, um worker por vez: os testes escrevem no Postgres compartilhado. */
  workers: process.env.CI ? 1 : undefined,
  timeout: 30_000,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    /* JUnit XML — evidência de execução consumível fora do HTML. */
    ['junit', { outputFile: 'test-results/e2e-junit.xml' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  expect: { timeout: 10_000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: {
    command: 'pnpm dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
