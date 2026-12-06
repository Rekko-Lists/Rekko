import { useEffect, useRef, useState } from 'react';

/**
 * Local text state for an input whose committed value lives elsewhere (the
 * URL). Typing updates the local value at once and commits after `delay` ms;
 * an outside change of `value` (back button, "Clear all") overwrites the
 * local text.
 */
export function useDebouncedField(
  value: string,
  commit: (next: string) => void,
  normalize: (raw: string) => string = (raw) => raw.trim(),
  delay = 350,
) {
  const [local, setLocal] = useState(value);
  const committed = useRef(value);
  const commitRef = useRef(commit);
  commitRef.current = commit;
  const normalizeRef = useRef(normalize);
  normalizeRef.current = normalize;

  useEffect(() => {
    if (value !== committed.current) {
      committed.current = value;
      setLocal(value);
    }
  }, [value]);

  useEffect(() => {
    const next = normalizeRef.current(local);
    if (next === committed.current) return;
    const timer = window.setTimeout(() => {
      committed.current = next;
      commitRef.current(next);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [local, delay]);

  return [local, setLocal] as const;
}
