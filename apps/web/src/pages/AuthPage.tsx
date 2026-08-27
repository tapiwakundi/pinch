import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { signIn, useSession } from "../lib/auth-client";

export function AuthPage() {
  const { data: session, isPending } = useSession();
  const location = useLocation();
  const next = new URLSearchParams(location.search).get("next") || "/";

  useEffect(() => {
    document.title = "Sign in · Pinch";
    return () => {
      document.title = "Pinch";
    };
  }, []);

  if (isPending) {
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
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="card w-full max-w-md px-8 py-10 text-center">
        <p className="text-xs font-semibold tracking-[0.2em] text-label">
          PINCH
        </p>
        <h1 className="mt-3 font-serif text-4xl leading-tight">
          Welcome to your cookbook
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Sign in to save recipes from any link, keep cookbooks, and plan the
          week.
        </p>

        <button
          type="button"
          onClick={() =>
            signIn.social({ provider: "google", callbackURL: next })
          }
          className="mt-8 flex w-full items-center justify-center gap-3 rounded-full border border-black/10 bg-white px-4 py-3 text-sm font-semibold text-ink hover:bg-cream"
        >
          <GoogleMark />
          Continue with Google
        </button>
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.71A5.41 5.41 0 0 1 3.69 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}
