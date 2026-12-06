import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarRange,
  Clapperboard,
  Compass,
  Gamepad2,
  Home,
  ListChecks,
  Megaphone,
  MoreHorizontal,
  Trophy,
  Users,
} from 'lucide-react';
import rekkoSword from '@/assets/rekko_sword.png';
import { openWhatsNew } from '@/lib/whatsNew';
import { useAuthStore } from '@/store/useAuthStore';
import { usePostComposer } from '@/store/usePostComposer';

const TABS_LEFT = [
  { label: 'Feed', to: '/feed', Icon: Home },
  { label: 'List', to: '/list', Icon: ListChecks },
];

const TABS_RIGHT = [{ label: 'Communities', to: '/communities', Icon: Users }];

// Lo que no cabe en la barra vive en la hoja de "More".
const MORE = [
  { label: 'Explore', to: '/explore', Icon: Compass },
  { label: 'Animes', to: '/animes', Icon: Clapperboard },
  { label: 'Animedle', to: '/animedle', Icon: Gamepad2 },
  { label: 'Leaderboard', to: '/leaderboard', Icon: Trophy },
  { label: 'Rekkap', to: '/rekkap', Icon: CalendarRange },
];

const styles = {
  nav: 'fixed bottom-0 inset-x-0 z-50 lg:hidden bg-surface border-t-[1.5px] border-border font-gabarito pb-[env(safe-area-inset-bottom)]',
  inner: 'grid grid-cols-5 items-stretch h-16',
  tab: 'flex flex-col items-center justify-center gap-1 text-[10px] transition-colors',
  tabIdle: 'text-text-secondary',
  tabActive: 'text-primary font-semibold',
  sheetBackdrop: 'fixed inset-0 z-40 bg-black/30 lg:hidden',
  sheet:
    'fixed inset-x-2 bottom-[calc(72px+env(safe-area-inset-bottom))] z-50 rounded-[12px] border-[1.5px] border-border bg-surface p-2 font-gabarito shadow-card lg:hidden',
  sheetGrid: 'grid grid-cols-3 gap-1',
  sheetItem:
    'flex flex-col items-center justify-center gap-1.5 rounded-[8px] px-2 py-3 text-[12px] text-text-main active:bg-border-light/60',
  sheetItemActive: 'text-primary font-semibold',
  sheetNew: 'bg-primary/10 [&>svg]:text-primary',
  centerWrap: 'relative flex items-start justify-center',
  centerBtn:
    'absolute -top-6 w-[60px] h-[60px] rounded-full bg-gradient-cta shadow-card flex items-center justify-center active:scale-95 transition-transform',
  centerSword: 'h-[55px] w-[55px] object-contain pointer-events-none brightness-0 invert',
};

function Tab({ label, to, Icon }: { label: string; to: string; Icon: typeof Home }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `${styles.tab} ${isActive ? styles.tabActive : styles.tabIdle}`
      }
    >
      <Icon size={20} strokeWidth={2} />
      {label}
    </NavLink>
  );
}

/**
 * Mobile bottom navigation — the central logo button opens the
 * "Post something!" modal (or sends guests to /login).
 */
export default function BottomNav() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const openComposer = usePostComposer((s) => s.open);

  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const inMore = MORE.some((item) => location.pathname.startsWith(item.to));

  // Navegar cierra la hoja.
  useEffect(() => setMoreOpen(false), [location.pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  function handleCenterClick() {
    if (user) openComposer();
    else navigate('/login');
  }

  return (
    <>
      {moreOpen && (
        <>
          <div className={styles.sheetBackdrop} onClick={() => setMoreOpen(false)} aria-hidden />
          <div id="bottom-nav-more" className={styles.sheet} role="menu" aria-label="More sections">
            <div className={styles.sheetGrid}>
              {MORE.map(({ label, to, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  role="menuitem"
                  className={({ isActive }) => `${styles.sheetItem} ${isActive ? styles.sheetItemActive : ''}`}
                  onClick={() => setMoreOpen(false)}
                >
                  <Icon size={22} strokeWidth={2} />
                  {label}
                </NavLink>
              ))}
              {user && (
                <button
                  type="button"
                  role="menuitem"
                  className={`${styles.sheetItem} ${styles.sheetNew}`}
                  onClick={() => {
                    setMoreOpen(false);
                    openWhatsNew();
                  }}
                >
                  <Megaphone size={22} strokeWidth={2} />
                  What's new
                </button>
              )}
            </div>
          </div>
        </>
      )}

      <nav className={styles.nav} aria-label="Main navigation">
        <div className={styles.inner}>
          {TABS_LEFT.map((tab) => (
            <Tab key={tab.to} {...tab} />
          ))}

          <div className={styles.centerWrap}>
            <button
              type="button"
              className={styles.centerBtn}
              onClick={handleCenterClick}
              aria-label="Post something"
            >
              <img src={rekkoSword} alt="" className={styles.centerSword} />
            </button>
          </div>

          {TABS_RIGHT.map((tab) => (
            <Tab key={tab.to} {...tab} />
          ))}

          <button
            type="button"
            className={`${styles.tab} ${moreOpen || inMore ? styles.tabActive : styles.tabIdle}`}
            onClick={() => setMoreOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-controls="bottom-nav-more"
          >
            <MoreHorizontal size={20} strokeWidth={2} />
            More
          </button>
        </div>
      </nav>

    </>
  );
}
