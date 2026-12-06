import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { acknowledgeWarning, getMyWarnings, reasonLabel, type PendingWarning } from '@/lib/moderationService';
import { useAuthStore } from '@/store/useAuthStore';

const styles = {
  overlay: 'fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4',
  panel: 'w-full max-w-[440px] rounded-t-[10px] border border-border bg-surface p-5 font-gabarito sm:rounded-card',
  eyebrow: 'text-[12px] font-semibold text-primary-dark',
  title: 'mt-1 text-[19px] font-semibold leading-snug text-text-main',
  text: 'mt-3 text-[14px] leading-relaxed text-text-main',
  note: 'mt-3 border-l-2 border-border pl-3 text-[14px] leading-relaxed text-text-secondary',
  post: 'mt-3 text-[13px] text-text-secondary',
  footer: 'mt-5 flex items-center justify-between gap-3',
};

/**
 * A warning from the team is a private notice: it shows once, on the next
 * visit, and stays until the member says they have read it.
 */
export default function WarningNotice() {
  const userId = useAuthStore((s) => s.user?.userId);
  const [warnings, setWarnings] = useState<PendingWarning[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) {
      setWarnings([]);
      return;
    }
    let alive = true;
    getMyWarnings()
      .then((list) => alive && setWarnings(list))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);

  const warning = warnings[0];
  if (!warning) return null;

  async function confirm() {
    setBusy(true);
    try {
      await acknowledgeWarning(warning.sanctionId);
      setWarnings((list) => list.slice(1));
    } catch {
      // Keep it on screen: it must not vanish without being recorded.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.overlay} role="presentation">
      <div className={styles.panel} role="alertdialog" aria-modal="true" aria-labelledby="warning-title">
        <p className={styles.eyebrow}>Warning from the Rekko team</p>
        <h2 id="warning-title" className={styles.title}>
          {reasonLabel(warning.reason)}
        </h2>
        <p className={styles.text}>
          Something you posted broke the site rules. Nothing else happens this time, but repeated warnings lead to a
          suspension.
        </p>
        {warning.note && <p className={styles.note}>{warning.note}</p>}
        {warning.post && (
          <p className={styles.post}>
            About your post{' '}
            <Link to={`/post/${warning.post.postId}`} className="rk-link" onClick={() => void confirm()}>
              {warning.post.title}
            </Link>
          </p>
        )}
        <div className={styles.footer}>
          <Link to="/rules" className="rk-link text-[13px]" target="_blank">
            Read the rules
          </Link>
          <button type="button" className="rk-btn rk-btn-primary" disabled={busy} onClick={() => void confirm()}>
            I understand
          </button>
        </div>
      </div>
    </div>
  );
}
