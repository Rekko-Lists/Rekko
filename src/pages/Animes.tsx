import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, SearchX } from "lucide-react";
import CatalogueCard, {
  CatalogueCardSkeleton,
} from "@/components/ui/catalogue/CatalogueCard";
import {
  ActiveFilters,
  CatalogueToolbar,
  PresetRow,
} from "@/components/ui/catalogue/CatalogueToolbar";
import {
  PRESETS,
  clearFilters,
  getActiveFilters,
  getActivePreset,
  getGridMetrics,
  parseCatalogueState,
  serializeCatalogueState,
  toApiParams,
  type CataloguePatch,
  type CatalogueState,
  type Density,
  type GridMetrics,
} from "@/components/ui/catalogue/catalogueState";
import CatalogueFilters from "@/components/ui/filter/CatalogueFilters";
import FilterDrawer from "@/components/ui/filter/FilterDrawer";
import Pagination from "@/components/ui/common/Pagination";
import { useAnimeCatalogue } from "@/hooks/useAnimeCatalogue";
import { useRecommendedAnimes } from "@/hooks/useRecommendedAnimes";
import { useAnimeDetail } from "@/hooks/useAnimeDetail";
import { useRelatedAnimes } from "@/hooks/useRelatedAnimes";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { getGenres } from "@/lib/animeService";
import type { Anime, AnimeRelation } from "@/types/anime";
import Seo from "@/components/seo/Seo";
import { itemListJsonLd, pageJsonLd } from "@/components/seo/jsonLd";
import { seoPages } from "@/components/seo/pages";

const DENSITY_STORAGE_KEY = "rekko:catalogue-density";
const FETCH_DEBOUNCE_MS = 220;

const styles = {
  page: "min-h-full px-4 pb-8 pt-5 font-gabarito md:px-[6%]",
  presets: "mt-4",
  layout: "mt-4 flex items-start gap-6",
  aside:
    "rk-card sticky top-[calc(var(--header-height,136px)+12px)] max-h-[calc(100vh-var(--header-height,136px)-24px)] w-[240px] flex-shrink-0 overflow-y-auto overscroll-contain px-3.5",
  results: "min-w-0 flex-1",
  chips: "mt-3",
  gridWrap: "mt-4",
  grid: "grid transition-opacity",
  gridStale: "opacity-50",
  state:
    "rk-card flex flex-col items-start gap-3 px-5 py-8 sm:px-8",
  stateTitle: "text-[17px] font-medium text-text-main",
  stateText: "text-[14px] text-text-secondary",
  back: "rk-link inline-flex items-center gap-1",
};

function loadDensity(): Density {
  try {
    return window.localStorage.getItem(DENSITY_STORAGE_KEY) === "compact"
      ? "compact"
      : "comfortable";
  } catch {
    return "comfortable";
  }
}

/** Measures the grid container so columns and page size always agree. */
function useGridMetrics(density: Density) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const metrics = useMemo<GridMetrics | null>(
    () => (width === null ? null : getGridMetrics(width, density)),
    [width, density],
  );

  return { ref, metrics };
}

function gridStyle(metrics: GridMetrics | null) {
  return metrics
    ? {
        gridTemplateColumns: `repeat(${metrics.columns}, minmax(0, 1fr))`,
        columnGap: metrics.gap,
        rowGap: metrics.gap + 6,
      }
    : undefined;
}

function StatePanel({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className={styles.state}>
      <SearchX size={20} className="text-text-muted" />
      <div>
        <p className={styles.stateTitle}>{title}</p>
        {text && <p className={`${styles.stateText} mt-1`}>{text}</p>}
      </div>
      {children}
    </div>
  );
}

// ─── Catalogue ────────────────────────────────────────────────────────────

function CatalogueView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useIsMobile();

  const state = useMemo(() => parseCatalogueState(searchParams), [searchParams]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [density, setDensity] = useState<Density>(loadDensity);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [genres, setGenres] = useState<string[]>([]);
  const { ref: gridRef, metrics } = useGridMetrics(density);

  // Any change except an explicit page change goes back to page 1.
  const writeState = useCallback(
    (next: CatalogueState, replace = false) => {
      setSearchParams(serializeCatalogueState(next), { replace });
    },
    [setSearchParams],
  );

  const update = useCallback(
    (patch: CataloguePatch, opts?: { replace?: boolean }) => {
      writeState(
        { ...stateRef.current, page: 1, ...patch },
        opts?.replace ?? false,
      );
    },
    [writeState],
  );

  const params = useMemo(
    () => (metrics ? toApiParams(state, metrics.limit) : null),
    [state, metrics],
  );
  const { animes, pagination, loading, error, reload } = useAnimeCatalogue(
    params,
    FETCH_DEBOUNCE_MS,
  );

  useEffect(() => {
    let cancelled = false;
    getGenres()
      .then((names) => {
        if (!cancelled) setGenres(names);
      })
      .catch(() => {
        // The genre group just stays empty; the rest of the page works.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // A resize or density change can shrink the page count under the current page.
  useEffect(() => {
    if (!pagination || loading) return;
    if (pagination.pages > 0 && state.page > pagination.pages) {
      writeState({ ...stateRef.current, page: pagination.pages }, true);
    }
  }, [pagination, loading, state.page, writeState]);

  useEffect(() => {
    if (!isMobile) setDrawerOpen(false);
  }, [isMobile]);

  const activeFilters = useMemo(() => getActiveFilters(state), [state]);
  const activePreset = getActivePreset(state);
  const total = pagination?.total ?? null;

  const handleClear = useCallback(() => {
    writeState(clearFilters(stateRef.current));
  }, [writeState]);

  function handlePreset(key: string) {
    const preset = PRESETS.find((p) => p.key === key);
    if (preset) writeState(preset.state);
  }

  function handleDensity(next: Density) {
    setDensity(next);
    try {
      window.localStorage.setItem(DENSITY_STORAGE_KEY, next);
    } catch {
      // private mode: the choice just does not persist
    }
  }

  function handlePageChange(page: number) {
    writeState({ ...stateRef.current, page });
    window.scrollTo({ top: 0 });
  }

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const seoTitle =
    state.genres.length === 1 && activeFilters.length === 1
      ? `${state.genres[0]} anime`
      : seoPages.animes.title;
  const seoDescription =
    state.genres.length === 1 && activeFilters.length === 1
      ? `Browse ${state.genres[0]} anime in the Rekko catalogue.`
      : seoPages.animes.description;
  const query = searchParams.toString();
  const seoPath = `/animes${query ? `?${query}` : ""}`;

  const hasResults = animes.length > 0;
  const showSkeleton = !error && !hasResults && (loading || !metrics);
  const showEmpty = !error && !loading && Boolean(metrics) && !hasResults;
  const skeletonCount = metrics ? metrics.columns * 3 : 12;

  const filters = (
    <CatalogueFilters state={state} genres={genres} onChange={update} />
  );

  return (
    <div className={styles.page}>
      <Seo
        title={seoTitle}
        description={seoDescription}
        canonicalPath={seoPath}
        jsonLd={[
          pageJsonLd({
            type: "CollectionPage",
            path: seoPath,
            name: seoTitle,
            description: seoDescription,
          }),
          itemListJsonLd(
            seoTitle,
            seoPath,
            animes.slice(0, 24).map((anime) => ({
              name: anime.name,
              url: `/animes/${anime.malId}`,
              image: anime.imgMedium || anime.imgLarge,
            })),
          ),
        ]}
      />

      <h1 className="rk-heading">Anime catalogue</h1>

      <div className={styles.presets}>
        <PresetRow active={activePreset} onSelect={handlePreset} />
      </div>

      <div className={styles.layout}>
        {!isMobile && (
          <aside className={styles.aside} aria-label="Filters">
            {filters}
          </aside>
        )}

        <section className={styles.results} aria-label="Results">
          <CatalogueToolbar
            total={total}
            loading={loading}
            q={state.q}
            sort={state.sort}
            density={density}
            activeCount={activeFilters.length}
            onSearch={(q) => update({ q }, { replace: true })}
            onSort={(sort) => update({ sort })}
            onDensity={handleDensity}
            onOpenFilters={() => setDrawerOpen(true)}
          />

          {activeFilters.length > 0 && (
            <div className={styles.chips}>
              <ActiveFilters
                filters={activeFilters}
                onRemove={update}
                onClear={handleClear}
              />
            </div>
          )}

          <div ref={gridRef} className={styles.gridWrap}>
            {error && (
              <StatePanel title="The catalogue could not be loaded" text={error}>
                <button type="button" className="rk-btn" onClick={reload}>
                  Try again
                </button>
              </StatePanel>
            )}

            {showEmpty && (
              <StatePanel
                title="No anime match these filters"
                text={
                  activeFilters.length > 0
                    ? "Remove a filter or clear them all to see more."
                    : undefined
                }
              >
                {activeFilters.length > 0 && (
                  <button type="button" className="rk-btn" onClick={handleClear}>
                    Clear filters
                  </button>
                )}
              </StatePanel>
            )}

            {showSkeleton && (
              <div
                className={`${styles.grid} ${metrics ? "" : "grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5"}`}
                style={gridStyle(metrics)}
                aria-busy="true"
              >
                {Array.from({ length: skeletonCount }, (_, i) => (
                  <CatalogueCardSkeleton key={i} />
                ))}
              </div>
            )}

            {!error && hasResults && (
              <div
                className={`${styles.grid} ${loading ? styles.gridStale : ""}`}
                style={gridStyle(metrics)}
                aria-busy={loading}
              >
                {animes.map((anime) => (
                  <CatalogueCard
                    key={anime.malId}
                    anime={anime}
                    compact={density === "compact"}
                  />
                ))}
              </div>
            )}
          </div>

          {!error && hasResults && pagination && pagination.pages > 1 && (
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.pages}
              onPageChange={handlePageChange}
            />
          )}
        </section>
      </div>

      {isMobile && (
        <FilterDrawer
          open={drawerOpen}
          activeCount={activeFilters.length}
          resultCount={loading ? null : total}
          onClose={closeDrawer}
          onClear={handleClear}
        >
          {filters}
        </FilterDrawer>
      )}
    </div>
  );
}

// ─── "Recommended from" / "Related to" lists ──────────────────────────────

function relationToAnime(relation: AnimeRelation): Anime {
  return {
    malId: relation.relatedMalId,
    name: relation.relatedTitle,
    synopsis: "",
    imgMedium: relation.relatedImage ?? "",
    imgLarge: relation.relatedImage ?? "",
    startDate: "",
    endDate: "",
    malMean: 0,
    malRank: 0,
    mean: 0,
    rank: 0,
    numEpisodes: 0,
    status: "finished_airing",
    nextUpdate: "",
    likes: 0,
    genres: [],
    studios: [],
    broadcast: { dayOfWeek: "", startTime: "" },
  };
}

interface AnchoredListProps {
  title: string;
  description: string;
  emptyText: string;
  animes: Anime[];
  loading: boolean;
  error: string | null;
  footer?: ReactNode;
}

function AnchoredList({
  title,
  description,
  emptyText,
  animes,
  loading,
  error,
  footer,
}: AnchoredListProps) {
  const [searchParams] = useSearchParams();
  const { ref, metrics } = useGridMetrics("comfortable");
  const query = searchParams.toString();
  const seoPath = `/animes${query ? `?${query}` : ""}`;

  return (
    <div className={styles.page}>
      <Seo
        title={title}
        description={description}
        canonicalPath={seoPath}
        jsonLd={[
          pageJsonLd({
            type: "CollectionPage",
            path: seoPath,
            name: title,
            description,
          }),
          itemListJsonLd(
            title,
            seoPath,
            animes.slice(0, 24).map((anime) => ({
              name: anime.name,
              url: `/animes/${anime.malId}`,
              image: anime.imgMedium || anime.imgLarge,
            })),
          ),
        ]}
      />

      <Link to="/animes" className={styles.back}>
        <ArrowLeft size={15} />
        Catalogue
      </Link>
      <h1 className="rk-heading mt-3">{title}</h1>

      <div ref={ref} className={styles.gridWrap}>
        {error && <StatePanel title="This list could not be loaded" text={error} />}

        {!error && !loading && animes.length === 0 && (
          <StatePanel title={emptyText} />
        )}

        {!error && loading && (
          <div
            className={`${styles.grid} ${metrics ? "" : "grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6"}`}
            style={gridStyle(metrics)}
            aria-busy="true"
          >
            {Array.from({ length: metrics ? metrics.columns * 2 : 12 }, (_, i) => (
              <CatalogueCardSkeleton key={i} />
            ))}
          </div>
        )}

        {!error && !loading && animes.length > 0 && (
          <div className={styles.grid} style={gridStyle(metrics)}>
            {animes.map((anime) => (
              <CatalogueCard key={anime.malId} anime={anime} />
            ))}
          </div>
        )}
      </div>

      {footer}
    </div>
  );
}

function RecommendedView({ malId }: { malId: number }) {
  const [page, setPage] = useState(1);
  const { animes, pagination, loading, error } = useRecommendedAnimes(
    malId,
    page,
    24,
  );
  const { anime: anchor } = useAnimeDetail(malId);

  return (
    <AnchoredList
      title={`Recommended from ${anchor?.name ?? "…"}`}
      description={`Discover anime recommendations based on ${anchor?.name ?? "a selected anime"} on Rekko.`}
      emptyText="No recommendations yet"
      animes={animes}
      loading={loading}
      error={error}
      footer={
        pagination && pagination.pages > 1 ? (
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.pages}
            onPageChange={setPage}
          />
        ) : null
      }
    />
  );
}

function RelatedView({ malId }: { malId: number }) {
  const { relations, loading, error } = useRelatedAnimes(malId);
  const { anime: anchor } = useAnimeDetail(malId);
  const animes = useMemo(() => relations.map(relationToAnime), [relations]);

  return (
    <AnchoredList
      title={`Related to ${anchor?.name ?? "…"}`}
      description={`Browse anime related to ${anchor?.name ?? "a selected anime"} on Rekko.`}
      emptyText="No related anime yet"
      animes={animes}
      loading={loading}
      error={error}
    />
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────

function parseId(raw: string | null): number | null {
  if (!raw) return null;
  const n = parseInt(raw, 10);
  return Number.isNaN(n) || n <= 0 ? null : n;
}

export default function Animes() {
  const [searchParams] = useSearchParams();
  const recommendedFor = parseId(searchParams.get("recommendedFor"));
  const relatedTo = parseId(searchParams.get("relatedTo"));

  if (recommendedFor) return <RecommendedView key={recommendedFor} malId={recommendedFor} />;
  if (relatedTo) return <RelatedView key={relatedTo} malId={relatedTo} />;
  return <CatalogueView />;
}
