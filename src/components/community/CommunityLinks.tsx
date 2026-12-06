import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { ArrowUpRight, Globe, ShieldAlert } from 'lucide-react';
import type { CommunityLink } from '@/lib/communityService';

const styles = {
  chips: 'mt-3 flex flex-wrap gap-1.5',
  chip: 'rk-chip max-w-full no-underline',
  stack: 'mx-auto flex w-full max-w-[520px] flex-col gap-2.5',
  button:
    'rk-card group flex items-center gap-3 border-l-[4px] px-4 py-3.5 no-underline transition-colors hover:border-text-secondary',
  label: 'truncate text-[16px] font-medium leading-tight text-text-main',
  host: 'mt-0.5 truncate text-[13px] text-text-secondary',
  arrow: 'flex-shrink-0 text-text-muted transition-colors group-hover:text-text-main',
  insecure: 'flex-shrink-0 text-status-red',
  overlay: 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4',
  dialog: 'rk-card w-full max-w-[440px] p-5 font-gabarito focus:outline-none',
  warnTitle: 'flex items-center gap-2 text-[17px] font-medium text-text-main',
  warnText: 'mt-3 text-[14px] leading-snug text-text-secondary',
  warnUrl: 'mt-3 break-all rounded-[6px] border border-border-light bg-app-bg px-3 py-2 text-[13px] text-text-main',
  confirm: 'mt-4 flex cursor-pointer items-start gap-2 text-[14px] leading-snug text-text-main',
  warnActions: 'mt-5 flex justify-end gap-2',
};

/** Dominio sin "www.", para que se vea a donde lleva el enlace. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

// Enlaces escritos por usuarios: pestana nueva, sin referrer ni credito SEO.
const external = { target: '_blank', rel: 'noopener noreferrer nofollow ugc' } as const;

const isInsecure = (url: string) => /^http:\/\//i.test(url);

/** Aviso antes de salir a una web sin HTTPS: hay que marcar la casilla para seguir. */
function InsecureLinkDialog({ url, onClose }: { url: string; onClose: () => void }) {
  const [accepted, setAccepted] = useState(false);
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function open() {
    window.open(url, '_blank', 'noopener,noreferrer');
    onClose();
  }

  return (
    <div className={styles.overlay} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={titleId} className={styles.dialog}>
        <h2 id={titleId} className={styles.warnTitle}>
          <ShieldAlert size={20} className={styles.insecure} />
          This link is not secure
        </h2>
        <p className={styles.warnText}>
          It uses plain HTTP, so the connection is not encrypted: anything you type there, like a password, could be
          read or changed by someone else. Rekko has not checked this site.
        </p>
        <p className={styles.warnUrl}>{url}</p>
        <label className={styles.confirm}>
          <input type="checkbox" className="mt-0.5" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          I understand the risk and want to open it anyway.
        </label>
        <div className={styles.warnActions}>
          <button ref={cancelRef} type="button" className="rk-btn" onClick={onClose}>Go back</button>
          <button type="button" className="rk-btn-primary" disabled={!accepted} onClick={open}>Open link</button>
        </div>
      </div>
    </div>
  );
}

/** Los enlaces http:// no se abren directamente: pasan por el aviso. */
function useInsecureGuard() {
  const [pending, setPending] = useState<string | null>(null);
  const guard = (url: string) => (event: MouseEvent) => {
    if (!isInsecure(url)) return;
    event.preventDefault();
    setPending(url);
  };
  const dialog = pending ? <InsecureLinkDialog url={pending} onClose={() => setPending(null)} /> : null;
  return { guard, dialog };
}

/** Enlaces fijados, en la cabecera de la comunidad. */
export function PinnedLinks({ links }: { links: CommunityLink[] }) {
  const pinned = links.filter((link) => link.pinned);
  const { guard, dialog } = useInsecureGuard();
  if (pinned.length === 0) return null;
  return (
    <div className={styles.chips}>
      {pinned.map((link) => (
        <a
          key={link.linkId}
          href={link.url}
          className={styles.chip}
          title={linkHost(link.url)}
          onClick={guard(link.url)}
          onAuxClick={guard(link.url)}
          {...external}
        >
          {isInsecure(link.url) ? (
            <ShieldAlert size={14} className={styles.insecure} aria-label="Not secure" />
          ) : (
            <Globe size={14} className="flex-shrink-0" />
          )}
          <span className="truncate">{link.label}</span>
        </a>
      ))}
      {dialog}
    </div>
  );
}

/** Todos los enlaces, apilados como botones grandes. */
export function LinkStack({ links, accentColor }: { links: CommunityLink[]; accentColor: string | null }) {
  const { guard, dialog } = useInsecureGuard();
  return (
    <div className={styles.stack}>
      {links.map((link) => (
        <a
          key={link.linkId}
          href={link.url}
          className={styles.button}
          style={{ borderLeftColor: accentColor ?? '#FF9E00' }}
          onClick={guard(link.url)}
          onAuxClick={guard(link.url)}
          {...external}
        >
          <div className="min-w-0 flex-1">
            <p className={styles.label}>{link.label}</p>
            <p className={styles.host}>
              {linkHost(link.url)}
              {isInsecure(link.url) && <span className="text-status-red"> · not secure</span>}
            </p>
          </div>
          <ArrowUpRight size={18} className={styles.arrow} />
        </a>
      ))}
      {dialog}
    </div>
  );
}
