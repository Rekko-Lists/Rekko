import type { ReactNode } from 'react';
import { AlertCircle, Check } from 'lucide-react';

export interface Feedback {
  text: string;
  ok: boolean;
}

const styles = {
  section:     'rk-card px-4 pb-1 pt-4 sm:px-6 sm:pt-5',
  sectionBody: 'mt-2 flex flex-col divide-y divide-border-light',
  row:         'grid gap-3 py-4 md:grid-cols-[210px_minmax(0,1fr)] md:gap-8',
  rowLabel:    'text-sm font-medium text-text-main',
  rowHelp:     'mt-1 text-[13px] leading-snug text-text-muted',
  rowControl:  'flex min-w-0 flex-col items-start gap-2',
  feedback:    'flex items-start gap-1.5 text-[13px] leading-snug',
  feedbackOk:  'text-status-green',
  feedbackErr: 'text-status-red',
  toggleRow:   'flex items-center justify-between gap-4 py-4',
};

/** One sheet of the settings page: heading with the orange rule + its rows. */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className="rk-heading">{title}</h2>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

interface RowProps {
  label: string;
  help?: ReactNode;
  /** Id of the control this row labels, when there is a single one. */
  htmlFor?: string;
  feedback?: Feedback | null;
  children: ReactNode;
}

/** Label + help on the left, control on the right; stacked on mobile. */
export function SettingsRow({ label, help, htmlFor, feedback, children }: RowProps) {
  return (
    <div className={styles.row}>
      <div>
        {htmlFor
          ? <label htmlFor={htmlFor} className={styles.rowLabel}>{label}</label>
          : <p className={styles.rowLabel}>{label}</p>}
        {help && <p className={styles.rowHelp}>{help}</p>}
      </div>
      <div className={styles.rowControl}>
        {children}
        <InlineFeedback feedback={feedback} />
      </div>
    </div>
  );
}

interface ToggleRowProps {
  id: string;
  label: string;
  help?: string;
  checked: boolean;
  disabled?: boolean;
  feedback?: Feedback | null;
  onChange: (checked: boolean) => void;
}

/** A switch stays on the same line as its label at every width. */
export function SettingsToggleRow({ id, label, help, checked, disabled, feedback, onChange }: ToggleRowProps) {
  return (
    <div>
      <div className={styles.toggleRow}>
        <div className="min-w-0">
          <label htmlFor={id} className={`${styles.rowLabel} cursor-pointer`}>{label}</label>
          {help && <p className={styles.rowHelp}>{help}</p>}
        </div>
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="toggle toggle-primary flex-none"
        />
      </div>
      {feedback && <div className="pb-4 -mt-2"><InlineFeedback feedback={feedback} /></div>}
    </div>
  );
}

/** Result of the last save, shown right under the control it belongs to. */
export function InlineFeedback({ feedback }: { feedback?: Feedback | null }) {
  if (!feedback) return null;
  return (
    <p
      role={feedback.ok ? 'status' : 'alert'}
      className={`${styles.feedback} ${feedback.ok ? styles.feedbackOk : styles.feedbackErr}`}
    >
      {feedback.ok
        ? <Check size={15} className="mt-px flex-none" />
        : <AlertCircle size={15} className="mt-px flex-none" />}
      <span>{feedback.text}</span>
    </p>
  );
}
