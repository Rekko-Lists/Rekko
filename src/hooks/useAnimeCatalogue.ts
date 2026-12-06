import { useCallback, useEffect, useRef, useState } from "react";
import type { Anime, AnimePagination } from "@/types/anime.ts";
import { getAnimes, type GetAnimesParams } from "@/lib/animeService.ts";
import { extractApiError } from "@/lib/apiErrors";

interface State {
  animes: Anime[];
  pagination: AnimePagination | null;
  loading: boolean;
  error: string | null;
}

/**
 * Fetches the catalogue for the given params. The params are controlled by
 * the caller (the page derives them from the URL), so there is no internal
 * copy to keep in sync.
 *
 * - `params === null` skips the request (e.g. page size not measured yet).
 * - Changes after the first request are debounced by `debounceMs`, so a burst
 *   of filter clicks only hits the API once.
 * - The previous results stay in `animes` while a new request is loading, so
 *   the grid can dim instead of collapsing.
 */
export function useAnimeCatalogue(
  params: GetAnimesParams | null,
  debounceMs = 0,
) {
  const key = params ? JSON.stringify(params) : null;
  const [nonce, setNonce] = useState(0);
  const hasRequested = useRef(false);

  const [state, setState] = useState<State>({
    animes: [],
    pagination: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!key) return;

    const controller = new AbortController();
    setState((prev) => ({ ...prev, loading: true, error: null }));

    const run = () => {
      getAnimes(JSON.parse(key) as GetAnimesParams, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          setState({
            animes: data.animes,
            pagination: data.pagination,
            loading: false,
            error: null,
          });
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setState({
            animes: [],
            pagination: null,
            loading: false,
            error: extractApiError(err),
          });
        });
    };

    const wait = hasRequested.current ? debounceMs : 0;
    hasRequested.current = true;
    const timer = window.setTimeout(run, wait);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key, nonce, debounceMs]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return { ...state, reload };
}
