import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import Spinner from '@/components/ui/common/Spinner';
import CommunityIcon from '@/components/community/CommunityIcon';
import { extractApiError } from '@/lib/apiErrors';
import {
  deleteCommunityAsAdmin,
  disableCommunity,
  dismissCommunityReports,
  enableCommunity,
  getCommunityQueue,
  reasonLabel,
  type QueuedCommunity,
} from '@/lib/moderationService';

const styles = {
  root: 'max-w-[860px] px-4 py-6 font-gabarito md:px-8 md:py-8',
  title: 'rk-heading !text-[26px]',
  intro: 'mb-6 mt-3 max-w-[62ch] text-[14px] leading-snug text-text-secondary',
  search: 'mb-5 flex flex-col gap-1',
  bar: 'mb-3 flex items-center justify-between gap-3 text-[13px] text-text-secondary',
  list: 'rk-card divide-y divide-border-light',
  row: 'flex flex-col gap-3 p-4 sm:flex-row sm:items-start',
  body: 'min-w-0 flex-1',
  state: 'mb-1 text-[12px] font-semibold text-status-red',
  name: 'text-[16px] font-medium leading-snug text-text-main',
  meta: 'mt-0.5 text-[13px] text-text-secondary',
  excerpt: 'mt-1.5 line-clamp-2 text-[13px] leading-snug text-text-secondary',
  reasons: 'mt-2 flex flex-wrap gap-1.5',
  reason: 'rounded-[4px] border border-border px-1.5 py-0.5 text-[12px] text-text-main',
  notes: 'mt-2 flex flex-col gap-1 border-l-2 border-border-light pl-3 text-[13px] leading-snug text-text-secondary',
  actions: 'flex flex-shrink-0 flex-row flex-wrap gap-2 sm:w-[148px] sm:flex-col',
  ghost: 'rk-btn rk-btn-ghost !h-9 gap-1.5 text-[13px]',
  danger: 'rk-btn !h-9 border-[1.5px] border-status-red text-[13px] text-status-red hover:bg-status-red/10',
  reasonBox: 'mt-3 flex flex-col gap-2 rounded-card border border-border-light p-3',
  empty: 'rk-card p-8 text-center text-[14px] text-text-secondary',
  error: 'mb-4 rounded-card border border-status-red/40 px-4 py-3 text-[13px] text-status-red',
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/**
 * Comunidades reportadas o inhabilitadas. Un moderador puede descartar los
 * reportes o inhabilitar; reabrir o borrar queda para los admins.
 */
export default function CommunitiesPanel({ isAdmin }: { isAdmin: boolean }) {
  const [items, setItems] = useState<QueuedCommunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  // Fila con una confirmacion abierta: escribir el motivo o confirmar el borrado.
  const [asking, setAsking] = useState<{ slug: string; action: 'disable' | 'delete' } | null>(null);
  const [reason, setReason] = useState('');

  // Con texto, la lista pasa de "la cola" a "lo que coincide": asi se puede
  // gestionar una comunidad que nadie ha reportado.
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const term = search.trim();
    const timer = window.setTimeout(() => setQuery(term.length >= 2 ? term : ''), 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await getCommunityQueue(query));
    } catch (err) {
      setError(extractApiError(err, 'Could not load the communities.'));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(slug: string, action: () => Promise<unknown>) {
    setBusy(slug);
    setError('');
    try {
      await action();
      setAsking(null);
      setReason('');
      await load();
    } catch (err) {
      setError(extractApiError(err, 'That did not work. Try again.'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Communities</h1>
      <p className={styles.intro}>
        Reported communities, and the ones that are disabled. Disabling hides a community from everyone but its owner
        and the team, and nobody can post in it.{' '}
        {isAdmin
          ? 'As an admin you decide what happens next: bring it back or delete it for good.'
          : 'After that the case goes to the admins, who can bring it back or delete it.'}
      </p>

      <label className={styles.search}>
        <span className="rk-label">Find a community</span>
        <input
          type="search"
          className="rk-input h-[42px]"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or address to manage any community"
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      {error && <p className={styles.error} role="alert">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : items.length === 0 ? (
        <div className={styles.empty}>
          {query
            ? `No community matches “${query}”.`
            : 'Nothing to review. No community is reported or disabled.'}
        </div>
      ) : (
        <>
          <div className={styles.bar}>
            <span>
              {query
                ? `${items.length === 1 ? '1 community matches' : `${items.length} communities match`} “${query}”`
                : `${items.length === 1 ? '1 community' : `${items.length} communities`} to look at`}
            </span>
            <button type="button" className="rk-link text-[13px]" onClick={load}>Refresh</button>
          </div>
          <ul className={styles.list}>
            {items.map((item) => {
              const isBusy = busy === item.slug;
              const open = asking?.slug === item.slug ? asking.action : null;
              return (
                <li key={item.slug} className={styles.row}>
                  <CommunityIcon name={item.name} icon={item.icon} accentColor={item.accentColor} size={56} />
                  <div className={styles.body}>
                    {item.disabledAt && (
                      <p className={styles.state}>
                        Disabled {day(item.disabledAt)}
                        {item.disabledBy ? ` by ${item.disabledBy}` : ''}
                        {isAdmin ? ' · waiting for your decision' : ' · with the admins'}
                      </p>
                    )}
                    <p className={styles.name}>{item.name}</p>
                    <p className={styles.meta}>
                      <Link to={`/profile/${item.owner}`} className="hover:text-primary">{item.owner}</Link>
                      {' · '}
                      {plural(item.members, 'member')}
                      {' · '}
                      {plural(item.posts, 'post')}
                      {item.reports > 0 && ` · ${plural(item.reports, 'report')}`}
                      {item.lastReportAt && ` · last ${day(item.lastReportAt)}`}
                    </p>
                    {item.disabledReason && <p className={styles.excerpt}>Reason given: {item.disabledReason}</p>}
                    {!item.disabledReason && item.description && <p className={styles.excerpt}>{item.description}</p>}
                    {item.reasons.length > 0 && (
                      <div className={styles.reasons}>
                        {item.reasons.map((value) => (
                          <span key={value} className={styles.reason}>{reasonLabel(value)}</span>
                        ))}
                      </div>
                    )}
                    {item.notes.length > 0 && (
                      <div className={styles.notes}>
                        {item.notes.map((note, index) => <p key={index}>“{note}”</p>)}
                      </div>
                    )}

                    {open === 'disable' && (
                      <form
                        className={styles.reasonBox}
                        onSubmit={(event) => {
                          event.preventDefault();
                          void run(item.slug, () => disableCommunity(item.slug, reason.trim()));
                        }}
                      >
                        <label className="rk-label !mb-0" htmlFor={`reason-${item.slug}`}>
                          Why is it being disabled? The owner will see this.
                        </label>
                        <input
                          id={`reason-${item.slug}`}
                          className="rk-input"
                          minLength={3}
                          maxLength={280}
                          required
                          autoFocus
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                        />
                        <div className="flex gap-2">
                          <button type="submit" className={styles.danger} disabled={isBusy}>
                            {isBusy ? 'Disabling…' : 'Disable community'}
                          </button>
                          <button type="button" className={styles.ghost} onClick={() => setAsking(null)}>Cancel</button>
                        </div>
                      </form>
                    )}
                    {open === 'delete' && (
                      <div className={styles.reasonBox}>
                        <p className="text-[13px] leading-snug text-text-main">
                          Delete {item.name} for good? Its posts, members, tags and links go with it. This cannot be undone.
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className={styles.danger}
                            disabled={isBusy}
                            onClick={() => run(item.slug, () => deleteCommunityAsAdmin(item.slug))}
                          >
                            {isBusy ? 'Deleting…' : 'Yes, delete it'}
                          </button>
                          <button type="button" className={styles.ghost} onClick={() => setAsking(null)}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={styles.actions}>
                    <Link to={`/c/${item.slug}`} target="_blank" className={styles.ghost}>
                      Open <ExternalLink size={13} />
                    </Link>
                    {!item.disabledAt && (
                      <>
                        {item.reports > 0 && (
                          <button
                            type="button"
                            className={styles.ghost}
                            disabled={isBusy}
                            onClick={() => run(item.slug, () => dismissCommunityReports(item.slug))}
                          >
                            Keep community
                          </button>
                        )}
                        <button
                          type="button"
                          className={styles.danger}
                          onClick={() => {
                            setReason('');
                            setAsking({ slug: item.slug, action: 'disable' });
                          }}
                        >
                          Disable
                        </button>
                      </>
                    )}
                    {item.disabledAt && isAdmin && (
                      <button
                        type="button"
                        className={styles.ghost}
                        disabled={isBusy}
                        onClick={() => run(item.slug, () => enableCommunity(item.slug))}
                      >
                        Bring it back
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        className={styles.danger}
                        onClick={() => setAsking({ slug: item.slug, action: 'delete' })}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
