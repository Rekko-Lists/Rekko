import { useEffect, useRef, useState } from 'react';
import { isStaff } from '@/lib/roles';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Megaphone } from 'lucide-react';
import { openWhatsNew } from '@/lib/whatsNew';
import BrandLogo from '@/components/ui/common/BrandLogo';
import rekkoSword from '@/assets/rekko_sword.png';
import SearchBar from '@/components/ui/common/SearchBar';
import Avatar from '@/components/ui/common/Avatar';
import WelcomeBadge from '@/components/layout/WelcomeBadge';
import { useAuthStore } from '@/store/useAuthStore';
import { authService } from '@/lib/authService';
import { getStoredRefreshToken } from '@/lib/tokenStorage';
import { usePostComposer } from '@/store/usePostComposer';

const TABS = [
  { label: 'Feed', to: '/feed' },
  { label: 'Explore', to: '/explore' },
  { label: 'Animes', to: '/animes' },
  { label: 'List', to: '/list' },
  { label: 'Communities', to: '/communities' },
  { label: 'Animedle', to: '/animedle' },
];

const styles = {
  nav: 'w-full bg-app-bg font-gabarito',
  // Desktop: one row. Logo and tabs on the left, search in the middle, account on the right.
  row: 'hidden h-[68px] items-center gap-6 px-[6%] lg:flex',
  logo: 'flex-shrink-0 cursor-pointer',
  tabs: 'flex h-full items-stretch gap-4 xl:gap-6',
  tab: 'relative flex items-center text-[15px] text-text-secondary transition-colors hover:text-text-main',
  tabActive:
    'text-text-main after:absolute after:inset-x-0 after:bottom-[-1.5px] after:h-[2.5px] after:bg-primary',
  search: 'ml-auto min-w-0 max-w-[340px] flex-1',
  right: 'flex flex-shrink-0 items-center gap-4',
  postWrap: 'relative inline-flex items-center',
  postBtn:
    'h-9 cursor-pointer whitespace-nowrap rounded-pill border-none bg-gradient-cta pl-4 pr-11 text-[15px] text-white',
  postSword: 'pointer-events-none absolute right-1.5 h-[48px]',
  account: 'flex items-center gap-1.5 rounded-btn py-1 pl-1 pr-1.5 hover:bg-border-light/60',
  accountName: 'hidden max-w-[120px] truncate text-sm text-text-main xl:block',
  menu: 'absolute right-0 top-full z-50 mt-1.5 w-44 rounded-card border-[1.5px] border-border bg-surface p-1',
  menuItem: 'block w-full rounded-[4px] px-3 py-2 text-left text-sm text-text-main hover:bg-border-light/60',
  menuDanger: 'block w-full rounded-[4px] px-3 py-2 text-left text-sm text-status-red hover:bg-border-light/60',
  menuNew: 'my-1 flex w-full items-center gap-2 rounded-[4px] border border-primary/40 bg-primary/10 px-3 py-2 text-left text-sm font-medium text-text-main hover:bg-primary/20 [&>svg]:text-primary',
  menuRule: 'my-1 h-px bg-border-light',
  authLink: 'text-sm text-text-main hover:text-primary',
  authBtn: 'inline-flex h-9 items-center rounded-btn bg-gradient-cta px-4 text-sm text-white',
  divider: 'mx-3 h-[1.5px] bg-black/15 dark:bg-border lg:mx-[6%]',
  // Mobile: logo and account on top, search underneath. Tabs live in BottomNav.
  mobile: 'flex flex-wrap items-center justify-between gap-x-2 px-3 pb-2 lg:hidden',
};

function AccountMenu({ compact = false }: { compact?: boolean }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  async function handleLogout() {
    const refreshToken = getStoredRefreshToken();
    if (refreshToken) {
      try { await authService.logout(refreshToken); } catch { /* ignore */ }
    }
    logout();
    navigate('/login');
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className={styles.account}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
      >
        <Avatar src={user.profileImage} username={user.username} size="sm" />
        {!compact && <span className={styles.accountName}>{user.username}</span>}
        <ChevronDown size={14} className="text-text-muted" />
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <Link to={`/profile/${user.username}`} className={styles.menuItem} role="menuitem">Profile</Link>
          <Link to="/list" className={styles.menuItem} role="menuitem">My list</Link>
          {compact && <Link to="/communities" className={styles.menuItem} role="menuitem">Communities</Link>}
          {compact && <Link to="/animedle" className={styles.menuItem} role="menuitem">Animedle</Link>}
          <Link to="/rekkap" className={styles.menuItem} role="menuitem">Rekkap</Link>
          <Link to="/leaderboard" className={styles.menuItem} role="menuitem">Leaderboard</Link>
          <Link to="/settings" className={styles.menuItem} role="menuitem">Settings</Link>
          <button
            type="button"
            className={styles.menuNew}
            role="menuitem"
            onClick={() => {
              setOpen(false);
              openWhatsNew();
            }}
          >
            <Megaphone size={15} />
            What's new
          </button>
          {isStaff(user.role) && (
            <Link to="/admin" className={styles.menuItem} role="menuitem">
              {user.role === 'ADMIN' ? 'Admin panel' : user.role === 'MODERATOR' ? 'Moderation' : 'Animedle challenges'}
            </Link>
          )}
          <div className={styles.menuRule} />
          <button type="button" className={styles.menuDanger} role="menuitem" onClick={handleLogout}>
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const openComposer = usePostComposer((s) => s.open);

  const guestLinks = (
    <div className="flex flex-shrink-0 items-center gap-3">
      <Link to="/login" className={styles.authLink}>Log in</Link>
      <Link to="/register" className={styles.authBtn}>Sign up</Link>
    </div>
  );

  return (
    <nav className={styles.nav}>
      <div className={styles.mobile}>
        <button onClick={() => navigate('/feed')} className="flex-shrink-0" aria-label="Home">
          <BrandLogo className="h-[48px]" />
        </button>
        {user && <WelcomeBadge compact />}
        <div className="order-last w-full">
          <SearchBar />
        </div>
        {user ? <AccountMenu compact /> : guestLinks}
      </div>

      <div className={styles.row}>
        <button onClick={() => navigate('/feed')} className={styles.logo} aria-label="Home">
          <BrandLogo className="h-[64px]" />
        </button>

        <div className={styles.tabs}>
          {TABS.map(({ label, to }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
            >
              {label}
            </NavLink>
          ))}
        </div>

        <div className={styles.search}>
          <SearchBar />
        </div>

        {user ? (
          <div className={styles.right}>
            <WelcomeBadge />
            <div className={styles.postWrap}>
              <button type="button" className={styles.postBtn} onClick={() => openComposer()}>
                Post something!
              </button>
              <img src={rekkoSword} alt="" className={styles.postSword} />
            </div>
            <AccountMenu />
          </div>
        ) : (
          guestLinks
        )}
      </div>

      <div className={styles.divider} />
    </nav>
  );
}
