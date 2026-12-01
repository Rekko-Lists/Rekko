import { useEffect, useRef, useState } from 'react';
import { X, Star, Trash2, Check } from 'lucide-react';
import type { UserListEntry, ListState } from '@/hooks/useUserList';
import type { WatchState } from '@/types/anime';
import ListDialog from './ListDialog';
import { extractApiError } from '@/lib/apiErrors';

const STATE_OPTIONS: { value: ListState; label: string; activeClass: string }[] = [
  { value: 'WATCHING',      label: 'Watching',       activeClass: 'border-status-blue text-status-blue bg-status-blue/10'   },
  { value: 'COMPLETED',     label: 'Completed',      activeClass: 'border-status-green text-status-green bg-status-green/10' },
  { value: 'ON_HOLD',       label: 'On Hold',        activeClass: 'border-primary text-primary bg-primary/10'              },
  { value: 'DROPPED',       label: 'Dropped',        activeClass: 'border-status-red text-status-red bg-status-red/10'      },
  { value: 'PLAN_TO_WATCH', label: 'Plan to Watch',  activeClass: 'border-[#888] text-[#888] bg-black/5'                   },
];

const styles = {
  backdrop:      'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm',
  panel:         'bg-white rounded-[10px] shadow-[0_8px_32px_rgba(0,0,0,0.25)] w-full max-w-md max-h-full overflow-y-auto font-gabarito',
  header:        'flex items-start gap-3 p-5 border-b border-border-light',
  headerCover:   'w-[52px] h-[68px] rounded-[4px] overflow-hidden bg-gradient-to-br from-slate-600 to-slate-900 flex-shrink-0',
  headerImg:     'w-full h-full object-cover',
  headerInfo:    'flex-1 min-w-0',
  headerTitle:   'text-base font-semibold text-text-main leading-tight line-clamp-2',
  headerType:    'text-xs text-text-secondary mt-0.5 capitalize',
  closeBtn:      'w-11 h-11 rounded-full hover:bg-border flex items-center justify-center transition-colors flex-shrink-0',
  closeIcon:     'text-text-secondary',
  body:          'p-5 space-y-5',
  sectionLabel:  'text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2 block',
  stateRow:      'flex flex-wrap gap-2',
  stateBtnBase:  'text-xs font-medium px-3 py-1.5 rounded-full border transition-all',
  stateBtnIdle:  'border-border text-text-secondary hover:border-primary hover:text-primary',
  checkIcon:     'inline mr-1',
  episodeRow:    'flex flex-wrap items-center gap-3',
  episodeInput:  'w-16 h-11 text-center text-sm font-semibold border border-border rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary bg-app-bg [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
  episodeButton: 'w-11 h-11 shrink-0 select-none touch-manipulation flex items-center justify-center rounded-[6px] border border-border text-text-main hover:border-primary disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
  episodeMeter:  'flex-1 min-w-[60px] space-y-1',
  episodeBar:    'h-[5px] rounded-full bg-border overflow-hidden',
  episodeFill:   'h-full bg-primary rounded-full transition-all',
  episodeCount:  'text-[11px] text-text-secondary text-right',
  starsRow:      'grid grid-cols-5 w-fit',
  starClearBtn:  'text-xs min-h-11 px-3 rounded border transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
  starClearActive:'border-primary text-primary bg-primary/10',
  starClearIdle: 'border-border text-text-secondary hover:border-primary',
  starBtn:       'group/star relative w-11 h-11 flex items-center justify-center rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
  starCount:     'text-sm font-semibold text-text-main',
  footer:        'flex flex-wrap gap-3 items-center justify-between p-4 border-t border-border-light bg-app-bg',
  deleteConfirm: 'flex flex-wrap items-center gap-2',
  deleteWarn:    'text-xs text-status-red',
  deleteYes:     'text-xs font-semibold text-white bg-status-red px-3 py-1.5 rounded-[4px] hover:opacity-80 transition-opacity disabled:opacity-50',
  deleteCancel:  'text-xs text-text-secondary hover:text-text-main transition-colors',
  deleteBtn:     'flex items-center gap-1 text-xs text-text-secondary hover:text-status-red transition-colors',
  actionRow:     'flex items-center gap-2',
  cancelBtn:     'text-xs text-text-secondary hover:text-text-main px-4 py-2 rounded-[6px] border border-border hover:border-primary transition-colors',
  saveBtn:       'text-xs font-semibold text-white bg-gradient-to-b from-grad-start to-grad-end px-4 py-2 rounded-[6px] hover:opacity-90 transition-opacity disabled:opacity-50',
};

interface Props {
  entry: UserListEntry;
  onClose: () => void;
  onUpdateState: (malId: number, state: WatchState, episodes?: number) => Promise<void>;
  onUpdateRating: (malId: number, rating: number) => Promise<void>;
  onDelete: (malId: number) => Promise<void>;
  onDeleteRating: (malId: number) => Promise<void>;
}

export default function ListEditModal({ entry, onClose, onUpdateState, onUpdateRating, onDelete, onDeleteRating }: Props) {
  const [selectedState, setSelectedState] = useState<ListState>(entry.state);
  const [episodes, setEpisodes] = useState(entry.numEpisodesWatched);
  const [rating, setRating] = useState<number>(entry.userRate ?? 0);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [savedWatch, setSavedWatch] = useState({ state: entry.state, episodes: entry.numEpisodesWatched });
  const [savedRating, setSavedRating] = useState<number | null>(entry.userRate);
  const repeatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeated = useRef(false);

  function stopRepeat() {
    if (repeatTimer.current !== null) clearTimeout(repeatTimer.current);
    repeatTimer.current = null;
  }

  useEffect(() => {
    window.addEventListener('blur', stopRepeat);
    return () => {
      window.removeEventListener('blur', stopRepeat);
      stopRepeat();
    };
  }, []);

  function changeEpisodes(delta: number) {
    setEpisodes(value => Math.min(entry.numEpisodesTotal, Math.max(0, value + delta)));
  }

  function startRepeat(event: React.PointerEvent<HTMLButtonElement>, delta: number) {
    if (!event.isPrimary || event.button !== 0) return;
    stopRepeat();
    repeated.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    const repeat = () => {
      repeated.current = true;
      changeEpisodes(delta);
      repeatTimer.current = setTimeout(repeat, 100);
    };
    repeatTimer.current = setTimeout(repeat, 450);
  }

  useEffect(() => {
    if (episodes <= 0 || episodes >= entry.numEpisodesTotal) stopRepeat();
  }, [episodes, entry.numEpisodesTotal]);

  const episodePct = entry.numEpisodesTotal > 0
    ? (episodes / entry.numEpisodesTotal) * 100
    : 0;

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      if (selectedState !== savedWatch.state || episodes !== savedWatch.episodes) {
        await onUpdateState(entry.malId, selectedState as WatchState, episodes);
        setSavedWatch({ state: selectedState, episodes });
      }
      if (rating !== (savedRating ?? 0)) {
        await onUpdateRating(entry.malId, rating);
        setSavedRating(rating);
      }
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Could not save changes. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setSaving(true);
    setError('');
    let ratingRemoved = savedRating === null;
    try {
      if (!ratingRemoved) {
        await onDeleteRating(entry.malId);
        setSavedRating(null);
        setRating(0);
        ratingRemoved = true;
      }
      await onDelete(entry.malId);
      onClose();
    } catch (err) {
      setError(ratingRemoved && savedRating !== null
        ? 'Rating removed, but the item could not be removed from your list. Please try again.'
        : extractApiError(err, 'Could not remove this item. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ListDialog label={`Edit ${entry.name}`} onClose={onClose}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <div className={styles.headerCover}>
            {entry.imgMedium && (
              <img src={entry.imgMedium} alt={entry.name} className={styles.headerImg} />
            )}
          </div>
          <div className={styles.headerInfo}>
            <h2 className={styles.headerTitle}>{entry.name}</h2>
            <p className={styles.headerType}>{entry.mediaType.replace(/_/g, ' ')}</p>
          </div>
          <button onClick={onClose} aria-label="Close editor" className={styles.closeBtn}>
            <X size={14} className={styles.closeIcon} />
          </button>
        </div>

        <div className={styles.body}>
          <div>
            <label className={styles.sectionLabel}>Status</label>
            <div className={styles.stateRow}>
              {STATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setSelectedState(opt.value)}
                  className={`${styles.stateBtnBase} ${
                    selectedState === opt.value ? opt.activeClass : styles.stateBtnIdle
                  }`}
                >
                  {selectedState === opt.value && <Check size={10} className={styles.checkIcon} />}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {entry.numEpisodesTotal > 0 && (
            <div>
              <label htmlFor="list-episodes" className={styles.sectionLabel}>Episodes watched</label>
              <div className={styles.episodeRow}>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label="Decrease episodes watched" disabled={episodes <= 0} onPointerDown={e => startRepeat(e, -1)} onPointerUp={stopRepeat} onPointerCancel={stopRepeat} onLostPointerCapture={stopRepeat} onBlur={stopRepeat} onClick={e => { if (e.detail === 0 || !repeated.current) changeEpisodes(-1); }} className={styles.episodeButton}>−</button>
                  <input
                  type="number"
                  id="list-episodes"
                  min={0}
                  max={entry.numEpisodesTotal}
                  value={episodes}
                  onChange={(e) =>
                    setEpisodes(Math.min(entry.numEpisodesTotal, Math.max(0, parseInt(e.target.value) || 0)))
                  }
                  className={styles.episodeInput}
                  />
                  <button type="button" aria-label="Increase episodes watched" disabled={episodes >= entry.numEpisodesTotal} onPointerDown={e => startRepeat(e, 1)} onPointerUp={stopRepeat} onPointerCancel={stopRepeat} onLostPointerCapture={stopRepeat} onBlur={stopRepeat} onClick={e => { if (e.detail === 0 || !repeated.current) changeEpisodes(1); }} className={styles.episodeButton}>+</button>
                </div>
                <div className={styles.episodeMeter}>
                  <div className={styles.episodeBar}>
                    <div className={styles.episodeFill} style={{ width: `${episodePct}%` }} />
                  </div>
                  <p className={styles.episodeCount}>{episodes}/{entry.numEpisodesTotal}</p>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className={styles.sectionLabel}>Your rating</label>
            <div className="flex flex-wrap items-center gap-x-3">
            <div className={styles.starsRow} role="group" aria-label="Your rating">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button key={n} onClick={() => setRating(n)} aria-label={`Rate ${n} out of 10`} aria-pressed={rating === n} className={styles.starBtn}>
                  <Star
                    size={20}
                    fill={n <= rating ? '#FF9E00' : 'none'}
                    className={n <= rating ? 'text-primary' : 'text-border group-hover/star:text-primary transition-colors'}
                  />
                </button>
              ))}
            </div>
            <div className="flex flex-col items-end gap-2 ml-auto">
              <span className={styles.starCount} aria-live="polite">{rating > 0 ? `${rating}/10` : 'Not rated'}</span>
              <button
                onClick={() => setRating(0)}
                aria-label="Clear rating"
                className={`${styles.starClearBtn} ${rating === 0 ? styles.starClearActive : styles.starClearIdle}`}
              >
                Clear rating
              </button>
            </div>
            </div>
          </div>
        </div>

        {error && <p role="alert" className="px-5 pb-3 text-sm text-status-red">{error}</p>}
        <div className={styles.footer}>
          {confirmDelete ? (
            <div className={styles.deleteConfirm}>
              <span className={styles.deleteWarn}>Remove from list?</span>
              <button onClick={handleDelete} disabled={saving} className={styles.deleteYes}>
                Yes, remove
              </button>
              <button onClick={() => setConfirmDelete(false)} className={styles.deleteCancel}>
                Cancel
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className={styles.deleteBtn}>
              <Trash2 size={13} />
              Remove
            </button>
          )}
          <div className={styles.actionRow}>
            <button onClick={onClose} className={styles.cancelBtn}>Cancel</button>
            <button onClick={handleSave} disabled={saving} className={styles.saveBtn}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      </div>
    </ListDialog>
  );
}
