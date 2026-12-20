"use client";

import { useEffect, useState } from "react";

const statBoxes = [
  { title: "Total users", value: "--", icon: "👥" },
  { title: "Active users", value: "--", icon: "🟢" },
  { title: "Connected repositories", value: "--", icon: "📦" },
  { title: "Protected repositories", value: "--", icon: "🛡️" },
  { title: "Total reviews", value: "--", icon: "🔍" },
  { title: "High-risk issues detected", value: "--", icon: "⚠️" },
  { title: "AI credits consumed", value: "--", icon: "💳" },
];

export default function AdminOverviewPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Platform overview</h2>
        <p className="text-sm text-layer-muted">Owner-only administration of AI Merge Guardian.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {statBoxes.map((s) => (
          <div key={s.title} className="p-4 border layer-border rounded-lg bg-layer-card">
            <p className="text-sm text-layer-muted">{s.title}</p>
            <p className="text-2xl font-bold">{s.value}</p>
            <span className="text-xs text-layer-muted">{s.icon}</span>
          </div>
        ))}
      </div>

      <div className="p-6 border layer-border rounded-lg bg-layer-card">
        <h3 className="font-semibold mb-4">Setup checklist</h3>
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2">✓ Database schema defined</li>
          <li className="flex items-center gap-2">✓ Google + GitHub authentication</li>
          <li className="flex items-center gap-2">✓ GitHub App webhook endpoint</li>
          <li className="flex items-center gap-2">⚠️ AI provider not configured</li>
          <li className="flex items-center gap-2">⚠️ Telebro Verifier not connected</li>
        </ul>
        <p className="mt-4 text-xs text-layer-muted">
          Configure the AI provider and connect Telebro Verifier from the admin sidebar to activate reviews and credit purchases.
        </p>
      </div>
    </div>
  );
}
