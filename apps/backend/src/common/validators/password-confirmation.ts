import {
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';

/**
 * Exige que `confirmPassword` seja idêntica à `password` do mesmo corpo.
 * A divergência é bloqueada no cliente [CT-03-21]; na API, o campo é opcional
 * (clientes antigos podem não enviá-lo) — mas, quando enviado, tem de casar.
 */
@ValidatorConstraint({ name: 'passwordConfirmationMatches', async: false })
export class PasswordConfirmationMatchesConstraint implements ValidatorConstraintInterface {
  validate(confirmation: string, args: ValidationArguments): boolean {
    return confirmation === (args.object as { password?: string }).password;
  }

  defaultMessage(): string {
    return 'Password confirmation must match the password';
  }
}
