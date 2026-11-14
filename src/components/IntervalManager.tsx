'use client';

import { useState } from 'react';
import { VideoInterval } from '../types/intervals';

export type IntervalSuggestionView = {
  id: string;
  label: string;
  startTime: number;
  endTime: number;
  rationale: string;
  acceptedIntervalId: string | null;
};

interface IntervalManagerProps {
  videoId: string;
  intervals: VideoInterval[];
  loopEnabled: boolean;
  videoDuration?: number;
  currentTime?: number;
  onAddInterval: (startTime: number, endTime: number) => Promise<void>;
  onDeleteInterval: (intervalId: string) => Promise<void>;
  onRenameInterval: (intervalId: string, name: string) => Promise<void>;
  onToggleLoop: (enabled: boolean) => void;
  onImportFromYouTube?: (overwrite: boolean) => Promise<void>;
  isImporting?: boolean;
  importError?: string | null;
  importMessage?: string | null;
  suggestions?: IntervalSuggestionView[];
  suggestionsState?:
    | 'idle'
    | 'loading'
    | 'suggestions'
    | 'no_chapters'
    | 'error';
  suggestionsMessage?: string | null;
  isAcceptingSuggestion?: boolean;
  onGenerateSuggestions?: () => Promise<void>;
  onAcceptSuggestion?: (suggestionId: string) => Promise<void>;
  activeIntervalId?: string | null;
  onSelectInterval?: (interval: VideoInterval) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function IntervalManager({
  intervals,
  loopEnabled,
  videoDuration,
  currentTime = 0,
  onAddInterval,
  onDeleteInterval,
  onRenameInterval,
  onToggleLoop,
  onImportFromYouTube,
  isImporting = false,
  importError,
  importMessage,
  suggestions = [],
  suggestionsState = 'idle',
  suggestionsMessage = null,
  isAcceptingSuggestion = false,
  onGenerateSuggestions,
  onAcceptSuggestion,
  activeIntervalId,
  onSelectInterval,
  isOpen,
  onClose,
}: IntervalManagerProps) {
  const [startMinutes, setStartMinutes] = useState('');
  const [startSeconds, setStartSeconds] = useState('');
  const [endMinutes, setEndMinutes] = useState('');
  const [endSeconds, setEndSeconds] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [renamingIntervalId, setRenamingIntervalId] = useState<string | null>(
    null
  );
  const [renameValue, setRenameValue] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const parseTimeToSeconds = (minutes: string, seconds: string): number => {
    const mins = parseInt(minutes || '0', 10);
    const secs = parseInt(seconds || '0', 10);
    return mins * 60 + secs;
  };

  const handleUseCurrentTime = (type: 'start' | 'end') => {
    const minutes = Math.floor(currentTime / 60);
    const seconds = Math.floor(currentTime % 60);

    if (type === 'start') {
      setStartMinutes(minutes.toString());
      setStartSeconds(seconds.toString());
    } else {
      setEndMinutes(minutes.toString());
      setEndSeconds(seconds.toString());
    }
  };

  const handleAddInterval = async () => {
    setError(null);

    const startTime = parseTimeToSeconds(startMinutes, startSeconds);
    const endTime = parseTimeToSeconds(endMinutes, endSeconds);

    // Validation
    if (startTime < 0 || endTime < 0) {
      setError('Times cannot be negative');
      return;
    }

    if (startTime >= endTime) {
      setError('Start time must be before end time');
      return;
    }

    if (videoDuration && endTime > videoDuration) {
      setError(
        `End time cannot exceed video duration (${formatTime(videoDuration)})`
      );
      return;
    }

    setIsAdding(true);
    try {
      await onAddInterval(startTime, endTime);
      // Clear form
      setStartMinutes('');
      setStartSeconds('');
      setEndMinutes('');
      setEndSeconds('');
    } catch (err) {
      setError('Failed to add interval');
      console.error(err);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDelete = async (intervalId: string) => {
    try {
      await onDeleteInterval(intervalId);
    } catch (err) {
      console.error('Failed to delete interval:', err);
    }
  };

  const getIntervalDisplayName = (interval: VideoInterval, index: number) =>
    interval.name?.trim() || `interval_${index + 1}`;

  const beginRename = (interval: VideoInterval, index: number) => {
    setRenamingIntervalId(interval.id);
    setRenameValue(getIntervalDisplayName(interval, index));
    setError(null);
  };

  const cancelRename = () => {
    setRenamingIntervalId(null);
    setRenameValue('');
  };

  const saveRename = async (intervalId: string) => {
    setIsRenaming(true);
    setError(null);
    try {
      await onRenameInterval(intervalId, renameValue);
      cancelRename();
    } catch (err) {
      setError('Failed to rename interval');
      console.error(err);
    } finally {
      setIsRenaming(false);
    }
  };

  const handleImport = async () => {
    if (!onImportFromYouTube) return;

    let overwrite = false;
    if (intervals.length > 0) {
      const confirmed = window.confirm(
        'Replace existing intervals with YouTube chapters? This will delete your current intervals.'
      );
      if (!confirmed) return;
      overwrite = true;
    }

    await onImportFromYouTube(overwrite);
  };

  const totalWatchTime = intervals.reduce(
    (sum, interval) => sum + (interval.endTime - interval.startTime),
    0
  );

  const sortedIntervals = [...intervals].sort(
    (a, b) => a.startTime - b.startTime
  );

  return (
    <>
      {/* Side Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-md border-l border-line bg-white/80 text-ink shadow-sm z-50 transform transition-transform duration-300 ease-in-out backdrop-blur-xl ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-line">
            <h2 className="text-xl font-medium tracking-[-0.03em] text-ink">
              Time Intervals
            </h2>
            <button
              onClick={onClose}
              className="p-2 rounded-md border border-line bg-transparent text-ink-muted transition hover:bg-paper-2 hover:text-ink"
              aria-label="Close panel"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Loop Toggle */}
            <div className="flex items-center justify-between p-4 rounded-2xl border border-line bg-paper-2">
              <div>
                <h3 className="font-medium text-ink">Loop Intervals</h3>
                <p className="text-sm text-ink-muted">
                  Repeat intervals continuously
                </p>
              </div>
              <button
                onClick={() => onToggleLoop(!loopEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  loopEnabled
                    ? 'bg-accent-soft ring-1 ring-focus/80'
                    : 'bg-paper-2 ring-1 ring-white/10'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-stone-100 transition-transform ${
                    loopEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Suggested practice intervals (path watch) */}
            {onGenerateSuggestions && (
              <div className="p-4 rounded-2xl border border-line bg-paper-2 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium text-ink">Suggested practice</h3>
                    <p className="text-sm text-ink-muted">
                      Rank known YouTube chapter spans for this path video
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onGenerateSuggestions()}
                    disabled={suggestionsState === 'loading'}
                    className="rounded-full bg-accent-soft px-4 py-2 text-sm font-medium text-ink ring-1 ring-focus/80 transition hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {suggestionsState === 'loading'
                      ? 'Suggesting...'
                      : 'Suggest'}
                  </button>
                </div>
                {suggestionsMessage && (
                  <div className="rounded-2xl border border-line bg-paper-2 p-3 text-sm text-ink-muted">
                    {suggestionsMessage}
                  </div>
                )}
                {suggestionsState === 'no_chapters' && (
                  <p className="text-sm text-ink-muted">
                    No usable chapters found. Mark intervals manually below —
                    the player still supports hand-made loops.
                  </p>
                )}
                {suggestions.length > 0 && (
                  <ul className="space-y-2">
                    {suggestions.map((suggestion) => (
                      <li
                        key={suggestion.id}
                        className="rounded-xl border border-line bg-paper/60 p-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-ink">
                              {suggestion.label}
                            </div>
                            <div className="font-mono text-xs text-ink-muted">
                              {formatTime(suggestion.startTime)} →{' '}
                              {formatTime(suggestion.endTime)}
                            </div>
                            <p className="mt-1 text-xs text-ink-muted">
                              {suggestion.rationale}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={
                              isAcceptingSuggestion ||
                              Boolean(suggestion.acceptedIntervalId)
                            }
                            onClick={() =>
                              void onAcceptSuggestion?.(suggestion.id)
                            }
                            className="shrink-0 rounded-full border border-line bg-stone-100 px-3 py-1 text-xs font-medium text-paper hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {suggestion.acceptedIntervalId
                              ? 'Accepted'
                              : 'Accept'}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Import from YouTube */}
            {onImportFromYouTube && (
              <div className="p-4 rounded-2xl border border-line bg-paper-2 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-ink">
                      Import from YouTube
                    </h3>
                    <p className="text-sm text-ink-muted">
                      Use chapter timestamps from the video description
                    </p>
                  </div>
                  <button
                    onClick={handleImport}
                    disabled={isImporting}
                    className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isImporting ? 'Importing...' : 'Import'}
                  </button>
                </div>
                {importError && (
                  <div className="rounded-2xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
                    {importError}
                  </div>
                )}
                {importMessage && (
                  <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm text-emerald-100">
                    {importMessage}
                  </div>
                )}
              </div>
            )}

            {/* Intervals List */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-medium">Your Intervals</h3>
                {intervals.length > 0 && (
                  <span className="text-sm text-ink-muted">
                    Total: {formatTime(totalWatchTime)}
                  </span>
                )}
              </div>

              {intervals.length === 0 ? (
                <div className="text-center py-8 text-ink-muted">
                  <p className="mb-2">No intervals yet</p>
                  <p className="text-sm">Add your first interval below</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {sortedIntervals.map((interval, index) => (
                    <div
                      key={interval.id}
                      onClick={() => onSelectInterval?.(interval)}
                      onKeyDown={(event) => {
                        if (!onSelectInterval) return;
                        if (renamingIntervalId === interval.id) return;
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onSelectInterval(interval);
                        }
                      }}
                      className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                        interval.id === activeIntervalId
                          ? 'bg-accent-soft ring-1 ring-focus/80'
                          : 'bg-paper-2 hover:bg-paper-2'
                      } ${onSelectInterval ? 'cursor-pointer' : ''}`}
                      role={onSelectInterval ? 'button' : undefined}
                      tabIndex={onSelectInterval ? 0 : undefined}
                    >
                      <div className="flex min-w-0 flex-1 items-center space-x-3">
                        <span className="text-sm text-ink-muted">
                          #{index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          {renamingIntervalId === interval.id ? (
                            <div
                              className="mb-2 flex items-center gap-2"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <input
                                type="text"
                                value={renameValue}
                                onChange={(event) =>
                                  setRenameValue(event.target.value)
                                }
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') {
                                    event.preventDefault();
                                    saveRename(interval.id);
                                  }
                                  if (event.key === 'Escape') {
                                    event.preventDefault();
                                    cancelRename();
                                  }
                                }}
                                maxLength={100}
                                className="min-w-0 flex-1 rounded-full border border-line bg-paper px-3 py-1 text-sm text-ink outline-none focus:border-accent/40"
                                aria-label="Interval name"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => saveRename(interval.id)}
                                disabled={isRenaming}
                                className="rounded-md bg-ink px-3 py-1 text-xs font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={cancelRename}
                                disabled={isRenaming}
                                className="rounded-md border border-line bg-transparent px-3 py-1 text-xs font-medium text-ink-muted hover:bg-paper-2 disabled:opacity-60"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="mb-1 flex items-center gap-2">
                              <div className="truncate text-sm font-medium">
                                {getIntervalDisplayName(interval, index)}
                              </div>
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  beginRename(interval, index);
                                }}
                                className="rounded-full px-2 py-0.5 text-xs text-ink hover:bg-accent-soft"
                                aria-label={`Rename ${getIntervalDisplayName(
                                  interval,
                                  index
                                )}`}
                              >
                                Rename
                              </button>
                            </div>
                          )}
                          <div className="font-mono text-sm">
                            {formatTime(interval.startTime)} →{' '}
                            {formatTime(interval.endTime)}
                          </div>
                          <div className="text-xs text-ink-muted">
                            Duration:{' '}
                            {formatTime(interval.endTime - interval.startTime)}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          handleDelete(interval.id);
                        }}
                        className="p-2 rounded-full transition hover:bg-danger-soft"
                        aria-label="Delete interval"
                      >
                        <svg
                          className="w-5 h-5 text-red-200"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Interval Form */}
            <div className="border-t border-line pt-6">
              <h3 className="font-medium mb-4 text-ink">Add New Interval</h3>

              {error && (
                <div className="mb-4 rounded-2xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
                  {error}
                </div>
              )}

              <div className="space-y-4">
                {/* Start Time */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium">Start Time</label>
                    <button
                      onClick={() => handleUseCurrentTime('start')}
                      className="text-xs text-ink-muted hover:text-ink"
                    >
                      Use current time ({formatTime(currentTime)})
                    </button>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min="0"
                      placeholder="MM"
                      value={startMinutes}
                      onChange={(e) => setStartMinutes(e.target.value)}
                      className="w-20 rounded-md border border-line bg-transparent px-3 py-2 text-ink outline-none focus:border-accent/40"
                    />
                    <span className="text-ink-muted">:</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      placeholder="SS"
                      value={startSeconds}
                      onChange={(e) => setStartSeconds(e.target.value)}
                      className="w-20 rounded-md border border-line bg-transparent px-3 py-2 text-ink outline-none focus:border-accent/40"
                    />
                  </div>
                </div>

                {/* End Time */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium">End Time</label>
                    <button
                      onClick={() => handleUseCurrentTime('end')}
                      className="text-xs text-ink-muted hover:text-ink"
                    >
                      Use current time ({formatTime(currentTime)})
                    </button>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min="0"
                      placeholder="MM"
                      value={endMinutes}
                      onChange={(e) => setEndMinutes(e.target.value)}
                      className="w-20 rounded-md border border-line bg-transparent px-3 py-2 text-ink outline-none focus:border-accent/40"
                    />
                    <span className="text-ink-muted">:</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      placeholder="SS"
                      value={endSeconds}
                      onChange={(e) => setEndSeconds(e.target.value)}
                      className="w-20 rounded-md border border-line bg-transparent px-3 py-2 text-ink outline-none focus:border-accent/40"
                    />
                  </div>
                </div>

                {/* Add Button */}
                <button
                  onClick={handleAddInterval}
                  disabled={isAdding}
                  className="w-full rounded-md bg-ink py-3 font-semibold text-paper transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isAdding ? 'Adding...' : 'Add Interval'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
