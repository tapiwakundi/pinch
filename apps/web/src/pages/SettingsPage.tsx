import { logOut, useSession } from "../lib/auth-client";

export function SettingsPage() {
  const { data: session } = useSession();

  return (
    <div>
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

      </section>
    </div>
  );
}
