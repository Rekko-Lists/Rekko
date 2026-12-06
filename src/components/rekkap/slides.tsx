import type { ReactNode } from 'react';
import { capitalize, seasonLabel, type Period, type RekkapAnime, type SeasonRekkap } from '@/lib/rekkapService';

/**
 * Las diapositivas se dibujan siempre a 360x640 con colores fijos (no los
 * del tema): asi se ven igual en claro y oscuro, y la imagen exportada es
 * exactamente lo que hay en pantalla, a 1080x1920.
 */
export const SLIDE_W = 360;
export const SLIDE_H = 640;

const INK = '#212834';
const ORANGE = '#FF9E00';
const CREAM = '#FFF6E5';
const NIGHT = '#14171D';

type Tone = 'orange' | 'cream' | 'ink' | 'night';

const TONES: Record<Tone, { bg: string; fg: string; soft: string; rule: string }> = {
  orange: { bg: ORANGE, fg: INK, soft: 'rgba(33,40,52,0.72)', rule: 'rgba(33,40,52,0.25)' },
  cream: { bg: CREAM, fg: INK, soft: 'rgba(33,40,52,0.62)', rule: 'rgba(33,40,52,0.16)' },
  ink: { bg: INK, fg: '#FFFFFF', soft: 'rgba(255,255,255,0.66)', rule: 'rgba(255,255,255,0.18)' },
  night: { bg: NIGHT, fg: '#E9E6DF', soft: 'rgba(233,230,223,0.55)', rule: 'rgba(233,230,223,0.16)' },
};

export interface SlideContext {
  username: string;
  rekkap: SeasonRekkap;
}

/** "season" o "year", para los textos. */
function span(ctx: SlideContext): 'season' | 'year' {
  return ctx.rekkap.season === 'year' ? 'year' : 'season';
}

function brand(ctx: SlideContext): string {
  return ctx.rekkap.season === 'year' ? 'Rekko Recap' : 'Rekkap';
}

/* ── Motivo de estacion ───────────────────────────────────────────────────
 * Un detalle discreto por temporada, del color del texto y casi
 * transparente: copos en invierno, petalos en primavera, un sol asomando
 * en verano y hojas en otono. El recap anual no lleva ninguno.
 */
type Mark = [x: number, y: number, scale: number, rotation: number];

const MARKS: Mark[] = [
  [316, 60, 1.5, 12],
  [276, 108, 0.8, -28],
  [334, 148, 1, 40],
  [246, 46, 0.6, 70],
  [340, 262, 0.7, -15],
  [300, 206, 0.5, 100],
];

function markShape(period: Period) {
  if (period === 'winter') {
    return (
      <g strokeWidth={1.7} strokeLinecap="round" fill="none" stroke="currentColor">
        <path d="M0,-9 V9 M-7.8,-4.5 L7.8,4.5 M-7.8,4.5 L7.8,-4.5" />
        <path d="M-2.4,-6.6 L0,-4.6 L2.4,-6.6 M-2.4,6.6 L0,4.6 L2.4,6.6" />
      </g>
    );
  }
  if (period === 'spring') {
    return <path d="M0,-8 C7,-8 8,5 0,9 C-8,5 -7,-8 0,-8 Z" fill="currentColor" />;
  }
  return (
    <g>
      <path d="M0,-12 C9,-6 8,6 0,11 C-8,6 -9,-6 0,-12 Z" fill="currentColor" />
      <path d="M0,10 V17" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

function SeasonMotif({ period, color, opacity = 0.15 }: { period: Period; color: string; opacity?: number }) {
  if (period === 'year') return null;
  return (
    <svg
      width={SLIDE_W}
      height={SLIDE_H}
      viewBox={`0 0 ${SLIDE_W} ${SLIDE_H}`}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, color, opacity, pointerEvents: 'none' }}
    >
      {period === 'summer' ? (
        <g fill="none" stroke="currentColor" strokeWidth={1.6}>
          <circle cx={SLIDE_W} cy={0} r={44} fill="currentColor" stroke="none" />
          <circle cx={SLIDE_W} cy={0} r={66} />
          <circle cx={SLIDE_W} cy={0} r={90} />
          <circle cx={SLIDE_W} cy={0} r={116} strokeDasharray="2 9" strokeLinecap="round" />
        </g>
      ) : (
        MARKS.map(([x, y, scale, rotation]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${rotation}) scale(${scale})`}>
            {markShape(period)}
          </g>
        ))
      )}
    </svg>
  );
}

interface FrameProps {
  tone: Tone;
  ctx: SlideContext;
  kicker: string;
  children: ReactNode;
}

function Frame({ tone, ctx, kicker, children }: FrameProps) {
  const t = TONES[tone];
  return (
    <div
      className="relative flex flex-col overflow-hidden font-gabarito"
      style={{ width: SLIDE_W, height: SLIDE_H, background: t.bg, color: t.fg, padding: '44px 26px 22px' }}
    >
      <SeasonMotif period={ctx.rekkap.season} color={t.fg} />
      <p className="relative" style={{ fontSize: 14, lineHeight: 1.2, color: t.soft }}>{kicker}</p>
      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
      <div
        className="relative flex items-center justify-between"
        style={{ borderTop: `1px solid ${t.rule}`, paddingTop: 10, fontSize: 12, color: t.soft }}
      >
        <span>
          {brand(ctx)} · {seasonLabel(ctx.rekkap.year, ctx.rekkap.season)}
        </span>
        <span>@{ctx.username}</span>
      </div>
    </div>
  );
}

function Cover({ anime, width, grey = false }: { anime: RekkapAnime; width: number; grey?: boolean }) {
  return (
    <div
      style={{
        width,
        height: Math.round(width * 1.42),
        borderRadius: 5,
        overflow: 'hidden',
        background: 'rgba(127,127,127,0.25)',
        flexShrink: 0,
      }}
    >
      {anime.img && (
        <img
          src={anime.img}
          alt=""
          crossOrigin="anonymous"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: grey ? 'grayscale(1) contrast(0.9) brightness(0.8)' : undefined,
          }}
        />
      )}
    </div>
  );
}

const clamp2 = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical' as const,
  overflow: 'hidden',
};

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}


/* ── Diapositivas ─────────────────────────────────────────────────────── */

function CoverSlide({ ctx }: { ctx: SlideContext }) {
  const { rekkap } = ctx;
  return (
    <div
      className="relative flex flex-col overflow-hidden font-gabarito"
      style={{ width: SLIDE_W, height: SLIDE_H, background: ORANGE, color: INK, padding: '44px 26px 0' }}
    >
      <SeasonMotif period={rekkap.season} color={INK} />
      <img src="/RekkoText.png" alt="Rekko" style={{ position: 'relative', height: 54, width: 'auto', alignSelf: 'flex-start', marginLeft: -6 }} />
      <div style={{ position: 'relative', marginTop: 70 }}>
        <p style={{ fontSize: 22, lineHeight: 1.1 }}>{seasonLabel(rekkap.year, rekkap.season)}</p>
        <h2 style={{ fontSize: 76, lineHeight: 0.92, fontWeight: 600, letterSpacing: '-0.02em', marginTop: 10 }}>
          {rekkap.season === 'year' ? 'Rekko' : 'Your'}
          <br />
          {rekkap.season === 'year' ? 'Recap' : 'Rekkap'}
        </h2>
        <p style={{ fontSize: 17, marginTop: 20, color: 'rgba(33,40,52,0.78)' }}>
          The {span(ctx)} of @{ctx.username}, in {rekkap.totals.animes} anime.
        </p>
      </div>
      <img
        src="/bg-clouds-banner.png"
        alt=""
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: 190, objectFit: 'cover', objectPosition: 'top' }}
      />
    </div>
  );
}

function NumbersSlide({ ctx }: { ctx: SlideContext }) {
  const t = ctx.rekkap.totals;
  const hours = Math.round(t.minutes / 60);
  const busiest = ctx.rekkap.social?.busiestSeason;
  const rows = [
    { value: t.episodes, label: t.episodes === 1 ? 'episode' : 'episodes' },
    { value: hours, label: hours === 1 ? 'hour, more or less' : 'hours, more or less' },
    { value: t.completed, label: 'finished' },
  ];
  return (
    <Frame tone="cream" ctx={ctx} kicker={`This ${span(ctx)} you followed`}>
      <p style={{ fontSize: 132, lineHeight: 0.9, fontWeight: 600, letterSpacing: '-0.03em', marginTop: 14 }}>
        {t.animes}
      </p>
      <p style={{ fontSize: 26, lineHeight: 1.1, marginTop: 4 }}>anime</p>
      <div style={{ marginTop: 38 }}>
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between"
            style={{ borderTop: `1px solid ${TONES.cream.rule}`, padding: '13px 0' }}
          >
            <span style={{ fontSize: 34, fontWeight: 600, lineHeight: 1 }}>{row.value}</span>
            <span style={{ fontSize: 16, color: TONES.cream.soft }}>{row.label}</span>
          </div>
        ))}
      </div>
      {t.premieres > 0 && (
        <p style={{ fontSize: 15, lineHeight: 1.35, marginTop: 'auto', marginBottom: 16, color: TONES.cream.soft }}>
          {t.premieres === t.animes
            ? `Every one of them premiered this ${span(ctx)}.`
            : `${t.premieres} premiered this ${span(ctx)}. The rest you carried over.`}
          {busiest && busiest.count > 0 ? ` ${capitalize(busiest.season)} was your busiest season.` : ''}
        </p>
      )}
    </Frame>
  );
}

function CollageSlide({ ctx }: { ctx: SlideContext }) {
  const animes = ctx.rekkap.animes.slice(0, 9);
  const extra = ctx.rekkap.totals.animes - animes.length;
  return (
    <Frame tone="ink" ctx={ctx} kicker="What was on your screen">
      <div className="grid grid-cols-3" style={{ gap: 8, marginTop: 18 }}>
        {animes.map((anime) => (
          <Cover key={anime.malId} anime={anime} width={97} />
        ))}
      </div>
      {extra > 0 && (
        <p style={{ fontSize: 15, marginTop: 14, color: TONES.ink.soft }}>and {extra} more.</p>
      )}
    </Frame>
  );
}

function TasteSlide({ ctx }: { ctx: SlideContext }) {
  const { genres, studios } = ctx.rekkap;
  const max = genres[0]?.count ?? 1;
  const studio = studios[0] && studios[0].count > 1 ? studios[0] : null;
  return (
    <Frame tone="orange" ctx={ctx} kicker={`Your ${span(ctx)} tasted like`}>
      <p style={{ fontSize: 58, lineHeight: 0.95, fontWeight: 600, letterSpacing: '-0.02em', marginTop: 14, ...clamp2 }}>
        {genres[0]?.name}
      </p>
      <div style={{ marginTop: 34 }}>
        {genres.map((genre) => (
          <div key={genre.name} style={{ marginBottom: 13 }}>
            <div className="flex items-baseline justify-between" style={{ fontSize: 16 }}>
              <span>{genre.name}</span>
              <span style={{ color: TONES.orange.soft }}>{genre.count}</span>
            </div>
            <div style={{ height: 6, marginTop: 5, background: 'rgba(33,40,52,0.16)', borderRadius: 3 }}>
              <div style={{ height: 6, width: `${Math.max(8, (genre.count / max) * 100)}%`, background: INK, borderRadius: 3 }} />
            </div>
          </div>
        ))}
      </div>
      {studio && (
        <p style={{ fontSize: 15, lineHeight: 1.35, marginTop: 'auto', marginBottom: 16 }}>
          You kept going back to <strong style={{ fontWeight: 600 }}>{studio.name}</strong>: {studio.count} of their shows.
        </p>
      )}
    </Frame>
  );
}

function FavoritesSlide({ ctx }: { ctx: SlideContext }) {
  const [first, ...rest] = ctx.rekkap.favorites;
  return (
    <Frame tone="cream" ctx={ctx} kicker="The ones you rated highest">
      <div className="flex" style={{ gap: 16, marginTop: 18 }}>
        <Cover anime={first} width={150} />
        <div className="flex min-w-0 flex-col justify-end">
          <p style={{ fontSize: 60, fontWeight: 600, lineHeight: 0.9 }}>{first.score}</p>
          <p style={{ fontSize: 13, color: TONES.cream.soft, marginTop: 2 }}>out of 10</p>
        </div>
      </div>
      <p style={{ fontSize: 24, lineHeight: 1.12, fontWeight: 600, marginTop: 14, ...clamp2 }}>{first.name}</p>
      <div style={{ marginTop: 'auto', marginBottom: 14 }}>
        {rest.map((anime) => (
          <div
            key={anime.malId}
            className="flex items-center"
            style={{ gap: 12, borderTop: `1px solid ${TONES.cream.rule}`, padding: '10px 0' }}
          >
            <Cover anime={anime} width={40} />
            <p className="min-w-0 flex-1" style={{ fontSize: 16, lineHeight: 1.2, ...clamp2 }}>{anime.name}</p>
            <span style={{ fontSize: 22, fontWeight: 600 }}>{anime.score}</span>
          </div>
        ))}
      </div>
    </Frame>
  );
}

function CrowdSlide({ ctx }: { ctx: SlideContext }) {
  const { mostPopular, rarest } = ctx.rekkap.crowd;
  const block = (label: string, anime: RekkapAnime & { members: number }, note: string) => (
    <div className="flex" style={{ gap: 14, marginTop: 24 }}>
      <Cover anime={anime} width={132} />
      <div className="flex min-w-0 flex-col justify-center">
        <p style={{ fontSize: 13, color: TONES.ink.soft }}>{label}</p>
        <p style={{ fontSize: 20, lineHeight: 1.15, fontWeight: 600, marginTop: 4, ...clamp2 }}>{anime.name}</p>
        <p style={{ fontSize: 14, lineHeight: 1.3, marginTop: 8, color: TONES.ink.soft }}>{note}</p>
      </div>
    </div>
  );
  return (
    <Frame tone="ink" ctx={ctx} kicker="With the crowd, and away from it">
      {mostPopular &&
        block('Everyone watched it', mostPopular, `${compact(mostPopular.members)} people have it on their list.`)}
      {rarest && block('Your hidden pick', rarest, `Only ${compact(rarest.members)} do. You found it early.`)}
    </Frame>
  );
}

function AlsoWatchedSlide({ ctx }: { ctx: SlideContext }) {
  return (
    <Frame tone="cream" ctx={ctx} kicker="People who watched what you watched">
      <p style={{ fontSize: 34, lineHeight: 1, fontWeight: 600, letterSpacing: '-0.01em', marginTop: 12 }}>
        also followed these
      </p>
      <div style={{ marginTop: 20 }}>
        {ctx.rekkap.alsoWatched.slice(0, 5).map((anime) => (
          <div
            key={anime.malId}
            className="flex items-center"
            style={{ gap: 12, borderTop: `1px solid ${TONES.cream.rule}`, padding: '9px 0' }}
          >
            <Cover anime={anime} width={44} />
            <div className="min-w-0 flex-1">
              <p style={{ fontSize: 16, lineHeight: 1.2, ...clamp2 }}>{anime.name}</p>
              <p style={{ fontSize: 12, color: TONES.cream.soft, marginTop: 2 }}>
                {anime.sharedWith === 1 ? '1 person' : `${anime.sharedWith} people`} who share shows with you
              </p>
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

function SocialSlide({ ctx }: { ctx: SlideContext }) {
  const social = ctx.rekkap.social!;
  const rows = [
    { value: social.likesReceived, label: social.likesReceived === 1 ? 'like received' : 'likes received' },
    { value: social.comments, label: social.comments === 1 ? 'comment on your posts' : 'comments on your posts' },
  ];
  const rec = social.topRecommendation;
  return (
    <Frame tone="ink" ctx={ctx} kicker="Your year on Rekko">
      <p style={{ fontSize: 112, lineHeight: 0.9, fontWeight: 600, letterSpacing: '-0.03em', marginTop: 14 }}>
        {social.posts}
      </p>
      <p style={{ fontSize: 26, lineHeight: 1.1, marginTop: 4 }}>{social.posts === 1 ? 'post' : 'posts'}</p>
      <div style={{ marginTop: 26 }}>
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between"
            style={{ borderTop: `1px solid ${TONES.ink.rule}`, padding: '12px 0' }}
          >
            <span style={{ fontSize: 30, fontWeight: 600, lineHeight: 1 }}>{row.value}</span>
            <span style={{ fontSize: 15, color: TONES.ink.soft }}>{row.label}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 'auto', marginBottom: 14 }}>
        {rec ? (
          <div className="flex items-center" style={{ gap: 12 }}>
            <Cover anime={rec} width={62} />
            <div className="min-w-0 flex-1">
              <p style={{ fontSize: 13, color: TONES.ink.soft }}>Your recommendation people liked most</p>
              <p style={{ fontSize: 18, lineHeight: 1.15, fontWeight: 600, marginTop: 4, ...clamp2 }}>{rec.name}</p>
            </div>
          </div>
        ) : (
          social.topPost && (
            <div>
              <p style={{ fontSize: 13, color: TONES.ink.soft }}>Your most liked post</p>
              <p style={{ fontSize: 18, lineHeight: 1.2, fontWeight: 600, marginTop: 4, ...clamp2 }}>{social.topPost.title}</p>
            </div>
          )
        )}
      </div>
    </Frame>
  );
}

function GraveyardSlide({ ctx }: { ctx: SlideContext }) {
  const { graveyard } = ctx.rekkap;
  const items = graveyard.items.slice(0, 4);
  const extra = graveyard.count - items.length;
  if (graveyard.count === 0) {
    return (
      <Frame tone="night" ctx={ctx} kicker="The Rekko graveyard">
        <p style={{ fontSize: 46, lineHeight: 1, fontWeight: 600, marginTop: 110 }}>No graves this {span(ctx)}.</p>
        <p style={{ fontSize: 16, lineHeight: 1.4, marginTop: 16, color: TONES.night.soft }}>
          You dropped nothing. Either you choose well or you never give up.
        </p>
      </Frame>
    );
  }
  return (
    <Frame tone="night" ctx={ctx} kicker="The Rekko graveyard">
      <p style={{ fontSize: 40, lineHeight: 1, fontWeight: 600, marginTop: 12 }}>
        {graveyard.count} dropped.
        <br />
        Rest in peace.
      </p>
      <div style={{ marginTop: 18 }}>
        {items.map((anime) => (
          <div
            key={anime.malId}
            className="flex items-center"
            style={{ gap: 12, borderTop: `1px solid ${TONES.night.rule}`, padding: '9px 0' }}
          >
            <Cover anime={anime} width={42} grey />
            <div className="min-w-0 flex-1">
              <p style={{ fontSize: 16, lineHeight: 1.2, ...clamp2 }}>{anime.name}</p>
              <p style={{ fontSize: 12, color: TONES.night.soft, marginTop: 2 }}>
                {anime.episode > 0
                  ? `Left at episode ${anime.episode}${anime.totalEpisodes > 0 ? ` of ${anime.totalEpisodes}` : ''}`
                  : 'Left before the first episode ended'}
              </p>
            </div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 14, lineHeight: 1.35, marginTop: 'auto', marginBottom: 14, color: TONES.night.soft }}>
        {extra > 0 ? `And ${extra} more. ` : ''}
        {graveyard.commonGenre ? `Most of them were ${graveyard.commonGenre}. Maybe that is a sign.` : ''}
      </p>
    </Frame>
  );
}

function SummarySlide({ ctx }: { ctx: SlideContext }) {
  const { rekkap } = ctx;
  const hours = Math.round(rekkap.totals.minutes / 60);
  const favorite = rekkap.favorites[0] ?? rekkap.animes[0];
  const lines = [
    { label: 'Anime', value: String(rekkap.totals.animes) },
    { label: 'Episodes', value: String(rekkap.totals.episodes) },
    { label: 'Hours', value: `~${hours}` },
    { label: 'Top genre', value: rekkap.genres[0]?.name ?? '-' },
    { label: 'Dropped', value: String(rekkap.graveyard.count) },
  ];
  return (
    <Frame tone="orange" ctx={ctx} kicker={`My ${seasonLabel(rekkap.year, rekkap.season)} in anime`}>
      <div className="flex" style={{ gap: 14, marginTop: 16 }}>
        {favorite && <Cover anime={favorite} width={118} />}
        <div className="flex min-w-0 flex-col justify-end">
          <p style={{ fontSize: 13, color: TONES.orange.soft }}>
            {rekkap.favorites[0] ? 'Favourite' : 'On my screen'}
          </p>
          <p style={{ fontSize: 20, lineHeight: 1.12, fontWeight: 600, marginTop: 3, ...clamp2, WebkitLineClamp: 3 }}>
            {favorite?.name}
          </p>
        </div>
      </div>
      <div style={{ marginTop: 20 }}>
        {lines.map((line) => (
          <div
            key={line.label}
            className="flex items-baseline justify-between"
            style={{ borderTop: `1px solid ${TONES.orange.rule}`, padding: '10px 0' }}
          >
            <span style={{ fontSize: 15, color: TONES.orange.soft }}>{line.label}</span>
            <span style={{ fontSize: 22, fontWeight: 600, lineHeight: 1 }}>{line.value}</span>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 15, marginTop: 'auto', marginBottom: 14 }}>Get yours at rekko-lists.net</p>
    </Frame>
  );
}

export interface SlideDef {
  id: string;
  label: string;
  render: (ctx: SlideContext) => ReactNode;
}

/** Solo las diapositivas que tienen algo que contar para este rekkap. */
export function buildSlides(rekkap: SeasonRekkap): SlideDef[] {
  const slides: SlideDef[] = [
    { id: 'cover', label: 'Cover', render: (ctx) => <CoverSlide ctx={ctx} /> },
    { id: 'numbers', label: 'Numbers', render: (ctx) => <NumbersSlide ctx={ctx} /> },
    { id: 'collage', label: 'What you watched', render: (ctx) => <CollageSlide ctx={ctx} /> },
  ];
  if (rekkap.genres.length > 0) {
    slides.push({ id: 'taste', label: 'Taste', render: (ctx) => <TasteSlide ctx={ctx} /> });
  }
  if (rekkap.favorites.length > 0) {
    slides.push({ id: 'favorites', label: 'Favourites', render: (ctx) => <FavoritesSlide ctx={ctx} /> });
  }
  if (rekkap.crowd.mostPopular && rekkap.crowd.rarest) {
    slides.push({ id: 'crowd', label: 'The crowd', render: (ctx) => <CrowdSlide ctx={ctx} /> });
  }
  if (rekkap.alsoWatched.length >= 3) {
    slides.push({ id: 'also', label: 'Also watched', render: (ctx) => <AlsoWatchedSlide ctx={ctx} /> });
  }
  if (rekkap.social && rekkap.social.posts > 0) {
    slides.push({ id: 'social', label: 'On Rekko', render: (ctx) => <SocialSlide ctx={ctx} /> });
  }
  slides.push({ id: 'graveyard', label: 'Graveyard', render: (ctx) => <GraveyardSlide ctx={ctx} /> });
  slides.push({ id: 'summary', label: 'Summary', render: (ctx) => <SummarySlide ctx={ctx} /> });
  return slides;
}
