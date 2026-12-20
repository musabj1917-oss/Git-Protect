"use client";

import { useEffect, useState } from "react";
import { CreditCard, Plus, History } from "lucide-react";
import DashboardLayout from "./layout";

export default function CreditsPage() {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/credits").then((r) => r.json()),
      fetch("/api/credit-packages").then((r) => r.json()),
    ])
      .then(([credits, pkgs]) => {
        setBalance(credits.balance ?? 0);
        setTransactions(credits.transactions ?? []);
        setPackages(pkgs.packages ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const purchase = async (id: string) => {
    const res = await fetch("/api/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packageId: id }),
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error || "Purchase failed");
    // Open verification flow (client redirects to a verification page)
    window.location.href = `/dashboard/credits/verify?purchaseId=${data.purchase.id}`;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">AI credits</h2>
            <p className="text-sm text-layer-muted">Your credit balance and usage history.</p>
          </div>
          <button className="bg-layer-accent text-white px-4 py-2 rounded-md text-sm hover:bg-layer-accent-hover" onClick={() => purchase("")}>
            <Plus className="w-4 h-4" /> Purchase credits
          </button>
        </div>

        <div className="p-6 border layer-border rounded-lg bg-layer-card text-center">
          <p className="text-sm text-layer-muted">Remaining credits</p>
          <p className="text-4xl font-bold">{balance}</p>
          <p className="text-sm text-layer-muted mt-2">Each review consumes credits. Purchase more to continue reviewing.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {packages.map((p) => (
            <div key={p.id} className="p-4 border layer-border rounded-lg bg-layer-card">
              <p className="font-semibold">{p.name}</p>
              <p className="text-lg font-bold">{p.credits} credits</p>
              <p className="text-sm text-layer-muted">{p.price / 100} USD</p>
              <button
                key={p.id}
                onClick={() => purchase(p.id)}
                className="mt-3 w-full py-2 bg-layer-accent text-white rounded text-sm hover:bg-layer-accent-hover"
              >
                Purchase
              </button>
            </div>
          ))}
          {packages.length === 0 && (
            <div className="col-span-3 p-4 border layer-border rounded-lg bg-layer-card text-center">
              <p className="text-layer-muted">No credit packages available.</p>
            </div>
          )}
        </div>

        <div className="p-4 border layer-border rounded-lg bg-layer-card">
          <h3 className="font-semibold mb-3">Credit usage history</h3>
          <div className="space-y-3">
            {transactions.slice(0, 20).map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2 border-b layer-border last:border-b-0 text-sm">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                    {t.type === "PURCHASE" ? "+" : t.type === "CONSUME" ? "-" : "↻"}
                  </div>
                  <div>
                    <p className="text-sm">{t.type === "PURCHASE" ? "Credits purchased" : t.type === "CONSUME" ? "Review credits used" : "Adjustment"}</p>
                    <p className="text-xs text-layer-muted">{t.reference ?? ""}</p>
                  </div>
                </div>
                <span className={`font-mono ${t.amount > 0 ? "text-green-600" : "text-red-600"}`}>
                  {t.amount > 0 ? "+" : ""}{t.amount}
                </span>
              </div>
            ))}
            {transactions.length === 0 && <p className="text-sm text-layer-muted text-center py-4">No transactions yet.</p>}
          </div>
        </div>

        {loading && <p className="text-layer-muted">Loading...</p>}
      </div>
    </DashboardLayout>
  );
}
