// Supabase Auth "Send SMS" hook → Pingram.
//
// When someone asks for a sign-in code, Supabase Auth calls this function
// with the code; we text it to them through Pingram's API.
//
// Secrets (Supabase dashboard → Edge Functions → Secrets, or `supabase secrets set`):
//   PINGRAM_API_KEY        pingram_sk_… from app.pingram.io → API Keys
//   SEND_SMS_HOOK_SECRET   v1,whsec_… from Authentication → Hooks → Send SMS
// Optional:
//   PINGRAM_BASE_URL       defaults to https://api.pingram.io
//   SMS_LOG_ONLY=true      local dev: log the code instead of texting it

import { Webhook } from 'npm:standardwebhooks@1.0.0'

type HookPayload = {
  user: { phone: string }
  sms: { otp: string }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// Supabase Auth shows `message` to the person signing in, with `http_code` as the status.
const hookError = (message: string, httpCode = 500) => json({ error: { http_code: httpCode, message } })

// A hook secret is "v1,whsec_" followed by base64.
const HOOK_SECRET_SHAPE = /^v1,whsec_[A-Za-z0-9+/]+=*$/

// Describes a wrong secret without logging it, so a paste mistake is easy to spot.
function describeSecret(value: string) {
  return {
    length: value.length,
    startsWithV1Whsec: value.startsWith('v1,whsec_'),
    hasSpacesOrLineBreaks: /\s/.test(value),
    hasQuotes: /['"]/.test(value),
    looksLikeAUrl: /^https?:\/\//.test(value),
    looksLikeAnotherKey: /^(pingram_|sk-|sb_)/.test(value),
    unexpectedCharacters: [...new Set(value.replace(/^v1,whsec_/, '').replace(/[A-Za-z0-9+/=]/g, ''))].join(''),
  }
}

Deno.serve(async (req) => {
  const hookSecret = Deno.env.get('SEND_SMS_HOOK_SECRET')
  if (!hookSecret) {
    console.error('SEND_SMS_HOOK_SECRET is not set')
    return hookError('Text messages aren’t set up yet.')
  }
  if (!HOOK_SECRET_SHAPE.test(hookSecret)) {
    console.error(
      'SEND_SMS_HOOK_SECRET is not a hook secret. Copy the whole value again from Authentication → Hooks → Send SMS → Reveal.',
      JSON.stringify(describeSecret(hookSecret)),
    )
    return hookError('Text messages aren’t set up yet.')
  }

  // Only Supabase Auth knows the signing secret, so this rejects anyone else.
  let payload: HookPayload
  try {
    const wh = new Webhook(hookSecret.replace('v1,whsec_', ''))
    payload = wh.verify(await req.text(), Object.fromEntries(req.headers)) as HookPayload
  } catch (err) {
    console.error('Rejected request with a bad signature', err)
    return json({ error: { http_code: 401, message: 'Invalid signature' } }, 401)
  }

  const to = payload.user.phone.startsWith('+') ? payload.user.phone : `+${payload.user.phone}`
  const message = `Your Pinch code is ${payload.sms.otp}`

  if (Deno.env.get('SMS_LOG_ONLY') === 'true') {
    console.log(`[SMS_LOG_ONLY] ${to}: ${message}`)
    return json({})
  }

  const apiKey = Deno.env.get('PINGRAM_API_KEY')
  if (!apiKey) {
    console.error('PINGRAM_API_KEY is not set')
    return hookError('Text messages aren’t set up yet.')
  }

  try {
    const res = await fetch(`${Deno.env.get('PINGRAM_BASE_URL') ?? 'https://api.pingram.io'}/sms`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      // `type` groups these messages in Pingram's logs; it's created on first use.
      body: JSON.stringify({ type: 'pinch_login_code', to, message }),
      // Supabase Auth gives the hook 5 seconds in total.
      signal: AbortSignal.timeout(4500),
    })
    if (res.ok) return json({})

    const body = await res.json().catch(() => null)
    console.error('Pingram rejected the SMS', res.status, JSON.stringify(body))
    if (res.status === 402) {
      return hookError('We’ve hit this month’s text message limit. Please try again later.', 503)
    }
    if (res.status === 400) {
      return hookError('We couldn’t text that number. Check it and try again.', 400)
    }
    return hookError('We couldn’t send the text. Please try again in a minute.', 502)
  } catch (err) {
    console.error('Could not reach Pingram', err)
    return hookError('We couldn’t send the text. Please try again in a minute.', 502)
  }
})
