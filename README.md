# Pinch

A recipe box you can fill by pasting a link. React frontend, Express API, Neon Postgres, OpenAI extraction, and Google sign-in through Better Auth — all in a Turborepo monorepo.

```
apps/web     React + Vite UI
apps/api     Express API, Better Auth, OpenAI
packages/db  Drizzle schema + Neon client
```

## Setup

1. Install dependencies:

```bash
pnpm install
```

2. Copy the env file and fill it in:

```bash
cp .env.example .env
```

| Variable | Where it comes from |
| --- | --- |
| `DATABASE_URL` | Neon project connection string |
| `OPENAI_API_KEY` | OpenAI dashboard |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth web client |
| `BETTER_AUTH_URL` / `WEB_ORIGIN` | `http://localhost:5173` for local dev |

Google OAuth authorized redirect URI:

```
http://localhost:5173/api/auth/callback/google
```

3. Push the schema to Neon:

```bash
pnpm db:push
```

4. Start both apps:

```bash
pnpm dev
```

- App: [http://localhost:5173](http://localhost:5173)
- API: [http://localhost:3001](http://localhost:3001)

Sign in with Google, click the orange **+**, and paste a recipe URL (or add the sample red velvet cake). Pinch fetches the page, asks OpenAI to structure it, and stores the recipe in Neon.
