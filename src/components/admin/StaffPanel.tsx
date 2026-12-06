import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '@/components/ui/common/Avatar';
import RoleTag from '@/components/ui/common/RoleTag';
import Spinner from '@/components/ui/common/Spinner';
import { extractApiError } from '@/lib/apiErrors';
import { getStaff, setUserRole, type StaffMember } from '@/lib/moderationService';
import type { UserRole } from '@/lib/roles';
import { useAuthStore } from '@/store/useAuthStore';

const ASSIGNABLE: { value: UserRole; label: string; can: string }[] = [
  { value: 'COLLABORATOR', label: 'Collaborator', can: 'Creates daily Animedle challenges. Their reports go to the top of the queue.' },
  { value: 'MODERATOR', label: 'Moderator', can: 'Removes posts and comments, and works the report queue.' },
  { value: 'ADMIN', label: 'Admin', can: 'Everything, including this page.' },
];

const ORDER: UserRole[] = ['ADMIN', 'MODERATOR', 'COLLABORATOR'];

const styles = {
  root: 'max-w-[760px] px-4 py-6 font-gabarito md:px-8 md:py-8',
  title: 'rk-heading !text-[26px]',
  intro: 'mb-6 mt-3 max-w-[60ch] text-[14px] leading-snug text-text-secondary',
  form: 'rk-card mb-8 p-4',
  formRow: 'flex flex-col gap-2 sm:flex-row sm:items-end',
  field: 'flex min-w-0 flex-1 flex-col gap-1',
  select: 'rk-input h-[42px] sm:w-[170px]',
  can: 'mt-3 text-[13px] leading-snug text-text-secondary',
  ok: 'mt-3 text-[13px] text-status-green',
  error: 'mt-3 text-[13px] text-status-red',
  sub: 'rk-heading-sm mb-3',
  list: 'rk-card divide-y divide-border-light',
  row: 'flex flex-wrap items-center gap-3 px-4 py-3',
  who: 'flex min-w-0 flex-1 items-center gap-3',
  name: 'truncate text-[15px] font-medium text-text-main hover:text-primary',
  you: 'text-[12px] text-text-muted',
  rowSelect: 'rk-input h-9 w-[150px] text-[13px]',
  remove: 'rk-btn rk-btn-ghost !h-9 text-[13px]',
  empty: 'rk-card p-6 text-[14px] text-text-secondary',
};

export default function StaffPanel() {
  const me = useAuthStore((s) => s.user);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('MODERATOR');
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function load() {
    try {
      setStaff(await getStaff());
    } catch (err) {
      setMessage({ ok: false, text: extractApiError(err, 'Could not load the team.') });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function change(target: string, next: UserRole) {
    setSaving(target);
    setMessage(null);
    try {
      await setUserRole(target, next);
      await load();
      setMessage({
        ok: true,
        text: next === 'USER'
          ? `${target} is a regular member again.`
          : `${target} is now ${next === 'ADMIN' ? 'an admin' : `a ${next.toLowerCase()}`}. They will be asked to log in again.`,
      });
      return true;
    } catch (err) {
      setMessage({ ok: false, text: extractApiError(err, 'Could not change the role.') });
      return false;
    } finally {
      setSaving(null);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const target = username.trim().replace(/^@/, '');
    if (!target) return;
    if (await change(target, role)) setUsername('');
  }

  const sorted = [...staff].sort(
    (a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.username.localeCompare(b.username),
  );

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Team and roles</h1>
      <p className={styles.intro}>
        Give someone a role by their username. Their tag shows next to their name on posts, comments and their
        profile.
      </p>

      <form className={styles.form} onSubmit={onSubmit}>
        <div className={styles.formRow}>
          <label className={styles.field}>
            <span className="rk-label">Username</span>
            <input
              className="rk-input h-[42px]"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. srovira"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="rk-label">Role</span>
            <select className={styles.select} value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              {ASSIGNABLE.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <button type="submit" className="rk-btn rk-btn-primary h-[42px]" disabled={!username.trim() || saving !== null}>
            Give role
          </button>
        </div>
        <p className={styles.can}>{ASSIGNABLE.find((item) => item.value === role)?.can}</p>
        {message && <p className={message.ok ? styles.ok : styles.error} role="status">{message.text}</p>}
      </form>

      <h2 className={styles.sub}>Current team</h2>
      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : sorted.length === 0 ? (
        <div className={styles.empty}>Nobody has a role yet.</div>
      ) : (
        <ul className={styles.list}>
          {sorted.map((member) => {
            const isMe = member.username === me?.username;
            return (
              <li key={member.username} className={styles.row}>
                <div className={styles.who}>
                  <Avatar src={member.profileImage} username={member.username} size="sm" />
                  <Link to={`/profile/${member.username}`} className={styles.name}>{member.username}</Link>
                  <RoleTag role={member.role} />
                  {isMe && <span className={styles.you}>you</span>}
                </div>
                {!isMe && (
                  <>
                    <select
                      className={styles.rowSelect}
                      value={member.role}
                      disabled={saving === member.username}
                      onChange={(e) => change(member.username, e.target.value as UserRole)}
                      aria-label={`Role for ${member.username}`}
                    >
                      {ASSIGNABLE.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                    <button
                      type="button"
                      className={styles.remove}
                      disabled={saving === member.username}
                      onClick={() => change(member.username, 'USER')}
                    >
                      Remove
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
