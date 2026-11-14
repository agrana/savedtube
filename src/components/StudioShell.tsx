'use client';

import Link from 'next/link';
import Image from 'next/image';
import { signOut } from 'next-auth/react';
import Logo from '@/components/Logo';
import { btnGhost, studioFocus } from '@/lib/studio-ui';

export type StudioNavId = 'paths' | 'path' | 'new' | 'playlists' | 'none';

type StudioShellProps = {
  children: React.ReactNode;
  current?: StudioNavId;
  userName?: string | null;
  userImage?: string | null;
  showSignOut?: boolean;
  /** Extra actions in the shell (right side, before account). */
  actions?: React.ReactNode;
};

const navLink = (active: boolean) =>
  `${studioFocus} rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap ${
    active
      ? 'text-ink font-semibold shadow-[inset_0_-2px_0_0_var(--accent)]'
      : 'text-ink-muted hover:bg-paper-2 hover:text-ink'
  }`;

/**
 * Persistent studio chrome for authenticated product surfaces.
 */
export default function StudioShell({
  children,
  current = 'none',
  userName,
  userImage,
  showSignOut = true,
  actions,
}: StudioShellProps) {
  return (
    <div className="relative min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/paths"
              className={`${studioFocus} shrink-0 rounded-md`}
            >
              <Logo size="md" variant="ink" showText={true} />
            </Link>
          </div>

          <nav
            className="order-3 flex w-full items-center gap-1 overflow-x-auto sm:order-none sm:w-auto"
            aria-label="Primary"
          >
            <Link
              href="/paths"
              className={navLink(current === 'paths' || current === 'path')}
              aria-current={
                current === 'paths' || current === 'path' ? 'page' : undefined
              }
            >
              Paths
            </Link>
            <Link
              href="/paths/new"
              className={navLink(current === 'new')}
              aria-current={current === 'new' ? 'page' : undefined}
            >
              New path
            </Link>
            <Link
              href="/dashboard"
              className={navLink(current === 'playlists')}
              aria-current={current === 'playlists' ? 'page' : undefined}
            >
              Playlists
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {actions}
            {userImage ? (
              <Image
                className="hidden h-8 w-8 rounded-full border border-line sm:block"
                src={userImage}
                alt={userName || 'User'}
                width={32}
                height={32}
              />
            ) : null}
            {userName ? (
              <span className="hidden max-w-36 truncate text-sm text-ink-muted sm:inline">
                {userName}
              </span>
            ) : null}
            {showSignOut ? (
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/' })}
                className={`${btnGhost} min-h-8 px-3 py-1.5`}
              >
                Sign out
              </button>
            ) : null}
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
