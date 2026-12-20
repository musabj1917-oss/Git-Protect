import Link from "next/link";

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  const text = message ?? "Authentication failed";

  return (
    <div className="min-h-screen layer-bg flex items-center justify-center px-4">
      <div className="max-w-md w-full layer-card border layer-border rounded-lg p-8 shadow-sm">
        <h2 className="font-bold text-lg mb-2">Sign-in error</h2>
        <p className="text-sm text-layer-muted mb-6">{text}</p>
        <Link href="/auth/signin" className="inline-block bg-layer-accent text-white px-4 py-2 rounded-md text-sm hover:bg-layer-accent-hover">Try again</Link>
      </div>
    </div>
  );
}
