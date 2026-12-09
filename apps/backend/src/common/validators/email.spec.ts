import { EMAIL_PATTERN } from './email.js';

describe('EMAIL_PATTERN', () => {
  it('accepts a lowercase address with supported separators', () => {
    expect(EMAIL_PATTERN.test('ritinha.silva-1@example.com')).toBe(true);
  });

  it.each([
    'Ritinha@gmail.com',
    'ritinha--@gmail.com',
    'ritinha..@gmail.com',
    'user!@example.com',
    'user#@example.com',
    'first last@example.com',
    'usuário@example.com',
  ])('rejects invalid address %s', (email) => {
    expect(EMAIL_PATTERN.test(email)).toBe(false);
  });
});
