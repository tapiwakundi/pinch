import { logOut, useSession } from "../lib/auth-client";

export function SettingsPage() {
  const { data: session } = useSession();

  return (
    <div className="pr-28">
      <h1 className="font-serif text-3xl">Settings</h1>
      <section className="card mt-5 max-w-lg p-5">
        <div className="flex items-center gap-4">
          {session?.user.image ? (
            <img
              src={session.user.image}
              alt=""
              className="h-12 w-12 rounded-full"
            />
          ) : null}
          <div>
            <p className="font-semibold">{session?.user.name}</p>
            <p className="text-sm text-muted">{session?.user.email}</p>
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => logOut()}
            className="rounded-full border border-black/10 px-4 py-2 text-sm"
          >
            Log out
          </button>
        </div>

        <p className="mt-6 text-sm leading-6 text-muted">
          The free plan includes 5 imported recipes. Subscribe is a placeholder
          for now — paste your OpenAI, Neon, and Google keys in the root
          <code className="mx-1 rounded bg-cream px-1">.env</code>
          file to start importing from the web.
        </p>
      </section>
    </div>
  );
}
