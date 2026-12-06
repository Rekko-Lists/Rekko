import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { announcedRekkap, getSeasonRekkap, rekkapPath, seasonLabel, type Period } from '@/lib/rekkapService';
import { useAuthStore } from '@/store/useAuthStore';

const styles = {
  wrap: 'fixed inset-x-3 bottom-[88px] z-40 font-gabarito sm:inset-x-auto sm:right-5 sm:w-[340px] lg:bottom-5',
  card: 'rk-card relative border-l-4 border-l-primary p-4 pr-10 shadow-card',
  title: 'text-[16px] font-medium leading-tight text-text-main',
  text: 'mt-1 text-[13px] leading-snug text-text-secondary',
  actions: 'mt-3 flex gap-2',
  close: 'absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-text-secondary hover:text-text-main',
};

/** Fecha simulada para probar el aviso en local: localStorage 'rekkap-now'. */
function today(): Date {
  if (import.meta.env.DEV) {
    const fake = localStorage.getItem('rekkap-now');
    if (fake && !Number.isNaN(Date.parse(fake))) return new Date(fake);
  }
  return new Date();
}

/**
 * Aviso al entrar cuando el rekkap de la temporada (o el recap del ano) ya
 * esta listo. Sale una vez por periodo: al abrirlo o cerrarlo no vuelve.
 */
export default function RekkapNotice() {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const [ready, setReady] = useState<{ year: number; period: Period } | null>(null);
  const username = user?.username;

  useEffect(() => {
    setReady(null);
    if (!username) return;
    const target = announcedRekkap(today());
    if (!target) return;
    const key = `rekkap-notice:${username}:${target.year}:${target.period}`;
    if (localStorage.getItem(key)) return;
    const controller = new AbortController();
    // Solo se anuncia si hay algo que ensenar.
    getSeasonRekkap(username, target.year, target.period, controller.signal)
      .then((res) => {
        if (!res.rekkap.empty) setReady(target);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [username]);

  if (!ready || !username) return null;
  // En la propia pagina del rekkap sobra.
  if (location.pathname.startsWith('/rekkap')) return null;

  const dismiss = () => {
    localStorage.setItem(`rekkap-notice:${username}:${ready.year}:${ready.period}`, '1');
    setReady(null);
  };
  const isYear = ready.period === 'year';

  return (
    <div className={styles.wrap} role="status">
      <div className={styles.card}>
        <button type="button" className={styles.close} onClick={dismiss} aria-label="Dismiss">
          <X size={16} />
        </button>
        <p className={styles.title}>
          {isYear ? `Your Rekko Recap ${ready.year} is ready` : `Your ${seasonLabel(ready.year, ready.period)} rekkap is ready`}
        </p>
        <p className={styles.text}>
          {isYear
            ? 'Your whole year in anime, slide by slide, ready to share.'
            : 'What you watched, loved and dropped this season, ready to share.'}
        </p>
        <div className={styles.actions}>
          <Link to={rekkapPath(username, ready.year, ready.period)} className="rk-btn rk-btn-primary !h-9 !text-[14px]" onClick={dismiss}>
            See it
          </Link>
          <button type="button" className="rk-btn rk-btn-ghost !h-9 !text-[14px]" onClick={dismiss}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
