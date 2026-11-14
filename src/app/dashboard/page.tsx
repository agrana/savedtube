'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useSession, signOut } from 'next-auth/react';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Logo from '@/components/Logo';

interface Playlist {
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
  };
  contentDetails: {
    itemCount: number;
  };
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [hiddenPlaylistIds, setHiddenPlaylistIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingPlaylists, setIsLoadingPlaylists] = useState(false);
  const [showHidden, setShowHidden] = useState(false);

  useEffect(() => {
    if (status !== 'loading') {
      setIsLoading(false);

      // Check for token refresh errors
      if ((session as any)?.error === 'RefreshAccessTokenError') {
        setError('Your session has expired. Please sign in again.');
      }
    }
  }, [status, session]);

  // Fetch playlists and hidden playlists when session is available
  useEffect(() => {
    if ((session as any)?.accessToken) {
      fetchPlaylists();
      fetchHiddenPlaylists();
    }
  }, [session]);

  const fetchPlaylists = async (query = '') => {
    setIsLoadingPlaylists(true);
    try {
      const params = new URLSearchParams();
      if (query) {
        params.append('q', query);
      }

      const response = await fetch(`/api/playlists?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to fetch playlists');
      }

      const data = await response.json();
      setPlaylists(data.playlists || []);
    } catch (error) {
      console.error('Error fetching playlists:', error);
      setError('Failed to load playlists');
    } finally {
      setIsLoadingPlaylists(false);
    }
  };

  const fetchHiddenPlaylists = async () => {
    try {
      const response = await fetch('/api/hidden-playlists');
      if (!response.ok) {
        throw new Error('Failed to fetch hidden playlists');
      }

      const data = await response.json();
      setHiddenPlaylistIds(data.hiddenPlaylistIds || []);
    } catch (error) {
      console.error('Error fetching hidden playlists:', error);
    }
  };

  const togglePlaylistVisibility = async (
    playlistId: string,
    currentlyHidden: boolean
  ) => {
    try {
      const response = await fetch('/api/hidden-playlists', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playlistId,
          hidden: !currentlyHidden,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update playlist visibility');
      }

      // Update local state
      if (currentlyHidden) {
        setHiddenPlaylistIds((prev) => prev.filter((id) => id !== playlistId));
      } else {
        setHiddenPlaylistIds((prev) => [...prev, playlistId]);
      }
    } catch (error) {
      console.error('Error updating playlist visibility:', error);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPlaylists(searchQuery);
  };

  // Filter playlists based on visibility preference
  const visiblePlaylists = playlists.filter((playlist) =>
    showHidden
      ? hiddenPlaylistIds.includes(playlist.id)
      : !hiddenPlaylistIds.includes(playlist.id)
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent"></div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center px-5">
        <div className="rounded-xl border border-line bg-white/70 p-8 text-center shadow-sm">
          <h1 className="text-2xl font-medium tracking-[-0.03em] text-ink mb-4">
            Access Denied
          </h1>
          <p className="text-ink-muted">
            Please sign in to access the dashboard.
          </p>
        </div>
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
          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-ink/90"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink">
      <nav className="relative z-10 border-b border-line bg-paper/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Logo size="lg" variant="ink" showText={true} />
            <span className="hidden rounded-md border border-line bg-transparent px-3 py-1 text-xs font-medium uppercase tracking-[0.24em] text-ink-muted sm:inline-flex">
              Legacy playlist library
            </span>
            <Link
              href="/paths"
              className="rounded-md border border-line bg-transparent px-4 py-2 text-sm font-medium text-ink transition hover:bg-paper-2 hover:text-ink"
            >
              Learning paths
            </Link>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden items-center gap-3 sm:flex">
              {session.user?.image && (
                <Image
                  className="h-8 w-8 rounded-full border border-line"
                  src={session.user.image}
                  alt={session.user.name || 'User'}
                  width={32}
                  height={32}
                />
              )}
              <span className="max-w-36 truncate text-sm font-medium text-ink-muted">
                {session.user?.name}
              </span>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="rounded-md border border-line bg-transparent px-4 py-2 text-sm font-medium text-ink transition hover:bg-paper-2 hover:text-ink"
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="relative z-10 mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:py-14">
        <section className="mb-9 max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.04em] text-ink-muted">
            Legacy playlist library
          </p>
          <h1 className="mt-4 text-4xl font-medium leading-[0.95] tracking-[-0.055em] text-ink sm:text-5xl">
            Revisit your imported playlists.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-muted">
            This preserved library keeps the earlier playlist workflow available
            while learning paths remain the primary SavedTube experience.
          </p>
        </section>

        {/* Search and Visibility Controls */}
        <div className="mb-8 rounded-xl border border-line bg-white/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur sm:p-5">
          {/* Search Bar */}
          <form
            onSubmit={handleSearch}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search playlists..."
              className="flex-1 rounded-md border border-line bg-transparent px-5 py-3 text-sm text-ink placeholder:text-ink-muted outline-none transition focus:border-accent/40 focus:bg-paper-2"
              style={{
                WebkitAppearance: 'none',
                MozAppearance: 'none',
                appearance: 'none',
              }}
            />
            <button
              type="submit"
              disabled={isLoadingPlaylists}
              className="rounded-md bg-ink px-6 py-3 text-sm font-semibold text-paper transition hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
            >
              {isLoadingPlaylists ? 'Searching...' : 'Search'}
            </button>
          </form>

          {/* Visibility Toggle */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={() => setShowHidden(false)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                !showHidden
                  ? 'bg-accent-soft text-ink ring-1 ring-focus/80'
                  : 'bg-paper-2 text-ink-muted ring-1 ring-white/10 hover:bg-paper-2 hover:text-ink'
              }`}
            >
              Visible Playlists (
              {
                playlists.filter((p) => !hiddenPlaylistIds.includes(p.id))
                  .length
              }
              )
            </button>
            <button
              onClick={() => setShowHidden(true)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                showHidden
                  ? 'bg-accent-soft text-ink ring-1 ring-focus/80'
                  : 'bg-paper-2 text-ink-muted ring-1 ring-white/10 hover:bg-paper-2 hover:text-ink'
              }`}
            >
              Hidden Playlists ({hiddenPlaylistIds.length})
            </button>
          </div>
        </div>

        {/* Playlists Grid */}
        {isLoadingPlaylists ? (
          <div className="flex justify-center py-12">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent"></div>
          </div>
        ) : visiblePlaylists.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visiblePlaylists.map((playlist) => {
              const isHidden = hiddenPlaylistIds.includes(playlist.id);
              return (
                <div
                  key={playlist.id}
                  className={`group overflow-hidden rounded-xl border border-line bg-white/70 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-accent/40 ${
                    isHidden ? 'opacity-60' : ''
                  }`}
                >
                  <Link href={`/p/${playlist.id}`}>
                    <div className="relative aspect-video bg-[linear-gradient(135deg,#151512,#0a0a08)]">
                      <Image
                        src={playlist.snippet.thumbnails.medium.url}
                        alt={playlist.snippet.title}
                        fill
                        className="object-cover opacity-85 transition duration-200 group-hover:opacity-100"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    </div>
                    <div className="p-5">
                      <h3 className="line-clamp-2 font-medium tracking-[-0.02em] text-ink">
                        {playlist.snippet.title}
                      </h3>
                      <p className="mt-3 text-sm text-ink-muted">
                        {playlist.snippet.channelTitle}
                      </p>
                      <p className="mt-2 text-xs font-semibold tracking-[0.04em] text-ink-muted">
                        {playlist.contentDetails.itemCount} videos
                      </p>
                    </div>
                  </Link>

                  {/* Hide/Show Toggle Button */}
                  <div className="px-5 pb-5">
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        togglePlaylistVisibility(playlist.id, isHidden);
                      }}
                      className={`w-full rounded-full border px-4 py-2.5 text-sm font-medium transition ${
                        isHidden
                          ? 'border-emerald-200/25 bg-emerald-300/10 text-emerald-100 hover:bg-emerald-300/15'
                          : 'border-line bg-paper-2 text-ink-muted hover:bg-paper-2 hover:text-ink'
                      }`}
                      title={isHidden ? 'Show playlist' : 'Hide playlist'}
                    >
                      {isHidden ? 'Show Playlist' : 'Hide Playlist'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-white/70 px-6 py-14 text-center">
            <h3 className="text-lg font-medium text-ink mb-2">
              {showHidden ? 'No hidden playlists' : 'No playlists found'}
            </h3>
            <p className="text-ink-muted">
              {searchQuery
                ? 'Try a different search term.'
                : showHidden
                  ? "You haven't hidden any playlists yet."
                  : "You don't have any playlists yet."}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
