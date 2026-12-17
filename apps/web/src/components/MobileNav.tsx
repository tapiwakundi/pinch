import {
  Bookmark,
  BookOpen,
  CalendarDays,
  Plus,
  Settings,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";

// Phones get a top bar and a tab bar instead of the sidebar (see Layout).

/** The wordmark and Settings, above the page. */
export function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-black/5 bg-cream/90 px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur md:hidden">
      <Link
        to="/"
        className="py-2 text-xs font-semibold tracking-[0.2em] text-label"
      >
        PINCH
      </Link>
      <NavLink
        to="/settings"
        aria-label="Settings"
        className={({ isActive }) =>
          `-mr-2 flex h-10 w-10 items-center justify-center rounded-full ${
            isActive ? "bg-white text-ink" : "text-muted"
          }`
        }
      >
        <Settings size={20} />
      </NavLink>
    </header>
  );
}

/** The pages, with the add button in the middle, along the bottom of the screen. */
export function MobileTabBar({ onAdd }: { onAdd: () => void }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-1 pt-1.5 pb-1">
        <Tab to="/" label="Recipes" icon={BookOpen} />
        <Tab to="/cookbooks" label="Cookbooks" icon={Bookmark} />
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add recipe"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-orange text-white shadow-[0_8px_16px_rgba(241,90,36,0.28)] active:brightness-95"
        >
          <Plus size={26} />
        </button>
        <Tab to="/meal-plan" label="Meal Plan" icon={CalendarDays} />
        <Tab to="/groceries" label="Groceries" icon={ShoppingCart} />
      </div>
    </nav>
  );
}

function Tab({ to, label, icon: Icon }: { to: string; label: string; icon: LucideIcon }) {
  const { pathname } = useLocation();
  // A recipe's own page counts as Recipes, so one tab is always lit.
  const onRecipe = to === "/" && pathname.startsWith("/recipes/");

  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        `flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium ${
          isActive || onRecipe ? "text-ink" : "text-muted"
        }`
      }
    >
      {({ isActive: exact }) => {
        const isActive = exact || onRecipe;
        return (
        <>
          <span
            className={`flex h-8 w-14 items-center justify-center rounded-full ${
              isActive ? "bg-white" : ""
            }`}
          >
            <Icon size={20} />
          </span>
          {label}
        </>
        );
      }}
    </NavLink>
  );
}
