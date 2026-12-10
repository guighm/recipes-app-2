import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDb } from './utils/setup-app.js';

interface RegistrationPayload {
  name: string;
  email: string;
  password: string;
  avatarUrl: string;
}

const validRegistration = (
  overrides: Partial<RegistrationPayload> = {},
): RegistrationPayload => ({
  name: 'Maria',
  email: 'maria@email.com',
  password: 'Str0ng!Pass',
  avatarUrl: 'https://example.com/avatar.png',
  ...overrides,
});

describe('User registration (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    ({ app } = await createTestApp());
    await resetDb(app);
  });

  it('rejects an empty or missing name and accepts one character', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/users/register')
      .send(validRegistration({ name: '', email: 'empty-name@email.com' }))
      .expect(400);

    const missingName = validRegistration({ email: 'missing-name@email.com' });
    Reflect.deleteProperty(missingName, 'name');
    await request(server).post('/users/register').send(missingName).expect(400);

    const response = await request(server)
      .post('/users/register')
      .send(validRegistration({ name: 'A', email: 'one-character@email.com' }))
      .expect(201);
    expect(response.body.name).toBe('A');
  });

  it('accepts a 255-character name and rejects 256 characters', async () => {
    const server = app.getHttpServer();

    const response = await request(server)
      .post('/users/register')
      .send(
        validRegistration({
          name: 'A'.repeat(255),
          email: 'name-limit@email.com',
        }),
      )
      .expect(201);
    expect(response.body.name).toHaveLength(255);

    await request(server)
      .post('/users/register')
      .send(
        validRegistration({
          name: 'A'.repeat(256),
          email: 'name-over-limit@email.com',
        }),
      )
      .expect(400);
  });

  it('accepts a 255-character email and rejects 256 characters', async () => {
    const server = app.getHttpServer();
    const email255 = `${'a'.repeat(243)}@example.com`;
    const email256 = `${'a'.repeat(244)}@example.com`;

    await request(server)
      .post('/users/register')
      .send(validRegistration({ email: email255 }))
      .expect(201);

    await request(server)
      .post('/users/register')
      .send(validRegistration({ email: email256 }))
      .expect(400);
  });

  it.each([
    '',
    'ritaemail.com',
    'rita@',
    'rita@email',
    'rita souza@email.com',
    'ritá@email.com',
    'rita@@email.com',
  ])('rejects invalid registration email %s', async (email) => {
    await request(app.getHttpServer())
      .post('/users/register')
      .send(validRegistration({ email }))
      .expect(400);
  });

  it('rejects a seven-character password and accepts eight valid characters', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/users/register')
      .send(
        validRegistration({
          email: 'password-seven@email.com',
          password: 'Aa1!bcd',
        }),
      )
      .expect(400);

    await request(server)
      .post('/users/register')
      .send(
        validRegistration({
          email: 'password-eight@email.com',
          password: 'Aa1!bcde',
        }),
      )
      .expect(201);
  });

  it('accepts a 72-character password and rejects 73 characters', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/users/register')
      .send(
        validRegistration({
          email: 'password-72@email.com',
          password: `Aa1!${'a'.repeat(68)}`,
        }),
      )
      .expect(201);

    await request(server)
      .post('/users/register')
      .send(
        validRegistration({
          email: 'password-73@email.com',
          password: `Aa1!${'a'.repeat(69)}`,
        }),
      )
      .expect(400);
  });

  it.each([
    ['lowercase letter', 'AA1!BCDE'],
    ['uppercase letter', 'aa1!bcde'],
    ['digit', 'Aa!bcdef'],
    ['special character', 'Aa1bcdef'],
  ])('rejects a password without a %s', async (_requirement, password) => {
    await request(app.getHttpServer())
      .post('/users/register')
      .send(validRegistration({ password }))
      .expect(400);
  });

  it.each([
    ['embedded', 'Aa1!bc de'],
    ['leading', ' Aa1!bcde'],
    ['trailing', 'Aa1!bcde '],
  ])('rejects a password with %s whitespace', async (_position, password) => {
    await request(app.getHttpServer())
      .post('/users/register')
      .send(validRegistration({ password }))
      .expect(400);
  });

  it.each(['        ', '!@#$%^&*'])('rejects password %s', async (password) => {
    await request(app.getHttpServer())
      .post('/users/register')
      .send(validRegistration({ password }))
      .expect(400);
  });

  it('requires avatarUrl and enforces the 255-character maximum', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/users/register')
      .send(
        validRegistration({ email: 'empty-avatar@email.com', avatarUrl: '' }),
      )
      .expect(400);

    const missingAvatar = validRegistration({
      email: 'missing-avatar@email.com',
    });
    Reflect.deleteProperty(missingAvatar, 'avatarUrl');
    await request(server)
      .post('/users/register')
      .send(missingAvatar)
      .expect(400);

    await request(server)
      .post('/users/register')
      .send(
        validRegistration({
          email: 'long-avatar@email.com',
          avatarUrl: 'a'.repeat(256),
        }),
      )
      .expect(400);
  });

  it('validates password before checking whether the email is already registered', () => {
    return request(app.getHttpServer())
      .post('/users/register')
      .send(
        validRegistration({ email: 'admin@email.com', password: 'invalid' }),
      )
      .expect(400);
  });

  it.each(['RITA@email.com', 'Rita@Email.com', ' rita@email.com '])(
    'returns 409 for a duplicate email variant %s',
    async (email) => {
      const server = app.getHttpServer();

      await request(server)
        .post('/users/register')
        .send(validRegistration({ email: 'rita@email.com' }))
        .expect(201);

      await request(server)
        .post('/users/register')
        .send(validRegistration({ email }))
        .expect(409);
    },
  );

  it('keeps registration public when an invalid bearer token is supplied', () => {
    return request(app.getHttpServer())
      .post('/users/register')
      .set('Authorization', 'Bearer invalid-token')
      .send(validRegistration())
      .expect(201);
  });

  it('rejects PATCH /users/me without authentication', () => {
    return request(app.getHttpServer())
      .patch('/users/me')
      .send({ name: 'Updated name' })
      .expect(401);
  });

  it('exposes password confirmation in the registration OpenAPI schema', async () => {
    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const properties =
      response.body.components.schemas.CreateUserDto?.properties;

    expect(properties).toHaveProperty('confirmPassword');
  });

  afterEach(async () => {
    await app.close();
  });
});
