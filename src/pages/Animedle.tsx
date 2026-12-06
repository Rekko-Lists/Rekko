import { useState, useEffect, useRef } from 'react';
import { ArrowRight, Check, X, Flame } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import rekkoLogo from '@/assets/rekko_logo_dark.png';
import { useAuthStore } from '@/store/useAuthStore';
import { authService } from '@/lib/authService';
import Seo from '@/components/seo/Seo';
import { pageJsonLd } from '@/components/seo/jsonLd';
import { seoPages } from '@/components/seo/pages';
import AnimeGuessInput from '@/components/animedle/AnimeGuessInput';
import AnimeChallengeView from '@/components/animedle/AnimeChallengeView';
import CharacterChallengeView from '@/components/animedle/CharacterChallengeView';
import OpeningChallengeView from '@/components/animedle/OpeningChallengeView';
import EmojiChallengeView from '@/components/animedle/EmojiChallengeView';
import ChallengeTabBar from '@/components/animedle/ChallengeTabBar';
import ConfettiEffect from '@/components/animedle/ConfettiEffect';
import {
  type ChallengeResponseDTO,
  type AnimeData,
  type CharacterData,
  type OpeningData,
  type EmojiData,
  isAnimeData,
  isCharacterData,
  isOpeningData,
  isEmojiData,
} from '@/types/challenge';

const BASE = import.meta.env.VITE_API_BASE_URL as string;
const MAX_WRONG_GUESSES = 4;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ChallengeState {
  guesses: { text: string; correct: boolean }[];
  solved: boolean;
  skipped: boolean;
  currentPhotoIndex: number;
  solvedAtPhotoIndex: number;
  showConfetti: boolean;
}

interface SavedDaily {
  states: ChallengeState[];
  earned: boolean;
}

// ---------------------------------------------------------------------------
// Persistencia anti-trampas en localStorage (clave por día UTC, igual que el
// backend). Restaurar el estado impide rejugar el reto del día; el flag
// `earned` impide volver a pedir racha. El backend valida igualmente.
// ---------------------------------------------------------------------------

const STORAGE_PREFIX = 'animedle:v1:';

function storageKey(date: string): string {
  return `${STORAGE_PREFIX}${date}`;
}

function loadSavedDaily(date: string): SavedDaily | null {
  try {
    const raw = localStorage.getItem(storageKey(date));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedDaily;
    if (!Array.isArray(parsed.states)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveDaily(date: string, data: SavedDaily): void {
  try {
    localStorage.setItem(storageKey(date), JSON.stringify(data));
  } catch {
    /* localStorage lleno o bloqueado — no es crítico */
  }
}

// Un reto está "resuelto" si se acertó, se saltó o se agotaron las vidas.
function isChallengeResolved(s: ChallengeState): boolean {
  if (s.solved || s.skipped) return true;
  return s.guesses.filter((g) => !g.correct).length >= MAX_WRONG_GUESSES;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const BG_STYLE = {
  backgroundImage: 'url(/bg-clouds-banner.png)',
  backgroundSize: 'cover',
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'center',
} as const;

const styles = {
  // Single full-viewport background — bg image applied via BG_STYLE inline
  page:   'min-h-screen flex font-gabarito',

  // Cloud art at the sides: only from lg up, and it only takes the space the
  // game column leaves free, so it can never squeeze the content.
  leftBg:  'hidden lg:block flex-1 min-w-0 border-r border-border/60',
  rightBg: 'hidden lg:block flex-1 min-w-0 border-l border-border/60',

  // overflow-x-clip (not auto/hidden) keeps the top bar sticky to the viewport.
  center: 'relative flex w-full min-w-0 flex-col items-center overflow-x-clip bg-surface lg:w-[720px] lg:flex-none',

  // Top bar — dark gradient header like AdminPanel sidebar
  topBar:      'sticky top-0 z-20 flex w-full items-center justify-between gap-3 border-b border-grad-end bg-gradient-to-r from-grad-end to-grad-start px-4 py-2 sm:px-6',
  logoBtn:     'flex h-11 flex-shrink-0 cursor-pointer items-center',
  logoImg:     'h-9 object-contain sm:h-11',
  topBarRight: 'flex min-w-0 items-center gap-2',
  streakBadge: 'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-primary/50 bg-primary/20 px-2.5 text-[13px] font-medium text-white',
  topBarBadge: 'inline-flex h-8 items-center whitespace-nowrap rounded-[6px] border border-white/25 bg-white/10 px-2.5 text-[13px] text-white',

  // Everything below the top bar lives in one fluid column.
  column: 'flex w-full max-w-[640px] flex-col gap-3 px-4 pb-12 pt-5 sm:px-6 sm:pt-7',

  // Title block
  titleBlock:    'flex flex-col items-center text-center',
  title:         'text-[32px] font-semibold leading-none text-text-main sm:text-[44px]',
  titleAccentBar:'mt-2.5 block h-[2px] w-12 bg-primary',
  subtitle:      'mt-2.5 text-sm text-text-secondary',

  // Challenge media — dark panel, taller on phones so the hint stays readable
  imageArea:    'relative aspect-[4/3] w-full overflow-hidden rounded-card border-[1.5px] border-border sm:aspect-[590/332]',
  imageAreaBg:  'absolute inset-0 bg-gradient-to-b from-[#1a1a2e] to-[#16213e]',

  // Outcome banner
  outcome:      'flex w-full items-start gap-3 rounded-card border-[1.5px] p-3 sm:p-4',
  outcomeOk:    'border-primary/50 bg-primary/10',
  outcomeFail:  'border-status-red/40 bg-status-red/5',
  outcomeCover: 'rk-cover h-[84px] w-[60px] flex-none rounded-card',
  outcomeBody:  'flex min-w-0 flex-1 flex-col items-start gap-1.5',
  outcomeText:  'flex items-start gap-1.5 text-sm font-medium leading-snug text-text-main',
  outcomeNote:  'text-[13px] text-text-muted',
  nextBtn:      'rk-btn mt-1 h-10',

  // Guess row + lives/skip row
  playArea:     'flex w-full flex-col gap-2',
  livesRow:     'flex w-full items-center gap-3',
  livesCard:    'flex h-10 min-w-0 flex-1 items-center gap-3 rounded-card border-[1.5px] border-border bg-app-bg px-3',
  lifeBarLabel: 'whitespace-nowrap text-[13px] font-medium text-text-secondary',
  lifeDotsRow:  'flex flex-1 items-center gap-1.5',
  lifeDotActive:   'h-2 flex-1 rounded-sm bg-status-red transition-colors duration-300',
  lifeDotInactive: 'h-2 flex-1 rounded-sm bg-border-light transition-colors duration-300',
  lifeBarCount: 'whitespace-nowrap text-[13px] tabular-nums text-text-secondary',
  skipBtn:      'rk-btn h-10 flex-none px-4',

  // Guess history
  guessList:      'mt-2 flex w-full flex-col gap-2',
  guess:          'flex min-h-[44px] items-center gap-3 rounded-card border-[1.5px] px-3 py-2 text-sm leading-snug',
  guessOk:        'border-primary/50 bg-primary/10 font-medium text-text-main',
  guessWrong:     'border-border bg-surface text-text-secondary',
  guessText:      'min-w-0 break-words',
  guessIcon:      'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full',
  guessIconOk:    'bg-primary',
  guessIconWrong: 'bg-status-red/80',

  skeleton: 'animate-pulse rounded-card bg-app-bg motion-reduce:animate-none',
};

// ---------------------------------------------------------------------------
// Shared top bar (logo → home, streak, "Daily game")
// ---------------------------------------------------------------------------

function TopBar({ onHome, streak }: { onHome: () => void; streak?: number | null }) {
  return (
    <div className={styles.topBar}>
      <button onClick={onHome} className={styles.logoBtn} aria-label="Home">
        <img src={rekkoLogo} alt="Rekko" className={styles.logoImg} />
      </button>
      <div className={styles.topBarRight}>
        {streak != null && (
          <span className={styles.streakBadge} title="Your Animedle streak">
            <Flame size={15} className="fill-primary text-primary" />
            {streak} {streak === 1 ? 'day' : 'days'}
          </span>
        )}
        <span className={styles.topBarBadge}>Daily game</span>
      </div>
    </div>
  );
}

function TitleBlock({ subtitle }: { subtitle?: string }) {
  return (
    <div className={styles.titleBlock}>
      <h1 className={styles.title}>Animedle</h1>
      <span className={styles.titleAccentBar} />
      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function LoadingSkeleton({ onHome }: { onHome: () => void }) {
  return (
    <div className={styles.center}>
      <TopBar onHome={onHome} />
      <div className={styles.column} aria-busy="true" aria-label="Loading today's challenges">
        <TitleBlock />
        <div className={`${styles.skeleton} mx-auto mt-2 h-[72px] w-full max-w-[420px]`} />
        <div className={`${styles.skeleton} aspect-[4/3] w-full sm:aspect-[590/332]`} />
        <div className={`${styles.skeleton} h-12 w-full`} />
        <div className={`${styles.skeleton} h-10 w-full`} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function Animedle() {
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();

  const [challenges, setChallenges] = useState<ChallengeResponseDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeChallenge, setActiveChallenge] = useState(0);
  const [states, setStates] = useState<ChallengeState[]>([]);

  // Día UTC del reto (lo da el backend) — clave de persistencia y de racha.
  const [dailyDate, setDailyDate] = useState<string>('');
  const [streak, setStreak] = useState<number | null>(user?.streak ?? null);
  // Evita disparar el "completar día" más de una vez por montaje.
  const earnedRef = useRef(false);

  useEffect(() => {
    axios
      .get<{ success: boolean; data: { challenges: ChallengeResponseDTO[]; date: string } }>(
        `${BASE}/challenges/daily`
      )
      .then((res) => {
        const { challenges: fetchedChallenges, date } = res.data.data;
        // Backend returns type in uppercase (e.g. "ANIME") — normalise to lowercase
        const normalised = fetchedChallenges.map((c) => ({
          ...c,
          type: c.type.toLowerCase() as ChallengeResponseDTO['type'],
        }));
        if (import.meta.env.DEV) {
          console.log('[Animedle] challenges from /daily:', JSON.stringify(normalised, null, 2));
        }
        setChallenges(normalised);
        setDailyDate(date);

        // Restaura el progreso guardado de hoy (anti-rejugar). Si no hay o no
        // cuadra el número de retos, empieza limpio.
        const saved = loadSavedDaily(date);
        if (saved && saved.states.length === fetchedChallenges.length) {
          earnedRef.current = saved.earned;
          // Nunca relanzamos confetti al restaurar.
          setStates(saved.states.map((s) => ({ ...s, showConfetti: false })));
        } else {
          setStates(
            fetchedChallenges.map(() => ({
              guesses: [],
              solved: false,
              skipped: false,
              currentPhotoIndex: 0,
              solvedAtPhotoIndex: 0,
              showConfetti: false,
            }))
          );
        }
      })
      .catch(() => setError("Could not load today's challenges. Please try again later."))
      .finally(() => setLoading(false));
  }, []);

  // Mantiene el badge de racha en sync si cambia el usuario (login/refresh).
  useEffect(() => {
    if (user?.streak != null) setStreak(user.streak);
  }, [user?.streak]);

  // Al entrar, trae la racha actual del usuario (el login no la incluye) para
  // mostrarla de entrada. Tambien refresca si el backend la reseteo por inactividad.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    authService
      .getMe()
      .then((fresh) => {
        if (cancelled || fresh.streak == null) return;
        setStreak(fresh.streak);
        setUser({ ...user, streak: fresh.streak });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.username]);

  // Persiste el progreso del día cada vez que cambia el estado.
  useEffect(() => {
    if (!dailyDate || states.length === 0) return;
    saveDaily(dailyDate, { states, earned: earnedRef.current });
  }, [states, dailyDate]);

  // Al completar los 4 retos (acierto/fallo/skip) se gana 1 de racha, una sola
  // vez al día. El backend es el guard real anti-trampas.
  useEffect(() => {
    if (!dailyDate || states.length === 0 || earnedRef.current) return;
    if (!user) return;
    const allResolved = states.every(isChallengeResolved);
    if (!allResolved) return;

    earnedRef.current = true;
    saveDaily(dailyDate, { states, earned: true });

    authService
      .completeDailyChallenge(user.username)
      .then((res) => {
        setStreak(res.streak);
        setUser({ ...user, streak: res.streak });
      })
      .catch(() => {
        // Si falla la red dejamos reintentar en el próximo cambio de estado.
        earnedRef.current = false;
      });
  }, [states, dailyDate, user, setUser]);

  function handleGuess(animeName: string) {
    const challenge = challenges[activeChallenge];
    const state = states[activeChallenge];
    if (!challenge || state.solved || state.skipped) return;

    const wrongSoFar = state.guesses.filter((g) => !g.correct).length;
    if (wrongSoFar >= MAX_WRONG_GUESSES) return;

    const isCorrect = animeName.trim().toLowerCase() === challenge.anime.name.toLowerCase();
    const newGuess = { text: animeName.trim(), correct: isCorrect };

    setStates((prev) =>
      prev.map((s, i) => {
        if (i !== activeChallenge) return s;
        const newGuesses = [...s.guesses, newGuess];
        const newWrongCount = newGuesses.filter((g) => !g.correct).length;
        // On a correct guess keep the current index (that's the difficulty the user solved at);
        // on a wrong guess auto-advance to the next photo (up to 3).
        const newPhotoIndex = isCorrect
          ? s.currentPhotoIndex
          : challenge.type === 'anime'
            ? Math.min(newWrongCount, 3)
            : s.currentPhotoIndex;
        // Record which photo index the user was viewing when they guessed correctly.
        const solvedAtPhotoIndex = isCorrect ? s.currentPhotoIndex : s.solvedAtPhotoIndex;
        return {
          ...s,
          guesses: newGuesses,
          solved: isCorrect,
          showConfetti: isCorrect,
          currentPhotoIndex: newPhotoIndex,
          solvedAtPhotoIndex,
        };
      })
    );
  }

  function handleSkip() {
    const state = states[activeChallenge];
    if (!state || state.solved || state.skipped) return;
    setStates((prev) =>
      prev.map((s, i) => (i === activeChallenge ? { ...s, skipped: true } : s))
    );
  }

  // Clear confetti 3 seconds after a challenge is solved (Bug 2 fix: useEffect instead of inline ref callback)
  useEffect(() => {
    const state = states[activeChallenge];
    if (!state?.solved) return;
    const timer = setTimeout(() => {
      setStates((prev) =>
        prev.map((s, i) => (i === activeChallenge ? { ...s, showConfetti: false } : s))
      );
    }, 3000);
    return () => clearTimeout(timer);
  }, [states[activeChallenge]?.solved, activeChallenge]);

  // Compute tab state for ChallengeTabBar
  function getTabState(
    index: number
  ): 'neutral' | 'active' | 'solved' | 'failed' | 'skipped' {
    if (index === activeChallenge) return 'active';
    if (!states[index]) return 'neutral';
    const s = states[index];
    if (s.solved) return 'solved';
    if (s.skipped) return 'skipped';
    const wrongCount = s.guesses.filter((g) => !g.correct).length;
    if (wrongCount >= MAX_WRONG_GUESSES) return 'failed';
    return 'neutral';
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (loading) {
    return (
      <div className={styles.page} style={BG_STYLE}>
        <div className={styles.leftBg} />
        <LoadingSkeleton onHome={() => navigate('/feed')} />
        <div className={styles.rightBg} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page} style={BG_STYLE}>
        <div className={styles.leftBg} />
        <div className={styles.center}>
          <TopBar onHome={() => navigate('/feed')} />
          <div className={styles.column}>
            <TitleBlock />
            <p role="alert" className="mt-6 text-center text-sm text-status-red">{error}</p>
          </div>
        </div>
        <div className={styles.rightBg} />
      </div>
    );
  }

  const challenge = challenges[activeChallenge];
  const state = states[activeChallenge];

  if (!challenge || !state) return null;

  const wrongGuessCount = state.guesses.filter((g) => !g.correct).length;
  const isAutoFailed = !state.solved && !state.skipped && wrongGuessCount >= MAX_WRONG_GUESSES;
  const challengeOver = state.solved || state.skipped || isAutoFailed;

  const tabs = challenges.map((c, i) => ({
    type: c.type,
    state: getTabState(i) as 'neutral' | 'active' | 'solved' | 'failed' | 'skipped',
    index: i,
  }));

  // Next unsolved challenge, wrapping around (Bug 3 fix: wrap-around search)
  let nextIdx = -1;
  for (let i = 1; i <= challenges.length; i++) {
    const idx = (activeChallenge + i) % challenges.length;
    const s = states[idx];
    if (s && !s.solved && !s.skipped) {
      nextIdx = idx;
      break;
    }
  }

  return (
    <div className={styles.page} style={BG_STYLE}>
      <Seo
        title={seoPages.animedle.title}
        description={seoPages.animedle.description}
        canonicalPath={seoPages.animedle.path}
        jsonLd={pageJsonLd({
          type: seoPages.animedle.schemaType,
          path: seoPages.animedle.path,
          name: seoPages.animedle.title,
          description: seoPages.animedle.description,
          image: seoPages.animedle.image ?? '/rekko_logo.png',
        })}
      />

      {/* Side panels — transparent, show page background (lg and up only) */}
      <div className={styles.leftBg} />

      <div className={styles.center}>
        {/* Confetti */}
        {state.showConfetti && (
          <ConfettiEffect key={`confetti-${activeChallenge}`} />
        )}

        {/* Top bar — logo left (→ home), streak + game badge right */}
        <TopBar onHome={() => navigate('/feed')} streak={user ? streak : null} />

        <div className={styles.column}>
          <TitleBlock
            subtitle={`Guess today's anime. ${challenges.length} ${challenges.length === 1 ? 'challenge' : 'challenges'}.`}
          />

          {/* Cloud challenge navigation */}
          <ChallengeTabBar
            tabs={tabs}
            activeIndex={activeChallenge}
            onSelect={setActiveChallenge}
          />

          {/* Challenge content area — dark gradient background */}
          <div className={styles.imageArea}>
            <div className={styles.imageAreaBg} />
            {isAnimeData(challenge.data, challenge.type) && (
              <AnimeChallengeView
                data={challenge.data as AnimeData}
                wrongGuesses={wrongGuessCount}
                currentPhotoIndex={state.currentPhotoIndex}
                onPhotoIndexChange={(idx) =>
                  setStates((prev) =>
                    prev.map((s, i) =>
                      i === activeChallenge ? { ...s, currentPhotoIndex: idx } : s
                    )
                  )
                }
              />
            )}

            {isCharacterData(challenge.data, challenge.type) && (
              <CharacterChallengeView
                data={challenge.data as CharacterData}
                wrongGuesses={wrongGuessCount}
              />
            )}

            {isOpeningData(challenge.data, challenge.type) && (
              <OpeningChallengeView
                data={challenge.data as OpeningData}
              />
            )}

            {isEmojiData(challenge.data, challenge.type) && (
              <EmojiChallengeView
                data={challenge.data as EmojiData}
              />
            )}
          </div>

          {/* Outcome banner */}
          {challengeOver && (
            <div className={`${styles.outcome} ${state.solved ? styles.outcomeOk : styles.outcomeFail}`}>
              {/* Reveal anime image */}
              {challenge.anime.imgMedium && (
                <img
                  src={challenge.anime.imgMedium}
                  alt={challenge.anime.name}
                  className={styles.outcomeCover}
                />
              )}
              <div className={styles.outcomeBody}>
                {state.solved && (
                  <>
                    <p className={styles.outcomeText}>
                      <Check size={17} className="mt-px flex-none text-status-green" />
                      <span>
                        Correct. It was <span className="text-primary">{challenge.anime.name}</span>
                      </span>
                    </p>
                    {challenge.type === 'anime' && (
                      <p className={styles.outcomeNote}>
                        Solved at photo {state.solvedAtPhotoIndex + 1} of 4
                      </p>
                    )}
                  </>
                )}
                {(state.skipped || isAutoFailed) && (
                  <p className={styles.outcomeText}>
                    <X size={17} className="mt-px flex-none text-status-red" />
                    <span>
                      {state.skipped ? 'You skipped this challenge.' : 'No lives left.'} It was{' '}
                      <span className="text-primary">{challenge.anime.name}</span>
                    </span>
                  </p>
                )}

                {nextIdx !== -1 && (
                  <button onClick={() => setActiveChallenge(nextIdx)} className={styles.nextBtn}>
                    Next challenge <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Input, then lives + skip */}
          {!challengeOver && (
            <div className={styles.playArea}>
              <AnimeGuessInput onGuess={handleGuess} disabled={challengeOver} />

              <div className={styles.livesRow}>
                <div
                  className={styles.livesCard}
                  role="img"
                  aria-label={`${MAX_WRONG_GUESSES - wrongGuessCount} of ${MAX_WRONG_GUESSES} lives left`}
                >
                  <span className={styles.lifeBarLabel}>Lives</span>
                  <div className={styles.lifeDotsRow}>
                    {Array.from({ length: MAX_WRONG_GUESSES }).map((_, i) => (
                      <div
                        key={i}
                        className={i < wrongGuessCount ? styles.lifeDotActive : styles.lifeDotInactive}
                      />
                    ))}
                  </div>
                  <span className={styles.lifeBarCount}>
                    {MAX_WRONG_GUESSES - wrongGuessCount}/{MAX_WRONG_GUESSES}
                  </span>
                </div>
                <button onClick={handleSkip} className={styles.skipBtn}>
                  Skip
                </button>
              </div>
            </div>
          )}

          {/* Guess history */}
          {state.guesses.length > 0 && (
            <div className={styles.guessList}>
              <h2 className="rk-heading-sm mb-1">Guesses</h2>
              {[...state.guesses].reverse().map((g, i) => (
                <div
                  key={i}
                  className={`${styles.guess} ${g.correct ? styles.guessOk : styles.guessWrong}`}
                >
                  <span
                    className={`${styles.guessIcon} ${
                      g.correct ? styles.guessIconOk : styles.guessIconWrong
                    }`}
                  >
                    {g.correct ? (
                      <Check size={13} className="text-white" />
                    ) : (
                      <X size={13} className="text-white" />
                    )}
                  </span>
                  <span className={styles.guessText}>{g.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.rightBg} />
    </div>
  );
}
