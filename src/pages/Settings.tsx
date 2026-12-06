import { useState, useEffect } from 'react';
import { CheckCircle, Link2, Lock, Palette, Plus, Settings as SettingsIcon, X, XCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import DiscordConnection from '@/components/ui/settings/DiscordConnection';
import { useAuthStore } from '@/store/useAuthStore';
import { authService } from '@/lib/authService';
import { saveTheme } from '@/lib/theme';
import type { SocialLink } from '@/lib/authService';
import { extractApiError } from '@/lib/apiErrors';
import { logger } from '@/lib/logger';
import { useSeasonalDecorPref } from '@/lib/seasonal';
import ImageUploadModal from '@/components/ui/profile/ImageUploadModal';
import {
  SettingsRow,
  SettingsSection,
  SettingsToggleRow,
  type Feedback,
} from '@/components/ui/settings/SettingsKit';
import Seo from '@/components/seo/Seo';
import { seoPages } from '@/components/seo/pages';

const PLATFORMS = ['twitter', 'instagram', 'github', 'youtube', 'twitch', 'linkedin', 'discord', 'tiktok'];

const BIO_ID = 'settings-bio';
const USERNAME_ID = 'settings-username';
const EMAIL_ID = 'settings-new-email';

type Section = 'general' | 'appearance' | 'connections' | 'security';
type Action = 'username' | 'bio' | 'links' | 'email' | 'verify' | 'password';

const SECTIONS: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: 'general',    label: 'General',    icon: SettingsIcon },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'connections', label: 'Connections', icon: Link2 },
  { id: 'security',   label: 'Security',   icon: Lock },
];

const styles = {
  page:       'mx-auto w-full max-w-[1020px] px-4 py-6 font-gabarito md:py-8 lg:px-6',
  layout:     'mt-5 flex flex-col gap-4 md:flex-row md:items-start md:gap-8',
  // Mobile: one scrollable row of tabs. Desktop: a column that stays in view.
  nav:        '-mx-4 flex flex-none gap-1.5 overflow-x-auto px-4 md:sticky md:top-[calc(var(--header-height,0px)+24px)] md:mx-0 md:w-[190px] md:flex-col md:gap-0.5 md:overflow-visible md:px-0',
  navItem:    'flex h-10 flex-none items-center gap-2 whitespace-nowrap rounded-btn border-[1.5px] border-transparent px-3 text-sm text-text-secondary transition-colors hover:text-text-main md:h-9',
  navActive:  'flex h-10 flex-none items-center gap-2 whitespace-nowrap rounded-btn border-[1.5px] border-border bg-surface px-3 text-sm font-medium text-text-main md:h-9',
  content:    'flex min-w-0 flex-1 flex-col gap-4',
  inline:     'flex w-full flex-wrap items-center gap-2',
  input:      'rk-input h-10 max-w-[280px] text-base sm:h-9 sm:text-sm',
  textarea:   'rk-input h-[110px] max-w-[460px] resize-none py-2 text-base leading-snug sm:text-sm',
  linkRow:    'flex w-full max-w-[460px] items-center gap-2',
  select:     'rk-input h-10 w-[118px] flex-none px-2 capitalize sm:h-9',
  linkInput:  'rk-input h-10 min-w-0 flex-1 text-base sm:h-9 sm:text-sm',
  iconBtn:    'rk-btn-ghost h-10 w-10 flex-none px-0 sm:h-9 sm:w-9',
  avatar:     'flex h-[72px] w-[72px] flex-none items-center justify-center overflow-hidden rounded-full bg-border-light',
  value:      'min-w-0 break-all text-sm text-text-main',
  statusOk:   'flex items-center gap-1.5 text-sm text-status-green',
  statusBad:  'flex items-center gap-1.5 text-sm text-text-main',
};

export default function Settings() {
  const { user, setUser } = useAuthStore();
  const [searchParams] = useSearchParams();
  // ?section=connections: a donde vuelve Discord tras vincular la cuenta.
  const [section, setSection] = useState<Section>(
    SECTIONS.some((s) => s.id === searchParams.get('section')) ? (searchParams.get('section') as Section) : 'general',
  );
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'));
  const [themeSaving, setThemeSaving] = useState(false);
  const [themeError, setThemeError] = useState('');
  const [seasonalDecor, setSeasonalDecor] = useSeasonalDecorPref();

  // Which requests are in flight, to disable their button and relabel it.
  const [busy, setBusy] = useState<Partial<Record<Action, boolean>>>({});

  async function run(action: Action, task: () => Promise<void>) {
    if (busy[action]) return;
    setBusy(prev => ({ ...prev, [action]: true }));
    try {
      await task();
    } finally {
      setBusy(prev => ({ ...prev, [action]: false }));
    }
  }

  async function changeTheme(dark: boolean) {
    if (!user || themeSaving) return;
    const previous = darkMode;
    setDarkMode(dark);
    setThemeSaving(true);
    setThemeError('');
    try {
      await saveTheme(dark, authService.updateTheme);
      const current = useAuthStore.getState().user;
      if (current?.userId === user.userId) setUser({ ...current, darkMode: dark });
    } catch {
      setDarkMode(previous);
      setThemeError('Could not save your theme. Please try again.');
    } finally {
      setThemeSaving(false);
    }
  }

  // Username change
  const [newUsername, setNewUsername] = useState('');
  const [usernameMsg, setUsernameMsg] = useState<Feedback | null>(null);

  // Bio
  const [bio, setBio] = useState('');
  const [bioMsg, setBioMsg] = useState<Feedback | null>(null);

  // Social links
  const [links, setLinks] = useState<SocialLink[]>([{ name: '', url: '' }]);
  const [linksMsg, setLinksMsg] = useState<Feedback | null>(null);

  // Email change
  const [newEmail, setNewEmail] = useState('');
  const [emailMsg, setEmailMsg] = useState<Feedback | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);

  // Email verification
  const [verifyMsg, setVerifyMsg] = useState<Feedback | null>(null);

  // Password reset
  const [passwordMsg, setPasswordMsg] = useState<Feedback | null>(null);

  // Profile image upload modal
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  // Load current profile data on mount
  useEffect(() => {
    if (!user) return;
    authService.getUserProfile(user.username)
      .then(data => {
        setBio(data.biography ?? '');
        const accounts = data.socialAccounts ?? data.userSocialAccount;
        if (accounts?.length) {
          setLinks(accounts.map(sa => ({ name: sa.name, url: sa.url })));
        }
        // Refresh emailVerified and profileImage from the server
        setUser({ ...user, emailVerified: data.emailVerified, profileImage: data.profileImage ?? user.profileImage });
        logger.info('Settings: profile loaded', data);
      })
      .catch(err => logger.error('Settings: failed to load profile', err));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleChangeUsername() {
    if (!user || !newUsername.trim()) return;
    try {
      await authService.changeUsername(user.username, user.email, newUsername.trim());
      setUser({ ...user, username: newUsername.trim() });
      setUsernameMsg({ text: 'Username updated.', ok: true });
      setNewUsername('');
    } catch (err: unknown) {
      setUsernameMsg({ text: extractApiError(err, 'Failed to update username.'), ok: false });
    }
  }

  async function handleSaveBio() {
    if (!user) return;
    try {
      await authService.updateProfile(user.username, { biography: bio });
      setBioMsg({ text: 'Bio saved.', ok: true });
    } catch (err: unknown) {
      setBioMsg({ text: extractApiError(err, 'Failed to save bio.'), ok: false });
    }
  }

  async function handleSaveLinks() {
    if (!user) return;
    const validLinks = links.filter(l => l.name && l.url.trim());
    try {
      await authService.updateSocialAccounts(user.username, validLinks);
      setLinksMsg({ text: 'Social links saved.', ok: true });
    } catch (err: unknown) {
      setLinksMsg({ text: extractApiError(err, 'Failed to save links.'), ok: false });
    }
  }

  async function handleChangeEmail() {
    if (!user || !newEmail.trim()) return;
    try {
      await authService.changeEmail(user.username, newEmail.trim());
      setEmailMsg({ text: 'Confirmation email sent to your current address.', ok: true });
      setEmailOpen(false);
      setNewEmail('');
    } catch (err: unknown) {
      setEmailMsg({ text: extractApiError(err, 'Failed to request email change.'), ok: false });
    }
  }

  async function handleForgotPassword() {
    if (!user) return;
    try {
      await authService.forgotPassword(user.username);
      setPasswordMsg({ text: 'Password reset email sent to your email address.', ok: true });
    } catch {
      setPasswordMsg({ text: 'Failed to send reset email. Please try again.', ok: false });
    }
  }

  async function handleVerifyEmail() {
    if (!user) return;
    try {
      await authService.requestEmailVerification(user.username);
      setVerifyMsg({ text: 'Verification email sent. Check your inbox.', ok: true });
    } catch (err: unknown) {
      setVerifyMsg({ text: extractApiError(err, 'Failed to send verification email.'), ok: false });
    }
  }

  function updateLink(index: number, patch: Partial<SocialLink>) {
    setLinks(prev => prev.map((v, j) => (j === index ? { ...v, ...patch } : v)));
    setLinksMsg(null);
  }

  return (
    <div className={styles.page}>
      <Seo
        title={seoPages.settings.title}
        description={seoPages.settings.description}
        canonicalPath={seoPages.settings.path}
        noindex={seoPages.settings.noindex}
      />

      <h1 className="rk-heading">Settings</h1>

      <div className={styles.layout}>
        <nav className={styles.nav} aria-label="Settings sections">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={section === id ? styles.navActive : styles.navItem}
              aria-current={section === id ? 'page' : undefined}
              onClick={() => setSection(id)}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>

        <div className={styles.content}>
          {section === 'general' && (
            <SettingsSection title="General">
              <SettingsRow label="Profile picture" help="Shown on your profile, posts and comments.">
                <div className="flex items-center gap-4">
                  <div className={styles.avatar}>
                    {user?.profileImage
                      ? <img src={user.profileImage} alt="Profile" className="h-full w-full object-cover" />
                      : <span className="text-2xl font-medium text-text-secondary">{user?.username?.[0]?.toUpperCase() ?? '?'}</span>
                    }
                  </div>
                  <button type="button" className="rk-btn" onClick={() => setAvatarModalOpen(true)}>
                    Change picture
                  </button>
                </div>
              </SettingsRow>

              <SettingsRow
                label="Username"
                htmlFor={USERNAME_ID}
                help={<>Current: @{user?.username}</>}
                feedback={usernameMsg}
              >
                <form
                  className={styles.inline}
                  onSubmit={e => { e.preventDefault(); void run('username', handleChangeUsername); }}
                >
                  <input
                    id={USERNAME_ID}
                    className={styles.input}
                    placeholder="New username"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={newUsername}
                    onChange={e => { setNewUsername(e.target.value); setUsernameMsg(null); }}
                  />
                  <button
                    type="submit"
                    className="rk-btn-amber"
                    disabled={busy.username || !newUsername.trim()}
                  >
                    {busy.username ? 'Saving…' : 'Save'}
                  </button>
                </form>
              </SettingsRow>

              <SettingsRow label="Bio" htmlFor={BIO_ID} help="A few lines about you, shown on your profile." feedback={bioMsg}>
                <textarea
                  id={BIO_ID}
                  className={styles.textarea}
                  placeholder="Write your personal bio"
                  value={bio}
                  onChange={e => { setBio(e.target.value); setBioMsg(null); }}
                />
                <button
                  type="button"
                  className="rk-btn-amber"
                  disabled={busy.bio}
                  onClick={() => void run('bio', handleSaveBio)}
                >
                  {busy.bio ? 'Saving…' : 'Save bio'}
                </button>
              </SettingsRow>

              <SettingsRow
                label="Social links"
                help="Rows without a platform or a URL are not saved."
                feedback={linksMsg}
              >
                {links.map((l, i) => (
                  <div key={i} className={styles.linkRow}>
                    <select
                      className={styles.select}
                      aria-label={`Platform for link ${i + 1}`}
                      value={l.name}
                      onChange={e => updateLink(i, { name: e.target.value })}
                    >
                      <option value="">Platform</option>
                      {PLATFORMS.map(p => (
                        <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                      ))}
                    </select>
                    <input
                      className={styles.linkInput}
                      type="url"
                      inputMode="url"
                      aria-label={`URL for link ${i + 1}`}
                      placeholder="https://..."
                      value={l.url}
                      onChange={e => updateLink(i, { url: e.target.value })}
                    />
                    {links.length > 1 && (
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label={`Remove link ${i + 1}`}
                        onClick={() => { setLinks(prev => prev.filter((_, j) => j !== i)); setLinksMsg(null); }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
                <div className={styles.inline}>
                  <button
                    type="button"
                    className="rk-btn"
                    onClick={() => setLinks(prev => [...prev, { name: '', url: '' }])}
                  >
                    <Plus size={16} /> Add link
                  </button>
                  <button
                    type="button"
                    className="rk-btn-amber"
                    disabled={busy.links}
                    onClick={() => void run('links', handleSaveLinks)}
                  >
                    {busy.links ? 'Saving…' : 'Save links'}
                  </button>
                </div>
              </SettingsRow>
            </SettingsSection>
          )}

          {section === 'appearance' && (
            <SettingsSection title="Appearance">
              <SettingsToggleRow
                id="settings-dark-mode"
                label="Dark mode"
                help="Saved to your account and used on every device."
                checked={darkMode}
                disabled={themeSaving}
                feedback={themeError ? { text: themeError, ok: false } : null}
                onChange={dark => void changeTheme(dark)}
              />
              <SettingsToggleRow
                id="settings-seasonal"
                label="Seasonal decorations"
                help="Lights, snow and a hat on the logo during December. Saved on this device."
                checked={seasonalDecor}
                onChange={setSeasonalDecor}
              />
            </SettingsSection>
          )}

          {section === 'connections' && (
            <SettingsSection title="Connections">
              <DiscordConnection />
            </SettingsSection>
          )}

          {section === 'security' && (
            <SettingsSection title="Security">
              <SettingsRow
                label="Email"
                help="Changing it sends a confirmation to your current address."
                htmlFor={emailOpen ? EMAIL_ID : undefined}
                feedback={emailMsg}
              >
                <div className={styles.inline}>
                  <span className={styles.value}>{user?.email}</span>
                  {!emailOpen && (
                    <button
                      type="button"
                      className="rk-btn"
                      onClick={() => { setEmailOpen(true); setEmailMsg(null); }}
                    >
                      Change
                    </button>
                  )}
                </div>
                {emailOpen && (
                  <form
                    className={styles.inline}
                    onSubmit={e => { e.preventDefault(); void run('email', handleChangeEmail); }}
                  >
                    <input
                      id={EMAIL_ID}
                      className={styles.input}
                      type="email"
                      autoComplete="email"
                      placeholder="New email address"
                      value={newEmail}
                      onChange={e => { setNewEmail(e.target.value); setEmailMsg(null); }}
                    />
                    <button
                      type="submit"
                      className="rk-btn-amber"
                      disabled={busy.email || !newEmail.trim()}
                    >
                      {busy.email ? 'Sending…' : 'Send confirmation'}
                    </button>
                    <button
                      type="button"
                      className="rk-btn-ghost"
                      onClick={() => { setEmailOpen(false); setEmailMsg(null); }}
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </SettingsRow>

              <SettingsRow label="Email verification" feedback={verifyMsg}>
                {user?.emailVerified ? (
                  <p className={styles.statusOk}>
                    <CheckCircle size={16} /> Email verified
                  </p>
                ) : (
                  <>
                    <p className={styles.statusBad}>
                      <XCircle size={16} className="flex-none text-status-red" /> Your email is not verified.
                    </p>
                    <button
                      type="button"
                      className="rk-btn-amber"
                      disabled={busy.verify}
                      onClick={() => void run('verify', handleVerifyEmail)}
                    >
                      {busy.verify ? 'Sending…' : 'Verify email address'}
                    </button>
                  </>
                )}
              </SettingsRow>

              <SettingsRow
                label="Password"
                help="We email you a link to set a new one."
                feedback={passwordMsg}
              >
                <button
                  type="button"
                  className="rk-btn"
                  disabled={busy.password}
                  onClick={() => void run('password', handleForgotPassword)}
                >
                  {busy.password ? 'Sending…' : 'Send reset email'}
                </button>
              </SettingsRow>
            </SettingsSection>
          )}
        </div>
      </div>

      {/* Profile image upload modal */}
      {avatarModalOpen && user && (
        <ImageUploadModal
          type="profile"
          username={user.username}
          onSuccess={imageUrl => setUser({ ...user, profileImage: imageUrl })}
          onClose={() => setAvatarModalOpen(false)}
        />
      )}
    </div>
  );
}
