import { Grid2x2, Grid3x3, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  PRESETS,
  SORT_OPTIONS,
  type ActiveFilter,
  type CataloguePatch,
  type Density,
  type SortKey,
} from './catalogueState';
import { useDebouncedField } from './useDebouncedField';

// ─── Presets ──────────────────────────────────────────────────────────────

interface PresetRowProps {
  active: string | null;
  onSelect: (key: string) => void;
}

export function PresetRow({ active, onSelect }: PresetRowProps) {
  return (
    <div
      className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 md:pb-0"
      role="group"
      aria-label="Quick filters"
    >
      {PRESETS.map((p) => (
        <button
          key={p.key}
          type="button"
          className={`rk-chip flex-shrink-0 ${active === p.key ? 'rk-chip-on' : ''}`}
          aria-pressed={active === p.key}
          onClick={() => onSelect(p.key)}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

// ─── Toolbar ──────────────────────────────────────────────────────────────

interface ToolbarProps {
  total: number | null;
  loading: boolean;
  q: string;
  sort: SortKey;
  density: Density;
  activeCount: number;
  onSearch: (q: string) => void;
  onSort: (sort: SortKey) => void;
  onDensity: (density: Density) => void;
  onOpenFilters: () => void;
}

const toolbar = {
  wrap: 'flex flex-wrap items-center gap-x-3 gap-y-2 font-gabarito',
  count: 'order-1 mr-auto text-[14px] text-text-secondary',
  countNum: 'font-medium text-text-main',
  search: 'relative order-3 w-full sm:order-2 sm:w-[220px]',
  searchIcon: 'pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted',
  clearSearch:
    'absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[4px] text-text-muted hover:text-text-main',
  controls: 'order-2 flex items-center gap-2 sm:order-3',
  sortLabel: 'hidden text-[13px] text-text-secondary md:inline',
  sort: 'rk-input w-auto max-w-[150px] cursor-pointer pr-2 sm:max-w-none',
  density: 'hidden overflow-hidden rounded-btn border-[1.5px] border-border bg-surface sm:flex',
  densityBtn:
    'flex h-[33px] w-9 cursor-pointer items-center justify-center text-text-muted transition-colors hover:text-text-main',
  densityOn: 'bg-primary/10 text-text-main',
  filterBtn: 'rk-btn lg:hidden',
  filterCount:
    'flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] bg-primary px-1 text-[11px] font-medium leading-none text-white',
};

export function CatalogueToolbar({
  total,
  loading,
  q,
  sort,
  density,
  activeCount,
  onSearch,
  onSort,
  onDensity,
  onOpenFilters,
}: ToolbarProps) {
  const [text, setText] = useDebouncedField(q, onSearch);

  return (
    <div className={toolbar.wrap}>
      <p className={toolbar.count} aria-live="polite">
        {total === null ? (
          loading ? 'Loading…' : ''
        ) : (
          <>
            <span className={toolbar.countNum}>{total.toLocaleString('en-US')}</span> anime
          </>
        )}
      </p>

      <div className={toolbar.search}>
        <Search size={15} className={toolbar.searchIcon} />
        <input
          type="text"
          className="rk-input px-8"
          placeholder="Search by title"
          aria-label="Search by title"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {text && (
          <button
            type="button"
            className={toolbar.clearSearch}
            onClick={() => setText('')}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className={toolbar.controls}>
        <button type="button" className={toolbar.filterBtn} onClick={onOpenFilters}>
          <SlidersHorizontal size={15} />
          Filters
          {activeCount > 0 && <span className={toolbar.filterCount}>{activeCount}</span>}
        </button>

        <label className={toolbar.sortLabel} htmlFor="catalogue-sort">
          Sort by
        </label>
        <select
          id="catalogue-sort"
          className={toolbar.sort}
          aria-label="Sort by"
          value={sort}
          onChange={(e) => onSort(e.target.value as SortKey)}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <div className={toolbar.density} role="group" aria-label="Grid density">
          <button
            type="button"
            className={`${toolbar.densityBtn} ${density === 'comfortable' ? toolbar.densityOn : ''}`}
            aria-pressed={density === 'comfortable'}
            title="Larger covers"
            onClick={() => onDensity('comfortable')}
          >
            <Grid2x2 size={16} />
          </button>
          <button
            type="button"
            className={`${toolbar.densityBtn} border-l-[1.5px] border-border ${density === 'compact' ? toolbar.densityOn : ''}`}
            aria-pressed={density === 'compact'}
            title="More covers per row"
            onClick={() => onDensity('compact')}
          >
            <Grid3x3 size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Active filter chips ──────────────────────────────────────────────────

interface ActiveFiltersProps {
  filters: ActiveFilter[];
  onRemove: (patch: CataloguePatch) => void;
  onClear: () => void;
}

const chips = {
  wrap: 'flex flex-wrap items-center gap-1.5 font-gabarito',
  chip:
    'inline-flex h-7 max-w-full cursor-pointer items-center gap-1 rounded-[6px] border-[1.5px] border-primary bg-primary/10 pl-2 pr-1.5 text-[13px] text-text-main transition-colors hover:bg-primary/20',
  clear: 'rk-link ml-1 bg-transparent',
};

export function ActiveFilters({ filters, onRemove, onClear }: ActiveFiltersProps) {
  if (filters.length === 0) return null;
  return (
    <div className={chips.wrap}>
      {filters.map((f) => (
        <button
          key={f.key}
          type="button"
          className={chips.chip}
          onClick={() => onRemove(f.remove)}
          aria-label={`Remove filter ${f.label}`}
        >
          <span className="truncate">{f.label}</span>
          <X size={13} className="flex-shrink-0 text-text-secondary" />
        </button>
      ))}
      <button type="button" className={chips.clear} onClick={onClear}>
        Clear all
      </button>
    </div>
  );
}
