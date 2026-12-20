"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Bell, Check, Clock, GitMerge } from "lucide-react";
import DashboardLayout from "./layout";

const triggers = [
  { id: "OPENED", name: "Pull Request opened", icon: GitMerge, description: "Review when a new Pull Request is opened." },
  { id: "READY_FOR_REVIEW", name: "Ready for review", icon: Check, description: "Review when a draft PR is marked ready for review." },
  { id: "SYNCHRONIZE", name: "New commits", icon: Clock, description: "Review when new commits are pushed to an existing PR." },
  { id: "BEFORE_MERGE", name: "Before merging", icon: AlertTriangle, description: "Review before merge via required check workflow." },
];

export default function SettingsPage() {
  const [triggersState, setTriggersState] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/github")
      .then((r) => r.json())
      .then((data) => {
        const repo = (data.repositories ?? [])[0];
        const t = repo?.protection?.triggers ?? [];
        setTriggersState(Object.fromEntries(t.map((x: any) => [x.type, x.isEnabled])));
      })
      .finally(() => setLoading(false));
  }, []);

  const toggle = (id: string) => {
    setTriggersState((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold">Review settings</h2>
          <p className="text-sm text-layer-muted">Configure automatic review triggers for your repositories.</p>
        </div>

        <div className="p-4 border layer-border rounded-lg bg-layer-card">
          <h3 className="font-semibold mb-4">Automatic review triggers</h3>
          <p className="text-sm text-layer-muted mb-4">Select which events should trigger an AI review. Multiple triggers can be enabled.</p>
          <div className="space-y-3">
            {triggers.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-3 border layer-border rounded-lg bg-white dark:bg-gray-800/50">
                <div className="flex items-center gap-3">
                  <t.icon className="w-5 h-5 text-layer-muted" />
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-layer-muted">{t.description}</p>
                  </div>
                </div>
                <button
                  onClick={() => toggle(t.id)}
                  className={`rounded-md p-2 transition ${triggersState[t.id] ? "bg-blue-600" : "bg-gray-100 dark:bg-gray-800"}`}
                >
                  {triggersState[t.id] ? (
                    <Check className="w-4 h-4 text-white" />
                  ) : (
                    <div className="w-4 h-4 rounded-full bg-gray-300 dark:bg-gray-600"></div>
                  )}
                </button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-layer-muted">
            A draft Pull Request is not treated as "Ready for review." Only marking a PR ready for review triggers that event.
          </p>
        </div>

        <div className="p-4 border layer-border rounded-lg bg-layer-card">
          <h3 className="font-semibold mb-3">Notifications</h3>
          <div className="space-y-3">
            <label className="flex items-center justify-between p-3 border layer-border rounded-lg">
              <span className="text-sm">Notify on completed reviews</span>
              <Bell className="w-4 h-4 text-layer-muted" />
            </label>
            <label className="flex items-center justify-between p-3 border layer-border rounded-lg">
              <span className="text-sm">Notify on high-risk issues</span>
              <AlertTriangle className="w-4 h-4 text-layer-muted" />
            </label>
          </div>
        </div>

        {loading && <p className="text-layer-muted">Loading...</p>}
      </div>
    </DashboardLayout>
  );
}
