import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  RELEASES,
  formatReleaseDate,
  getUnseenReleases,
  isWhatsNewForced,
  markWhatsNewSeen,
  onWhatsNewOpen,
  type WhatsNewRelease,
} from '@/lib/whatsNew';

const styles = {
  overlay:  'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4',
  dialog:   'rk-card flex max-h-[90vh] w-full max-w-[520px] flex-col font-gabarito focus:outline-none',
  header:   'flex items-start justify-between gap-3 px-5 pt-5',
  closeBtn: 'rk-btn-ghost -mr-2 -mt-2 h-10 w-10 flex-none px-0',
  body:     'flex-1 overflow-y-auto px-5 pb-1 pt-4',
  release:  'pb-4',
  date:     'text-[13px] text-text-muted',
  relTitle: 'mt-0.5 text-[15px] font-medium text-text-main',
  list:     'mt-3 flex flex-col',
  item:     'border-t border-border-light py-3 first:border-t-0 first:pt-0',
  itemHead: 'flex items-baseline justify-between gap-3',
  itemName: 'text-sm font-medium text-text-main',
  itemDesc: 'mt-1 text-[13px] leading-snug text-text-secondary',
  itemLink: 'rk-link inline-flex flex-none items-center gap-1 whitespace-nowrap',
  footer:   'flex justify-end border-t border-border-light px-5 py-3.5',
};

/**
 * Shown once to a logged-in user who comes back after a release they have not
 * seen, and on demand from the account menu. Mounted once in MainLayout; renders nothing the rest of the time.
 */
export default function WhatsNewModal() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const location = useLocation();
  const headingId = useId();

  const [releases, setReleases] = useState<WhatsNewRelease[]>([]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  // One check per user per page load, whatever re-renders the layout.
  const checkedFor = useRef<number | null>(null);

  const userId = user?.userId;
  const username = user?.username;
  const createdAt = user?.createdAt;
  const forced = isWhatsNewForced(location.search);

  useEffect(() => {
    // No username means /auth/me failed and the profile is incomplete: wait
    // for a proper session rather than recording anything against it.
    if (userId == null || !username) return;
    if (forced) {
      setReleases(RELEASES.slice(0, 1));
      return;
    }
    if (checkedFor.current === userId) return;
    checkedFor.current = userId;
    setReleases(getUnseenReleases(userId, createdAt));
  }, [userId, username, createdAt, forced]);

  // Asked for from the account menu: the whole history, newest first.
  useEffect(() => onWhatsNewOpen(() => setReleases(RELEASES)), []);

  const open = releases.length > 0 && userId != null;

  function close() {
    if (userId != null) markWhatsNewSeen(userId);
    setReleases([]);
    if (forced) {
      // Drop the testing param so the modal does not reopen straight away.
      const params = new URLSearchParams(location.search);
      params.delete('whatsnew');
      const search = params.toString();
      navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
    }
  }
  const closeRef = useRef(close);
  closeRef.current = close;

  function openLink(link: string) {
    if (userId != null) markWhatsNewSeen(userId);
    setReleases([]);
    navigate(link);
  }

  // Same keyboard handling as CreatePostModal: Escape closes, Tab stays inside.
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    confirmRef.current?.focus();

    function focusableElements() {
      return Array.from(dialog?.querySelectorAll<HTMLElement>(
        'a[href], button, [tabindex]:not([tabindex="-1"])'
      ) ?? []).filter((element) =>
        !element.hasAttribute('disabled') && element.tabIndex >= 0 && element.getClientRects().length > 0
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const elements = focusableElements();
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (!first || !last) {
          event.preventDefault();
          dialog?.focus();
        } else if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    function handleFocus(event: FocusEvent) {
      if (dialog && !dialog.contains(event.target as Node)) {
        (focusableElements()[0] ?? dialog).focus();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocus);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={styles.overlay}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        className={styles.dialog}
      >
        <div className={styles.header}>
          <h2 id={headingId} className="rk-heading">What's new</h2>
          <button type="button" className={styles.closeBtn} onClick={close} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div className={styles.body}>
          {releases.map((release) => (
            <section key={release.id} className={styles.release}>
              <p className={styles.date}>
                <time dateTime={release.date}>{formatReleaseDate(release.date)}</time>
              </p>
              <h3 className={styles.relTitle}>{release.title}</h3>
              <ul className={styles.list}>
                {release.items.map((item) => (
                  <li key={item.title} className={styles.item}>
                    <div className={styles.itemHead}>
                      <span className={styles.itemName}>{item.title}</span>
                      {item.link && (
                        <button
                          type="button"
                          className={styles.itemLink}
                          onClick={() => openLink(item.link as string)}
                          aria-label={`Take a look: ${item.title}`}
                        >
                          Take a look <ArrowRight size={15} />
                        </button>
                      )}
                    </div>
                    <p className={styles.itemDesc}>{item.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className={styles.footer}>
          <button ref={confirmRef} type="button" className="rk-btn-primary" onClick={close}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
