import Link from "next/link";

export default function Home() {
  return (
    <div className="layer-bg min-h-screen text-layer-fg">
      <nav className="sticky top-0 z-50 border-b layer-border bg-layer-bg/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xl tracking-tight">AI Merge Guardian</span>
            </div>
            <div className="hidden md:flex items-center gap-6 text-sm layer-muted">
              <Link href="#how-it-works" className="hover:text-layer-fg">How it works</Link>
              <Link href="#features" className="hover:text-layer-fg">Features</Link>
              <Link href="#pricing" className="hover:text-layer-fg">Pricing</Link>
              <Link href="#security" className="hover:text-layer-fg">Security</Link>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/auth/signin" className="text-sm layer-muted hover:text-layer-fg">Sign in</Link>
              <Link href="/auth/signin" className="text-sm font-medium bg-layer-accent hover:bg-layer-accent-hover text-white px-4 py-2 rounded-md">Get started free</Link>
            </div>
          </div>
        </div>
      </nav>

      <section className="px-4 py-20 sm:px-6 lg:px-8 text-center">
        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight">AI-powered Pull Request reviews that block dangerous merges.</h1>
        <p className="mt-6 text-lg text-layer-muted max-w-2xl mx-auto">
          Connect your GitHub repositories, get automatic AI reviews on every Pull Request, and use a required GitHub check to keep high-risk changes out of your important branches.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/auth/signin" className="bg-layer-accent hover:bg-layer-accent-hover text-white px-6 py-3 rounded-md font-medium text-sm">Install the GitHub App</Link>
          <Link href="#how-it-works" className="border layer-border hover:bg-gray-50 dark:hover:bg-gray-800/50 px-6 py-3 rounded-md font-medium text-sm layer-fg">Learn more</Link>
        </div>
      </section>

      <section id="how-it-works" className="py-20 px-4 sm:px-6 lg:px-8 layer-card">
        <h2 className="text-2xl font-bold text-center mb-10">How it works</h2>
        <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-8">
          <div className="p-6 border layer-border rounded-lg">
            <h3 className="font-semibold mb-2">1. Connect GitHub</h3>
            <p className="text-sm text-layer-muted">Sign in with Google, then connect your GitHub account and install the AI Merge Guardian GitHub App on the repositories you want to protect.</p>
          </div>
          <div className="p-6 border layer-border rounded-lg">
            <h3 className="font-semibold mb-2">2. Select repositories</h3>
            <p className="text-sm text-layer-muted">Choose individual repositories to protect. We never auto-enable every repo—you stay in control.</p>
          </div>
          <div className="p-6 border layer-border rounded-lg">
            <h3 className="font-semibold mb-2">3. Automatic AI review</h3>
            <p className="text-sm text-layer-muted">On your chosen triggers, the PR diff is reviewed by AI for security issues, bugs, regressions, and broken code.</p>
          </div>
          <div className="p-6 border layer-border rounded-lg">
            <h3 className="font-semibold mb-2">4. Required check</h3>
            <p className="text-sm text-layer-muted">A GitHub check run named "AI Merge Guardian" reports pass/fail per commit. High-risk findings fail the check and block merging.</p>
          </div>
          <div className="p-6 border layer-border rounded-lg">
            <h3 className="font-semibold mb-2">5. Credits &amp; billing</h3>
            <p className="text-sm text-layer-muted">Each review consumes credits. Purchase more through verified Telebirr payments, tracked in a transparent ledger.</p>
          </div>
          <div className="p-6 border layer-border rounded-lg">
            <h3 className="font-semibold mb-2">6. Dashboard</h3>
            <p className="text-sm text-layer-muted">View review history, detected issues, credits, and notifications from your dashboard.</p>
          </div>
        </div>
      </section>

      <section id="features" className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-10">Key features</h2>
          <ul className="space-y-4 text-left max-w-2xl mx-auto">
            <li className="flex items-start gap-3">
              <span className="text-layer-accent flex-shrink-0">✓</span>
              <div>
                <p className="font-semibold">Automatic AI PR reviews</p>
                <p className="text-sm text-layer-muted">Security, bugs, incomplete code, regressions, and more.</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-layer-accent flex-shrink-0">✓</span>
              <div>
                <p className="font-semibold">Required GitHub check</p>
                <p className="text-sm text-layer-muted">Commit-scoped check run that blocks high-risk merges.</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-layer-accent flex-shrink-0">✓</span>
              <div>
                <p className="font-semibold">Simple + technical explanations</p>
                <p className="text-sm text-layer-muted">Every finding explained for all skill levels.</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-layer-accent flex-shrink-0">✓</span>
              <div>
                <p className="font-semibold">File &amp; line references</p>
                <p className="text-sm text-layer-muted">Exact locations in the diff where possible.</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-layer-accent flex-shrink-0">✓</span>
              <div>
                <p className="font-semibold">Credit ledger</p>
                <p className="text-sm text-layer-muted">Transparent, auditable credit consumption.</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-layer-accent flex-shrink-0">✓</span>
              <div>
                <p className="font-semibold">Owner admin dashboard</p>
                <p className="text-sm text-layer-muted">Configure AI provider, pricing, users, and audit logs.</p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section id="security" className="py-20 px-4 sm:px-6 lg:px-8 layer-card border-t layer-border">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl font-bold mb-4">Security &amp; honesty</h2>
          <p className="text-layer-muted mb-8">AI Merge Guardian never modifies your code and never silently marks an unreviewed commit safe. The required GitHub check must be enabled in your repository's branch protection or rulesets by a repository administrator—we cannot enforce it automatically.</p>
          <p className="text-sm text-layer-muted max-w-lg mx-auto">AI findings are suggestions only. Repository administrators and users with sufficient GitHub permissions may still bypass checks. Configure branch protection to require the "AI Merge Guardian" check for enforcement.</p>
        </div>
      </section>

      <section id="pricing" className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-2">Simple, transparent pricing</h2>
          <p className="text-center text-layer-muted mb-12">Credit packages are configurable by the platform owner. Final pricing is not hardcoded.</p>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="border layer-border rounded-lg p-6">
              <h3 className="font-semibold mb-2">Starter</h3>
              <p className="text-lg font-bold mb-4">Free</p>
              <ul className="text-sm text-layer-muted space-y-2 mb-6">
                <li>Limited reviews per month</li>
                <li>Public repositories</li>
                <li>Basic AI review</li>
              </ul>
              <button className="w-full py-2 rounded-md border layer-border hover:bg-gray-50 dark:hover:bg-gray-800/50 text-sm">Get started</button>
            </div>
            <div className="border layer-border rounded-lg p-6 ring-1 ring-layer-accent bg-layer-accent/5">
              <h3 className="font-semibold mb-2">Pro</h3>
              <p className="text-lg font-bold mb-4">Contact owner</p>
              <ul className="text-sm text-layer-muted space-y-2 mb-6">
                <li>Unlimited reviews (credits apply)</li>
                <li>Private repositories</li>
                <li>All review triggers</li>
                <li>Dashboard + notifications</li>
              </ul>
              <button className="w-full py-2 rounded-md bg-layer-accent hover:bg-layer-accent-hover text-white text-sm">Contact owner</button>
            </div>
            <div className="border layer-border rounded-lg p-6">
              <h3 className="font-semibold mb-2">Team</h3>
              <p className="text-lg font-bold mb-4">Contact owner</p>
              <ul className="text-sm text-layer-muted space-y-2 mb-6">
                <li>Multiple seats</li>
                <li>Admin dashboard access</li>
                <li>Custom retention &amp; limits</li>
              </ul>
              <button className="w-full py-2 rounded-md border layer-border hover:bg-gray-50 dark:hover:bg-gray-800/50 text-sm">Contact owner</button>
            </div>
          </div>
          <p className="mt-8 text-xs text-layer-muted text-center">Pricing and credit packages are managed in the admin dashboard and may vary by platform owner.</p>
        </div>
      </section>
    </div>
  );
}
