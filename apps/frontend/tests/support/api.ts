import type { APIRequestContext } from '@playwright/test';

/** URL da API visível ao navegador — espelha o `VITE_API_URL` do bundle. */
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3000';

export interface TestUser {
  name: string;
  email: string;
  password: string;
  avatarUrl: string;
}

export interface RecipeDraft {
  title: string;
  description: string;
  preparationTime: number;
  servings: number;
  difficulty: string;
  imageUrl: string;
}

export interface StoredRecipe extends RecipeDraft {
  id: number;
}

let tagCounter = 0;

/** Tag única por chamada — evita colisões entre testes paralelos e execuções. */
export function uniqueTag(): string {
  tagCounter += 1;
  return `${Date.now().toString(36)}${tagCounter.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Senha válida segundo a regra espelhada: ≥8 chars, maiúscula, minúscula, dígito e especial. */
export const VALID_PASSWORD = 'T0p!Secreto';

/** Usuário de teste com e-mail único (o backend recusa e-mail repetido com 409). */
export function newUser(): TestUser {
  const tag = uniqueTag();
  return {
    name: `Teste E2E ${tag}`,
    email: `e2e-${tag}@example.com`,
    password: VALID_PASSWORD,
    avatarUrl: 'https://picsum.photos/seed/avatar/96/96',
  };
}

/** Rascunho de receita com título único — o card do caderno é localizado por ele. */
export function newRecipeDraft(titlePrefix = 'Receita E2E'): RecipeDraft {
  const tag = uniqueTag();
  return {
    title: `${titlePrefix} ${tag}`,
    description: 'Receita criada automaticamente pela suíte E2E.',
    preparationTime: 45,
    servings: 4,
    difficulty: 'Easy',
    imageUrl: 'https://picsum.photos/seed/recipe/800/500',
  };
}

/** Registra o usuário via API — rápida para o setup de testes que não exercem o cadastro. */
export async function registerUser(api: APIRequestContext, user: TestUser): Promise<void> {
  const res = await api.post(`${API_URL}/users/register`, { data: user });
  if (!res.ok()) {
    throw new Error(`Falha ao registrar usuário de teste (${res.status()}): ${await res.text()}`);
  }
}

/** Login via API; devolve o token JWT para chamadas autenticadas de setup/cleanup. */
export async function loginViaApi(api: APIRequestContext, user: TestUser): Promise<string> {
  const res = await api.post(`${API_URL}/auth/login`, {
    data: { email: user.email, password: user.password },
  });
  if (!res.ok()) {
    throw new Error(`Falha no login de usuário de teste (${res.status()}): ${await res.text()}`);
  }
  const body = (await res.json()) as { accessToken: string };
  return body.accessToken;
}

/**
 * Cleanup best-effort: apaga a conta do usuário (e, em cascata, suas receitas,
 * ingredientes, passos e amizades). Nunca falha o teste — roda inclusive após
 * testes que quebraram no meio.
 */
export async function deleteAccount(api: APIRequestContext, user: TestUser): Promise<void> {
  try {
    const token = await loginViaApi(api, user);
    await api.delete(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // cleanup é best-effort: um 5xx do backend aqui não deve mascarar a falha original
  }
}

/** Cria uma receita via API ligada ao usuário do token, devolvendo o id real. */
export async function createRecipeViaApi(
  api: APIRequestContext,
  token: string,
  draft: RecipeDraft,
): Promise<StoredRecipe> {
  const res = await api.post(`${API_URL}/recipes`, {
    data: draft,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok()) {
    throw new Error(`Falha ao criar receita de teste (${res.status()}): ${await res.text()}`);
  }
  return (await res.json()) as StoredRecipe;
}
