# Pinch

A recipe box you can fill by pasting a link.

- **Sign in with your phone number.** You get a texted 6-digit code, with no password to forget.
- **Paste a recipe link.** Pinch fetches the page, asks OpenAI to pull out the ingredients and steps, and saves it. Many recipe sites block apps from opening their pages; for those, Pinch asks you to copy the page and paste it in instead.
- Edit recipes, rate them, sort them into **cookbooks**, plan the week on the **meal plan**, and send ingredients to the **grocery list**.
- Everything you save is private to you.

It's a static React app (Vite) on Render, with Supabase for the database, sign-in and the recipe importer, [Pingram](https://www.pingram.io) to send the texts, and OpenAI to read the recipes.

```
apps/web                           React + Vite UI (the only thing Render hosts)
supabase/migrations                tables, security rules, save functions (run in order)
supabase/functions/send-sms        sends sign-in codes through Pingram
supabase/functions/import-recipe   fetches a link (or takes a pasted page), asks OpenAI to structure it, saves it
supabase/config.jsonc              local Supabase settings (test phones, SMS hook)
tests/rls.test.mjs                 privacy tests (pnpm test:db)
render.yaml                        Render Blueprint
```

---

## Setup (about 30 minutes)

### 1. Supabase project (free)

1. [supabase.com](https://supabase.com) → **New project**.
2. **Project Settings** → **Integrations** → **GitHub**: connect this repo, keep **Working directory** as `.`, turn on **Deploy to production**, set **Production branch** to `main`, and **Save**.
   From then on, every push to `main`:
   - applies new files in [`supabase/migrations`](supabase/migrations)
   - deploys the `send-sms` and `import-recipe` functions (declared in [`supabase/config.jsonc`](supabase/config.jsonc))

   Enabling it doesn't deploy what's already there: push a commit afterwards. Auth settings in `config.jsonc` are local-only and are **not** copied to production, because the file has no `remotes` block.

   Without GitHub deploys: `npx supabase login`, `npx supabase link --project-ref <project-ref>`, `npx supabase db push`, `npx supabase functions deploy`. Your project ref is in the Supabase URL: `https://<project-ref>.supabase.co`.
3. **Project Settings** → **API Keys**. Copy the **Project URL** and the **publishable key** (`sb_publishable_…`) for Render.

Never put secrets under `edge_runtime.secrets` in `config.jsonc`: GitHub deploys copy those to production.

### 2. Text messages (Pingram) and recipe import (OpenAI)

The secret keys live in **Supabase**, never in Render. Everything in Render ends up in the public website code.

1. Get a Pingram secret key (`pingram_sk_…`) from [app.pingram.io](https://app.pingram.io) → **API Keys**, and an OpenAI key from [platform.openai.com](https://platform.openai.com) → **API keys**.
2. Check the functions are deployed: Supabase → **Edge Functions** should list `send-sms` and `import-recipe`.
3. Supabase → **Authentication** → **Hooks** → add a **Send SMS** hook:
   - Type: **HTTPS**
   - URL: `https://<project-ref>.supabase.co/functions/v1/send-sms`
   - Click **Generate secret** and copy it (`v1,whsec_…`). Save the hook.
4. Give the functions their three secrets:
   ```bash
   npx supabase secrets set PINGRAM_API_KEY=pingram_sk_... SEND_SMS_HOOK_SECRET='v1,whsec_...' OPENAI_API_KEY=sk-...
   ```
   (or Supabase → **Edge Functions** → **Secrets**)
5. **Authentication** → **Sign In / Providers** → **Phone** → turn it on. You don't need Twilio or another SMS provider, because the hook does the sending.
6. Optional: on the same Phone page, add **test phone numbers** with fixed codes, so you can try sign-in without sending real texts.

### 3. Deploy to Render (free static site)

1. In Render: **New** → **Blueprint** → pick this repo. Render reads [`render.yaml`](render.yaml).
2. When it asks, fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (from step 1.3). Those two only. Click **Apply**.
3. Once it's live, Supabase → **Authentication** → **URL Configuration** → set **Site URL** to your Render address (e.g. `https://pinch.onrender.com`).

Changing a Render environment variable needs a redeploy, because Vite bakes the values in at build time.

---

## Costs

| Piece | Cost |
|---|---|
| Render static site | Free |
| Supabase (database, sign-in, both functions) | Free plan |
| Pingram texts | Free for 100 texts a month, then about $0.01 per text in the US ($0.015 in Canada) |
| OpenAI (`gpt-6-luna`) | About a tenth of a cent per imported recipe |

- **Pingram only texts US and Canadian numbers.** For other countries, swap in a different provider inside `supabase/functions/send-sms/index.ts`. It's the only file that knows about Pingram.
- **US numbers need carrier registration (A2P 10DLC)** before real use. Pingram walks you through it, and it takes a few business days. Until then, sending is limited to testing.
- People stay signed in on their own device, so texts mostly go out when someone uses a new one.

---

## Run it locally

```bash
pnpm install
```

**Against your Supabase project** (simplest): put the two values from step 1.3 in `.env` (see [`.env.example`](.env.example)), then `pnpm dev` and open [http://localhost:5173](http://localhost:5173). Add a test phone number (step 2.6) to sign in without a real text.

**Against a throwaway Supabase in Docker** (no cloud, no texts). You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) running.

```bash
pnpm db:start   # first run downloads ~1–2 GB of images; later starts take seconds
pnpm db:env     # writes .env.development.local pointing the app at local Supabase
pnpm dev        # http://localhost:5173
```

- Sign in with **+1 555 555 0101**, **0102** or **0103** and the code **123456**. Those are test numbers set in [`supabase/config.jsonc`](supabase/config.jsonc).
- Any other number works too. No text is sent; the code is printed in the function log (`SMS_LOG_ONLY`).
- To import recipes from links locally, put an `OPENAI_API_KEY` in `supabase/functions/.env` (created by `pnpm db:start`, git-ignored). The sample recipe works without it.
- `pnpm db:reset` wipes the local database and re-runs the migrations. `pnpm db:stop` shuts it down.
- `pnpm build` ignores `.env.development.local`, so production builds always use the real project's values.

---

## How the privacy works

The website talks to the database straight from the browser, so the rule "you only see and change your own recipes" lives in the database's row-level security, not only in the UI. Someone poking at the API from their browser still can't get past it.

| Who | Can see |
|---|---|
| You | your recipes, cookbooks, meal plan and grocery list |
| Anyone else who is signed in | nothing of yours |
| Signed-out visitors | nothing |

- Saving or editing a whole recipe goes through database functions (`save_recipe`, `update_recipe`), so it either all lands or none of it does.
- The OpenAI key never reaches the browser: links are imported by the `import-recipe` function, which checks who is signed in and saves the recipe as that person.
- Many recipe sites (the ones behind Cloudflare) refuse page requests from cloud servers with a 403, and the function runs on one. The import screen then asks for the page to be pasted. The browser boils the paste down to the recipe part before sending it, because a whole page is about 700 KB and the function stalls on uploads that size.

To check the rules (runs the SQL against an in-process Postgres, no Docker or Supabase needed):

```bash
pnpm test:db
```

To change the database, add a new file to `supabase/migrations` (never edit one that has already been deployed).

---

## Known limits

- **Free Supabase projects pause after 7 days with no activity.** Unpause from the Supabase dashboard (one click), or upgrade if you use it year-round.
- **Anyone with a phone number can sign up**, and every sign-in code costs a text. Supabase rate-limits texts per hour (**Authentication** → **Rate Limits**); turning on CAPTCHA there (**Attack Protection**) stops bots from draining them.
- **Changing your phone number** isn't built in. Someone with a new number signs in as a new person.
