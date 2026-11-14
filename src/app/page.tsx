'use client';

import { useSession } from 'next-auth/react';
import Logo from '@/components/Logo';
import DemoPathLanding from '@/components/DemoPathLanding';
import OwnedPathsDashboard from '@/components/OwnedPathsDashboard';

function UpgradeButton() {
  return (
    <a
      href="#upgrade"
      className="inline-flex items-center justify-center rounded-md border border-accent/40 bg-accent-soft px-4 py-2 text-sm font-semibold text-ink transition hover:bg-accent-soft/80"
    >
      Upgrade
    </a>
  );
}

function PublicLanding() {
  return (
    <main className="min-h-screen overflow-hidden bg-paper text-ink">
      <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-6 sm:px-8">
        <Logo size="lg" variant="ink" showText={true} />
        <div className="hidden items-center gap-8 md:flex">
          <a
            href="#demo"
            className="text-sm text-ink-muted transition hover:text-ink"
          >
            Demo
          </a>
          <a
            href="#upgrade"
            className="text-sm text-ink-muted transition hover:text-ink"
          >
            Pro
          </a>
        </div>
        <UpgradeButton />
      </nav>

      <div className="relative pt-10 sm:pt-16">
        <DemoPathLanding />
      </div>

      <section
        id="upgrade"
        className="relative z-10 mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28"
      >
        <div className="grid gap-8 rounded-xl border border-accent/40 bg-accent-soft p-8 lg:grid-cols-[1fr_auto] lg:items-center lg:p-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.04em] text-ink-muted">
              SavedTube Pro
            </p>
            <h2 className="mt-4 max-w-2xl text-3xl font-medium tracking-[-0.04em] text-ink sm:text-4xl">
              Generate your own learning path.
            </h2>
            <p className="mt-4 max-w-2xl leading-7 text-ink-muted">
              Sign in to describe a goal, research a real video sequence, refine
              the map, and practice with loops. The public demo stays free to
              try.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-white p-5 text-center">
            <p className="text-sm text-ink-muted">Starting at</p>
            <p className="mt-1 text-4xl font-medium tracking-[-0.04em] text-ink">
              €5
            </p>
            <p className="text-sm text-ink-muted">per month</p>
            <a
              href="#demo"
              className="mt-5 inline-flex w-full items-center justify-center rounded-md bg-ink px-6 py-3 text-sm font-semibold text-paper transition hover:bg-ink/90"
            >
              Try the demo first
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function Home() {
  const { status } = useSession();

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    );
  }

  if (status === 'authenticated') {
    return <OwnedPathsDashboard />;
  }

  return <PublicLanding />;
}
