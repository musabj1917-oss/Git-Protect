"use client";

import { useEffect, useState } from "react";
import { GitPullRequest, Clock, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import DashboardLayout from "./layout";

export default function ReviewsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const tab = searchParams?.tab ?? "history";

  useEffect(() => {
    fetch(`/api/reviews?tab=${tab}`)
      .then((r) => r.json())
      .then((data) => setReviews(data.reviews ?? []))
      .finally(() => setLoading(false));
  }, [tab]);

  const statusColor = (s: string) => {
    switch (s) {
      case "COMPLETED": return "text-green-600 bg-green-50 dark:bg-green-900/20";
      case "FAILED": return "text-red-600 bg-red-50 dark:bg-red-900/20";
      case "TIMEOUT": return "text-orange-600 bg-orange-50 dark:bg-orange-900/20";
      default: return "text-gray-600 bg-gray-50 dark:bg-gray-900/20";
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">{tab === "problems" ? "Detected problems" : "Review history"}</h2>
            <p className="text-sm text-layer-muted">Previous AI reviews and detected issues.</p>
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <a
            href="/dashboard/reviews"
            className={`px-4 py-2 rounded-md text-sm border transition ${tab === "history" ? "bg-layer-accent text-white border-layer-accent" : "border layer-border text-layer-muted hover:bg-gray-50 dark:hover:bg-gray-800/50"}`}
          >
            Review history
          </a>
          <a
            href="/dashboard/reviews?tab=problems"
            className={`px-4 py-2 rounded-md text-sm border transition ${tab === "problems" ? "bg-layer-accent text-white border-layer-accent" : "border layer-border text-layer-muted hover:bg-gray-50 dark:hover:bg-gray-800/50"}`}
          >
            Detected problems
          </a>
        </div>

        {loading ? (
          <p className="text-layer-muted">Loading reviews...</p>
        ) : reviews.length === 0 ? (
          <div className="p-8 border layer-border rounded-lg bg-layer-card text-center">
            <p className="text-layer-muted">No reviews yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b layer-border text-sm text-layer-muted">
                  <th className="pb-3 font-medium">Repository</th>
                  <th className="pb-3 font-medium">Pull Request</th>
                  <th className="pb-3 font-medium text-center">Commit</th>
                  <th className="pb-3 font-medium text-center">Result</th>
                  <th className="pb-3 font-medium text-center">High-risk</th>
                  <th className="pb-3 font-medium text-center">Credits</th>
                  <th className="pb-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r) => (
                  <tr key={r.id} className="border-b layer-border/50 hover:bg-gray-50 dark:hover:bg-gray-800/30">
                    <td className="py-4 text-sm">{r.repository?.fullName ?? "—"}</td>
                    <td className="py-4 text-sm">
                      <div className="font-medium">#{r.pullRequest?.githubPrNumber} {r.pullRequest?.title}</div>
                    </td>
                    <td className="py-4 text-sm text-layer-muted font-mono">{r.commitSha?.slice(0, 7) ?? "—"}</td>
                    <td className="py-4 text-center">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${statusColor(r.reviewResult ?? "PENDING")}`}>
                        {r.reviewResult ?? "Pending"}
                      </span>
                    </td>
                    <td className="py-4 text-center">
                      <span className={`text-xs font-medium ${r.highRiskFound ? "text-red-600" : "text-green-600"}`}>
                        {r.highRiskFound ? "Yes" : "No"}
                      </span>
                    </td>
                    <td className="py-4 text-sm text-center">{r.creditsUsed ?? "—"}</td>
                    <td className="py-4 text-sm text-layer-muted">{new Date(r.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
