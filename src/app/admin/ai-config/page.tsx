"use client";

import { useEffect, useState } from "react";
import { Save, Terminal } from "lucide-react";

export default function AIConfigPage() {
  const [config, setConfig] = useState<any>({});
  const [form, setForm] = useState({
    provider: "CUSTOM",
    endpoint: "",
    apiKey: "",
    model: "",
    reviewBehavior: "comment_only",
    maxReviewsPerDay: "",
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/ai/config")
      .then((r) => r.json())
      .then((data) => {
        if (data.config) {
          setConfig(data.config);
          setForm((prev) => ({ ...prev, provider: data.config.provider || "CUSTOM", endpoint: data.config.endpoint || "", model: data.config.model || "", reviewBehavior: data.config.reviewBehavior || "comment_only" }));
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setMessage("AI provider configuration saved.");
      setConfig((prev: any) => ({ ...prev, ...form, hasApiKey: !!form.apiKey }));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to save configuration");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">AI provider management</h2>
        <p className="text-sm text-layer-muted">Configure the AI provider used for Pull Request reviews. Managed by the platform owner.</p>
      </div>

      {message && (
        <div className={`p-3 rounded-md text-sm ${message.includes("saved") ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-100 dark:border-green-800/50" : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-800/50"}`}>
          {message}
        </div>
      )}

      <div className="p-6 border layer-border rounded-lg bg-layer-card max-w-2xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">AI provider</label>
            <select
              value={form.provider}
              onChange={(e) => setForm((prev) => ({ ...prev, provider: e.target.value }))}
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            >
              <option value="CUSTOM">Custom (configurable endpoint)</option>
              <option value="OPENAI">OpenAI</option>
              <option value="ANTHROPIC">Anthropic</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">API endpoint</label>
            <input
              value={form.endpoint}
              onChange={(e) => setForm((prev) => ({ ...prev, endpoint: e.target.value }))}
              placeholder="https://api.example.com/v1/chat/completions"
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            />
            <p className="text-xs text-layer-muted mt-1">The endpoint your AI API exposes. Leave blank to use the default custom handler.</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">API key</label>
            <input
              type="password"
              value={form.apiKey}
              onChange={(e) => setForm((prev) => ({ ...prev, apiKey: e.target.value }))}
              placeholder="••••••••"
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            />
            <p className="text-xs text-layer-muted mt-1">Stored encrypted server-side. Never exposed to the frontend.</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Model identifier</label>
            <input
              value={form.model}
              onChange={(e) => setForm((prev) => ({ ...prev, model: e.target.value }))}
              placeholder="e.g. gpt-4o"
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Review behavior</label>
            <select
              value={form.reviewBehavior}
              onChange={(e) => setForm((prev) => ({ ...prev, reviewBehavior: e.target.value }))}
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            >
              <option value="comment_only">Comment and report findings only (default, conservative)</option>
              <option value="approve">AI can publish approvals</option>
            </select>
            <p className="text-xs text-layer-muted mt-1">Default is conservative: comments and checks without an approval. An AI approval never overrides a failed required check or high-risk finding.</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Max reviews per day</label>
            <input
              type="number"
              value={form.maxReviewsPerDay}
              onChange={(e) => setForm((prev) => ({ ...prev, maxReviewsPerDay: e.target.value }))}
              placeholder="100"
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            />
          </div>

          <div className="pt-4 flex gap-3">
            <button
              disabled={loading}
              className="bg-layer-accent text-white px-4 py-2 rounded-md text-sm hover:bg-layer-accent-hover disabled:opacity-60 flex items-center gap-2"
            >
              <Save className="w-4 h-4" /> Save configuration
            </button>
            <p className="text-xs text-layer-muted self-center">
              Automatic model fallback is managed by your existing AI API project, not here.
            </p>
          </div>
        </form>

        <div className="mt-4 p-3 border layer-border rounded-lg bg-gray-50 dark:bg-gray-900/30 text-xs text-layer-muted">
          <Terminal className="w-4 h-4 inline mr-2" />
          Missing: A real AI API endpoint and key must be supplied. AI reviews will not function until configured and tested against a real provider.
        </div>
      </div>
    </div>
  );
}
