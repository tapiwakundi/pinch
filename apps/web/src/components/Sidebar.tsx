import { useState } from "react";
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  Settings,
  ShoppingCart,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { logOut } from "../lib/auth";

const nav = [
  { to: "/", label: "Recipes", icon: BookOpen },
  { to: "/cookbooks", label: "Cookbooks", icon: Bookmark },
  { to: "/meal-plan", label: "Meal Plan", icon: CalendarDays },
  { to: "/groceries", label: "Groceries", icon: ShoppingCart },
];

type Props = {
  onAdd: () => void;
};

/** Tablets and computers. Phones get MobileTopBar and MobileTabBar instead. */
export function Sidebar({ onAdd }: Props) {
  const [expanded, setExpanded] = useState(true);

  return (
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-black/5 bg-cream py-4 transition-[width] duration-200 md:flex ${
        expanded ? "w-56 px-3" : "w-16 items-center px-2"
      }`}
    >
      <button
        type="button"
        onClick={onAdd}
        className={`flex h-12 w-12 items-center justify-center rounded-full bg-orange text-white shadow-[0_8px_16px_rgba(241,90,36,0.28)] hover:brightness-105 ${
          expanded ? "ml-1" : ""
        }`}
        title="Add recipe"
      >
        <Plus size={26} />
      </button>

      <nav className={`mt-6 flex flex-col gap-1 ${expanded ? "w-full" : "items-center"}`}>
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            title={item.label}
            className={({ isActive }) =>
              `flex items-center rounded-xl text-sm ${
                expanded ? "h-11 gap-3 px-3" : "h-10 w-10 justify-center"
              } ${isActive ? "bg-white text-ink" : "text-muted hover:bg-white/70 hover:text-ink"}`
            }
          >
            <item.icon size={20} className="shrink-0" />
            {expanded ? <span className="truncate">{item.label}</span> : null}
          </NavLink>
        ))}
      </nav>

      <div className={`mt-auto flex flex-col gap-1 pb-1 ${expanded ? "w-full" : "items-center"}`}>
        <button
          type="button"
          onClick={() => logOut()}
          title="Log out"
          className={`flex items-center rounded-xl text-sm text-muted hover:bg-white/70 hover:text-ink ${
            expanded ? "h-11 gap-3 px-3" : "h-10 w-10 justify-center"
          }`}
        >
          <LogOut size={20} className="shrink-0" />
          {expanded ? "Log out" : null}
        </button>
        <NavLink
          to="/settings"
          title="Settings"
          className={({ isActive }) =>
            `flex items-center rounded-xl text-sm ${
              expanded ? "h-11 gap-3 px-3" : "h-10 w-10 justify-center"
            } ${isActive ? "bg-white text-ink" : "text-muted hover:bg-white/70 hover:text-ink"}`
          }
        >
          <Settings size={20} className="shrink-0" />
          {expanded ? "Settings" : null}
        </NavLink>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          title={expanded ? "Minimize sidebar" : "Expand sidebar"}
          className={`mt-1 flex h-10 items-center rounded-xl text-muted hover:bg-white hover:text-ink ${
            expanded ? "w-full justify-end px-3" : "w-10 justify-center"
          }`}
        >
          {expanded ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
        </button>
      </div>
    </aside>
  );
}
