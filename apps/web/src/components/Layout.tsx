import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { ImportModal } from "./ImportModal";
import { MobileTabBar, MobileTopBar } from "./MobileNav";
import { Sidebar } from "./Sidebar";

export function Layout() {
  const navigate = useNavigate();
  const [importOpen, setImportOpen] = useState(false);

  return (
    // The side padding keeps a landscape phone's notch clear of the sidebar.
    <div className="flex min-h-dvh bg-cream pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <Sidebar onAdd={() => setImportOpen(true)} />
      <div className="min-w-0 flex-1">
        <MobileTopBar />
        {/* On phones, the bottom padding keeps the end of the page above the tab bar. */}
        <main className="px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6 md:py-5">
          <Outlet context={{ openImport: () => setImportOpen(true) }} />
        </main>
      </div>
      <MobileTabBar onAdd={() => setImportOpen(true)} />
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
