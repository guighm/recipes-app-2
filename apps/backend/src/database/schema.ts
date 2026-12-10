import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  // Incrementado a cada troca de senha: o guard recusa tokens cuja versão
  // embutida no JWT difere da vigente [CT-04-14].
  tokenVersion: integer('token_version').notNull().default(0),
  avatarUrl: varchar('avatar_url', { length: 255 }).notNull(),
  createdAt: timestamp('created_at', { precision: 3 }).notNull(),
});

export const recipes = pgTable('recipes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description').notNull(),
  preparationTime: integer('preparation_time').notNull(),
  servings: integer('servings').notNull(),
  difficulty: varchar('difficulty', { length: 255 }).notNull(),
  imageUrl: varchar('image_url', { length: 255 }).notNull(),
  createdAt: timestamp('created_at', { precision: 3 }).notNull(),
});

export const ingredients = pgTable('ingredients', {
  id: serial('id').primaryKey(),
  recipeId: integer('recipe_id')
    .notNull()
    .references(() => recipes.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  quantity: varchar('quantity', { length: 255 }).notNull(),
});

export const steps = pgTable('steps', {
  id: serial('id').primaryKey(),
  recipeId: integer('recipe_id')
    .notNull()
    .references(() => recipes.id, { onDelete: 'cascade' }),
  stepNumber: integer('step_number').notNull(),
  description: text('description').notNull(),
});

export const passwordHistory = pgTable('password_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  password: varchar('password', { length: 255 }).notNull(),
  createdAt: timestamp('created_at', { precision: 3 }).notNull(),
});

export const friendships = pgTable('friendships', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  friendId: integer('friend_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { precision: 3 }).notNull(),
});

// The two tables below are kept for parity with the original Java schema
// (Flyway migrations V5/V6); the application does not use them.
export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
});

export const recipesCategories = pgTable('recipes_categories', {
  id: serial('id').primaryKey(),
  recipeId: integer('recipe_id')
    .notNull()
    .references(() => recipes.id),
  categoryId: integer('category_id')
    .notNull()
    .references(() => categories.id),
});
