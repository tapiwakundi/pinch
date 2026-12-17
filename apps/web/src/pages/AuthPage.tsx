import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { CountryCodePicker } from "../components/CountryCodePicker";
import { safeNext, useAuth } from "../lib/auth";
import {
  defaultCountry,
  findCountry,
  prettyPhone,
  rememberCountry,
  toE164,
} from "../lib/phone";
import { isConfigured, supabase } from "../lib/supabase";

const RESEND_AFTER_SECONDS = 30;

export function AuthPage() {
  const { session, loading } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));

  // `phone` is set once a code has been sent to it.
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Sign in · Pinch";
    return () => {
      document.title = "Pinch";
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream text-sm text-muted">
        Loading…
      </div>
    );
  }

  if (session) {
    return <Navigate to={next} replace />;
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream px-4 py-6">
      <div className="card w-full max-w-md px-6 py-8 text-center sm:px-8 sm:py-10">
        <p className="text-xs font-semibold tracking-[0.2em] text-label">
          PINCH
        </p>
        {phone ? (
          <CodeStep phone={phone} onChangeNumber={() => setPhone(null)} />
        ) : (
          <PhoneStep onSent={setPhone} />
        )}
      </div>
    </div>
  );
}

function sendCode(phone: string) {
  return supabase.auth.signInWithOtp({ phone });
}

function friendlyError(error: { message?: string } | null): string {
  if (error?.message?.includes("Failed to fetch")) {
    return "Can’t reach the server. Check your connection.";
  }
  return error?.message || "Something went wrong. Please try again.";
}

function PhoneStep({ onSent }: { onSent: (phone: string) => void }) {
  const [country, setCountry] = useState(defaultCountry);
  const [number, setNumber] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(
    isConfigured
      ? null
      : "Sign-in isn’t set up yet: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are missing.",
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    let phone: string;
    try {
      phone = toE164(findCountry(country).dial, number);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    setPending(true);
    const { error } = await sendCode(phone);
    setPending(false);
    if (error) {
      setError(friendlyError(error));
      return;
    }
    rememberCountry(country);
    onSent(phone);
  }

  return (
    <>
      <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
        Welcome to your cookbook
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Sign in to save recipes from any link, keep cookbooks, and plan the
        week.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-3 text-left">
        {/* A div, not a <label>: clicks inside a label get forwarded to the picker button. */}
        <div>
          <label htmlFor="phone-number" className="text-sm font-semibold">
            Your phone number
          </label>
          {/* relative: the country list opens across the whole row */}
          <div className="relative mt-1.5 flex gap-2">
            <CountryCodePicker value={country} onChange={setCountry} />
            <input
              id="phone-number"
              type="tel"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder="Mobile number"
              autoComplete="tel-national"
              inputMode="tel"
              required
              className="min-w-0 flex-1 rounded-xl bg-[#f3f1ec] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-orange/40 sm:text-sm"
            />
          </div>
        </div>
        {error ? <p className="text-sm text-orange">{error}</p> : null}
        <button
          type="submit"
          disabled={pending || !number.trim()}
          className="w-full rounded-full bg-orange px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Sending…" : "Text me a code"}
        </button>
        <p className="text-center text-xs text-muted">
          No password to remember. We’ll text you a 6-digit code.
        </p>
      </form>
    </>
  );
}

function CodeStep({
  phone,
  onChangeNumber,
}: {
  phone: string;
  onChangeNumber: () => void;
}) {
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_AFTER_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function verify(token: string) {
    setError(null);
    setNotice(null);
    setPending(true);
    const { error } = await supabase.auth.verifyOtp({
      phone,
      token,
      type: "sms",
    });
    setPending(false);
    if (error) {
      setError(
        /expired|invalid/i.test(error.message)
          ? "That code is wrong or has expired."
          : friendlyError(error),
      );
      setCode("");
    }
    // On success the session changes and <AuthPage> redirects.
  }

  async function resend() {
    setError(null);
    setNotice(null);
    const { error } = await sendCode(phone);
    if (error) {
      setError(friendlyError(error));
      return;
    }
    setNotice("New code sent.");
    setWait(RESEND_AFTER_SECONDS);
  }

  return (
    <>
      <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">Check your texts</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Enter the code we texted to{" "}
        <strong className="whitespace-nowrap text-ink">
          {prettyPhone(phone)}
        </strong>
        .
      </p>

      <form
        className="mt-8 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length >= 6) verify(code);
        }}
      >
        <input
          value={code}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
            setCode(digits);
            if (digits.length === 6) verify(digits);
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••••"
          aria-label="6-digit code"
          autoFocus
          disabled={pending}
          className="w-full rounded-xl bg-[#f3f1ec] p-3 text-center font-mono text-2xl tracking-[0.4em] outline-none focus:ring-2 focus:ring-orange/40"
        />
        {error ? <p className="text-sm text-orange">{error}</p> : null}
        {notice ? <p className="text-sm text-tag">{notice}</p> : null}
        <button
          type="submit"
          disabled={pending || code.length < 6}
          className="w-full rounded-full bg-orange px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Checking…" : "Continue"}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between text-sm">
        <button
          type="button"
          className="text-label hover:underline"
          onClick={onChangeNumber}
        >
          Use a different number
        </button>
        <button
          type="button"
          className="text-label hover:underline disabled:text-muted disabled:no-underline"
          onClick={resend}
          disabled={wait > 0}
        >
          {wait > 0 ? `Resend in ${wait}s` : "Resend code"}
        </button>
      </div>
    </>
  );
}
