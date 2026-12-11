// Creates supabase/functions/.env for the LOCAL Supabase only (git-ignored).
// These values must never be in supabase/config.jsonc: GitHub deploys copy
// edge_runtime secrets from there to the production project.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const envPath = 'supabase/functions/.env'
if (existsSync(envPath)) {
  console.log(`${envPath} already exists, leaving it alone.`)
  process.exit(0)
}

// The local Send SMS hook signs requests with the secret in config.jsonc;
// the function needs the same value to check them.
const config = readFileSync('supabase/config.jsonc', 'utf8')
const secret = config.match(/"secrets":\s*"(v1,whsec_[^"]+)"/)?.[1]
if (!secret) {
  console.error('Could not find auth.hook.send_sms.secrets in supabase/config.jsonc')
  process.exit(1)
}

writeFileSync(
  envPath,
  [
    '# Local-only edge function secrets (written by pnpm db:start). Not committed.',
    `SEND_SMS_HOOK_SECRET=${secret}`,
    '# Print sign-in codes to the function log instead of texting them.',
    'SMS_LOG_ONLY=true',
    '# Needed to import recipes from a link. From platform.openai.com → API keys.',
    'OPENAI_API_KEY=',
    '',
  ].join('\n'),
)
console.log(`Wrote ${envPath}`)
