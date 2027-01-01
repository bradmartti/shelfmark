import { useMemo, useState } from 'react';

import { useMountEffect } from '../../../hooks/useMountEffect';
import type { LibraryFileItem } from '../../../services/api';
import { deleteLibraryFile, getLibraryFiles } from '../../../services/api';
import type { CustomSettingsFieldRendererProps } from './types';

type KindFilter = 'all' | 'ebook' | 'audiobook';

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '';
  }
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size >= 10 || unit === 0 ? size.toFixed(0) : size.toFixed(1)} ${units[unit]}`;
}

export const LibraryFilesField = ({ onShowToast }: CustomSettingsFieldRendererProps) => {
  const [items, setItems] = useState<LibraryFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [pendingDelete, setPendingDelete] = useState<LibraryFileItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await getLibraryFiles());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the library files.');
    } finally {
      setLoading(false);
    }
  };

  useMountEffect(() => {
    void load();
  });

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (kindFilter !== 'all' && !item.kinds.includes(kindFilter)) {
        return false;
      }
      if (!needle) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(needle) ||
        item.author.toLowerCase().includes(needle) ||
        item.libraryName.toLowerCase().includes(needle) ||
        item.path.toLowerCase().includes(needle)
      );
    });
  }, [items, kindFilter, query]);

  const confirmDelete = async () => {
    if (!pendingDelete) {
      return;
    }
    const target = pendingDelete;
    setDeletingId(target.id);
    try {
      await deleteLibraryFile(target.id);
      setItems((current) => current.filter((item) => item.id !== target.id));
      setPendingDelete(null);
      onShowToast?.('Library file deleted', 'success');
    } catch (err) {
      onShowToast?.(
        err instanceof Error ? err.message : 'Could not delete the library file.',
        'error',
      );
    } finally {
      setDeletingId(null);
    }
  };

  const counts = useMemo(() => {
    let ebooks = 0;
    let audiobooks = 0;
    for (const item of items) {
      if (item.kinds.includes('ebook')) ebooks += 1;
      if (item.kinds.includes('audiobook')) audiobooks += 1;
    }
    return { ebooks, audiobooks };
  }, [items]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search title, author or path…"
          aria-label="Search library files"
          className="h-10 min-w-0 flex-1 rounded-lg border border-(--border-muted) bg-(--panel-bg) px-3 text-base text-(--text) outline-hidden focus:border-(--accent-text) md:h-9 md:text-sm"
        />
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="release-secondary-control inline-flex h-10 items-center justify-center rounded-lg border border-(--border-muted) bg-(--bg-soft) px-3 text-sm font-medium text-(--text) transition-none disabled:opacity-50 md:h-9"
        >
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs opacity-70">
        <span>
          {items.length} item{items.length === 1 ? '' : 's'} · {counts.ebooks} ebook
          {counts.ebooks === 1 ? '' : 's'} · {counts.audiobooks} audiobook
          {counts.audiobooks === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter library files">
        {(
          [
            ['all', 'All'],
            ['ebook', 'Ebooks'],
            ['audiobook', 'Audiobooks'],
          ] as const
        ).map(([value, label]) => {
          const active = kindFilter === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => setKindFilter(value)}
              className={`inline-flex h-9 items-center rounded-lg px-3 text-xs font-medium transition-none ${
                active
                  ? 'bg-(--sky-selection-bg) text-(--sky-selection-fg)'
                  : 'hover-surface border border-(--border-muted) text-(--text)'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="rounded-xl border border-(--border-muted) p-5 text-sm opacity-60">
          Loading library files…
        </div>
      )}
      {!loading && error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-500 dark:text-red-300">
          {error}
        </div>
      )}
      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-xl border border-(--border-muted) p-5 text-sm opacity-60">
          {items.length === 0 ? 'No library files found.' : 'No files match this filter.'}
        </div>
      )}
      {!loading && !error && filtered.length > 0 && (
        <ul className="space-y-2">
          {filtered.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-3 rounded-xl border border-(--border-muted) bg-(--bg-soft) p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <p
                    className="min-w-0 truncate text-sm font-semibold text-(--text)"
                    title={item.title}
                  >
                    {item.title}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.kinds.map((kind) => (
                      <span
                        key={kind}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                          kind === 'ebook'
                            ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200'
                            : 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200'
                        }`}
                      >
                        {kind === 'ebook' ? 'Ebook' : 'Audiobook'}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="mt-0.5 truncate text-xs opacity-60" title={item.path}>
                  {item.author || 'Unknown author'} · {item.libraryName}
                  {formatBytes(item.size) ? ` · ${formatBytes(item.size)}` : ''}
                </p>
                <p className="mt-1 font-mono text-[11px] leading-snug break-all opacity-50">
                  {item.path}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingDelete(item)}
                disabled={deletingId === item.id}
                aria-label={`Delete ${item.title}`}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-medium text-red-600 transition-none hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      {pendingDelete && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            onClick={() => !deletingId && setPendingDelete(null)}
            aria-label="Cancel"
          />
          <div
            className="relative w-full max-w-md rounded-2xl border border-(--border-muted) bg-(--panel-bg) p-5 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="library-file-delete-title"
          >
            <h3 id="library-file-delete-title" className="text-base font-semibold text-(--text)">
              Delete library file?
            </h3>
            <p className="mt-2 text-sm opacity-70">
              This removes <span className="font-semibold">{pendingDelete.title}</span> and its
              files from Audiobookshelf and the server. This cannot be undone.
            </p>
            <p className="mt-2 font-mono text-[11px] break-all opacity-55">{pendingDelete.path}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={Boolean(deletingId)}
                className="inline-flex h-10 items-center rounded-lg border border-(--border-muted) px-4 text-sm font-medium text-(--text) transition-none disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={Boolean(deletingId)}
                className="inline-flex h-10 items-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-none hover:bg-red-700 disabled:opacity-50"
              >
                {deletingId ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
