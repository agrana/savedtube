'use client';

import { useSession } from 'next-auth/react';
import { useEffect, useState, useCallback, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Logo from '@/components/Logo';

interface PlaylistItem {
  id: string;
  snippet: {
    title: string;
    description: string;
    thumbnails: {
      default: { url: string };
      medium: { url: string };
      high: { url: string };
    };
    channelTitle: string;
    publishedAt: string;
  };
  contentDetails: {
    videoId: string;
  };
}

interface Progress {
  video_id: string;
  watched: boolean;
  watched_at: string | null;
}

type SortMode =
  | 'custom'
  | 'date_desc'
  | 'date_asc'
  | 'alpha_asc'
  | 'alpha_desc';

export default function PlaylistPage() {
  const { data: session, status } = useSession();
  const params = useParams();
  const router = useRouter();
  const playlistId = params.playlistId as string;

  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('custom');
  const [videoUrl, setVideoUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editMessage, setEditMessage] = useState<string | null>(null);
  const [isApplyingEdit, setIsApplyingEdit] = useState(false);

  const fetchPlaylistItems = useCallback(async () => {
    try {
      setError(null);
      setEditError(null);
      const response = await fetch(
        `/api/playlist-items?playlistId=${encodeURIComponent(playlistId)}&sort=${sortMode}`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch playlist items');
      }

      const data = await response.json();
      setItems(data.items || []);
    } catch (fetchError) {
      console.error('Error fetching playlist items:', fetchError);
      setError('Failed to load playlist');
    } finally {
      setIsLoading(false);
    }
  }, [playlistId, sortMode]);

  const fetchProgress = useCallback(async () => {
    try {
      const response = await fetch(`/api/progress?playlistId=${playlistId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch progress');
      }

      const data = await response.json();
      setProgress(data.progress || []);
    } catch (fetchError) {
      console.error('Error fetching progress:', fetchError);
    }
  }, [playlistId]);

  useEffect(() => {
    if (status === 'loading') return;

    if (!session) {
      router.push('/');
      return;
    }

    fetchPlaylistItems();
    fetchProgress();
  }, [session, status, fetchPlaylistItems, fetchProgress, router]);

  const toggleWatched = async (videoId: string, currentlyWatched: boolean) => {
    try {
      const response = await fetch('/api/progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playlistId,
          videoId,
          watched: !currentlyWatched,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update progress');
      }

      setProgress((prev) => {
        const existing = prev.find((p) => p.video_id === videoId);

        if (existing) {
          return prev.map((p) =>
            p.video_id === videoId
              ? {
                  ...p,
                  watched: !currentlyWatched,
                  watched_at: !currentlyWatched
                    ? new Date().toISOString()
                    : null,
                }
              : p
          );
        }

        return [
          ...prev,
          {
            video_id: videoId,
            watched: !currentlyWatched,
            watched_at: !currentlyWatched ? new Date().toISOString() : null,
          },
        ];
      });
    } catch (updateError) {
      console.error('Error updating progress:', updateError);
    }
  };

  const persistCustomOrder = async (orderedVideoIds: string[]) => {
    const response = await fetch('/api/playlist-items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'reorder',
        playlistId,
        orderedVideoIds,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to save custom order');
    }
  };

  const moveItem = async (index: number, direction: -1 | 1) => {
    if (sortMode !== 'custom' || isApplyingEdit) return;

    const target = index + direction;
    if (target < 0 || target >= items.length) return;

    setEditError(null);
    setEditMessage(null);

    const previousItems = items;
    const reordered = [...items];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    setItems(reordered);
    setIsApplyingEdit(true);

    try {
      await persistCustomOrder(
        reordered.map((item) => item.contentDetails.videoId)
      );
    } catch (reorderError) {
      setItems(previousItems);
      setEditError(
        reorderError instanceof Error
          ? reorderError.message
          : 'Failed to save custom order'
      );
    } finally {
      setIsApplyingEdit(false);
    }
  };

  const removeVideo = async (videoId: string) => {
    if (isApplyingEdit) return;

    setEditError(null);
    setEditMessage(null);
    setIsApplyingEdit(true);

    try {
      const response = await fetch('/api/playlist-items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'remove',
          playlistId,
          videoId,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to remove video');
      }

      setItems((prev) =>
        prev.filter((item) => item.contentDetails.videoId !== videoId)
      );
      setEditMessage('Video removed from this playlist view.');
    } catch (removeError) {
      setEditError(
        removeError instanceof Error
          ? removeError.message
          : 'Failed to remove video'
      );
    } finally {
      setIsApplyingEdit(false);
    }
  };

  const addVideoByUrl = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!videoUrl.trim() || isApplyingEdit) {
      return;
    }

    setEditError(null);
    setEditMessage(null);
    setIsApplyingEdit(true);

    try {
      const response = await fetch('/api/playlist-items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'add',
          playlistId,
          url: videoUrl.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to add video');
      }

      setVideoUrl('');
      setEditMessage('Video added to this playlist view.');
      await fetchPlaylistItems();
    } catch (addError) {
      setEditError(
        addError instanceof Error ? addError.message : 'Failed to add video'
      );
    } finally {
      setIsApplyingEdit(false);
    }
  };

  if (status === 'loading' || isLoading) {
    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center px-5">
        <div className="rounded-xl border border-danger/30 bg-white/70 p-8 text-center shadow-sm">
          <h1 className="text-2xl font-medium tracking-[-0.03em] text-danger mb-4">
            Error
          </h1>
          <p className="text-danger mb-5">{error}</p>
          <Link
            href="/dashboard"
            className="rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-ink/90"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink">
      <nav className="relative z-10 border-b border-line bg-paper/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="hidden rounded-md border border-line bg-transparent px-3 py-2 text-sm font-medium text-ink-muted transition hover:bg-paper-2 hover:text-ink sm:inline-flex"
            >
              ← Playlists
            </Link>
            <Logo size="lg" variant="ink" showText={true} />
            <span className="hidden rounded-md border border-line bg-transparent px-3 py-1 text-xs font-medium uppercase tracking-[0.24em] text-ink-muted lg:inline-flex">
              Playlist
            </span>
          </div>
          <div className="flex items-center gap-3">
            {session?.user?.image && (
              <Image
                className="h-8 w-8 rounded-full border border-line"
                src={session.user.image}
                alt={session.user.name || 'User'}
                width={32}
                height={32}
              />
            )}
            <span className="hidden max-w-36 truncate text-sm font-medium text-ink-muted sm:inline">
              {session?.user?.name}
            </span>
          </div>
        </div>
      </nav>

      <main className="relative z-10 mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:py-14">
        <section className="mb-9 max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.04em] text-ink-muted">
            Playlist practice room
          </p>
          <h1 className="mt-4 text-4xl font-medium leading-[0.95] tracking-[-0.055em] text-ink sm:text-5xl">
            Arrange the lesson path before you start looping.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-muted">
            Sort, add, remove, and open videos without leaving the warm studio
            language from the landing page.
          </p>
        </section>

        <div className="mb-8 space-y-4 rounded-xl border border-line bg-white/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="sort-mode"
                className="text-sm font-medium text-ink-muted"
              >
                Sort
              </label>
              <select
                id="sort-mode"
                value={sortMode}
                onChange={(event) =>
                  setSortMode(event.target.value as SortMode)
                }
                className="rounded-md border border-line bg-transparent px-4 py-2 text-sm text-ink outline-none transition focus:border-accent/40 focus:bg-paper-2"
              >
                <option value="custom">Custom order</option>
                <option value="date_desc">Date (newest first)</option>
                <option value="date_asc">Date (oldest first)</option>
                <option value="alpha_asc">Alphabetical (A-Z)</option>
                <option value="alpha_desc">Alphabetical (Z-A)</option>
              </select>
            </div>
            <p className="text-xs font-semibold tracking-[0.04em] text-ink-muted">
              Total videos shown: {items.length}
            </p>
          </div>

          <form
            onSubmit={addVideoByUrl}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="url"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
              placeholder="Add video by YouTube URL"
              className="flex-1 rounded-md border border-line bg-transparent px-5 py-3 text-sm text-ink placeholder:text-ink-muted outline-none transition focus:border-accent/40 focus:bg-paper-2"
              required
            />
            <button
              type="submit"
              disabled={isApplyingEdit}
              className="rounded-md bg-ink px-6 py-3 text-sm font-semibold text-paper transition hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
            >
              Add video
            </button>
          </form>

          {editError && (
            <div className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
              {editError}
            </div>
          )}

          {editMessage && (
            <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-100">
              {editMessage}
            </div>
          )}
        </div>

        {items.length > 0 ? (
          <div className="space-y-4">
            {items.map((item, index) => {
              const videoId = item.contentDetails.videoId;
              const watched =
                progress.find((p) => p.video_id === videoId)?.watched || false;

              return (
                <div
                  key={item.id}
                  className={`grid gap-4 rounded-xl border border-line bg-white/70 p-4 shadow-sm transition duration-200 hover:border-accent/40 sm:grid-cols-[8rem_1fr_auto] sm:items-center ${
                    watched ? 'opacity-60' : ''
                  }`}
                >
                  <div className="relative aspect-video overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#151512,#0a0a08)] sm:h-20 sm:w-32">
                    <Image
                      src={
                        item.snippet.thumbnails?.medium?.url ||
                        item.snippet.thumbnails?.default?.url ||
                        'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgdmlld0JveD0iMCAwIDMyMCAxODAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZyI+CjxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMTgwIiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0xNjAgOTBDMTQzLjQzMSA5MCAxMzAgMTAzLjQzMSAxMzAgMTIwQzEzMCAxMzYuNTY5IDE0My40MzEgMTUwIDE2MCAxNTBDMTc2LjU2OSAxNTAgMTkwIDEzNi41NjkgMTkwIDEyMEMxOTAgMTAzLjQzMSAxNzYuNTY5IDkwIDE2MCA5MFoiIGZpbGw9IiM5Q0EzQUYiLz4KPHBhdGggZD0iTTE0MCAxMzBMMTcwIDEyMEwxNDAgMTEwVjEzMFoiIGZpbGw9IndoaXRlIi8+Cjwvc3ZnPgo='
                      }
                      alt={item.snippet.title}
                      fill
                      className="object-cover opacity-85"
                    />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-medium tracking-[-0.02em] text-ink">
                      {item.snippet.title}
                    </h3>
                    <p className="mt-1 text-sm text-ink-muted">
                      {item.snippet.channelTitle || 'Unknown Channel'}
                    </p>
                    <p className="mt-2 text-xs font-semibold tracking-[0.04em] text-ink-muted">
                      {item.snippet.publishedAt
                        ? new Date(
                            item.snippet.publishedAt
                          ).toLocaleDateString()
                        : 'Unknown Date'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {sortMode === 'custom' && (
                      <>
                        <button
                          onClick={() => moveItem(index, -1)}
                          disabled={index === 0 || isApplyingEdit}
                          className="rounded-md border border-line bg-transparent px-3 py-2 text-ink-muted transition hover:bg-paper-2 disabled:cursor-not-allowed disabled:opacity-40"
                          title="Move up"
                        >
                          ↑
                        </button>
                        <button
                          onClick={() => moveItem(index, 1)}
                          disabled={
                            index === items.length - 1 || isApplyingEdit
                          }
                          className="rounded-md border border-line bg-transparent px-3 py-2 text-ink-muted transition hover:bg-paper-2 disabled:cursor-not-allowed disabled:opacity-40"
                          title="Move down"
                        >
                          ↓
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => toggleWatched(videoId, watched)}
                      className={`rounded-full border px-3 py-2 transition ${
                        watched
                          ? 'border-emerald-200/25 bg-emerald-300/10 text-emerald-100 hover:bg-emerald-300/15'
                          : 'border-line bg-paper-2 text-ink-muted hover:bg-paper-2'
                      }`}
                      title={watched ? 'Mark as unwatched' : 'Mark as watched'}
                    >
                      {watched ? (
                        <svg
                          className="w-5 h-5"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      ) : (
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                    </button>

                    <button
                      onClick={() => removeVideo(videoId)}
                      disabled={isApplyingEdit}
                      className="rounded-full border border-danger/30 bg-danger-soft px-4 py-2 text-sm font-medium text-danger transition hover:bg-danger-soft disabled:opacity-50"
                      title="Remove from this playlist view"
                    >
                      Remove
                    </button>

                    <Link
                      href={`/watch/${videoId}?playlistId=${playlistId}`}
                      className="rounded-md bg-ink px-5 py-2 text-sm font-semibold text-paper transition hover:bg-ink/90"
                    >
                      Watch
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-white/70 px-6 py-14 text-center">
            <h3 className="text-lg font-medium text-ink mb-2">
              No videos found
            </h3>
            <p className="text-ink-muted">
              This playlist appears to be empty or all items were removed.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
