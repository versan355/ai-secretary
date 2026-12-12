"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AudioWaveform,
  FolderOpen,
  CheckSquare,
  Settings,
  LogOut,
} from "lucide-react";

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center shrink-0">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2C13.8 6.5 17.5 10.2 22 12C17.5 13.8 13.8 17.5 12 22C10.2 17.5 6.5 13.8 2 12C6.5 10.2 10.2 6.5 12 2Z"
            fill="#fff"
          />
        </svg>
      </div>
      <div>
        <div className="text-[18px] font-bold text-ink-2 leading-tight">AI-Секретарь</div>
        <div className="text-[11px] text-text-3">встречи · задачи · проекты</div>
      </div>
    </div>
  );
}

const NAV = [
  { href: "/meetings", label: "Встречи", icon: AudioWaveform, countKey: "meetings" },
  { href: "/projects", label: "Проекты", icon: FolderOpen, countKey: "projects" },
  { href: "/tasks", label: "Задачи", icon: CheckSquare, countKey: "tasks" },
  { href: "/settings", label: "Настройки", icon: Settings, countKey: null },
] as const;

export default function Sidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [counts, setCounts] = useState<{ meetings: number; projects: number; tasks: number }>({
    meetings: 0,
    projects: 0,
    tasks: 0,
  });

  const refreshCounts = useCallback(async () => {
    try {
      const [m, p, t] = await Promise.all([
        fetch("/api/meetings").then((r) => r.json()),
        fetch("/api/projects").then((r) => r.json()),
        fetch("/api/tasks").then((r) => r.json()),
      ]);
      setCounts({
        meetings: m.items?.length || 0,
        projects: p.items?.length || 0,
        tasks: t.items?.length || 0,
      });
    } catch {
      /* сайдбар переживает ошибки сети */
    }
  }, []);

  useEffect(() => {
    refreshCounts();
  }, [pathname, refreshCounts]);

  useEffect(() => {
    window.addEventListener("app-data-changed", refreshCounts);
    return () => window.removeEventListener("app-data-changed", refreshCounts);
  }, [refreshCounts]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const initials = (email || "?").slice(0, 2).toUpperCase();

  return (
    <aside className="w-[272px] bg-white border-r border-[#ECEAF4] px-4 py-6 flex flex-col shrink-0">
      <div className="px-2">
        <Logo />
      </div>
      <nav className="mt-7 flex flex-col gap-1">
        {NAV.map((item) => {
          const active = pathname.startsWith(item.href);
          const count = item.countKey ? counts[item.countKey] : null;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 h-11 px-3.5 rounded-xl text-[15px] transition ${
                active
                  ? "bg-lavender-bg text-primary font-semibold"
                  : "text-text-2 hover:bg-page"
              }`}
            >
              <item.icon size={20} strokeWidth={2} />
              {item.label}
              {count !== null && (
                <span
                  className={`ml-auto text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                    active ? "bg-[#DDCFFB] text-primary" : "bg-panel text-text-2"
                  }`}
                >
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="flex-1" />
      <div className="bg-page rounded-2xl p-3 flex items-center gap-2.5">
        <div className="avatar w-9 h-9">{initials}</div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">{email}</div>
          <div className="text-xs text-text-3">Владелец аккаунта</div>
        </div>
        <button onClick={logout} title="Выйти" className="text-text-3 hover:text-danger transition cursor-pointer">
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}
