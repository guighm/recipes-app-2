import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { eq, or } from 'drizzle-orm';
import request from 'supertest';
import {
  ingredients,
  friendships,
  passwordHistory,
  recipes,
  steps,
} from '../src/database/schema.js';
import type { Database } from '../src/database/database.provider.js';
import { createTestApp, resetDb } from './utils/setup-app.js';

const INITIAL_PASSWORD = 'Str0ng!Pass';
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const AVATARS_DIR = join(process.cwd(), 'uploads', 'avatars');
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l54AAAAASUVORK5CYII=',
  'base64',
);

describe('User account (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let userSequence: number;
  let uploadedAvatarPaths: string[];

  beforeEach(async () => {
    ({ app, db } = await createTestApp());
    await resetDb(app);
    userSequence = 0;
    uploadedAvatarPaths = [];
  });

  afterEach(async () => {
    for (const path of uploadedAvatarPaths) {
      await rm(path, { force: true });
    }
    await app.close();
  });

  async function registerUser() {
    const email = `rf04-user-${++userSequence}@example.com`;
    const registered = await request(app.getHttpServer())
      .post('/users/register')
      .send({
        name: `RF04 User ${userSequence}`,
        email,
        password: INITIAL_PASSWORD,
        avatarUrl: 'https://example.com/avatar.png',
      })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: INITIAL_PASSWORD })
      .expect(200);

    return {
      id: registered.body.id as number,
      email,
      token: login.body.accessToken as string,
    };
  }

  function updateProfile(token: string, body: Record<string, unknown>) {
    return request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  }

  function changePassword(
    token: string,
    currentPassword: string,
    newPassword: string,
  ) {
    return request(app.getHttpServer())
      .patch('/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword, newPassword });
  }

  // A troca de senha invalida o token vigente [CT-04-14]; os fluxos que
  // trocam a senha mais de uma vez precisam reautenticar entre as trocas.
  async function relogin(email: string, password: string): Promise<string> {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return login.body.accessToken as string;
  }

  async function uploadAvatar(
    token: string,
    file: Buffer,
    filename: string,
    contentType: string,
    expectedStatus: number,
  ) {
    const response = await request(app.getHttpServer())
      .post('/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', file, { filename, contentType });
    const avatarUrl = response.body?.avatarUrl;
    const match =
      typeof avatarUrl === 'string' &&
      /^\/uploads\/avatars\/([0-9a-f-]{36}\.(?:jpg|png|webp|gif))$/.exec(
        avatarUrl,
      );

    if (match) {
      uploadedAvatarPaths.push(join(AVATARS_DIR, match[1]));
    }

    expect(response.status, JSON.stringify(response.body)).toBe(expectedStatus);
    return response;
  }

  it('updates profile names at the supported boundaries and rejects overlong names', async () => {
    const user = await registerUser();

    await updateProfile(user.token, { name: 'A' })
      .expect(200)
      .expect((response) => expect(response.body.name).toBe('A'));

    const maxName = 'A'.repeat(255);
    await updateProfile(user.token, { name: maxName })
      .expect(200)
      .expect((response) => expect(response.body.name).toBe(maxName));

    await updateProfile(user.token, { name: 'A'.repeat(256) }).expect(400);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200)
      .expect((response) => expect(response.body.name).toBe(maxName));
  });

  it('rejects a profile name consisting only of whitespace', async () => {
    const user = await registerUser();
    const response = await updateProfile(user.token, { name: '   ' });

    expect(response.status).toBe(400);
  });

  it('updates the profile email and allows login with the new address', async () => {
    const user = await registerUser();
    const newEmail = 'rita.nova@example.com';

    await updateProfile(user.token, { email: newEmail })
      .expect(200)
      .expect((response) => expect(response.body.email).toBe(newEmail));

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: newEmail, password: INITIAL_PASSWORD })
      .expect(200);
  });

  it('rejects an email that belongs to another account without changing the profile', async () => {
    const user = await registerUser();
    const otherUser = await registerUser();

    await updateProfile(user.token, { email: otherUser.email }).expect(409);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200)
      .expect((response) => expect(response.body.email).toBe(user.email));
  });

  it('rejects an invalid profile email and leaves the existing email unchanged', async () => {
    const user = await registerUser();

    await updateProfile(user.token, { email: 'rita.nova@' }).expect(400);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200)
      .expect((response) => expect(response.body.email).toBe(user.email));
  });

  it('accepts a profile update that resubmits the current email', async () => {
    const user = await registerUser();

    await updateProfile(user.token, { email: user.email })
      .expect(200)
      .expect((response) => expect(response.body.email).toBe(user.email));
  });

  it.each(['uppercase', 'surrounding spaces'] as const)(
    'rejects a duplicate email variant as a conflict (%s)',
    async (variant) => {
      const user = await registerUser();
      const otherUser = await registerUser();
      const email =
        variant === 'uppercase'
          ? otherUser.email.toUpperCase()
          : ` ${otherUser.email} `;
      const response = await updateProfile(user.token, { email });

      expect(response.status).toBe(409);
    },
  );

  it('changes the password, records its history and accepts the new password', async () => {
    const user = await registerUser();
    const nextPassword = 'NewStr0ng!Pass';

    await changePassword(user.token, INITIAL_PASSWORD, nextPassword).expect(
      204,
    );

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: nextPassword })
      .expect(200);

    const history = await db
      .select()
      .from(passwordHistory)
      .where(eq(passwordHistory.userId, user.id));
    expect(history).toHaveLength(1);
  });

  it('rejects an incorrect current password and preserves the valid password', async () => {
    const user = await registerUser();

    await changePassword(
      user.token,
      'WrongStr0ng!Pass',
      'NewStr0ng!Pass',
    ).expect(401);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: INITIAL_PASSWORD })
      .expect(200);
  });

  it('rejects a new password that does not meet the password policy', async () => {
    const user = await registerUser();

    await changePassword(user.token, INITIAL_PASSWORD, 'abc').expect(400);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: INITIAL_PASSWORD })
      .expect(200);
  });

  it('rejects changing the password to the current password', async () => {
    const user = await registerUser();

    await changePassword(user.token, INITIAL_PASSWORD, INITIAL_PASSWORD).expect(
      409,
    );
  });

  it('rejects a password used earlier in the account history', async () => {
    const user = await registerUser();
    const secondPassword = 'SecondStr0ng!Pass';
    const thirdPassword = 'ThirdStr0ng!Pass';

    await changePassword(user.token, INITIAL_PASSWORD, secondPassword).expect(
      204,
    );
    user.token = await relogin(user.email, secondPassword);
    await changePassword(user.token, secondPassword, thirdPassword).expect(204);
    user.token = await relogin(user.email, thirdPassword);
    await changePassword(user.token, thirdPassword, secondPassword).expect(409);
  });

  it('enforces the minimum and maximum password lengths', async () => {
    const user = await registerUser();
    const password8 = 'Ab1!defg';
    const password72 = `Aa1!${'a'.repeat(68)}`;
    const password73 = `Aa1!${'a'.repeat(69)}`;

    await changePassword(user.token, INITIAL_PASSWORD, 'Ab1!def').expect(400);
    await changePassword(user.token, INITIAL_PASSWORD, password8).expect(204);
    user.token = await relogin(user.email, password8);
    await changePassword(user.token, password8, password72).expect(204);
    user.token = await relogin(user.email, password72);
    await changePassword(user.token, password72, password73).expect(400);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: password72 })
      .expect(200);
  });

  it('invalidates an access token issued before a password change', async () => {
    const user = await registerUser();

    await changePassword(user.token, INITIAL_PASSWORD, 'NewStr0ng!Pass').expect(
      204,
    );

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(401);
  });

  it('accepts avatar files smaller than 5 MB', async () => {
    const user = await registerUser();
    const belowLimit = Buffer.alloc(MAX_AVATAR_SIZE - 1);
    PNG_BYTES.copy(belowLimit);

    const response = await uploadAvatar(
      user.token,
      belowLimit,
      'below-limit.png',
      'image/png',
      201,
    );
    expect(response.body.avatarUrl).toMatch(/^\/uploads\/avatars\/.+\.png$/);
    const avatarPath = uploadedAvatarPaths.at(-1);
    expect(avatarPath).toBeDefined();
    if (avatarPath === undefined) {
      throw new Error('Expected the uploaded avatar to have a local file');
    }
    expect(existsSync(avatarPath)).toBe(true);
  });

  it('accepts an avatar file exactly 5 MB', async () => {
    const user = await registerUser();
    const atLimit = Buffer.alloc(MAX_AVATAR_SIZE);
    PNG_BYTES.copy(atLimit);

    await uploadAvatar(user.token, atLimit, 'at-limit.png', 'image/png', 201);
  });

  it('rejects avatar files larger than 5 MB', async () => {
    const user = await registerUser();
    const overLimit = Buffer.alloc(MAX_AVATAR_SIZE + 1);
    PNG_BYTES.copy(overLimit);
    const acceptedAvatar = await uploadAvatar(
      user.token,
      PNG_BYTES,
      'small.png',
      'image/png',
      201,
    );

    await uploadAvatar(
      user.token,
      overLimit,
      'over-limit.png',
      'image/png',
      413,
    );

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200)
      .expect((response) =>
        expect(response.body.avatarUrl).toBe(acceptedAvatar.body.avatarUrl),
      );
  });

  it('accepts the supported avatar formats and rejects unsupported or empty files', async () => {
    const user = await registerUser();
    const webp = Buffer.concat([
      Buffer.from('RIFF'),
      Buffer.from([0x12, 0, 0, 0]),
      Buffer.from('WEBPVP8 '),
      Buffer.alloc(20),
    ]);
    const supported = [
      [PNG_BYTES, 'avatar.png', 'image/png'],
      [
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]),
        'avatar.jpg',
        'image/jpeg',
      ],
      [webp, 'avatar.webp', 'image/webp'],
      [Buffer.from('GIF89a'), 'avatar.gif', 'image/gif'],
    ] as const;

    let lastValidAvatarUrl = '';
    for (const [file, filename, contentType] of supported) {
      const response = await uploadAvatar(
        user.token,
        file,
        filename,
        contentType,
        201,
      );
      lastValidAvatarUrl = response.body.avatarUrl;
    }

    const unsupported = [
      [Buffer.from('%PDF-1.7'), 'avatar.pdf', 'application/pdf'],
      [Buffer.from('<svg></svg>'), 'avatar.svg', 'image/svg+xml'],
      [Buffer.from('plain text'), 'avatar.txt', 'text/plain'],
      [Buffer.alloc(0), 'empty.png', 'image/png'],
    ] as const;

    for (const [file, filename, contentType] of unsupported) {
      await uploadAvatar(user.token, file, filename, contentType, 400);
    }

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200)
      .expect((response) =>
        expect(response.body.avatarUrl).toBe(lastValidAvatarUrl),
      );
  });

  it('rejects an image MIME type that does not match the file contents', async () => {
    const user = await registerUser();
    const initialProfile = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200);

    await uploadAvatar(
      user.token,
      Buffer.from('not an image'),
      'spoofed.png',
      'image/png',
      400,
    );
    expect(uploadedAvatarPaths).toHaveLength(0);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200)
      .expect((response) =>
        expect(response.body.avatarUrl).toBe(initialProfile.body.avatarUrl),
      );
  });

  it('creates a bidirectional friendship', async () => {
    const user = await registerUser();
    const friend = await registerUser();

    await request(app.getHttpServer())
      .post('/users/me/friends')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ friendId: friend.id })
      .expect(201);

    await request(app.getHttpServer())
      .get('/users/me/friends')
      .set('Authorization', `Bearer ${friend.token}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual([
          expect.objectContaining({ id: user.id }),
        ]);
      });
  });

  it('rejects adding the same friend twice without creating duplicate links', async () => {
    const user = await registerUser();
    const friend = await registerUser();
    const server = app.getHttpServer();

    await request(server)
      .post('/users/me/friends')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ friendId: friend.id })
      .expect(201);

    await request(server)
      .post('/users/me/friends')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ friendId: friend.id })
      .expect(409);

    const userFriends = await db
      .select()
      .from(friendships)
      .where(eq(friendships.userId, user.id));
    const friendFriends = await db
      .select()
      .from(friendships)
      .where(eq(friendships.userId, friend.id));
    expect(userFriends).toHaveLength(1);
    expect(friendFriends).toHaveLength(1);
  });

  it('rejects adding oneself as a friend', async () => {
    const user = await registerUser();

    await request(app.getHttpServer())
      .post('/users/me/friends')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ friendId: user.id })
      .expect(400);
  });

  it('returns not found when adding a nonexistent friend', async () => {
    const user = await registerUser();

    await request(app.getHttpServer())
      .post('/users/me/friends')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ friendId: 99999999 })
      .expect(404);

    await request(app.getHttpServer())
      .get('/users/me/friends')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200)
      .expect([]);
  });

  it('validates friend IDs and rejects IDs that do not identify an existing user', async () => {
    const user = await registerUser();
    const server = app.getHttpServer();

    for (const friendId of [0, -1]) {
      const response = await request(server)
        .post('/users/me/friends')
        .set('Authorization', `Bearer ${user.token}`)
        .send({ friendId });
      expect([400, 404]).toContain(response.status);
    }

    for (const body of [{ friendId: 1.5 }, { friendId: 'abc' }, {}]) {
      await request(server)
        .post('/users/me/friends')
        .set('Authorization', `Bearer ${user.token}`)
        .send(body)
        .expect(400);
    }
  });

  it('deletes the account and rejects subsequent requests with its old token', async () => {
    const user = await registerUser();
    const server = app.getHttpServer();

    await request(server)
      .delete('/users/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(204);

    const responses = await Promise.all([
      request(server)
        .get('/auth/me')
        .set('Authorization', `Bearer ${user.token}`),
      request(server)
        .patch('/users/me')
        .set('Authorization', `Bearer ${user.token}`)
        .send({ name: 'Changed' }),
    ]);
    expect(responses.map((response) => response.status)).toEqual([401, 401]);
  });

  it('cascades account data and removes the uploaded avatar when deleting an account', async () => {
    let user = await registerUser();
    const friend = await registerUser();
    const server = app.getHttpServer();
    const recipe = await request(server)
      .post('/recipes')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        title: 'RF04 recipe',
        description: 'Cascade verification',
        preparationTime: 10,
        servings: 2,
        difficulty: 'easy',
        imageUrl: 'https://example.com/recipe.png',
      })
      .expect(201);

    await request(server)
      .post('/ingredients')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ recipeId: recipe.body.id, name: 'Flour', quantity: '1 cup' })
      .expect(201);
    await request(server)
      .post('/steps')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        recipeId: recipe.body.id,
        stepNumber: 1,
        description: 'Mix',
      })
      .expect(201);
    await request(server)
      .post('/users/me/friends')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ friendId: friend.id })
      .expect(201);
    await changePassword(user.token, INITIAL_PASSWORD, 'NewStr0ng!Pass').expect(
      204,
    );

    // A troca de senha invalida o token emitido antes [CT-04-14]: o teste
    // reautentica e passa a operar com a sessão vigente.
    const reloginResponse = await request(server)
      .post('/auth/login')
      .send({ email: user.email, password: 'NewStr0ng!Pass' })
      .expect(200);
    user = { ...user, token: reloginResponse.body.accessToken as string };

    const avatar = await uploadAvatar(
      user.token,
      PNG_BYTES,
      'cascade.png',
      'image/png',
      201,
    );
    const avatarPath = uploadedAvatarPaths.at(-1);
    expect(avatar.body.avatarUrl).toContain('/uploads/avatars/');
    expect(avatarPath).toBeDefined();
    if (avatarPath === undefined) {
      throw new Error('Expected the uploaded avatar to have a local file');
    }
    expect(existsSync(avatarPath)).toBe(true);

    await request(server)
      .delete('/users/me')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(204);

    expect(
      await db.select().from(recipes).where(eq(recipes.id, recipe.body.id)),
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(ingredients)
        .where(eq(ingredients.recipeId, recipe.body.id)),
    ).toHaveLength(0);
    expect(
      await db.select().from(steps).where(eq(steps.recipeId, recipe.body.id)),
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(friendships)
        .where(
          or(
            eq(friendships.userId, user.id),
            eq(friendships.friendId, user.id),
          ),
        ),
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(passwordHistory)
        .where(eq(passwordHistory.userId, user.id)),
    ).toHaveLength(0);
    expect(existsSync(avatarPath)).toBe(false);

    await request(server)
      .get('/users/me/friends')
      .set('Authorization', `Bearer ${friend.token}`)
      .expect(200)
      .expect([]);
  });
});
