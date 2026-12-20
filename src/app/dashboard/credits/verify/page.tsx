"use client";

import { useState } from "react";
import Link from "next/link";

export default function VerifyPage({ searchParams }: { searchParams: { purchaseId?: string } }) {
  const purchaseId = searchParams.purchaseId;
  const [code, setCode] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) return setMessage("Transaction code is required");
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchaseId, code, amount: amount || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      setMessageType("success");
      setMessage(`Payment verified. ${data.creditsGranted ?? 0} credits granted.`);
    } catch (err) {
      setMessageType("error");
      setMessage(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const boxStyle = messageType === "success"
    ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-100 dark:border-green-800/50"
    : messageType === "error"
    ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-800/50"
    : "bg-gray-50 dark:bg-gray-900/30 border layer-border text-layer-muted";

  return (
    <div className="max-w-md mx-auto py-10 px-4 sm:px-6 lg:px-8">
      <div className="layer-card border layer-border rounded-lg p-8 shadow-sm mx-auto max-w-md">
        <h2 className="font-bold text-xl mb-2">Verify payment</h2>
        <p className="text-sm text-layer-muted mb-6">
          Enter the Telebirr transaction code to verify your purchase and receive credits. Verification happens server-side via Telebro Verifier.
        </p>

        {message && (
          <div className={`mb-4 p-3 rounded-md text-sm ${boxStyle}`}>{message}</div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Transaction code</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. DLD3I9CLOJ"
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Amount (birr, optional)</label>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              type="number"
              placeholder="200"
              className="w-full border layer-border rounded-md p-2 bg-layer-bg"
            />
            <p className="text-xs text-layer-muted mt-1">Must match the amount paid for verification to succeed.</p>
          </div>
          <button
            disabled={loading}
            className="w-full bg-layer-accent text-white px-4 py-2 rounded-md text-sm hover:bg-layer-accent-hover disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Verify payment"}
          </button>
        </form>

        <p className="mt-6 text-xs text-layer-muted text-center">
          Credits are only granted after Telebro Verifier confirms the payment. Browser-submitted success messages are never trusted.
        </p>
        <p className="text-xs text-layer-muted text-center mt-1">
          <Link href="/dashboard/credits" className="text-layer-accent hover:underline">← Back to credits</Link>
        </p>
      </div>
    </div>
  );
}
