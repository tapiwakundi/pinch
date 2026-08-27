import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is required");
}

const parsed = new URL(url);
console.log("connecting to", parsed.hostname);

const sql = neon(url);

await sql`CREATE TABLE IF NOT EXISTS "user" (
  "id" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "email_verified" boolean NOT NULL DEFAULT false,
  "image" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
)`;

await sql`CREATE TABLE IF NOT EXISTS "session" (
  "id" text PRIMARY KEY NOT NULL,
  "expires_at" timestamp NOT NULL,
  "token" text NOT NULL UNIQUE,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now(),
  "ip_address" text,
  "user_agent" text,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
)`;

await sql`CREATE TABLE IF NOT EXISTS "account" (
  "id" text PRIMARY KEY NOT NULL,
  "account_id" text NOT NULL,
  "provider_id" text NOT NULL,
  "issuer" text,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "access_token" text,
  "refresh_token" text,
  "id_token" text,
  "access_token_expires_at" timestamp,
  "refresh_token_expires_at" timestamp,
  "scope" text,
  "password" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
)`;

await sql`CREATE TABLE IF NOT EXISTS "verification" (
  "id" text PRIMARY KEY NOT NULL,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expires_at" timestamp NOT NULL,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
)`;

await sql`CREATE TABLE IF NOT EXISTS "recipes" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "description" text,
  "image_url" text,
  "source_url" text,
  "prep_time_minutes" integer,
  "cook_time_minutes" integer,
  "servings" integer NOT NULL DEFAULT 4,
  "rating" integer,
  "cooked" boolean NOT NULL DEFAULT false,
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
)`;

await sql`CREATE TABLE IF NOT EXISTS "ingredients" (
  "id" text PRIMARY KEY NOT NULL,
  "recipe_id" text NOT NULL REFERENCES "recipes"("id") ON DELETE CASCADE,
  "amount" double precision,
  "unit" text,
  "grams" double precision,
  "name" text NOT NULL,
  "note" text,
  "position" integer NOT NULL
)`;

await sql`CREATE TABLE IF NOT EXISTS "instructions" (
  "id" text PRIMARY KEY NOT NULL,
  "recipe_id" text NOT NULL REFERENCES "recipes"("id") ON DELETE CASCADE,
  "step" integer NOT NULL,
  "text" text NOT NULL
)`;

await sql`CREATE TABLE IF NOT EXISTS "cookbooks" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "color" text NOT NULL DEFAULT '#7CB87C',
  "created_at" timestamp NOT NULL DEFAULT now()
)`;

await sql`CREATE TABLE IF NOT EXISTS "recipe_cookbooks" (
  "recipe_id" text NOT NULL REFERENCES "recipes"("id") ON DELETE CASCADE,
  "cookbook_id" text NOT NULL REFERENCES "cookbooks"("id") ON DELETE CASCADE,
  PRIMARY KEY ("recipe_id", "cookbook_id")
)`;

await sql`CREATE TABLE IF NOT EXISTS "grocery_items" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "recipe_id" text REFERENCES "recipes"("id") ON DELETE SET NULL,
  "name" text NOT NULL,
  "amount" text,
  "checked" boolean NOT NULL DEFAULT false,
  "created_at" timestamp NOT NULL DEFAULT now()
)`;

await sql`CREATE TABLE IF NOT EXISTS "meal_plan_items" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "recipe_id" text NOT NULL REFERENCES "recipes"("id") ON DELETE CASCADE,
  "date" text NOT NULL,
  "meal" text NOT NULL DEFAULT 'dinner'
)`;

await sql`ALTER TABLE "ingredients" ADD COLUMN IF NOT EXISTS "section" text`;
await sql`ALTER TABLE "instructions" ADD COLUMN IF NOT EXISTS "section" text`;

const tables = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`;
console.log(
  "tables ready:",
  tables.map((row) => row.table_name).join(", "),
);
