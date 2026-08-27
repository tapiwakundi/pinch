import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { Crown } from "lucide-react";
import { api } from "../lib/api";
import type { Usage } from "../lib/types";
import { ImportModal } from "./ImportModal";
import { Sidebar } from "./Sidebar";

export function Layout() {
  const navigate = useNavigate();
  const [importOpen, setImportOpen] = useState(false);
  const [usage, setUsage] = useState<Usage>();

  useEffect(() => {
    api
      .listRecipes()
      .then((data) => setUsage(data.usage))
      .catch(() => undefined);
  }, []);

  return (
    <div className="flex min-h-screen bg-cream">
      <Sidebar usage={usage} onAdd={() => setImportOpen(true)} />
      <div className="relative min-w-0 flex-1">
        <div className="absolute right-6 top-4 z-10">
          <button
            type="button"
            onClick={() => navigate("/settings")}
            className="inline-flex items-center gap-1.5 rounded-full bg-purple px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm"
          >
            <Crown size={14} />
            Subscribe
          </button>
        </div>
        <main className="px-6 py-5">
          <Outlet context={{ openImport: () => setImportOpen(true), usage }} />
        </main>
      </div>
      <ImportModal
        open={importOpen}
        remaining={usage?.remaining ?? 5}
        onClose={() => setImportOpen(false)}
        onImported={(recipe) => {
          setImportOpen(false);
          setUsage((current) =>
            current
              ? {
                  ...current,
                  used: current.used + 1,
                  remaining: Math.max(current.remaining - 1, 0),
                }
              : current,
          );
          navigate(`/recipes/${recipe.id}`);
        }}
      />
    </div>
  );
}
