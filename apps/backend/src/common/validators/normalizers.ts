import type { TransformFnParams } from 'class-transformer';

/**
 * Remove espaços nas extremidades de campos de texto livres (`name`,
 * `avatarUrl`). Um valor só de espaços vira string vazia, que o `IsNotEmpty`
 * deve recusar.
 */
export function trimText({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Normaliza `email` para a identidade canônica do login: trimmed e em caixa
 * baixa. Aplicado ANTES da validação, um endereço variando só a caixa ou com
 * espaços nas extremidades deixa de falhar por formato e chega na verificação
 * de duplicidade (409), como a matriz exige [CT-03-18, CT-04-07].
 */
export function normalizeEmail({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}
