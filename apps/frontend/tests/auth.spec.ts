import { deleteAccount, newUser, type TestUser } from './support/api';
import { loginViaUi, signInForm, signUpForm } from './support/ui';
import { expect, test } from './support/fixtures';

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
      await form.getByLabel('Password').fill(user.password);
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
    await form.getByLabel('Password').fill('Senha#Errada123');
    await form.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('alert')).toContainText('Invalid e-mail or password.');
    // Continua na tela de login — nada de navegação com credencial inválida.
    await expect(page).toHaveURL('/login');
  });

  test('valida o login: sem envio vazio e erros por campo ao tocar', async ({ page }) => {
    await page.goto('/login');
    const form = signInForm(page);
    const submit = form.getByRole('button', { name: 'Sign in' });

    await expect(submit).toBeDisabled();

    // E-mail inválido — erro revelado no primeiro blur (mode: onTouched).
    await form.getByLabel('E-mail').fill('nao-e-um-email');
    await form.getByLabel('Password').click();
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
    await form.getByLabel('Password').fill('fraca123');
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
    await form.getByLabel('Password').fill(testUser.password);
    await form.getByLabel('Avatar URL').fill(testUser.avatarUrl);
    await form.getByRole('button', { name: 'Create account' }).click();

    const message = 'Email already registered';
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(page).toHaveURL('/register');
  });
});
