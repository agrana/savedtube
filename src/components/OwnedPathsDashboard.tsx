'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import StudioShell from '@/components/StudioShell';
import type { PathRecord } from '@/lib/paths';
import type { DueReviewSummary } from '@/lib/path-quiz';
import {
  btnGhost,
  btnPrimary,
  statusError,
  surfacePanel,
} from '@/lib/studio-ui';

type ListState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'empty' }
  | { status: 'ready'; paths: PathRecord[] };

/**
 * Authenticated dashboard: lists owned paths and links to path creation.
 */
export default function OwnedPathsDashboard() {
  const { data: session, status: sessionStatus } = useSession();
  const [listState, setListState] = useState<ListState>({ status: 'loading' });
  const [dueReviews, setDueReviews] = useState<DueReviewSummary[]>([]);

  const fetchDueReviews = useCallback(async () => {
    try {
      const response = await fetch('/api/paths/reviews/due');
      if (!response.ok) {
        return;
      }
      const data = await response.json();
      setDueReviews((data.dueReviews || []) as DueReviewSummary[]);
    } catch (error) {
      console.error('Error loading due reviews:', error);
    }
  }, []);

  const fetchPaths = useCallback(async () => {
    setListState({ status: 'loading' });
    try {
      const response = await fetch('/api/paths?page=1&limit=50');
      if (response.status === 401) {
        setListState({
          status: 'error',
          message: 'Please sign in to view your paths.',
        });
        return;
      }
      if (!response.ok) {
        throw new Error('Failed to load paths');
      }
      const data = await response.json();
      const paths = (data.paths || []) as PathRecord[];
      if (paths.length === 0) {
        setListState({ status: 'empty' });
      } else {
        setListState({ status: 'ready', paths });
      }
      void fetchDueReviews();
    } catch (error) {
      console.error('Error loading paths:', error);
      setListState({
        status: 'error',
        message: 'Failed to load your paths. Try again.',
      });
    }
  }, [fetchDueReviews]);

  useEffect(() => {
    if (sessionStatus === 'authenticated') {
      void fetchPaths();
    }
    if (sessionStatus === 'unauthenticated') {
      setListState({
        status: 'error',
        message: 'Please sign in to view your paths.',
      });
    }
  }, [sessionStatus, fetchPaths]);

  if (sessionStatus === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-ink">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent"
          aria-label="Loading"
        />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-5 text-ink">
        <div className={`${surfacePanel} max-w-md p-8 text-center`}>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.03em]">
            Sign in required
          </h1>
          <p className="mt-3 text-ink-muted">
            Please sign in to view your learning paths.
          </p>
        </div>
      </div>
    );
  }

  return (
    <StudioShell
      current="paths"
      userName={session.user?.name}
      userImage={session.user?.image}
    >
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:py-14">
        <section className="mb-9 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-ink-muted">
              Your learning studio
            </p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-[0.95] tracking-[-0.04em] text-ink sm:text-5xl">
              Your paths
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-ink-muted">
              Open a path to continue, or create a new one from a learning goal.
            </p>
          </div>
          <Link href="/paths/new" className={btnPrimary}>
            Create new path
          </Link>
        </section>

        <section>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">
              Existing paths
            </h2>
            <button
              type="button"
              onClick={() => void fetchPaths()}
              className={btnGhost}
            >
              Refresh
            </button>
          </div>

          {dueReviews.length > 0 && (
            <div className="mb-6 rounded-lg border border-accent/25 bg-accent-soft px-5 py-4">
              <p className="text-xs font-semibold tracking-[0.04em] text-ink-muted">
                Spaced recall due
              </p>
              <ul className="mt-3 space-y-2">
                {dueReviews.map((item) => (
                  <li key={item.pathId}>
                    <Link
                      href={`/paths/${item.pathId}#spaced-recall`}
                      className="studio-focus flex items-center justify-between gap-3 rounded-md text-sm text-ink hover:text-ink"
                    >
                      <span className="truncate">{item.pathTitle}</span>
                      <span className="shrink-0 text-xs font-semibold text-ink-muted">
                        {item.dueCount} due
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {listState.status === 'loading' && (
            <div className="flex justify-center py-12">
              <div
                className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent"
                aria-label="Loading paths"
              />
            </div>
          )}

          {listState.status === 'error' && (
            <div className={`${statusError} px-6 py-10 text-center`}>
              <h3 className="mb-2 text-lg font-semibold">
                Could not load paths
              </h3>
              <p>{listState.message}</p>
              <button
                type="button"
                onClick={() => void fetchPaths()}
                className={`${btnGhost} mt-5`}
              >
                Try again
              </button>
            </div>
          )}

          {listState.status === 'empty' && (
            <div className={`${surfacePanel} px-6 py-14 text-center`}>
              <h3 className="font-display mb-2 text-lg font-semibold">
                No learning paths yet
              </h3>
              <p className="text-ink-muted">
                Start from a goal. SavedTube will research an ordered video
                sequence you can refine.
              </p>
              <Link href="/paths/new" className={`${btnPrimary} mt-6`}>
                Create a path
              </Link>
            </div>
          )}

          {listState.status === 'ready' && (
            <ul className="divide-y divide-line border-t border-line">
              {listState.paths.map((path) => (
                <li key={path.id}>
                  <Link
                    href={`/paths/${path.id}`}
                    className="studio-focus block py-5 transition hover:bg-paper-2/60"
                  >
                    <h3 className="font-display line-clamp-2 text-lg font-semibold tracking-[-0.02em] text-ink">
                      {path.display_path || path.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-muted">
                      {path.display_objective}
                    </p>
                    <p className="mt-3 text-xs font-semibold tracking-[0.04em] text-ink-muted">
                      Updated{' '}
                      {new Date(path.updated_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                      {dueReviews.find((item) => item.pathId === path.id)
                        ? ` · ${
                            dueReviews.find((item) => item.pathId === path.id)
                              ?.dueCount
                          } reviews due`
                        : ''}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </StudioShell>
  );
}
