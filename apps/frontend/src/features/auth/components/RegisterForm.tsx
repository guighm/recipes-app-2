import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router';
import type { RegisterDTO } from '../types/user';
import { apiFetch, errorMessage } from '@/core/config/api';
import { EMAIL_MAX_LENGTH, EMAIL_PATTERN } from '@/core/validation/email';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_REQUIREMENTS_MESSAGE,
  isPasswordValid,
} from '@/core/validation/password';
import Asterisk from '@/core/components/Asterisk';
import { TextField } from '@/core/components/ui/Field';
import { Button } from '@/core/components/ui/Button';
import ErrorMessage from '@/core/components/ErrorMessage';

const NAME_MAX_LENGTH = 255;
const AVATAR_URL_MAX_LENGTH = 255;

// Mirrors the backend's CreateUserDto: every field is required.
const registerSchema = z.object({
  name: z.string().min(1, 'This field is required.').max(NAME_MAX_LENGTH),
  email: z
    .string()
    .min(1, 'This field is required.')
    .max(EMAIL_MAX_LENGTH)
    .regex(EMAIL_PATTERN, 'Enter a valid e-mail.'),
  password: z
    .string()
    .max(PASSWORD_MAX_LENGTH)
    .refine(isPasswordValid, { message: PASSWORD_REQUIREMENTS_MESSAGE }),
  avatarUrl: z.string().min(1, 'This field is required.').max(AVATAR_URL_MAX_LENGTH),
});

// A confirmação é valida apenas no formulário (o backend não a recebe).
const registerFormSchema = registerSchema
  .extend({
    confirmPassword: z
      .string()
      .min(1, 'This field is required.')
      .max(PASSWORD_MAX_LENGTH),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match.",
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerFormSchema>;

export default function RegisterForm() {
  const navigate = useNavigate();
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    mode: 'onTouched',
  });

  const onSubmit = async ({ password, name, email, avatarUrl }: RegisterFormValues) => {
    const dto: RegisterDTO = { name, email, password, avatarUrl };
    setApiError(null);
    try {
      await apiFetch('/users/register', {
        method: 'POST',
        body: JSON.stringify(dto),
      });
      navigate('/login');
    } catch (error) {
      setApiError(errorMessage(error));
    }
  };

  return (
    <div className="flex flex-col gap-[1.3rem]">
      <p className="text-[0.8rem] text-ink-soft">
        Required fields are marked (<Asterisk />)
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-[1.1rem]">
        <TextField
          label="Name"
          placeholder="Your name"
          required
          maxLength={NAME_MAX_LENGTH}
          registration={register('name')}
          error={errors.name?.message}
        />
        <TextField
          label="E-mail"
          type="email"
          placeholder="you@email.com"
          required
          maxLength={EMAIL_MAX_LENGTH}
          registration={register('email')}
          error={errors.email?.message}
        />
        <TextField
          label="Password"
          type="password"
          placeholder="Create a password"
          required
          maxLength={PASSWORD_MAX_LENGTH}
          registration={register('password')}
          error={errors.password?.message}
        />
        <TextField
          label="Confirm password"
          type="password"
          placeholder="Repeat the password"
          required
          maxLength={PASSWORD_MAX_LENGTH}
          registration={register('confirmPassword')}
          error={errors.confirmPassword?.message}
        />
        <TextField
          label="Avatar URL"
          placeholder="https://…"
          required
          maxLength={AVATAR_URL_MAX_LENGTH}
          registration={register('avatarUrl')}
          error={errors.avatarUrl?.message}
        />
        <Button type="submit" variant="primary" disabled={!isValid || isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
        {apiError && <ErrorMessage message={apiError} />}
      </form>
    </div>
  );
}
