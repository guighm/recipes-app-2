import { createRecipeViaApi, loginViaApi, newRecipeDraft } from './support/api';
import { loginViaUi } from './support/ui';
import { expect, test } from './support/fixtures';

test.describe('Fluxo 2 — Criar receita', () => {
  test('publica uma receita nova e a vê no caderno', async ({ page, testUser }) => {
    await loginViaUi(page, testUser);
    // `ButtonLink` acessa como button; escopamos ao header da HomePage (o
    // empty state tem outro "New recipe" quando o caderno está vazio).
    await page.locator('main header').getByRole('button', { name: 'New recipe' }).click();
    await expect(page).toHaveURL('/recipe/new');

    const draft = newRecipeDraft();
    await page.getByLabel('Title').fill(draft.title);
    await page.getByLabel('Description').fill(draft.description);
    await page.getByLabel('Preparation time (min)').fill(String(draft.preparationTime));
    await page.getByLabel('Servings').fill(String(draft.servings));
    await page.getByLabel('Difficulty').fill(draft.difficulty);
    await page.getByLabel('Photo URL').fill(draft.imageUrl);

    await page.getByRole('button', { name: 'Publish recipe' }).click();

    // Sucesso → toast + navegação de volta ao caderno.
    await expect(page.getByText('Recipe published')).toBeVisible();
    await expect(page.getByText('It already shows up in your notebook.')).toBeVisible();
    await expect(page).toHaveURL('/');
    const card = page.locator('article').filter({ hasText: draft.title });
    await expect(card).toBeVisible();
    await expect(card.getByText(draft.difficulty)).toBeVisible();
    await expect(card.getByText(`${draft.preparationTime} min`)).toBeVisible();
    await expect(card.getByText('servings', { exact: false })).toContainText(
      String(draft.servings),
    );
  });

  test('impede publicar receita com campos obrigatórios vazios', async ({
    page,
    testUser,
  }) => {
    await loginViaUi(page, testUser);
    await page.goto('/recipe/new');

    const submit = page.getByRole('button', { name: 'Publish recipe' });
    await expect(submit).toBeDisabled();

    // Tocar um campo e sair sem preencher revela o erro (mode: onTouched).
    await page.getByLabel('Title').click();
    await page.getByLabel('Description').click();
    await expect(page.getByText('This field is required.').first()).toBeVisible();
    await expect(submit).toBeDisabled();
  });

  test('rejeita tempo de preparo abaixo do mínimo', async ({ page, testUser }) => {
    await loginViaUi(page, testUser);
    await page.goto('/recipe/new');

    const draft = newRecipeDraft();
    await page.getByLabel('Title').fill(draft.title);
    await page.getByLabel('Description').fill(draft.description);
    await page.getByLabel('Preparation time (min)').fill('0');
    await page.getByLabel('Servings').fill(String(draft.servings));
    await page.getByLabel('Difficulty').fill(draft.difficulty);
    await page.getByLabel('Photo URL').fill(draft.imageUrl);
    await page.getByLabel('Servings').click();

    await expect(page.getByText('Must be at least 1 minute.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish recipe' })).toBeDisabled();
  });
});

test.describe('Fluxo 3 — Detalhe, ingredientes, passos e exclusão', () => {
  test('adiciona ingrediente e passo à receita criada', async ({
    page,
    request,
    testUser,
  }) => {
    const draft = newRecipeDraft();
    const token = await loginViaApi(request, testUser);
    const recipe = await createRecipeViaApi(request, token, draft);

    await loginViaUi(page, testUser);
    await page.goto(`/recipe/${recipe.id}`);
    await expect(page.getByRole('heading', { name: 'Ingredients' })).toBeVisible();
    await expect(page.getByText('No ingredients registered yet.')).toBeVisible();
    await expect(page.getByText('No steps registered yet.')).toBeVisible();

    // Ingrediente via dialog.
    await page.getByRole('button', { name: 'Add ingredient' }).click();
    const ingredientDialog = page.getByRole('dialog', { name: 'Add ingredient' });
    await expect(ingredientDialog.getByText(draft.title)).toBeVisible(); // subtítulo do dialog
    await ingredientDialog.getByLabel('Name').fill('Limão');
    await ingredientDialog.getByLabel('Quantity').fill('3 unidades');
    await ingredientDialog.getByRole('button', { name: 'Save ingredient' }).click();
    await expect(page.getByText('Ingredient added')).toBeVisible();
    await expect(ingredientDialog).toBeHidden();
    await expect(page.getByText('Limão')).toBeVisible();
    await expect(page.getByText('3 unidades')).toBeVisible();
    await expect(page.getByText('No ingredients registered yet.')).toBeHidden();

    // Passo via dialog.
    await page.getByRole('button', { name: 'Add step' }).click();
    const stepDialog = page.getByRole('dialog', { name: 'Add step' });
    await expect(stepDialog.getByText(draft.title)).toBeVisible();
    await stepDialog.getByLabel('Number').fill('1');
    await stepDialog.getByLabel('Description').fill('Preaquecer o forno e preparar a massa.');
    await stepDialog.getByRole('button', { name: 'Save step' }).click();
    await expect(page.getByText('Step added')).toBeVisible();
    await expect(stepDialog).toBeHidden();
    const step = page.locator('ol > li').filter({
      hasText: 'Preaquecer o forno e preparar a massa.',
    });
    await expect(step).toContainText('1');
    await expect(page.getByText('No steps registered yet.')).toBeHidden();
  });

  test('exclui uma receita com confirmação explícita', async ({
    page,
    request,
    testUser,
  }) => {
    const draft = newRecipeDraft();
    const token = await loginViaApi(request, testUser);
    const recipe = await createRecipeViaApi(request, token, draft);

    await loginViaUi(page, testUser);
    const card = page.locator('article').filter({ hasText: draft.title });
    await expect(card).toBeVisible();

    await card.getByRole('button', { name: 'Delete' }).click();

    // Modal de confirmação destrutiva: precisaria de um clique explícito.
    const confirmDialog = page.getByRole('alertdialog');
    await expect(confirmDialog.getByText('Delete recipe')).toBeVisible();
    await expect(
      confirmDialog.getByText('This action is permanent: the recipe leaves the notebook forever.'),
    ).toBeVisible();
    const deleteResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        new URL(response.url()).pathname === `/recipes/${recipe.id}`,
    );
    await confirmDialog.getByRole('button', { name: 'Delete' }).click();
    const deleteResponse = await deleteResponsePromise;

    expect(deleteResponse.status()).toBe(204);
    expect(await deleteResponse.body()).toHaveLength(0);
    await expect(page.getByText('Recipe deleted')).toBeVisible();
    await expect(page.getByText('The notebook has been updated.')).toBeVisible();
    await expect(confirmDialog).toBeHidden();
    await expect(card).toBeHidden();

    // A receita sumiu também do backend (não só da tela): reabrir dá não encontrado.
    await page.goto(`/recipe/${recipe.id}`);
    await expect(page.getByRole('heading', { name: 'Recipe not found!' })).toBeVisible();
  });

  test('mostra ação de retorno para receita inexistente', async ({ page, testUser }) => {
    await loginViaUi(page, testUser);
    await page.goto('/recipe/999999');

    await expect(page.getByRole('heading', { name: 'Recipe not found!' })).toBeVisible();
    await expect(
      page.locator('a').filter({ hasText: 'Back to recipes' }),
    ).toHaveAttribute('href', '/');
  });

  test('mostra o estado vazio para um usuário sem receitas', async ({ page, testUser }) => {
    await loginViaUi(page, testUser);

    await expect(page.getByRole('heading', { name: 'The notebook is empty' })).toBeVisible();
  });

  test('sinaliza uma URL inválida para a imagem da receita', async ({ page, testUser }) => {
    await loginViaUi(page, testUser);
    await page.goto('/recipe/new');

    const draft = newRecipeDraft();
    await page.getByLabel('Title').fill(draft.title);
    await page.getByLabel('Description').fill(draft.description);
    await page.getByLabel('Preparation time (min)').fill(String(draft.preparationTime));
    await page.getByLabel('Servings').fill(String(draft.servings));
    await page.getByLabel('Difficulty').fill(draft.difficulty);
    await page.getByLabel('Photo URL').fill('banana');
    await page.getByLabel('Title').click();

    await expect(page.getByText('Enter a valid image URL.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish recipe' })).toBeDisabled();
  });

  test('página de detalhe pede login para visitantes', async ({ page }) => {
    // A /recipe/:id não usa PrivateRoute: ela se auto-protege com um aviso.
    await page.goto('/recipe/1');
    await expect(page.getByText('Sign in to view the recipe')).toBeVisible();
    await expect(page).toHaveURL(/\/recipe\/1$/);
  });
});
