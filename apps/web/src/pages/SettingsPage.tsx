import { logOut, useAuth } from "../lib/auth";
import { prettyPhone } from "../lib/phone";

export function SettingsPage() {
  const { session } = useAuth();
  const phone = session?.user.phone;

  return (
    <div>
      <h1 className="font-serif text-3xl">Settings</h1>
      <section className="card mt-5 max-w-lg p-4 sm:p-5">
        <div>
          <p className="text-sm text-muted">Signed in as</p>
          <p className="font-semibold">
            {phone ? prettyPhone(phone) : "Your account"}
          </p>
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
