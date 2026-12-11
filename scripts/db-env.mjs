// Writes .env.development.local so `pnpm dev` talks to the local Supabase
// started by `pnpm db:start`. Production builds ignore this file.
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const status = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8' }))
const url = status.API_URL
const key = status.PUBLISHABLE_KEY ?? status.ANON_KEY
if (!url || !key) {
  console.error('Could not read the local Supabase URL/key. Is it running? Try `pnpm db:start`.')
  process.exit(1)
}
writeFileSync(
  '.env.development.local',
  `# Local Supabase (written by pnpm db:env)\nVITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${key}\n`,
)
console.log(`Wrote .env.development.local → ${url}`)
