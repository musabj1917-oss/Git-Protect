"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { LayoutDashboard, GitBranch, History, ShieldAlert, CreditCard, Settings, LogOut, Users, Bell } from "lucide-react";

const navItems = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Repositories", href: "/dashboard/repositories", icon: GitBranch },
  { name: "Review history", href: "/dashboard/reviews", icon: History },
  { name: "Detected problems", href: "/dashboard/reviews?tab=problems", icon: ShieldAlert },
  { name: "Credits", href: "/dashboard/credits", icon: CreditCard },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  if (!session) return null;

  const handleLogout = () => {
    router.push("/api/auth/signout");
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden md:flex w-64 flex-col border-r layer-border bg-layer-card">
        <div className="p-6">
          <span className="font-bold text-xl tracking-tight">AI Merge Guardian</span>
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
            <span className="line-clamp-1 w-full">{session.user?.email}</span>
            <button onClick={handleLogout} className="ml-auto p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b layer-border bg-layer-bg flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <button className="md:hidden p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
              <div className="w-5 h-5 flex items-center justify-center rounded bg-blue-600 text-white">M</div>
            </button>
            <h1 className="font-semibold text-lg">{navItems.find((i) => pathname === i.href || pathname.startsWith(i.href + "/"))?.name ?? "Dashboard"}</h1>
          </div>
          <div className="flex items-center gap-3">
            <button className="relative p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500"></span>
            </button>
            <div className="flex items-center gap-2 pl-2 border-l layer-border">
              <span className="text-sm text-layer-muted hidden sm:block">{session.user?.name ?? session.user?.email}</span>
              <button onClick={handleLogout} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
