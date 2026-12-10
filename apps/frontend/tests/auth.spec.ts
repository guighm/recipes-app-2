import { deleteAccount, newUser, type TestUser } from './support/api';
import { expect, test } from './support/fixtures';
import { loginViaUi, signInForm, signUpForm } from './support/ui';
import type { Page } from '@playwright/test';

async function expectInvalidLoginEmail(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  const form = signInForm(page);
  await form.getByLabel('E-mail').fill(email);
  await form.getByLabel(/^Password\b/).fill('not-empty');

  await expect(form.getByText('Enter a valid e-mail.')).toBeVisible();
  await expect(form.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  await expect(page).toHaveURL('/login');
}

test.describe('Fluxo 1 — Cadastro, login e logout', () => {
  test('cadastra uma conta nova e cai na tela de login', async ({ page, request }) => {
    const user: TestUser = newUser();
    try {
      await page.goto('/login');
      await page.getByRole('tab', { name: 'Sign up' }).click();
      await expect(page).toHaveURL('/register');

      const form = signUpForm(page);
      await form.getByLabel('Name').fill(user.name);
      await form.getByLabel('E-mail').fill(user.email);
      await form.getByLabel(/^Password\b/).fill(user.password);
      await form.getByLabel('Confirm password').fill(user.password);
      await form.getByLabel('Avatar URL').fill(user.avatarUrl);
      await form.getByRole('button', { name: 'Create account' }).click();

      // O cadastro redireciona para o login, sem auto-login.
      await expect(page).toHaveURL('/login');
      await expect(page.getByRole('tab', { name: 'Sign in' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    } finally {
      await deleteAccount(request, user);
    }
  });

  test('exibe o campo de confirmação de senha no cadastro', async ({ page }) => {
    await page.goto('/register');

    await expect(signUpForm(page).getByLabel('Confirm password')).toBeVisible();
  });

  test('bloqueia o cadastro quando a confirmação de senha diverge', async ({ page }) => {
    await page.goto('/register');
    const form = signUpForm(page);
    await form.getByLabel('Name').fill('Senha divergente');
    await form.getByLabel('E-mail').fill('senha-divergente@example.com');
    await form.getByLabel(/^Password\b/).fill('T0p!Secreto');
    await form.getByLabel('Avatar URL').fill('https://example.com/avatar.png');

    const confirmation = form.getByLabel('Confirm password');
    await expect(confirmation).toBeVisible();
    await confirmation.fill('T0p!Secreta');

    await expect(form.getByRole('button', { name: 'Create account' })).toBeDisabled();
    await expect(page).toHaveURL('/register');
  });

  test('completa cadastro, login e acesso à conta', async ({ page, request }) => {
    const user = newUser();
    try {
      await page.goto('/login');
      await page.getByRole('tab', { name: 'Sign up' }).click();
      const form = signUpForm(page);
      await form.getByLabel('Name').fill(user.name);
      await form.getByLabel('E-mail').fill(user.email);
      await form.getByLabel(/^Password\b/).fill(user.password);
      await form.getByLabel('Confirm password').fill(user.password);
      await form.getByLabel('Avatar URL').fill(user.avatarUrl);
      await form.getByRole('button', { name: 'Create account' }).click();
      await expect(page).toHaveURL('/login');

      await loginViaUi(page, user);
      await page.goto('/account');
      await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
    } finally {
      await deleteAccount(request, user);
    }
  });

  test('redireciona /account para login quando deslogado', async ({ page }) => {
    await page.goto('/account');

    await expect(page).toHaveURL('/login');
    await expect(signInForm(page)).toBeVisible();
  });

  test('entra com credenciais válidas e desloga pelo menu da conta', async ({
    page,
    testUser,
  }) => {
    await loginViaUi(page, testUser);

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();

    // Ao deslogar, o PrivateRoute devolve para o /login (guardando o destino).
    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('tab', { name: 'Sign in' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('redireciona rota protegida para o login quando deslogado', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/login');
    await expect(signInForm(page)).toBeVisible();
  });

  test('recusa senha incorreta com mensagem clara', async ({ page, testUser }) => {
    await page.goto('/login');
    const form = signInForm(page);
    await form.getByLabel('E-mail').fill(testUser.email);
    await form.getByLabel(/^Password\b/).fill('Senha#Errada123');
    await form.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('alert')).toContainText('Invalid e-mail or password.');
    // Continua na tela de login — nada de navegação com credencial inválida.
    await expect(page).toHaveURL('/login');
  });

  test('bloqueia login com senha vazia', async ({ page }) => {
    await page.goto('/login');
    const form = signInForm(page);
    const submit = form.getByRole('button', { name: 'Sign in' });

    await form.getByLabel('E-mail').fill('valid@example.com');
    await form.getByLabel(/^Password\b/).click();
    await form.getByLabel('E-mail').click();

    await expect(form.getByText('This field is required.')).toBeVisible();
    await expect(submit).toBeDisabled();
    await expect(page).toHaveURL('/login');
  });

  test('bloqueia e-mail vazio independentemente dos caracteres da senha', async ({
    page,
  }) => {
    await page.goto('/login');
    const form = signInForm(page);
    const email = form.getByLabel('E-mail');
    const password = form.getByLabel('Password');
    const submit = form.getByRole('button', { name: 'Sign in' });
    const specialPasswords = [
      'oi 123',
      'çá',
      ',;:!#$%*()[]/',
      String.raw`\"'`,
      '_.',
    ];

    await email.click();
    for (const value of specialPasswords) {
      await password.fill(value);
      await expect(form.getByText('This field is required.')).toBeVisible();
      await expect(submit).toBeDisabled();
    }
  });

  const invalidEmailInputs = [
    ['espaços no e-mail', 'first last@example.com'],
    ['acentos no e-mail', 'usuário@example.com'],
    ['cedilha no e-mail', 'ç@example.com'],
    ['exclamação no e-mail', 'user!@example.com'],
    ['cerquilha no e-mail', 'user#@example.com'],
    ['quebra de linha no e-mail', 'user\n@example.com'],
  ] as const;

  for (const [caseName, emailValue] of invalidEmailInputs) {
    test(`rejeita ${caseName} com senha só de espaços`, async ({ page }) => {
      await page.goto('/login');
      const form = signInForm(page);
      const email = form.getByLabel('E-mail');
      const password = form.getByLabel('Password');
      const submit = form.getByRole('button', { name: 'Sign in' });

      await email.fill(emailValue);
      await password.fill('   ');
      await email.click();

      await expect(form.getByText('Enter a valid e-mail.')).toBeVisible();
      await expect(form.getByText('This field is required.')).toBeVisible();
      await expect(submit).toBeDisabled();
    });
  }

  const invalidEmails = [
    ['rejeita e-mail iniciado com maiúscula', 'Ritinha@gmail.com'],
    ['rejeita hífens consecutivos', 'ritinha--@gmail.com'],
    ['rejeita pontos consecutivos', 'ritinha..@gmail.com'],
    ['rejeita e-mail sem arroba', 'ritinhagmail.com'],
    ['rejeita e-mail com múltiplos arrobas', 'ritinha@@gmail.com'],
    ['rejeita e-mail sem domínio', 'ritinha@'],
    ['rejeita e-mail iniciado com ponto', '.ritinha@gmail.com'],
    ['rejeita e-mail terminado com ponto', 'ritinha@gmail.com.'],
  ] as const;

  for (const [caseName, email] of invalidEmails) {
    test(caseName, async ({ page }) => {
      await expectInvalidLoginEmail(page, email);
    });
  }

  test('valida o login: sem envio vazio e erros por campo ao tocar', async ({ page }) => {
    await page.goto('/login');
    const form = signInForm(page);
    const submit = form.getByRole('button', { name: 'Sign in' });

    await expect(submit).toBeDisabled();

    // E-mail inválido — erro revelado no primeiro blur (mode: onTouched).
    await form.getByLabel('E-mail').fill('nao-e-um-email');
    await form.getByLabel(/^Password\b/).click();
    await expect(form.getByText('Enter a valid e-mail.')).toBeVisible();

    // Senha vazia tocada.
    await form.getByLabel('E-mail').click();
    await expect(form.getByText('This field is required.').first()).toBeVisible();
    await expect(submit).toBeDisabled();
  });

  test('bloqueia cadastro com senha abaixo da política', async ({ page }) => {
    await page.goto('/register');
    const form = signUpForm(page);
    await form.getByLabel('Name').fill('Senhas Fracas');
    await form.getByLabel('E-mail').fill('fraca@exemplo.com');
    await form.getByLabel(/^Password\b/).fill('fraca123');
    await form.getByLabel('Avatar URL').fill('https://picsum.photos/seed/fraca/96/96');
    await form.getByLabel('Avatar URL').click();

    await expect(
      form.getByText(/Your password needs at least 8 characters/),
    ).toBeVisible();
    await expect(form.getByRole('button', { name: 'Create account' })).toBeDisabled();
  });

  test('recusa cadastro de e-mail já registrado', async ({ page, testUser }) => {
    await page.goto('/register');
    const form = signUpForm(page);
    await form.getByLabel('Name').fill(testUser.name);
    await form.getByLabel('E-mail').fill(testUser.email);
    await form.getByLabel(/^Password\b/).fill(testUser.password);
    await form.getByLabel('Confirm password').fill(testUser.password);
    await form.getByLabel('Avatar URL').fill(testUser.avatarUrl);
    await form.getByRole('button', { name: 'Create account' }).click();

    const message = 'Email already registered';
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(page).toHaveURL('/register');
  });
});
