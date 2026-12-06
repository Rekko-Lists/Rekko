import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  activeCount: number;
  resultCount: number | null;
  onClose: () => void;
  onClear: () => void;
  children: ReactNode;
}

const styles = {
  root: 'fixed inset-0 z-[70] flex justify-end font-gabarito lg:hidden',
  backdrop: 'absolute inset-0 cursor-default bg-black/45',
  panel:
    'relative flex h-full w-full max-w-[400px] flex-col border-l-[1.5px] border-border bg-surface',
  head: 'flex h-14 flex-shrink-0 items-center justify-between border-b border-border-light px-4',
  title: 'text-[17px] font-medium text-text-main',
  count: 'ml-1.5 text-[14px] font-medium text-primary-dark',
  body: 'flex-1 overflow-y-auto overscroll-contain px-4',
  foot: 'flex flex-shrink-0 items-center gap-2 border-t border-border-light px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
};

/** Full-height filter sheet for widths below `lg`. Filters still apply live. */
export default function FilterDrawer({
  open,
  activeCount,
  resultCount,
  onClose,
  onClear,
  children,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.root} role="dialog" aria-modal="true" aria-label="Filters">
      <button type="button" className={styles.backdrop} onClick={onClose} aria-label="Close filters" />
      <div className={styles.panel}>
        <div className={styles.head}>
          <h2 className={styles.title}>
            Filters
            {activeCount > 0 && <span className={styles.count}>{activeCount}</span>}
          </h2>
          <button type="button" className="rk-btn-ghost px-2" onClick={onClose} aria-label="Close filters">
            <X size={18} />
          </button>
        </div>

        <div className={styles.body}>{children}</div>

        <div className={styles.foot}>
          <button type="button" className="rk-btn" onClick={onClear} disabled={activeCount === 0}>
            Clear all
          </button>
          <button type="button" className="rk-btn-primary flex-1" onClick={onClose}>
            {resultCount === null
              ? 'Show results'
              : `Show ${resultCount.toLocaleString('en-US')} ${resultCount === 1 ? 'result' : 'results'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
