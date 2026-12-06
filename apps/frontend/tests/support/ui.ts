import { expect, type Locator, type Page } from '@playwright/test';
import type { TestUser } from './api';

/**
 * O card de autenticação mantém os dois painéis montados (`keepMounted`),
 * então o E-mail/Password do login e do cadastro coexistem no DOM. Cada form
 * é escopado pelo botão de submit que só existe nele.
 */
export function signInForm(page: Page): Locator {
  return page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Sign in' }) });
}

export function signUpForm(page: Page): Locator {
  return page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Create account' }) });
}

/**
 * Login pelo caminho real do usuário: abas da tela de auth → credenciais →
 * redireciona para `/` (destino guardado por `PrivateRoute`).
 */
export async function loginViaUi(page: Page, user: TestUser): Promise<void> {
  await page.goto('/login');
  const form = signInForm(page);
  await form.getByLabel('E-mail').fill(user.email);
  await form.getByLabel('Password').fill(user.password);
  await form.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Your recipes' })).toBeVisible();
}

/** O Header só mostra o menu da conta para usuários autenticados. */
export function accountMenuTrigger(page: Page): Locator {
  return page.getByRole('button', { name: 'Account menu' });
}
