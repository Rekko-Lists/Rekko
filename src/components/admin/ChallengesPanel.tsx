import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import api from '@/lib/api';
import { extractApiError } from '@/lib/apiErrors';
import { InlineFeedback, type Feedback } from '@/components/ui/settings/SettingsKit';
import ChallengeForm from './ChallengeForm';
import DayStrip, { type DayEntry } from './challenges/DayStrip';
import {
  ANIME_IMAGES,
  TYPE_META,
  TYPE_ORDER,
  addDays,
  dateRange,
  formatDate,
  isDateString,
  mediaUrl,
  missingParts,
  readEmojis,
  todayString,
  type AdminChallenge,
  type ChallengeType,
} from './challenges/shared';

interface ChallengesPanelProps {
  /** Deleting a whole day is admin-only; pass false to hide the control. */
  canDelete?: boolean;
}

type OpenForm =
  | { date: string; mode: 'new'; type: ChallengeType }
  | { date: string; mode: 'edit'; challenge: AdminChallenge & { challengeId: number } };

type Notice = Feedback & { date: string };

const WINDOW_DAYS = 14;
const WINDOW_STEP = 7;

const styles = {
  root:        'flex w-full max-w-[920px] flex-col gap-4 px-4 py-6 font-gabarito md:px-8 md:py-8',
  title:       'text-[26px] font-medium leading-none text-text-main',
  sheet:       'rk-card p-4 sm:p-6',
  sheetHead:   'flex flex-wrap items-end justify-between gap-x-4 gap-y-3',
  range:       'pb-2 text-sm text-text-secondary',
  tools:       'mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3',
  pager:       'flex items-center gap-1.5',
  iconBtn:     'rk-btn h-10 w-10 px-0 sm:h-9 sm:w-9',
  toolBtn:     'rk-btn h-10 sm:h-9',
  dateField:   'w-[170px]',
  dateInput:   'rk-input h-10 text-base sm:h-9 sm:text-sm',
  stripWrap:   'mt-4',
  summary:     'mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] leading-snug text-text-secondary',
  legend:      'flex items-center gap-1.5',
  legendPip:   'h-[7px] w-[7px] rounded-[1.5px]',
  dayMeta:     'pb-2 text-sm text-text-secondary',
  dayMetaLive: 'pb-2 text-sm font-medium text-primary-dark',
  feedback:    'mt-3',
  slots:       'mt-3 flex flex-col divide-y divide-border-light',
  // Phone: label + action on the first line, content below. Desktop: three columns.
  slot:        'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3 py-4 sm:grid-cols-[150px_minmax(0,1fr)_auto]',
  slotLabel:   'order-1 flex min-h-[36px] items-center gap-2 text-sm font-medium text-text-main',
  slotIcon:    'flex-none text-text-secondary',
  slotAction:  'order-2 sm:order-3',
  slotBody:    'order-3 col-span-2 min-w-0 sm:order-2 sm:col-span-1',
  slotEmpty:   'flex min-h-[36px] items-center text-sm text-text-muted',
  slotBtn:     'rk-btn h-9 px-3',
  filled:      'flex min-w-0 items-start gap-3',
  cover:       'rk-cover h-[62px] w-11 flex-none rounded-[3px]',
  filledText:  'flex min-w-0 flex-1 flex-col gap-2',
  animeName:   'text-sm font-medium leading-snug text-text-main',
  thumbs:      'flex flex-wrap gap-1.5',
  thumbBox:    'flex flex-col gap-1',
  thumb:       'h-[45px] w-20 rounded-[3px] border border-border bg-app-bg object-cover',
  thumbNone:   'flex h-[45px] w-20 items-center justify-center rounded-[3px] border border-dashed border-status-red text-[11px] text-status-red',
  thumbCap:    'text-[11px] leading-none text-text-muted',
  portrait:    'h-20 w-20 rounded-[3px] border border-border bg-app-bg object-cover',
  audio:       'block h-9 w-full max-w-[300px]',
  emojis:      'flex gap-2 text-2xl leading-none',
  plain:       'text-[13px] leading-snug text-text-secondary',
  missing:     'flex items-start gap-1.5 text-[13px] leading-snug text-status-red',
  muted:       'py-6 text-sm text-text-muted',
  loadError:   'mt-4 flex flex-col items-start gap-3',
  errorText:   'flex items-start gap-1.5 text-sm leading-snug text-status-red',
  footer:      'mt-1 flex flex-col items-start gap-3 border-t border-border-light pt-4',
  dangerBtn:   'rk-btn h-10 border-status-red/60 text-status-red hover:border-status-red sm:h-9',
  dangerSolid: 'inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-btn bg-status-red px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9',
  confirmText: 'text-sm leading-snug text-text-main',
  confirmRow:  'flex flex-wrap items-center gap-2',
};

function httpStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status;
}

export default function ChallengesPanel({ canDelete = true }: ChallengesPanelProps) {
  const [today] = useState(todayString);
  const [windowStart, setWindowStart] = useState(today);
  const [selectedDate, setSelectedDate] = useState(today);
  const [days, setDays] = useState<Record<string, DayEntry>>({});

  const [form, setForm] = useState<OpenForm | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Latest request per date, so a slow reply never overwrites a newer one.
  const requestIds = useRef<Record<string, number>>({});
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  // `quiet` keeps what is on screen while the fresh copy is on its way.
  const loadDay = useCallback(async (date: string, quiet = false) => {
    const requestId = (requestIds.current[date] ?? 0) + 1;
    requestIds.current[date] = requestId;
    if (!quiet) setDays(prev => ({ ...prev, [date]: { status: 'loading' } }));

    let entry: DayEntry;
    try {
      const res = await api.get<{
        success: boolean;
        data: { challenges: AdminChallenge[] };
      }>(`/challenges/${date}`);
      entry = { status: 'ready', challenges: (res.data.data.challenges ?? []).map((c: any) => ({
          ...c,
          // La API devuelve el tipo tal como esta en la tabla (EMOJI, ANIME...).
          type: String(c.type).toLowerCase(),
        })),
      };
    } catch (err: unknown) {
      // The API answers 404 for a day that simply has nothing yet.
      entry = httpStatus(err) === 404
        ? { status: 'ready', challenges: [] }
        : { status: 'error', message: extractApiError(err, 'Could not load this day. Please try again.') };
    }
    if (!alive.current || requestIds.current[date] !== requestId) return;
    setDays(prev => ({ ...prev, [date]: entry }));
  }, []);

  const windowDates = dateRange(windowStart, WINDOW_DAYS);

  // Load every visible day (and the selected one) once.
  useEffect(() => {
    for (const date of [...dateRange(windowStart, WINDOW_DAYS), selectedDate]) {
      if (!requestIds.current[date]) void loadDay(date);
    }
  }, [windowStart, selectedDate, loadDay]);

  function selectDate(date: string) {
    if (date === selectedDate) return;
    setSelectedDate(date);
    setForm(null);
    setNotice(null);
    setConfirmingDelete(false);
  }

  function jumpToDate(date: string) {
    if (!isDateString(date)) return;
    if (!windowDates.includes(date)) setWindowStart(date);
    selectDate(date);
  }

  function refresh() {
    setNotice(null);
    for (const date of new Set([...windowDates, selectedDate])) void loadDay(date);
  }

  function handleSaved(saved: OpenForm) {
    void loadDay(saved.date, true);
    setForm(current => (current === saved ? null : current));
    setNotice({
      date: saved.date,
      ok: true,
      text: saved.mode === 'new'
        ? `${TYPE_META[saved.type].label} challenge created.`
        : `${TYPE_META[saved.challenge.type].label} challenge updated.`,
    });
  }

  async function handleDeleteDay() {
    if (deleting) return;
    const date = selectedDate;
    setDeleting(true);
    try {
      await api.delete(`/challenges/${date}`);
      requestIds.current[date] = (requestIds.current[date] ?? 0) + 1;
      setDays(prev => ({ ...prev, [date]: { status: 'ready', challenges: [] } }));
      setForm(current => (current?.date === date ? null : current));
      setNotice({ date, ok: true, text: 'All challenges for this day were deleted.' });
    } catch (err: unknown) {
      const text = httpStatus(err) === 403
        ? 'Your account is not allowed to delete a day.'
        : extractApiError(err, 'Could not delete this day. Please try again.');
      setNotice({ date, ok: false, text });
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  // ── Derived ──────────────────────────────────────────────────────────────
  const entry = days[selectedDate];
  const challenges = entry?.status === 'ready' ? entry.challenges : [];
  const byType = new Map(challenges.map(ch => [ch.type, ch] as const));
  const missingTypes = TYPE_ORDER.filter(type => !byType.has(type));
  const setCount = TYPE_ORDER.length - missingTypes.length;
  const activeForm = form?.date === selectedDate ? form : null;

  const loadedDates = windowDates.filter(date => days[date]?.status === 'ready');
  const typesSet = (date: string) => {
    const day = days[date];
    return day?.status === 'ready' ? new Set(day.challenges.map(c => c.type)).size : 0;
  };
  const completeDays = loadedDates.filter(date => typesSet(date) >= TYPE_ORDER.length).length;
  const windowLoading = windowDates.some(date => !days[date] || days[date].status === 'loading');
  const nextGap = loadedDates.find(date => date >= today && typesSet(date) < TYPE_ORDER.length);

  let dayMeta = '';
  if (selectedDate === today) dayMeta = 'Live today';
  else if (selectedDate < today) dayMeta = 'Past day';

  return (
    <div className={styles.root}>
      <h2 className={styles.title}>Daily challenges</h2>

      {/* ── Which days are ready ── */}
      <section className={styles.sheet} aria-label="Schedule">
        <div className={styles.sheetHead}>
          <h3 className="rk-heading">Schedule</h3>
          <span className={styles.range}>
            {formatDate(windowDates[0], 'dayMon')} to {formatDate(windowDates[WINDOW_DAYS - 1], 'dayMon')}
          </span>
        </div>

        <div className={styles.tools}>
          <div className={styles.pager}>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Earlier days"
              title="Earlier days"
              onClick={() => setWindowStart(addDays(windowStart, -WINDOW_STEP))}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Later days"
              title="Later days"
              onClick={() => setWindowStart(addDays(windowStart, WINDOW_STEP))}
            >
              <ChevronRight size={17} />
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              onClick={() => {
                setWindowStart(today);
                selectDate(today);
              }}
            >
              Today
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Reload"
              title="Reload"
              disabled={windowLoading}
              onClick={refresh}
            >
              {windowLoading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
            </button>
          </div>

          <div className={styles.dateField}>
            <label htmlFor="challenges-date" className="rk-label">Go to date</label>
            <input
              id="challenges-date"
              type="date"
              value={selectedDate}
              onChange={e => jumpToDate(e.target.value)}
              className={styles.dateInput}
            />
          </div>
        </div>

        <div className={styles.stripWrap}>
          <DayStrip
            dates={windowDates}
            days={days}
            selected={selectedDate}
            today={today}
            onSelect={selectDate}
          />
        </div>

        <div className={styles.summary}>
          <span>
            {windowLoading
              ? 'Checking days…'
              : `${completeDays} of ${WINDOW_DAYS} days complete`}
          </span>
          {!windowLoading && nextGap && nextGap !== selectedDate && (
            <span>
              Next gap:{' '}
              <button type="button" className="rk-link" onClick={() => selectDate(nextGap)}>
                {formatDate(nextGap, 'short')}
              </button>
            </span>
          )}
          <span className={styles.legend} aria-hidden="true">
            <span className={`${styles.legendPip} bg-text-main`} /> set
            <span className={`${styles.legendPip} ml-2 border border-border`} /> missing
            <span className={`${styles.legendPip} ml-2 bg-status-green`} /> full day
          </span>
        </div>
      </section>

      {/* ── The selected day ── */}
      <section className={styles.sheet} aria-label="Selected day">
        <div className={styles.sheetHead}>
          <h3 className="rk-heading">{formatDate(selectedDate, 'long')}</h3>
          <span className={selectedDate === today ? styles.dayMetaLive : styles.dayMeta}>
            {[dayMeta, entry?.status === 'ready' ? `${setCount} of ${TYPE_ORDER.length} set` : '']
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>

        {notice?.date === selectedDate && (
          <div className={styles.feedback}><InlineFeedback feedback={notice} /></div>
        )}

        {(!entry || entry.status === 'loading') && (
          <p className={styles.muted} role="status">Loading challenges…</p>
        )}

        {entry?.status === 'error' && (
          <div className={styles.loadError}>
            <p role="alert" className={styles.errorText}>
              <AlertCircle size={16} className="mt-px flex-none" />
              <span>{entry.message}</span>
            </p>
            <button type="button" className={styles.toolBtn} onClick={() => void loadDay(selectedDate)}>
              <RefreshCw size={15} />
              Try again
            </button>
          </div>
        )}

        {entry?.status === 'ready' && (
          <>
            <ul className={styles.slots}>
              {TYPE_ORDER.map(type => {
                const challenge = byType.get(type);
                const Icon = TYPE_META[type].icon;
                const id = challenge?.challengeId;
                const editable = typeof id === 'number';
                const isOpen = activeForm
                  && (activeForm.mode === 'new' ? !challenge && activeForm.type === type : activeForm.challenge.challengeId === id);

                return (
                  <li key={type} className={styles.slot}>
                    <div className={styles.slotLabel}>
                      <Icon size={16} className={styles.slotIcon} />
                      {TYPE_META[type].label}
                    </div>

                    <div className={styles.slotAction}>
                      {!challenge && (
                        <button
                          type="button"
                          className={styles.slotBtn}
                          disabled={Boolean(isOpen)}
                          onClick={() => setForm({ date: selectedDate, mode: 'new', type })}
                        >
                          <Plus size={15} />
                          Add
                        </button>
                      )}
                      {challenge && editable && (
                        <button
                          type="button"
                          className={styles.slotBtn}
                          disabled={Boolean(isOpen)}
                          onClick={() => setForm({
                            date: selectedDate,
                            mode: 'edit',
                            challenge: { ...challenge, challengeId: id },
                          })}
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                      )}
                    </div>

                    <div className={styles.slotBody}>
                      {challenge
                        ? <SlotContent challenge={challenge} editable={editable} />
                        : <p className={styles.slotEmpty}>Not set</p>}
                    </div>
                  </li>
                );
              })}
            </ul>

            {canDelete && challenges.length > 0 && (
              <div className={styles.footer}>
                {!confirmingDelete ? (
                  <button type="button" className={styles.dangerBtn} onClick={() => setConfirmingDelete(true)}>
                    <Trash2 size={15} />
                    Delete this day
                  </button>
                ) : (
                  <>
                    <p className={styles.confirmText}>
                      Delete {challenges.length === 1 ? 'the challenge' : `all ${challenges.length} challenges`} for{' '}
                      {formatDate(selectedDate, 'short')}? This cannot be undone.
                    </p>
                    <div className={styles.confirmRow}>
                      <button
                        type="button"
                        className={styles.dangerSolid}
                        disabled={deleting}
                        onClick={() => void handleDeleteDay()}
                      >
                        {deleting && <Loader2 size={15} className="animate-spin" />}
                        {deleting ? 'Deleting…' : 'Yes, delete'}
                      </button>
                      <button
                        type="button"
                        className="rk-btn-ghost h-10 sm:h-9"
                        disabled={deleting}
                        onClick={() => setConfirmingDelete(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* ── Form for the slot being added or edited ── */}
      {activeForm && (
        <ChallengeForm
          key={activeForm.mode === 'new'
            ? `${activeForm.date}-new-${activeForm.type}`
            : `${activeForm.date}-edit-${activeForm.challenge.challengeId}`}
          date={activeForm.date}
          onSuccess={() => handleSaved(activeForm)}
          onCancel={() => setForm(null)}
          {...(activeForm.mode === 'new'
            ? { defaultType: activeForm.type, availableTypes: missingTypes }
            : { initialData: activeForm.challenge, challengeId: activeForm.challenge.challengeId })}
        />
      )}
    </div>
  );
}

/** What a saved challenge holds: the anime, its media, and anything still missing. */
function SlotContent({ challenge, editable }: { challenge: AdminChallenge; editable: boolean }) {
  const data = challenge.data ?? {};
  const anime = challenge.anime;
  const cover = anime?.imgMedium || anime?.imgLarge;
  const missing = missingParts(challenge);

  return (
    <div className={styles.filled}>
      {cover
        ? <img src={cover} alt="" loading="lazy" className={styles.cover} />
        : <span className={styles.cover} aria-hidden="true" />}

      <div className={styles.filledText}>
        <span className={styles.animeName}>
          {anime ? (anime.name || `MAL ${anime.malId}`) : 'No anime'}
        </span>

        {challenge.type === 'anime' && (
          <div className={styles.thumbs}>
            {ANIME_IMAGES.map(img => {
              const url = mediaUrl(data[img.key]);
              return (
                <div key={img.key} className={styles.thumbBox}>
                  {url
                    ? <img src={url} alt={`${img.label} image`} loading="lazy" className={styles.thumb} />
                    : <span className={styles.thumbNone}>none</span>}
                  <span className={styles.thumbCap}>{img.label}</span>
                </div>
              );
            })}
          </div>
        )}

        {challenge.type === 'character' && mediaUrl(data.character) && (
          <img src={mediaUrl(data.character)} alt="Character" loading="lazy" className={styles.portrait} />
        )}

        {challenge.type === 'opening' && (
          <>
            <span className={styles.plain}>{data.mediaType === 'ending' ? 'Ending' : 'Opening'}</span>
            {mediaUrl(data.opening) && (
              <audio controls preload="none" src={mediaUrl(data.opening)} className={styles.audio} />
            )}
          </>
        )}

        {challenge.type === 'emoji' && (
          <div className={styles.emojis}>
            {readEmojis(data).filter(e => e.trim()).map((emoji, i) => <span key={i}>{emoji}</span>)}
          </div>
        )}

        {missing.length > 0 && (
          <p className={styles.missing}>
            <AlertCircle size={15} className="mt-px flex-none" />
            <span>Missing: {missing.join(', ')}</span>
          </p>
        )}

        {!editable && (
          <p className={styles.plain}>
            Cannot be edited here: the server did not send an id for this challenge.
          </p>
        )}
      </div>
    </div>
  );
}
