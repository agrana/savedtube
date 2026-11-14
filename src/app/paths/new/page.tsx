'use client';

import { Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSession, signOut } from 'next-auth/react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Logo from '@/components/Logo';
import {
  DEFAULT_PATH_LEARNING_PREFERENCES,
  PATH_CREATE_DRAFT_STORAGE_KEY,
  PATH_LEARNING_LEVELS,
  PATH_LEARNING_STYLES,
  PATH_MAX_VIDEO_DURATION_MINUTES_OPTIONS,
  parsePathCreateDraft,
  pathCreateFormPrefillFromStoredPath,
  serializePathCreateDraft,
  type PathLearningLevel,
  type PathLearningPreferences,
  type PathLearningStyle,
  type PathMaxVideoDurationMinutes,
} from '@/lib/path-learning-preferences';
import {
  clearResearchIdempotencyKey,
  createResearchFormVisitIntentId,
  fingerprintPathResearchRequest,
  getOrCreateResearchIdempotencyKey,
  shouldClearResearchIdempotencyKey,
} from '@/lib/path-research-idempotency';
import {
  PATH_REGENERATE_FROM_QUERY_PARAM,
  parsePathRegenerateFromQuery,
} from '@/lib/paths';

function NewPathPageFallback() {
  return (
    <div className="min-h-screen bg-paper text-ink flex items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
    </div>
  );
}

export default function NewPathPage() {
  return (
    <Suspense fallback={<NewPathPageFallback />}>
      <NewPathPageContent />
    </Suspense>
  );
}

const researchProgressMoments = [
  'Finding strong starting points...',
  'Comparing videos for signal and fit...',
  'Shaping a sequence you can return to...',
] as const;

const selectClassName =
  'mt-2 w-full rounded-2xl border border-line bg-paper-2 px-4 py-3 text-sm text-ink outline-none transition focus:border-accent/40 focus:bg-paper-2';

const LEVEL_LABELS: Record<PathLearningLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const STYLE_LABELS: Record<PathLearningStyle, string> = {
  corporate: 'Corporate',
  fun: 'Fun',
  academic: 'Academic',
};

function durationOptionLabel(minutes: PathMaxVideoDurationMinutes): string {
  if (minutes === null) {
    return 'No limit';
  }
  return `${minutes} minutes`;
}

function durationSelectValue(minutes: PathMaxVideoDurationMinutes): string {
  return minutes === null ? 'none' : String(minutes);
}

function parseDurationSelectValue(value: string): PathMaxVideoDurationMinutes {
  if (value === 'none') {
    return null;
  }
  const parsed = Number(value);
  if (
    parsed === 5 ||
    parsed === 10 ||
    parsed === 15 ||
    parsed === 20 ||
    parsed === 30 ||
    parsed === 60
  ) {
    return parsed;
  }
  return null;
}

function buildResearchResultQuery(
  researchResponse: Response,
  researchData: {
    job?: { id?: string; status?: string };
    error?: string;
    code?: string;
  }
): string {
  if (researchResponse.ok || researchData.job) {
    return `?researchJob=${encodeURIComponent(
      researchData.job?.id || ''
    )}&researchStatus=${encodeURIComponent(
      researchData.job?.status || (researchResponse.ok ? 'succeeded' : 'failed')
    )}`;
  }
  return `?researchError=${encodeURIComponent(
    researchData.error || 'Research failed'
  )}${
    researchData.code
      ? `&researchErrorCode=${encodeURIComponent(String(researchData.code))}`
      : ''
  }`;
}

function NewPathPageContent() {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const regenerateQuery = parsePathRegenerateFromQuery(
    searchParams.get(PATH_REGENERATE_FROM_QUERY_PARAM)
  );
  const regeneratePathId = regenerateQuery.ok ? regenerateQuery.pathId : null;
  const regenerateQueryInvalid =
    !regenerateQuery.ok && regenerateQuery.reason === 'invalid';
  const isRegenerateMode = Boolean(regeneratePathId) || regenerateQueryInvalid;

  const [goal, setGoal] = useState('');
  const [preferences, setPreferences] = useState<PathLearningPreferences>(
    () => ({ ...DEFAULT_PATH_LEARNING_PREFERENCES })
  );
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [prefillStatus, setPrefillStatus] = useState<
    'pending' | 'ready' | 'error'
  >(() => (isRegenerateMode ? 'pending' : 'ready'));
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createPhase, setCreatePhase] = useState<
    'idle' | 'saving' | 'researching'
  >('idle');
  const [researchBeat, setResearchBeat] = useState(0);
  const researchFormVisitIntentIdRef = useRef(
    createResearchFormVisitIntentId()
  );

  useEffect(() => {
    researchFormVisitIntentIdRef.current = createResearchFormVisitIntentId();
  }, [regeneratePathId, regenerateQueryInvalid]);

  useEffect(() => {
    let cancelled = false;

    if (regenerateQueryInvalid) {
      setGoal('');
      setPreferences({ ...DEFAULT_PATH_LEARNING_PREFERENCES });
      setDraftHydrated(true);
      setPrefillStatus('error');
      setCreateError('That regenerate link is invalid.');
      return;
    }

    if (!regeneratePathId) {
      try {
        const restored = parsePathCreateDraft(
          window.localStorage.getItem(PATH_CREATE_DRAFT_STORAGE_KEY)
        );
        if (!cancelled) {
          if (restored) {
            setGoal(restored.goal);
            setPreferences(restored.preferences);
          } else {
            // Leaving regenerate without a stored draft must not keep old settings.
            setGoal('');
            setPreferences({ ...DEFAULT_PATH_LEARNING_PREFERENCES });
          }
        }
      } catch {
        if (!cancelled) {
          setGoal('');
          setPreferences({ ...DEFAULT_PATH_LEARNING_PREFERENCES });
        }
      }
      if (!cancelled) {
        setDraftHydrated(true);
        setPrefillStatus('ready');
        setCreateError(null);
      }
      return;
    }

    setDraftHydrated(true);
    setPrefillStatus('pending');
    setCreateError(null);

    void (async () => {
      try {
        const response = await fetch(`/api/paths/${regeneratePathId}`);
        const data = await response.json().catch(() => ({}));
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          setGoal('');
          setPreferences({ ...DEFAULT_PATH_LEARNING_PREFERENCES });
          setPrefillStatus('error');
          setCreateError(
            response.status === 401
              ? 'Sign in to regenerate this path.'
              : typeof data.error === 'string' && data.error
                ? data.error
                : 'Path not found or inaccessible.'
          );
          return;
        }

        const path = data.path as
          | { goal?: string; background?: string | null }
          | undefined;
        if (!path || typeof path.goal !== 'string') {
          setPrefillStatus('error');
          setCreateError('Path could not be loaded for regeneration.');
          return;
        }

        const prefill = pathCreateFormPrefillFromStoredPath({
          goal: path.goal,
          background: path.background ?? null,
        });
        setGoal(prefill.goal);
        setPreferences(prefill.preferences);
        setPrefillStatus('ready');
        setCreateError(null);
      } catch {
        if (!cancelled) {
          setPrefillStatus('error');
          setCreateError('Failed to load path for regeneration.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [regeneratePathId, regenerateQueryInvalid]);

  useEffect(() => {
    // Regenerate mode must not write the fresh-create draft key.
    if (
      !draftHydrated ||
      isCreating ||
      regeneratePathId ||
      regenerateQueryInvalid
    ) {
      return;
    }
    try {
      if (!goal.trim()) {
        window.localStorage.removeItem(PATH_CREATE_DRAFT_STORAGE_KEY);
        return;
      }
      window.localStorage.setItem(
        PATH_CREATE_DRAFT_STORAGE_KEY,
        serializePathCreateDraft({ goal, preferences })
      );
    } catch {
      // Ignore persistence failures.
    }
  }, [
    goal,
    preferences,
    draftHydrated,
    isCreating,
    regeneratePathId,
    regenerateQueryInvalid,
  ]);

  useEffect(() => {
    if (createPhase !== 'researching') {
      setResearchBeat(0);
      return;
    }

    const timer = window.setInterval(() => {
      setResearchBeat((beat) => (beat + 1) % 3);
    }, 2200);

    return () => window.clearInterval(timer);
  }, [createPhase]);

  const formLocked =
    isCreating || prefillStatus !== 'ready' || regenerateQueryInvalid;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isCreating || formLocked || !goal.trim()) {
      return;
    }
    setCreateError(null);
    setIsCreating(true);
    setCreatePhase('saving');

    try {
      if (regeneratePathId) {
        const updateResponse = await fetch(`/api/paths/${regeneratePathId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goal,
            preferences,
          }),
        });
        const updateData = await updateResponse.json().catch(() => ({}));
        if (!updateResponse.ok) {
          setCreateError(updateData.error || 'Failed to update path');
          return;
        }

        setCreatePhase('researching');
        const researchIntent = {
          intentId: researchFormVisitIntentIdRef.current,
          fingerprint: fingerprintPathResearchRequest(goal, preferences),
        };
        const idempotencyKey = getOrCreateResearchIdempotencyKey(
          typeof sessionStorage !== 'undefined' ? sessionStorage : null,
          regeneratePathId,
          researchIntent
        );
        const researchResponse = await fetch(
          `/api/paths/${regeneratePathId}/research`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idempotencyKey }),
          }
        );
        const researchData = await researchResponse.json().catch(() => ({}));

        if (
          shouldClearResearchIdempotencyKey({
            responseOk: researchResponse.ok,
            job: researchData.job,
          })
        ) {
          clearResearchIdempotencyKey(
            typeof sessionStorage !== 'undefined' ? sessionStorage : null,
            regeneratePathId
          );
        }

        router.push(
          `/paths/${regeneratePathId}${buildResearchResultQuery(
            researchResponse,
            researchData
          )}`
        );
        return;
      }

      const createResponse = await fetch('/api/paths', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal,
          preferences,
        }),
      });

      const createData = await createResponse.json().catch(() => ({}));
      if (!createResponse.ok) {
        setCreateError(createData.error || 'Failed to create path');
        return;
      }

      const pathId = createData.path?.id as string | undefined;
      if (!pathId) {
        setCreateError('Path was created but no id was returned');
        return;
      }

      // Persist input first, then explicitly research once (never on reload).
      setCreatePhase('researching');
      const researchIntent = {
        intentId: researchFormVisitIntentIdRef.current,
        fingerprint: fingerprintPathResearchRequest(goal, preferences),
      };
      const idempotencyKey = getOrCreateResearchIdempotencyKey(
        typeof sessionStorage !== 'undefined' ? sessionStorage : null,
        pathId,
        researchIntent
      );
      const researchResponse = await fetch(`/api/paths/${pathId}/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idempotencyKey }),
      });
      const researchData = await researchResponse.json().catch(() => ({}));

      if (
        shouldClearResearchIdempotencyKey({
          responseOk: researchResponse.ok,
          job: researchData.job,
        })
      ) {
        clearResearchIdempotencyKey(
          typeof sessionStorage !== 'undefined' ? sessionStorage : null,
          pathId
        );
      }

      setGoal('');
      setPreferences({ ...DEFAULT_PATH_LEARNING_PREFERENCES });
      try {
        window.localStorage.removeItem(PATH_CREATE_DRAFT_STORAGE_KEY);
      } catch {
        // Ignore.
      }

      // Always open the saved path — research failure must not discard the shell.
      router.push(
        `/paths/${pathId}${buildResearchResultQuery(researchResponse, researchData)}`
      );
    } catch (error) {
      console.error(
        regeneratePathId ? 'Error regenerating path:' : 'Error creating path:',
        error
      );
      setCreateError(
        regeneratePathId ? 'Failed to regenerate path' : 'Failed to create path'
      );
    } finally {
      setIsCreating(false);
      setCreatePhase('idle');
    }
  };

  if (sessionStatus === 'loading') {
    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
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
            Please sign in to create learning paths.
          </p>
        </div>
      </div>
    );
  }

  const showRegenerateError = isRegenerateMode && prefillStatus === 'error';
  const showRegenerateLoading =
    Boolean(regeneratePathId) && prefillStatus === 'pending';

  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink">
      <nav className="relative z-10 border-b border-line bg-paper/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Logo size="lg" variant="ink" showText={true} />
            <span className="hidden rounded-md border border-line bg-transparent px-3 py-1 text-xs font-medium uppercase tracking-[0.24em] text-ink-muted sm:inline-flex">
              {regeneratePathId || regenerateQueryInvalid
                ? 'Regenerate'
                : 'New path'}
            </span>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/paths"
              className="rounded-md border border-line bg-transparent px-4 py-2 text-sm font-medium text-ink transition hover:bg-paper-2 hover:text-ink"
            >
              Your paths
            </Link>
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
            {regeneratePathId
              ? 'Update and regenerate'
              : 'Build your path to mastery'}
          </p>
          <h1 className="mt-4 text-4xl font-medium leading-[0.95] tracking-[-0.055em] text-ink sm:text-5xl">
            {regeneratePathId
              ? 'Refine this learning path'
              : 'What do you want to learn?'}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-muted">
            {regeneratePathId
              ? 'Edit the original goal and preferences, then submit to regenerate this path. Nothing is researched until you submit.'
              : 'Save your learning goal and preferences, then research a bounded sequence of real YouTube videos. Reloading a path never starts another model call.'}
          </p>
          {isCreating ? (
            <div
              className="mt-7 max-w-2xl rounded-2xl border border-accent/40 bg-accent-soft px-4 py-4 text-sm text-ink/90"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-3">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-soft" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
                </span>
                <span>
                  {createPhase === 'saving'
                    ? regeneratePathId
                      ? 'Updating your path...'
                      : 'Saving your intention...'
                    : researchProgressMoments[researchBeat]}
                </span>
              </div>
              {createPhase === 'researching' ? (
                <div className="mt-4 grid grid-cols-3 gap-2" aria-hidden="true">
                  {researchProgressMoments.map((moment, index) => (
                    <div key={moment}>
                      <div
                        className={`h-1 rounded-full transition-colors duration-500 ${
                          index === researchBeat
                            ? 'bg-accent animate-pulse'
                            : 'bg-white/10'
                        }`}
                      />
                      <span className="mt-2 block truncate text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                        {index === 0
                          ? 'Discover'
                          : index === 1
                            ? 'Compare'
                            : 'Shape'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {showRegenerateError ? (
          <div
            className="mb-10 max-w-3xl rounded-xl border border-danger/30 bg-danger-soft p-5 sm:p-6"
            role="alert"
          >
            <p className="text-sm text-danger">
              {createError || 'Unable to load this path for regeneration.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {regeneratePathId ? (
                <Link
                  href={`/paths/${regeneratePathId}`}
                  className="rounded-md border border-line bg-transparent px-4 py-2 text-sm font-medium text-ink transition hover:bg-paper-2"
                >
                  Back to path
                </Link>
              ) : null}
              <Link
                href="/paths/new"
                className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-ink/90"
              >
                Create a new path
              </Link>
            </div>
          </div>
        ) : showRegenerateLoading ? (
          <div
            className="mb-10 max-w-3xl rounded-xl border border-line bg-white/70 p-5 sm:p-6"
            role="status"
            aria-live="polite"
          >
            <p className="text-sm text-ink-muted">
              Loading your saved goal and preferences...
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mb-10 max-w-3xl rounded-xl border border-line bg-white/70 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur sm:p-6"
          >
            <label className="block" htmlFor="path-learning-goal">
              <span className="text-sm font-medium text-ink">
                Learning goal
              </span>
              <textarea
                id="path-learning-goal"
                value={goal}
                onChange={(event) => setGoal(event.target.value)}
                required
                rows={3}
                maxLength={500}
                placeholder="e.g. Pass the CKA exam"
                disabled={formLocked}
                className="mt-2 w-full rounded-2xl border border-line bg-paper-2 px-4 py-3 text-sm text-ink placeholder:text-ink-muted outline-none transition focus:border-accent/40 focus:bg-paper-2 disabled:opacity-60"
              />
            </label>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block" htmlFor="path-learning-level">
                <span className="text-sm font-medium text-ink">Level</span>
                <select
                  id="path-learning-level"
                  value={preferences.level}
                  disabled={formLocked}
                  onChange={(event) =>
                    setPreferences((current) => ({
                      ...current,
                      level: event.target.value as PathLearningLevel,
                    }))
                  }
                  className={selectClassName}
                >
                  {PATH_LEARNING_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {LEVEL_LABELS[level]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block" htmlFor="path-max-video-duration">
                <span className="text-sm font-medium text-ink">Max length</span>
                <select
                  id="path-max-video-duration"
                  value={durationSelectValue(
                    preferences.maxVideoDurationMinutes
                  )}
                  disabled={formLocked}
                  onChange={(event) =>
                    setPreferences((current) => ({
                      ...current,
                      maxVideoDurationMinutes: parseDurationSelectValue(
                        event.target.value
                      ),
                    }))
                  }
                  className={selectClassName}
                >
                  {PATH_MAX_VIDEO_DURATION_MINUTES_OPTIONS.map((minutes) => (
                    <option
                      key={durationSelectValue(minutes)}
                      value={durationSelectValue(minutes)}
                    >
                      {durationOptionLabel(minutes)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block" htmlFor="path-learning-style">
                <span className="text-sm font-medium text-ink">Style</span>
                <select
                  id="path-learning-style"
                  value={preferences.style}
                  disabled={formLocked}
                  onChange={(event) =>
                    setPreferences((current) => ({
                      ...current,
                      style: event.target.value as PathLearningStyle,
                    }))
                  }
                  className={selectClassName}
                >
                  {PATH_LEARNING_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {STYLE_LABELS[style]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-2 text-xs leading-5 text-ink-muted">
              Max length is the maximum duration per video. Level and style
              guide search and selection; the duration cap is enforced from
              verified YouTube metadata.
            </p>

            {createError && (
              <p className="mt-4 text-sm text-red-300" role="alert">
                {createError}
              </p>
            )}

            <button
              type="submit"
              disabled={formLocked || !goal.trim()}
              className="mt-5 rounded-md bg-ink px-6 py-3 text-sm font-semibold text-paper transition hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
            >
              {createPhase === 'saving'
                ? regeneratePathId
                  ? 'Updating path...'
                  : 'Saving path...'
                : createPhase === 'researching'
                  ? 'Researching videos...'
                  : regeneratePathId
                    ? 'Regenerate path'
                    : 'Create and research'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
