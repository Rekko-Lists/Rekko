import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, LayoutGrid, Link2, Share2, Smartphone } from 'lucide-react';
import Seo from '@/components/seo/Seo';
import Spinner from '@/components/ui/common/Spinner';
import ScaledSlide from '@/components/rekkap/ScaledSlide';
import { buildSlides, SLIDE_H, SLIDE_W, type SlideContext } from '@/components/rekkap/slides';
import { extractApiError } from '@/lib/apiErrors';
import {
  currentSeason,
  getSeasonRekkap,
  capitalize,
  isSeason,
  previousSeason,
  rekkapPath,
  SEASONS,
  seasonLabel,
  type Period,
  type SeasonRekkapResponse,
} from '@/lib/rekkapService';
import { useAuthStore } from '@/store/useAuthStore';

const styles = {
  page: 'mx-auto w-full max-w-[1080px] px-4 pb-16 pt-6 font-gabarito md:px-6',
  head: 'mb-5 flex flex-wrap items-end justify-between gap-3',
  title: 'rk-heading !text-[26px]',
  sub: 'mt-3 text-[14px] text-text-secondary',
  modes: 'flex gap-1.5',
  stage: 'mx-auto w-full max-w-[380px] md:max-w-[min(380px,calc((100vh-330px)*0.5625))] md:min-w-[250px]',
  bars: 'mb-2 flex gap-1',
  bar: 'h-[3px] flex-1 rounded-full',
  viewer: 'relative select-none',
  tap: 'absolute inset-y-0 z-10 w-1/2 cursor-pointer',
  nav: 'mt-3 flex items-center justify-between gap-2',
  navBtn: 'rk-btn rk-btn-ghost !h-10 !w-10 !px-0',
  counter: 'text-[13px] text-text-secondary',
  actions: 'mt-4 flex flex-wrap justify-center gap-2',
  note: 'mt-2 min-h-[18px] text-center text-[13px] text-text-secondary',
  grid: 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4',
  tile: 'block w-full text-left',
  tileLabel: 'mt-1.5 text-[13px] text-text-secondary',
  empty: 'rk-card mx-auto max-w-[520px] p-8 text-center',
  emptyTitle: 'text-[20px] font-medium text-text-main',
  emptyText: 'mx-auto mt-2 max-w-[42ch] text-[14px] leading-snug text-text-secondary',
  offscreen: 'pointer-events-none fixed left-[-10000px] top-0',
};

/** /rekkap sin parametros: el de la temporada en curso de quien esta dentro. */
export function RekkapRedirect() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  const { year, season } = currentSeason();
  return <Navigate to={`/rekkap/${user.username}/${year}/${season}`} replace />;
}

export default function Rekkap() {
  const params = useParams<{ username: string; year: string; season?: string }>();
  const me = useAuthStore((s) => s.user);
  const year = Number(params.year);
  // Sin temporada en la URL es el recap del ano.
  const season: Period | null = params.season === undefined ? 'year' : isSeason(params.season) ? params.season : null;
  const isYear = season === 'year';
  const word = isYear ? 'year' : 'season';
  const username = params.username ?? '';

  const [data, setData] = useState<SeasonRekkapResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<'story' | 'all'>('story');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!season || !Number.isInteger(year)) {
      setError('That season does not exist.');
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    setIndex(0);
    getSeasonRekkap(username, year, season, controller.signal)
      .then(setData)
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(extractApiError(err, 'Could not load this rekkap.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [username, year, season]);

  const slides = useMemo(() => (data ? buildSlides(data.rekkap) : []), [data]);
  // Solo en local: ?theme=winter ensena los datos con el motivo de otra estacion.
  const themeParam = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('theme') : null;
  const ctx: SlideContext | null = data
    ? {
        username: data.user.username,
        rekkap: themeParam && isSeason(themeParam) ? { ...data.rekkap, season: themeParam } : data.rekkap,
      }
    : null;
  const isMine = !!me && !!data && me.username === data.user.username;
  const last = slides.length - 1;

  const go = useCallback(
    (delta: number) => setIndex((i) => Math.min(Math.max(i + delta, 0), Math.max(last, 0))),
    [last],
  );

  useEffect(() => {
    if (mode !== 'story') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, mode]);

  /** PNG de 1080x1920 de la diapositiva actual, sacado de una copia sin escalar. */
  async function renderImage(): Promise<Blob | null> {
    if (!exportRef.current) return null;
    const { toBlob } = await import('html-to-image');
    return toBlob(exportRef.current, {
      width: SLIDE_W,
      height: SLIDE_H,
      pixelRatio: 3,
      cacheBust: true,
    });
  }

  const fileName = data
    ? `rekkap-${data.rekkap.season}-${data.rekkap.year}-${slides[index]?.id ?? 'slide'}.png`
    : 'rekkap.png';

  async function save() {
    setBusy(true);
    setNote('');
    try {
      const blob = await renderImage();
      if (!blob) throw new Error('empty');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      setNote('Image saved.');
    } catch {
      setNote('Could not create the image. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    setBusy(true);
    setNote('');
    try {
      const blob = await renderImage();
      if (!blob) throw new Error('empty');
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My Rekkap' });
      } else {
        // Sin hoja de compartir (escritorio): se descarga la imagen.
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        setNote('Saved the image so you can post it anywhere.');
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') setNote('Could not share the image. Try saving it.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNote('Link copied.');
    } catch {
      setNote('Could not copy the link.');
    }
  }

  const label = season && Number.isInteger(year) ? seasonLabel(year, season) : 'Rekkap';
  const heading = isYear ? `Rekko Recap ${Number.isInteger(year) ? year : ''}` : `${label} Rekkap`;
  const prev = season && season !== 'year' ? previousSeason(year, season) : null;

  return (
    <div className={styles.page}>
      <Seo
        title={data ? `${data.user.username}'s ${heading}` : 'Rekkap'}
        description={`A ${word} of anime in a few slides: what ${username} watched, loved and dropped.`}
      />

      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>{heading}</h1>
          <p className={styles.sub}>
            {isMine ? `Your ${word} in anime.` : `The ${word} of @${data?.user.username ?? username}.`}{' '}
            {prev && (
              <>
                <Link to={rekkapPath(username, prev.year, prev.season)} className="rk-link">
                  See {seasonLabel(prev.year, prev.season)}
                </Link>
                {' · '}
                <Link to={rekkapPath(username, year, 'year')} className="rk-link">
                  {year} recap
                </Link>
              </>
            )}
            {isYear &&
              SEASONS.map((s, i) => (
                <span key={s}>
                  {i > 0 && ' · '}
                  <Link to={rekkapPath(username, year, s)} className="rk-link">
                    {capitalize(s)}
                  </Link>
                </span>
              ))}
          </p>
        </div>
        {data && !data.rekkap.empty && (
          <div className={styles.modes} role="tablist" aria-label="View">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'story'}
              className={`rk-chip ${mode === 'story' ? 'rk-chip-on' : ''}`}
              onClick={() => setMode('story')}
            >
              <Smartphone size={14} /> Stories
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'all'}
              className={`rk-chip ${mode === 'all' ? 'rk-chip-on' : ''}`}
              onClick={() => setMode('all')}
            >
              <LayoutGrid size={14} /> All slides
            </button>
          </div>
        )}
      </div>

      {loading && <div className="flex justify-center py-24"><Spinner /></div>}

      {!loading && error && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No rekkap here</p>
          <p className={styles.emptyText}>{error}</p>
        </div>
      )}

      {!loading && data?.rekkap.empty && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>Nothing to rekkap yet</p>
          <p className={styles.emptyText}>
            {isMine
              ? `Your list has no anime from this ${word}. Add what you are watching, or import your list, and it will show up here.`
              : `@${data.user.username} has no anime from this ${word} on their list.`}
          </p>
          {isMine && (
            <div className="mt-5 flex justify-center gap-2">
              <Link to="/explore" className="rk-btn rk-btn-primary">See this season</Link>
              <Link to="/welcome" className="rk-btn rk-btn-ghost">Import my list</Link>
            </div>
          )}
        </div>
      )}

      {!loading && data && ctx && !data.rekkap.empty && mode === 'story' && (
        <div className={styles.stage}>
          <div className={styles.bars} aria-hidden="true">
            {slides.map((slide, i) => (
              <span key={slide.id} className={`${styles.bar} ${i <= index ? 'bg-primary' : 'bg-border'}`} />
            ))}
          </div>
          <div className={styles.viewer}>
            <ScaledSlide className="border border-border">{slides[index].render(ctx)}</ScaledSlide>
            <button type="button" className={`${styles.tap} left-0`} onClick={() => go(-1)} aria-label="Previous slide" />
            <button type="button" className={`${styles.tap} right-0`} onClick={() => go(1)} aria-label="Next slide" />
          </div>
          <div className={styles.nav}>
            <button type="button" className={styles.navBtn} onClick={() => go(-1)} disabled={index === 0} aria-label="Previous slide">
              <ChevronLeft size={18} />
            </button>
            <span className={styles.counter}>
              {slides[index].label} · {index + 1} of {slides.length}
            </span>
            <button type="button" className={styles.navBtn} onClick={() => go(1)} disabled={index === last} aria-label="Next slide">
              <ChevronRight size={18} />
            </button>
          </div>
          <div className={styles.actions}>
            <button type="button" className="rk-btn rk-btn-primary gap-2" onClick={share} disabled={busy}>
              <Share2 size={15} /> {busy ? 'Preparing…' : 'Share this slide'}
            </button>
            <button type="button" className="rk-btn rk-btn-ghost gap-2" onClick={save} disabled={busy}>
              <Download size={15} /> Save image
            </button>
            <button type="button" className="rk-btn rk-btn-ghost gap-2" onClick={copyLink}>
              <Link2 size={15} /> Copy link
            </button>
          </div>
          <p className={styles.note} role="status">{note}</p>
        </div>
      )}

      {!loading && data && ctx && !data.rekkap.empty && mode === 'all' && (
        <div className={styles.grid}>
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              className={styles.tile}
              onClick={() => {
                setIndex(i);
                setMode('story');
                window.scrollTo({ top: 0 });
              }}
              aria-label={`Open slide: ${slide.label}`}
            >
              <ScaledSlide className="border border-border">{slide.render(ctx)}</ScaledSlide>
              <p className={styles.tileLabel}>{slide.label}</p>
            </button>
          ))}
        </div>
      )}

      {/* Copia sin escalar de la diapositiva actual: de aqui sale la imagen. */}
      {data && ctx && !data.rekkap.empty && slides[index] && (
        <div className={styles.offscreen} aria-hidden="true">
          <div ref={exportRef} style={{ width: SLIDE_W, height: SLIDE_H }}>
            {slides[index].render(ctx)}
          </div>
        </div>
      )}
    </div>
  );
}
