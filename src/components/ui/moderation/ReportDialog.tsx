import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { REPORT_REASONS, reportCommunity, reportPost, type ReportReason } from '@/lib/moderationService';
import { extractApiError } from '@/lib/apiErrors';

interface Props {
  /** Se reporta un post o, con `communitySlug`, una comunidad entera. */
  postId?: number;
  communitySlug?: string;
  onClose: () => void;
}

const styles = {
  overlay: 'fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4',
  panel: 'w-full max-w-[420px] rounded-t-[10px] border border-border bg-surface p-5 font-gabarito sm:rounded-card',
  top: 'mb-1 flex items-start justify-between gap-3',
  title: 'text-[19px] font-semibold text-text-main',
  close: 'grid h-8 w-8 flex-shrink-0 place-items-center rounded-btn text-text-secondary hover:bg-border-light/60',
  hint: 'mb-4 text-[13px] leading-snug text-text-secondary',
  list: 'mb-4 flex flex-col',
  option: 'flex cursor-pointer items-center gap-3 border-b border-border-light py-2.5 text-[14px] text-text-main last:border-b-0',
  radio: 'h-4 w-4 accent-[#FF9E00]',
  note: 'rk-input mb-1 h-[72px] w-full resize-none py-2 text-[14px]',
  count: 'mb-4 text-right text-[11px] text-text-muted',
  error: 'mb-3 text-[13px] text-status-red',
  done: 'py-4 text-[14px] leading-snug text-text-main',
  footer: 'flex justify-end gap-2',
};

export default function ReportDialog({ postId, communitySlug, onClose }: Props) {
  const what = communitySlug ? 'community' : 'post';
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit() {
    if (!reason || sending) return;
    setSending(true);
    setError('');
    try {
      if (communitySlug) await reportCommunity(communitySlug, reason, note);
      else if (postId != null) await reportPost(postId, reason, note);
      setSent(true);
    } catch (err) {
      setError(extractApiError(err, 'Could not send the report. Try again.'));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label={`Report ${what}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.top}>
          <h2 className={styles.title}>{sent ? 'Report sent' : `Report this ${what}`}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        {sent ? (
          <>
            <p className={styles.done}>
              Thanks. The moderators will take a look. You will not see a reply here, but the {what} is in their queue.
            </p>
            <div className={styles.footer}>
              <button type="button" className="rk-btn rk-btn-primary" onClick={onClose}>Done</button>
            </div>
          </>
        ) : (
          <>
            <p className={styles.hint}>What is wrong with it? {communitySlug ? 'Its owner' : 'The author'} will not know who reported.</p>
            <div className={styles.list} role="radiogroup" aria-label="Reason">
              {REPORT_REASONS.map((item) => (
                <label key={item.value} className={styles.option}>
                  <input
                    type="radio"
                    name="report-reason"
                    className={styles.radio}
                    checked={reason === item.value}
                    onChange={() => setReason(item.value)}
                  />
                  {item.label}
                </label>
              ))}
            </div>
            <textarea
              className={styles.note}
              placeholder="Anything the moderators should know? (optional)"
              maxLength={280}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <p className={styles.count}>{note.length}/280</p>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.footer}>
              <button type="button" className="rk-btn rk-btn-ghost" onClick={onClose}>Cancel</button>
              <button type="button" className="rk-btn rk-btn-primary" disabled={!reason || sending} onClick={submit}>
                {sending ? 'Sending…' : 'Send report'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
