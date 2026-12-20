"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { LayoutDashboard, Users, ShieldAlert, CreditCard, Settings, Activity, LogOut, FileText } from "lucide-react";

const navItems = [
  { name: "Overview", href: "/admin", icon: LayoutDashboard },
  { name: "AI provider", href: "/admin/ai-config", icon: Settings },
  { name: "Users", href: "/admin/users", icon: Users },
  { name: "Credits & pricing", href: "/admin/credits", icon: CreditCard },
  { name: "Audit log", href: "/admin/audit", icon: FileText },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = () => router.push("/api/auth/signout");

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-64 flex-col border-r layer-border bg-layer-card">
        <div className="p-6">
          <span className="font-bold text-xl tracking-tight">AI Merge Guardian</span>
          <p className="text-xs text-layer-muted mt-1">Admin (owner only)</p>
        </div>
        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 text-sm rounded-md transition ${isActive ? "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400" : "text-layer-muted hover:bg-gray-50 dark:hover:bg-gray-800/50 hover:text-layer-fg"}`}
              >
                <Icon className="w-5 h-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t layer-border">
          <div className="flex items-center gap-3 px-3 py-2 text-sm text-layer-muted">
            <span className="line-clamp-1 w-full">{session?.user?.email}</span>
            <button onClick={handleLogout} className="ml-auto p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b layer-border bg-layer-bg flex items-center justify-between px-6">
          <h1 className="font-semibold text-lg">Admin dashboard</h1>
          <div className="flex items-center gap-3">
            <span className="text-xs text-layer-muted">Owner mode</span>
            <button onClick={handleLogout} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
