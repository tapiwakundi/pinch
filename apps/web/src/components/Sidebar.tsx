import {
  Bookmark,
  CalendarDays,
  LogOut,
  Menu,
  Plus,
  Puzzle,
  Settings,
  ShoppingCart,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { logOut } from "../lib/auth-client";
import type { Usage } from "../lib/types";

const nav = [
  { to: "/cookbooks", label: "Cookbooks", icon: Bookmark },
  { to: "/meal-plan", label: "Meal Plan", icon: CalendarDays },
  { to: "/groceries", label: "Groceries", icon: ShoppingCart },
];

type Props = {
  usage?: Usage;
  onAdd: () => void;
};

export function Sidebar({ usage, onAdd }: Props) {
  return (
    <aside className="sticky top-0 flex h-screen w-[92px] shrink-0 flex-col items-center border-r border-black/5 bg-cream py-4">
      <NavLink
        to="/"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink/70 hover:bg-white"
        title="Library"
      >
        <Menu size={20} />
      </NavLink>

      <button
        type="button"
        onClick={onAdd}
        className="mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-orange text-white shadow-[0_8px_16px_rgba(241,90,36,0.28)] hover:brightness-105"
        title="Add recipe"
      >
        <Plus size={26} />
      </button>

      {usage ? (
        <div className="mt-3 rounded-lg bg-white px-2 py-1.5 text-center shadow-sm">
          <p className="text-[11px] font-semibold leading-tight text-ink">
            {usage.remaining} / {usage.limit}
          </p>
          <p className="text-[10px] text-muted">remaining</p>
        </div>
      ) : null}

      <nav className="mt-6 flex flex-col items-center gap-5">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex w-[72px] flex-col items-center gap-1 text-[11px] ${
                isActive ? "text-ink" : "text-muted hover:text-ink"
              }`
            }
          >
            <item.icon size={20} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col items-center gap-5 pb-2">
        <a
          href="https://chromewebstore.google.com"
          target="_blank"
          rel="noreferrer"
          className="flex w-[72px] flex-col items-center gap-1 text-[11px] text-muted hover:text-ink"
        >
          <Puzzle size={20} />
          Extension
        </a>
        <button
          type="button"
          onClick={() => logOut()}
          className="flex w-[72px] flex-col items-center gap-1 text-[11px] text-muted hover:text-ink"
        >
          <LogOut size={20} />
          Log out
        </button>
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex w-[72px] flex-col items-center gap-1 text-[11px] ${
              isActive ? "text-ink" : "text-muted hover:text-ink"
            }`
          }
        >
          <Settings size={20} />
          Settings
        </NavLink>
      </div>
    </aside>
  );
}
