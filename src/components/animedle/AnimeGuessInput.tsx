import { useState, useEffect, useRef, useCallback } from 'react';
import { searchAnimes } from '@/lib/searchService';
import type { Anime } from '@/lib/searchService';

const DEBOUNCE_MS = 300;
const MIN_CHARS = 3;

interface Props {
  onGuess: (animeName: string) => void;
  disabled?: boolean;
}

const styles = {
  // scroll-mt leaves room for the sticky top bar when the field is scrolled up.
  container: 'relative w-full scroll-mt-[76px]',
  inputRow: 'flex items-center w-full',
  // 16px text on phones: anything smaller makes iOS zoom the page on focus.
  input: 'min-w-0 flex-1 h-12 border-[1.5px] border-r-0 border-border rounded-l-btn px-3.5 bg-surface font-gabarito text-base text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary transition-colors disabled:bg-app-bg disabled:cursor-not-allowed sm:text-sm',
  submitBtn: 'h-12 min-w-[84px] flex-none px-5 bg-gradient-cta text-white text-sm font-medium rounded-r-btn hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed',
  spinner: 'w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin inline-block',
  dropdown: 'absolute top-full left-0 right-0 z-30 mt-1 bg-surface border-[1.5px] border-border rounded-card max-h-56 overflow-y-auto overscroll-contain sm:max-h-72',
  dropdownLoading: 'px-3.5 py-3 text-sm text-text-muted',
  dropdownItem: 'w-full min-h-[48px] flex items-center gap-3 px-3.5 py-1.5 border-b border-border-light last:border-b-0 hover:bg-app-bg transition-colors text-left cursor-pointer',
  dropdownCover: 'rk-cover w-8 h-10 rounded-[3px] flex-shrink-0',
  dropdownName: 'text-sm leading-snug text-text-main line-clamp-2',
};

export default function AnimeGuessInput({ onGuess, disabled = false }: Props) {
  const [inputValue, setInputValue] = useState('');
  const [results, setResults] = useState<Anime[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Cancel pending requests on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const runSearch = useCallback(async (query: string) => {
    if (query.trim().length < MIN_CHARS) {
      setResults([]);
      setShowDropdown(false);
      return;
    }
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setLoading(true);
    try {
      const animes = await searchAnimes(query.trim(), abortRef.current.signal);
      setResults(animes);
      setShowDropdown(animes.length > 0);
    } catch (err: unknown) {
      const isAbort =
        (err as { name?: string })?.name === 'AbortError' ||
        (err as { code?: string })?.code === 'ERR_CANCELED' ||
        (err as { name?: string })?.name === 'CanceledError';
      if (!isAbort) {
        setResults([]);
        setShowDropdown(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setInputValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void runSearch(value);
    }, DEBOUNCE_MS);
  }

  // On phones and tablets, bring the field to the top of the screen once the
  // keyboard is up, so the suggestion list is not hidden underneath it.
  function handleFocus() {
    if (results.length > 0) setShowDropdown(true);
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      containerRef.current?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    }, 250);
  }

  function selectAnime(name: string) {
    setInputValue('');
    setResults([]);
    setShowDropdown(false);
    onGuess(name);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = inputValue.trim();
      if (!trimmed) return;
      // If there's an exact match in results, use that; otherwise submit raw
      const match = results.find((r) => r.name.toLowerCase() === trimmed.toLowerCase());
      selectAnime(match ? match.name : trimmed);
    }
    if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  }

  return (
    <div ref={containerRef} className={styles.container}>
      <div className={styles.inputRow}>
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          placeholder="Type an anime name"
          aria-label="Your guess"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
          disabled={disabled}
          className={styles.input}
        />
        <button
          type="button"
          onClick={() => {
            const trimmed = inputValue.trim();
            if (!trimmed || disabled) return;
            const match = results.find((r) => r.name.toLowerCase() === trimmed.toLowerCase());
            selectAnime(match ? match.name : trimmed);
          }}
          disabled={disabled || !inputValue.trim()}
          className={styles.submitBtn}
        >
          {loading ? (
            <span className={styles.spinner} />
          ) : (
            'Guess'
          )}
        </button>
      </div>

      {/* Dropdown */}
      {showDropdown && !disabled && (
        <div className={styles.dropdown}>
          {loading && (
            <div className={styles.dropdownLoading}>Searching...</div>
          )}
          {!loading && results.map((anime) => (
            <button
              key={anime.malId}
              type="button"
              className={styles.dropdownItem}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectAnime(anime.name)}
            >
              {anime.imgMedium && (
                <img
                  src={anime.imgMedium}
                  alt={anime.name}
                  className={styles.dropdownCover}
                />
              )}
              <span className={styles.dropdownName}>{anime.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
