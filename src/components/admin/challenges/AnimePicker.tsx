import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Search } from 'lucide-react';
import { searchAnimes } from '@/lib/searchService';

export interface PickedAnime {
  malId: number;
  name: string;
  image?: string;
}

interface Props {
  id: string;
  value: PickedAnime | null;
  onChange: (anime: PickedAnime | null) => void;
  error?: string;
  /** Show the choice without a way to change it. */
  locked?: boolean;
}

const DEBOUNCE_MS = 300;
// The search endpoint ignores anything shorter.
const MIN_CHARS = 3;

const styles = {
  wrap:      'relative w-full max-w-[420px]',
  chosen:    'flex w-full max-w-[420px] items-center gap-3 rounded-btn border-[1.5px] border-border bg-surface p-2',
  cover:     'rk-cover h-[62px] w-11 flex-none rounded-[3px]',
  chosenTxt: 'flex min-w-0 flex-1 flex-col gap-1',
  name:      'text-sm font-medium leading-snug text-text-main line-clamp-2',
  malId:     'text-xs leading-none text-text-muted',
  change:    'rk-btn-ghost h-8 flex-none px-2 text-[13px]',
  icon:      'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted',
  input:     'rk-input h-10 pl-9 text-base sm:h-9 sm:text-sm',
  inputErr:  'border-status-red focus:border-status-red',
  list:      'rk-card absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto py-1',
  item:      'flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left hover:bg-app-bg',
  itemCover: 'rk-cover h-11 w-8 flex-none rounded-[3px]',
  itemName:  'text-sm leading-snug text-text-main line-clamp-2',
  note:      'px-3 py-2.5 text-sm text-text-muted',
  error:     'mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-status-red',
};

function isAbort(err: unknown): boolean {
  const e = err as { name?: string; code?: string } | null;
  return e?.name === 'AbortError' || e?.name === 'CanceledError' || e?.code === 'ERR_CANCELED';
}

/** Search an anime by title and show the chosen one with its cover. */
export default function AnimePicker({ id, value, onChange, error, locked }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PickedAnime[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'failed'>('idle');
  const [open, setOpen] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      abortRef.current?.abort();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function runSearch(text: string) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState('loading');
    setOpen(true);
    try {
      const animes = await searchAnimes(text, controller.signal);
      if (controller.signal.aborted) return;
      setResults(animes.map(a => ({ malId: a.malId, name: a.name, image: a.imgMedium || a.imgLarge })));
      setState('done');
    } catch (err) {
      if (isAbort(err)) return;
      setResults([]);
      setState('failed');
    }
  }

  function handleQuery(text: string) {
    setQuery(text);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (text.trim().length < MIN_CHARS) {
      abortRef.current?.abort();
      setResults([]);
      setState('idle');
      setOpen(false);
      return;
    }
    timerRef.current = setTimeout(() => void runSearch(text.trim()), DEBOUNCE_MS);
  }

  function choose(anime: PickedAnime) {
    onChange(anime);
    setQuery('');
    setResults([]);
    setState('idle');
    setOpen(false);
  }

  if (value) {
    return (
      <div className={styles.chosen}>
        {value.image
          ? <img src={value.image} alt="" className={styles.cover} />
          : <span className={styles.cover} aria-hidden="true" />}
        <div className={styles.chosenTxt}>
          <span className={styles.name}>{value.name || `MAL ${value.malId}`}</span>
          <span className={styles.malId}>MAL {value.malId}</span>
        </div>
        {!locked && (
          <button type="button" id={id} className={styles.change} onClick={() => onChange(null)}>
            Change
          </button>
        )}
      </div>
    );
  }

  const errorId = `${id}-error`;

  return (
    <div>
      <div className={styles.wrap} ref={wrapRef}>
        <Search size={15} className={styles.icon} aria-hidden="true" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-results`}
          aria-autocomplete="list"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          placeholder="Search by title, e.g. Frieren"
          value={query}
          onChange={e => handleQuery(e.target.value)}
          onFocus={() => state !== 'idle' && setOpen(true)}
          onKeyDown={e => {
            if (e.key === 'Escape') setOpen(false);
            if (e.key === 'Enter') {
              // Never submit the form from the search box.
              e.preventDefault();
              if (open && state === 'done' && results[0]) choose(results[0]);
            }
          }}
          className={`${styles.input} ${error ? styles.inputErr : ''}`}
        />

        {open && (
          <div id={`${id}-results`} role="listbox" className={styles.list}>
            {state === 'loading' && <p className={styles.note}>Searching…</p>}
            {state === 'failed' && <p className={styles.note}>Search failed. Try again.</p>}
            {state === 'done' && results.length === 0 && <p className={styles.note}>No anime found.</p>}
            {state === 'done' && results.map(anime => (
              <button
                key={anime.malId}
                type="button"
                role="option"
                aria-selected={false}
                className={styles.item}
                onMouseDown={e => e.preventDefault()}
                onClick={() => choose(anime)}
              >
                {anime.image
                  ? <img src={anime.image} alt="" loading="lazy" className={styles.itemCover} />
                  : <span className={styles.itemCover} aria-hidden="true" />}
                <span className="flex min-w-0 flex-col gap-1">
                  <span className={styles.itemName}>{anime.name}</span>
                  <span className={styles.malId}>MAL {anime.malId}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          <AlertCircle size={15} className="mt-px flex-none" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
