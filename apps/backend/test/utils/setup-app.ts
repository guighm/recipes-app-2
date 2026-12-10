import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import { AppModule } from '../../src/app.module.js';
import {
  DRIZZLE,
  type Database,
} from '../../src/database/database.provider.js';
import { SeedService } from '../../src/database/seed.service.js';

export async function createTestApp(): Promise<{
  app: INestApplication;
  db: Database;
}> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // Mesma montagem do main.ts: alguns e2e inspecionam o OpenAPI em /docs-json
  // (ex.: o schema de registro expõe confirmPassword [CT-03-20]).
  const config = new DocumentBuilder()
    .setTitle('Recipes API')
    .setDescription('Recipes application API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));

  await app.init();

  const db = app.get<Database>(DRIZZLE);
  return { app, db };
}

export async function resetDb(app: INestApplication): Promise<void> {
  const db = app.get<Database>(DRIZZLE);
  await db.execute(
    sql`TRUNCATE steps, ingredients, recipes, users RESTART IDENTITY CASCADE`,
  );
  // Re-seed the admin user wiped by the truncate
  await app.get(SeedService).seed();
}

export async function login(
  app: INestApplication,
  email: string,
  password: string,
): Promise<string> {
  const { default: request } = await import('supertest');
  const response = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ email, password });

  return response.body.accessToken as string;
}
