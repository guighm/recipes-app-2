import { test as base } from '@playwright/test';
import { deleteAccount, newUser, registerUser, type TestUser } from './api';

type Fixtures = {
  /**
   * Usuário de teste novo, pré-registrado via API (rápido, já que a maioria
   * dos testes não está executando o cadastro). A conta é apagada no fim do
   * teste — em sucesso ou falha — mantendo o banco limpo e os testes
   * independentes entre si.
   */
  testUser: TestUser;
};

export const test = base.extend<Fixtures>({
  // O segundo parâmetro da API de fixtures é o `use` do Playwright; aqui ele
  // se chama `run` para não conflitar com rules-of-hooks do oxlint.
  testUser: async ({ request }, run) => {
    const user = newUser();
    await registerUser(request, user);
    await run(user);
    await deleteAccount(request, user);
  },
});

export { expect } from '@playwright/test';
