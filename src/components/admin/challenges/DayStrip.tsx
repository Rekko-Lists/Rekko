import { TYPE_META, TYPE_ORDER, formatDate, type AdminChallenge } from './shared';

export type DayEntry =
  | { status: 'loading' }
  | { status: 'ready'; challenges: AdminChallenge[] }
  | { status: 'error'; message: string };

interface Props {
  dates: string[];
  days: Record<string, DayEntry>;
  selected: string;
  today: string;
  onSelect: (date: string) => void;
}

const styles = {
  // One row; scrolls sideways on phones, fills the sheet on desktop.
  strip:    '-mx-1 grid grid-flow-col auto-cols-[minmax(50px,1fr)] gap-1.5 overflow-x-auto px-1 pb-1',
  cell:     'flex cursor-pointer flex-col items-center gap-1.5 rounded-card border-[1.5px] border-border bg-surface px-1 py-2 transition-colors hover:border-text-secondary',
  cellOn:   'flex cursor-pointer flex-col items-center gap-1.5 rounded-card border-[1.5px] border-primary bg-primary/10 px-1 py-2',
  weekday:  'text-xs leading-none text-text-muted',
  today:    'text-xs font-medium leading-none text-primary-dark',
  dayNum:   'text-[17px] font-medium leading-none text-text-main',
  pips:     'flex h-2 items-center gap-[3px]',
  pip:      'h-[7px] w-[7px] rounded-[1.5px]',
  pipEmpty: 'border border-border',
  pipSet:   'bg-text-main',
  pipDone:  'bg-status-green',
  pipWait:  'bg-border-light',
  failed:   'text-[11px] font-medium leading-none text-status-red',
};

/** A run of days, each with four marks: one per challenge type that is set. */
export default function DayStrip({ dates, days, selected, today, onSelect }: Props) {
  return (
    <div className={styles.strip}>
      {dates.map(date => {
        const entry = days[date];
        const types = entry?.status === 'ready' ? new Set(entry.challenges.map(c => c.type)) : null;
        const count = types ? TYPE_ORDER.filter(t => types.has(t)).length : 0;
        const complete = count === TYPE_ORDER.length;

        let summary = 'loading';
        if (entry?.status === 'error') summary = 'could not be loaded';
        else if (types) summary = `${count} of ${TYPE_ORDER.length} challenges set`;

        return (
          <button
            key={date}
            type="button"
            aria-pressed={date === selected}
            aria-label={`${formatDate(date, 'long')}, ${summary}`}
            title={`${formatDate(date, 'short')}: ${summary}`}
            className={date === selected ? styles.cellOn : styles.cell}
            onClick={() => onSelect(date)}
          >
            <span className={date === today ? styles.today : styles.weekday}>
              {date === today ? 'Today' : formatDate(date, 'weekday')}
            </span>
            <span className={styles.dayNum}>{formatDate(date, 'dayNum')}</span>
            <span className={styles.pips} aria-hidden="true">
              {entry?.status === 'error' && <span className={styles.failed}>error</span>}
              {entry?.status !== 'error' && TYPE_ORDER.map(type => {
                let tone = styles.pipWait;
                if (types) {
                  if (!types.has(type)) tone = styles.pipEmpty;
                  else tone = complete ? styles.pipDone : styles.pipSet;
                }
                return <span key={type} title={TYPE_META[type].label} className={`${styles.pip} ${tone}`} />;
              })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
