import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { ImportModal } from "./ImportModal";
import { Sidebar } from "./Sidebar";

export function Layout() {
  const navigate = useNavigate();
  const [importOpen, setImportOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-cream">
      <Sidebar onAdd={() => setImportOpen(true)} />
      <div className="min-w-0 flex-1">
        <main className="px-6 py-5">
          <Outlet context={{ openImport: () => setImportOpen(true) }} />
        </main>
      </div>
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(recipe) => {
          setImportOpen(false);
          navigate(`/recipes/${recipe.id}`);
        }}
      />
    </div>
  );
}
