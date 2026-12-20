"use client";

import { useEffect, useState } from "react";
import { CreditCard, GitPullRequest, AlertCircle, CheckCircle, Database, Users } from "lucide-react";
import DashboardLayout from "./layout";

type Card = { title: string; value: string | number; delta?: string; icon: any; color: string };

const cards: Card[] = [
  { title: "Remaining credits", value: "--", icon: CreditCard, color: "text-blue-600" },
  { title: "Total reviews", value: "--", icon: GitPullRequest, color: "text-indigo-600" },
  { title: "High-risk findings", value: "--", icon: AlertCircle, color: "text-red-600" },
  { title: "Connected repositories", value: "--", icon: Database, color: "text-green-600" },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/credits")
      .then((r) => r.json())
      .then((data) => setStats({ balance: data.balance ?? 0, transactions: data.transactions ?? [] }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold">Overview</h2>
          <p className="text-sm text-layer-muted">Your AI Merge Guardian activity at a glance.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {cards.map((c) => (
            <div key={c.title} className="p-4 border layer-border rounded-lg bg-layer-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-layer-muted">{c.title}</p>
                  <p className="text-2xl font-bold">{stats.balance !== undefined && c.title === "Remaining credits" ? stats.balance : c.value}</p>
                </div>
                <c.icon className={`w-6 h-6 ${c.color}`} />
              </div>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-8">
            <div className="p-4 border layer-border rounded-lg bg-layer-card">
              <h3 className="font-semibold mb-4">Recent activity</h3>
              <div className="space-y-3">
                {(stats.transactions ?? []).slice(0, 5).map((t: any, i: number) => (
                  <div key={i} className="flex items-center gap-3 py-2 border-b layer-border last:border-b-0">
                    <div className="w-8 h-8 rounded bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-sm">
                      {t.type === "PURCHASE" ? "+" : "-"}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm">{t.type === "PURCHASE" ? "Credits purchased" : "Review credits used"}</p>
                      <p className="text-xs text-layer-muted">{new Date(t.createdAt).toLocaleDateString()}</p>
                    </div>
                    <span className={`font-medium ${t.amount > 0 ? "text-green-600" : "text-red-600"}`}>
                      {t.amount > 0 ? "+" : ""}{t.amount}
                    </span>
                  </div>
                ))}
                {(stats.transactions ?? []).length === 0 && (
                  <p className="text-sm text-layer-muted text-center py-4">No recent activity.</p>
                )}
              </div>
            </div>
          </div>
          <div className="md:col-span-4">
            <div className="p-4 border layer-border rounded-lg bg-layer-card">
              <h3 className="font-semibold mb-4">Quick actions</h3>
              <div className="space-y-3">
                <button className="w-full py-2 border layer-border rounded-lg text-sm text-layer-fg hover:bg-gray-50 dark:hover:bg-gray-800/50 text-left">
                  Connect repository
                </button>
                <button className="w-full py-2 border layer-border rounded-lg text-sm text-layer-fg hover:bg-gray-50 dark:hover:bg-gray-800/50 text-left">
                  Purchase credits
                </button>
                <button className="w-full py-2 border layer-border rounded-lg text-sm text-layer-fg hover:bg-gray-50 dark:hover:bg-gray-800/50 text-left">
                  View review history
                </button>
              </div>
            </div>
          </div>
        </div>

        {loading && <p className="text-layer-muted">Loading...</p>}
      </div>
    </DashboardLayout>
  );
}
