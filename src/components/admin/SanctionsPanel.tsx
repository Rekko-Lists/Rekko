import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import MemberSearch from '@/components/admin/MemberSearch';
import Avatar from '@/components/ui/common/Avatar';
import RoleTag from '@/components/ui/common/RoleTag';
import Spinner from '@/components/ui/common/Spinner';
import { extractApiError } from '@/lib/apiErrors';
import {
  REPORT_REASONS,
  SUSPENSION_DAYS,
  createSanction,
  getRecentSanctions,
  getUserSanctions,
  liftSanction,
  reasonLabel,
  type ReportReason,
  type Sanction,
  type SanctionKind,
  type SanctionedUser,
} from '@/lib/moderationService';

interface Props {
  isAdmin: boolean;
  /** Handed over from the reports queue: opens that member straight away. */
  target?: { username: string; postId?: number; reason?: string } | null;
}

const styles = {
  root: 'max-w-[760px] px-4 py-6 font-gabarito md:px-8 md:py-8',
  title: 'rk-heading !text-[26px]',
  intro: 'mb-6 mt-3 max-w-[62ch] text-[14px] leading-snug text-text-secondary',
  search: 'mb-6 flex flex-col gap-2 sm:flex-row sm:items-end',
  field: 'flex min-w-0 flex-1 flex-col gap-1',
  error: 'mb-4 rounded-card border border-status-red/40 px-4 py-3 text-[13px] text-status-red',
  ok: 'mb-4 rounded-card border border-status-green/40 px-4 py-3 text-[13px] text-text-main',
  card: 'rk-card mb-8',
  who: 'flex flex-wrap items-center gap-3 border-b border-border-light px-4 py-3',
  name: 'text-[16px] font-medium text-text-main hover:text-primary',
  state: 'ml-auto text-[13px] text-text-secondary',
  stateBad: 'ml-auto text-[13px] font-medium text-status-red',
  form: 'flex flex-col gap-4 border-b border-border-light p-4',
  kinds: 'grid gap-2 sm:grid-cols-3',
  kind: 'flex cursor-pointer flex-col gap-0.5 rounded-btn border border-border-light px-3 py-2.5 text-[14px] text-text-main',
  kindOn: 'flex cursor-pointer flex-col gap-0.5 rounded-btn border border-primary bg-primary/10 px-3 py-2.5 text-[14px] text-text-main',
  kindOff: 'flex cursor-not-allowed flex-col gap-0.5 rounded-btn border border-border-light px-3 py-2.5 text-[14px] text-text-muted',
  kindHint: 'text-[12px] leading-snug text-text-secondary',
  row: 'flex flex-col gap-3 sm:flex-row',
  select: 'rk-input h-[42px] w-full',
  note: 'rk-input h-[72px] w-full resize-none py-2 text-[14px]',
  formFoot: 'flex flex-wrap items-center justify-between gap-3',
  about: 'text-[13px] text-text-secondary',
  danger: 'rk-btn border-[1.5px] border-status-red text-status-red hover:bg-status-red/10',
  sub: 'rk-heading-sm mb-3',
  history: 'divide-y divide-border-light',
  item: 'flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3',
  itemMain: 'min-w-0 flex-1',
  itemTitle: 'text-[14px] font-medium text-text-main',
  itemMeta: 'mt-0.5 text-[13px] leading-snug text-text-secondary',
  itemNote: 'mt-1 text-[13px] leading-snug text-text-secondary',
  lift: 'rk-btn rk-btn-ghost !h-9 text-[13px]',
  empty: 'px-4 py-5 text-[14px] text-text-secondary',
  list: 'rk-card divide-y divide-border-light',
};

const KINDS: { value: SanctionKind; label: string; hint: string }[] = [
  { value: 'WARNING', label: 'Warning', hint: 'Private notice the member has to read.' },
  { value: 'SUSPENSION', label: 'Suspension', hint: 'Signed out for 3 to 30 days.' },
  { value: 'BAN', label: 'Permanent ban', hint: 'Account closed. Admins only.' },
];

const day = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function kindLabel(sanction: Sanction): string {
  if (sanction.kind === 'WARNING') return 'Warning';
  if (sanction.kind === 'BAN') return 'Permanent ban';
  return 'Suspension';
}

function stateOf(sanction: Sanction): string {
  if (sanction.kind === 'WARNING') return sanction.seen ? 'read' : 'not read yet';
  if (sanction.liftedAt) return `lifted ${day(sanction.liftedAt)}`;
  if (sanction.active) return sanction.expiresAt ? `until ${day(sanction.expiresAt)}` : 'in force';
  return sanction.expiresAt ? `ended ${day(sanction.expiresAt)}` : 'ended';
}

export default function SanctionsPanel({ isAdmin, target }: Props) {
  const [query, setQuery] = useState(target?.username ?? '');
  const [member, setMember] = useState<SanctionedUser | null>(null);
  const [recent, setRecent] = useState<Sanction[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [confirmBan, setConfirmBan] = useState(false);

  const [kind, setKind] = useState<SanctionKind>('WARNING');
  const [reason, setReason] = useState<ReportReason>(
    (REPORT_REASONS.find((r) => r.value === target?.reason)?.value ?? 'spoilers') as ReportReason,
  );
  const [days, setDays] = useState<number>(SUSPENSION_DAYS[0]);
  const [note, setNote] = useState('');

  const loadRecent = useCallback(() => {
    getRecentSanctions().then(setRecent).catch(() => undefined);
  }, []);

  const lookup = useCallback(async (username: string) => {
    const name = username.trim().replace(/^@/, '');
    if (!name) return;
    setLoading(true);
    setError('');
    try {
      setMember(await getUserSanctions(name));
    } catch (err) {
      setMember(null);
      setError(extractApiError(err, 'Could not find that member.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecent();
    if (target?.username) void lookup(target.username);
  }, [loadRecent, lookup, target?.username]);

  async function apply(event: FormEvent) {
    event.preventDefault();
    if (!member || saving) return;
    if (kind === 'BAN' && !confirmBan) {
      setConfirmBan(true);
      return;
    }
    setSaving(true);
    setError('');
    setDone('');
    try {
      await createSanction(member.user.username, {
        kind,
        reason,
        note,
        days: kind === 'SUSPENSION' ? days : undefined,
        postId: target && target.username === member.user.username ? target.postId : undefined,
      });
      setDone(
        kind === 'WARNING'
          ? `${member.user.username} will see the warning on their next visit.`
          : `${member.user.username} has been signed out everywhere.`,
      );
      setNote('');
      setConfirmBan(false);
      setKind('WARNING');
      await lookup(member.user.username);
      loadRecent();
    } catch (err) {
      setError(extractApiError(err, 'That did not work. Try again.'));
    } finally {
      setSaving(false);
    }
  }

  async function lift(sanction: Sanction) {
    setError('');
    setDone('');
    try {
      await liftSanction(sanction.sanctionId);
      if (member) await lookup(member.user.username);
      loadRecent();
    } catch (err) {
      setError(extractApiError(err, 'Could not lift it. Try again.'));
    }
  }

  const canLift = (sanction: Sanction) => sanction.active && (sanction.kind !== 'BAN' || isAdmin);

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Warnings and bans</h1>
      <p className={styles.intro}>
        The three steps from the site rules. A warning is a private notice, a suspension signs the member out for 3 to
        30 days, and a permanent ban closes the account: it is deleted 30 days later.
      </p>

      <form
        className={styles.search}
        onSubmit={(e) => {
          e.preventDefault();
          setDone('');
          void lookup(query);
        }}
      >
        <label className={styles.field}>
          <span className="rk-label">Member</span>
          <MemberSearch
            value={query}
            onChange={setQuery}
            onPick={(username) => {
              setDone('');
              void lookup(username);
            }}
          />
        </label>
        <button type="submit" className="rk-btn rk-btn-primary !h-[42px]" disabled={loading || !query.trim()}>
          Look up
        </button>
      </form>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {done && <p className={styles.ok} role="status">{done}</p>}
      {loading && <div className="flex justify-center py-10"><Spinner /></div>}

      {member && !loading && (
        <section className={styles.card}>
          <div className={styles.who}>
            <Avatar src={member.user.profileImage} username={member.user.username} size="sm" />
            <Link to={`/profile/${member.user.username}`} className={styles.name}>{member.user.username}</Link>
            <RoleTag role={member.user.role} />
            <span className={member.status === 'ACTIVE' ? styles.state : styles.stateBad}>
              {member.status === 'ACTIVE'
                ? 'In good standing'
                : member.status === 'BANNED'
                  ? 'Permanently banned'
                  : `Suspended until ${member.until ? day(member.until) : ''}`}
            </span>
          </div>

          <form className={styles.form} onSubmit={apply}>
            <div className={styles.kinds} role="radiogroup" aria-label="Action">
              {KINDS.map((option) => {
                const locked = option.value === 'BAN' && !isAdmin;
                return (
                  <label
                    key={option.value}
                    className={locked ? styles.kindOff : kind === option.value ? styles.kindOn : styles.kind}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <input
                        type="radio"
                        name="kind"
                        className="h-4 w-4 accent-[#FF9E00]"
                        checked={kind === option.value}
                        disabled={locked}
                        onChange={() => {
                          setKind(option.value);
                          setConfirmBan(false);
                        }}
                      />
                      {option.label}
                    </span>
                    <span className={styles.kindHint}>{option.hint}</span>
                  </label>
                );
              })}
            </div>

            <div className={styles.row}>
              <label className={styles.field}>
                <span className="rk-label">Reason</span>
                <select className={styles.select} value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
                  {REPORT_REASONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              {kind === 'SUSPENSION' && (
                <label className={`${styles.field} sm:max-w-[160px]`}>
                  <span className="rk-label">Length</span>
                  <select className={styles.select} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                    {SUSPENSION_DAYS.map((value) => (
                      <option key={value} value={value}>{value} days</option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <label className={styles.field}>
              <span className="rk-label">
                Note {kind === 'WARNING' ? 'the member will read' : 'for the team'} (optional)
              </span>
              <textarea
                className={styles.note}
                value={note}
                maxLength={280}
                onChange={(e) => setNote(e.target.value)}
                placeholder={kind === 'WARNING' ? 'What to do differently next time.' : 'What happened.'}
              />
            </label>

            <div className={styles.formFoot}>
              <span className={styles.about}>
                {target && target.username === member.user.username && target.postId
                  ? `Linked to reported post #${target.postId}.`
                  : ''}
              </span>
              <button
                type="submit"
                className={kind === 'WARNING' ? 'rk-btn rk-btn-primary' : styles.danger}
                disabled={saving}
              >
                {saving
                  ? 'Applying…'
                  : kind === 'WARNING'
                    ? 'Send warning'
                    : kind === 'SUSPENSION'
                      ? `Suspend for ${days} days`
                      : confirmBan
                        ? 'Yes, ban permanently'
                        : 'Ban permanently'}
              </button>
            </div>
          </form>

          {member.history.length === 0 ? (
            <p className={styles.empty}>No warnings or sanctions on record.</p>
          ) : (
            <ul className={styles.history}>
              {member.history.map((sanction) => (
                <li key={sanction.sanctionId} className={styles.item}>
                  <div className={styles.itemMain}>
                    <p className={styles.itemTitle}>
                      {kindLabel(sanction)} · {reasonLabel(sanction.reason)}
                    </p>
                    <p className={styles.itemMeta}>
                      {day(sanction.createdAt)} by {sanction.issuer ?? 'a former team member'} · {stateOf(sanction)}
                    </p>
                    {sanction.note && <p className={styles.itemNote}>“{sanction.note}”</p>}
                  </div>
                  {canLift(sanction) && (
                    <button type="button" className={styles.lift} onClick={() => void lift(sanction)}>
                      Lift
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <h2 className={styles.sub}>Latest actions</h2>
      {recent.length === 0 ? (
        <div className="rk-card p-6 text-[14px] text-text-secondary">Nobody has been warned or sanctioned yet.</div>
      ) : (
        <ul className={styles.list}>
          {recent.map((sanction) => (
            <li key={sanction.sanctionId} className={styles.item}>
              <div className={styles.itemMain}>
                <p className={styles.itemTitle}>
                  <button
                    type="button"
                    className="hover:text-primary"
                    onClick={() => {
                      setQuery(sanction.username ?? '');
                      setDone('');
                      void lookup(sanction.username ?? '');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    {sanction.username}
                  </button>{' '}
                  · {kindLabel(sanction)}
                </p>
                <p className={styles.itemMeta}>
                  {reasonLabel(sanction.reason)} · {day(sanction.createdAt)} by {sanction.issuer ?? 'a former team member'} ·{' '}
                  {stateOf(sanction)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
