"use client";

import { useEffect, useState } from "react";
import { GitBranch, Plus, AlertCircle, CheckCircle, ToggleRight, ToggleLeft, Trash2 } from "lucide-react";
import DashboardLayout from "./layout";

export default function RepositoriesPage() {
  const [repos, setRepos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/github")
      .then((r) => r.json())
      .then((data) => setRepos(data.repositories ?? []))
      .finally(() => setLoading(false));
  }, []);

  const toggleProtection = async (id: string, current: boolean) => {
    await fetch(`/api/github/repositories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isProtected: !current }),
    });
    setRepos(repos.map((r) => (r.id === id ? { ...r, isProtected: !current } : r)));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">Connected repositories</h2>
            <p className="text-sm text-layer-muted">Select which repositories to protect individually.</p>
          </div>
          <button className="flex items-center gap-2 bg-layer-accent text-white px-3 py-2 rounded-md text-sm hover:bg-layer-accent-hover">
            <Plus className="w-4 h-4" /> Connect repository
          </button>
        </div>

        {loading ? (
          <p className="text-layer-muted">Loading repositories...</p>
        ) : repos.length === 0 ? (
          <div className="p-8 border layer-border rounded-lg bg-layer-card text-center">
            <p className="text-layer-muted">No repositories connected yet. Install the GitHub App and connect a repository to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b layer-border text-sm text-layer-muted">
                  <th className="pb-3 font-medium">Repository</th>
                  <th className="pb-3 font-medium">Installation</th>
                  <th className="pb-3 font-medium text-center">Protection</th>
                  <th className="pb-3 font-medium text-center">AI approval</th>
                  <th className="pb-3 font-medium text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {repos.map((r) => (
                  <tr key={r.id} className="border-b layer-border/50">
                    <td className="py-4 text-sm">
                      <div className="font-medium">{r.fullName}</div>
                      <div className="text-xs text-layer-muted">{r.defaultBranch ?? "main"}</div>
                    </td>
                    <td className="py-4 text-sm">{r.accountLogin ?? "—"}</td>
                    <td className="py-4 text-center">
                      <button
                        onClick={() => toggleProtection(r.id, r.isProtected)}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition ${r.isProtected ? "bg-green-500 text-white" : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"}`}
                      >
                        {r.isProtected ? "Protected" : "Unprotected"}
                      </button>
                    </td>
                    <td className="py-4 text-center">
                      <input
                        type="checkbox"
                        checked={r.aiApprovalEnabled}
                        onChange={(e) => {
                          fetch(`/api/github/repositories/${r.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ aiApprovalEnabled: e.target.checked }),
                          });
                        }}
                        className="rounded bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                      />
                    </td>
                    <td className="py-4 text-center">
                      <button className="text-xs text-red-600 hover:underline" onClick={() => {}}>
                        Disconnect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="p-4 border layer-border rounded-lg bg-layer-card">
          <h3 className="font-semibold mb-3">Important: Required check configuration</h3>
          <p className="text-sm text-layer-muted">
            Creating a GitHub check run does not automatically make it required. A repository administrator must configure branch protection or rulesets to require the <code className="font-mono text-xs">AI Merge Guardian</code> check before merging is blocked. Without this, the check reports status but does not prevent merges.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
