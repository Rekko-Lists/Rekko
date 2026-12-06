import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import Spinner from '@/components/ui/common/Spinner';
import { extractApiError } from '@/lib/apiErrors';
import { deletePost } from '@/lib/postService';
import { setPostSpoiler } from '@/lib/spoilers';
import {
  dismissReports,
  getReportedPosts,
  reasonLabel,
  type ReportedPost,
} from '@/lib/moderationService';

const styles = {
  root: 'max-w-[860px] px-4 py-6 font-gabarito md:px-8 md:py-8',
  title: 'rk-heading !text-[26px]',
  intro: 'mb-6 mt-3 max-w-[60ch] text-[14px] leading-snug text-text-secondary',
  bar: 'mb-3 flex items-center justify-between gap-3 text-[13px] text-text-secondary',
  list: 'rk-card divide-y divide-border-light',
  row: 'flex flex-col gap-3 p-4 sm:flex-row sm:items-start',
  thumb: 'h-[72px] w-[72px] flex-shrink-0 rounded-card border border-border-light object-cover',
  body: 'min-w-0 flex-1',
  priority: 'mb-1 text-[12px] font-semibold text-primary-dark',
  postTitle: 'text-[16px] font-medium leading-snug text-text-main',
  meta: 'mt-0.5 text-[13px] text-text-secondary',
  excerpt: 'mt-1.5 line-clamp-2 text-[13px] leading-snug text-text-secondary',
  reasons: 'mt-2 flex flex-wrap gap-1.5',
  reason: 'rounded-[4px] border border-border px-1.5 py-0.5 text-[12px] text-text-main',
  notes: 'mt-2 flex flex-col gap-1 border-l-2 border-border-light pl-3 text-[13px] leading-snug text-text-secondary',
  actions: 'flex flex-shrink-0 flex-row gap-2 sm:w-[132px] sm:flex-col',
  open: 'rk-btn rk-btn-ghost !h-9 gap-1.5 text-[13px]',
  dismiss: 'rk-btn rk-btn-ghost !h-9 text-[13px]',
  remove: 'rk-btn !h-9 border-[1.5px] border-status-red text-[13px] text-status-red hover:bg-status-red/10',
  empty: 'rk-card p-8 text-center text-[14px] text-text-secondary',
  error: 'mb-4 rounded-card border border-status-red/40 px-4 py-3 text-[13px] text-status-red',
  pager: 'mt-4 flex items-center justify-between text-[13px] text-text-secondary',
};

function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

interface Props {
  onSanction?: (target: { username: string; postId?: number; reason?: string }) => void;
}

export default function ReportsPanel({ onSanction }: Props) {
  const [posts, setPosts] = useState<ReportedPost[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(async (target: number) => {
    setLoading(true);
    setError('');
    try {
      const data = await getReportedPosts(target);
      setPosts(data.posts);
      setPages(data.pages);
      setTotal(data.total);
      setPage(data.page);
    } catch (err) {
      setError(extractApiError(err, 'Could not load the reports.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1);
  }, [load]);

  async function resolve(postId: number, action: 'dismiss' | 'remove' | 'spoiler') {
    setBusyId(postId);
    setError('');
    try {
      // Borrar el post arrastra sus reportes (cascade en la base de datos).
      if (action === 'remove') await deletePost(postId);
      else if (action === 'spoiler') {
        // Marcarlo resuelve los reportes por spoilers; si habia otros
        // motivos el post sigue en la cola.
        await setPostSpoiler(postId, true);
        const reported = posts.find((p) => p.postId === postId);
        if (reported && reported.reasons.some((reason) => reason !== 'spoilers')) {
          await load(page);
          return;
        }
      } else await dismissReports(postId);
      setConfirmId(null);
      const left = posts.filter((p) => p.postId !== postId);
      if (left.length === 0 && total > 1) await load(Math.max(1, page - (page === pages ? 1 : 0)));
      else {
        setPosts(left);
        setTotal((t) => Math.max(0, t - 1));
      }
    } catch (err) {
      setError(extractApiError(err, 'That did not work. Try again.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Reports</h1>
      <p className={styles.intro}>
        One row per reported post, however many people reported it. Posts flagged by collaborators come first,
        then the most reported.
      </p>

      {error && <p className={styles.error} role="alert">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : posts.length === 0 ? (
        <div className={styles.empty}>Nothing to review. The queue is empty.</div>
      ) : (
        <>
          <div className={styles.bar}>
            <span>{count(total, 'post')} waiting</span>
            <button type="button" className="rk-link text-[13px]" onClick={() => load(page)}>Refresh</button>
          </div>
          <ul className={styles.list}>
            {posts.map((post) => (
              <li key={post.postId} className={styles.row}>
                {post.photo && <img src={post.photo} alt="" className={styles.thumb} loading="lazy" />}
                <div className={styles.body}>
                  {post.collaboratorReports > 0 && (
                    <p className={styles.priority}>
                      Flagged by {count(post.collaboratorReports, 'collaborator')}
                    </p>
                  )}
                  <p className={styles.postTitle}>{post.title || 'Untitled post'}</p>
                  <p className={styles.meta}>
                    {post.author ? (
                      <Link to={`/profile/${post.author}`} className="hover:text-primary">{post.author}</Link>
                    ) : 'Deleted user'}
                    {' · '}
                    {post.type === 'RECOMMENDATION' ? 'Recommendation' : 'Post'}
                    {post.spoiler ? ' · marked as spoiler' : ''}
                    {' · '}
                    {count(post.reports, 'report')}
                    {' · last '}
                    {new Date(post.lastReportAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </p>
                  {post.description && <p className={styles.excerpt}>{post.description}</p>}
                  <div className={styles.reasons}>
                    {post.reasons.map((reason) => (
                      <span key={reason} className={styles.reason}>{reasonLabel(reason)}</span>
                    ))}
                  </div>
                  {post.notes.length > 0 && (
                    <div className={styles.notes}>
                      {post.notes.map((note, i) => <p key={i}>“{note}”</p>)}
                    </div>
                  )}
                </div>
                <div className={styles.actions}>
                  <Link to={`/post/${post.postId}`} target="_blank" className={styles.open}>
                    Open <ExternalLink size={13} />
                  </Link>
                  {confirmId === post.postId ? (
                    <>
                      <button
                        type="button"
                        className={styles.remove}
                        disabled={busyId === post.postId}
                        onClick={() => resolve(post.postId, 'remove')}
                      >
                        {busyId === post.postId ? 'Removing…' : 'Yes, remove'}
                      </button>
                      <button type="button" className={styles.dismiss} onClick={() => setConfirmId(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {post.reasons.includes('spoilers') && !post.spoiler && (
                        <button
                          type="button"
                          className={styles.dismiss}
                          disabled={busyId === post.postId}
                          onClick={() => resolve(post.postId, 'spoiler')}
                        >
                          Mark spoiler
                        </button>
                      )}
                      {post.author && onSanction && (
                        <button
                          type="button"
                          className={styles.dismiss}
                          onClick={() =>
                            onSanction({ username: post.author!, postId: post.postId, reason: post.reasons[0] })
                          }
                        >
                          Warn author
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.dismiss}
                        disabled={busyId === post.postId}
                        onClick={() => resolve(post.postId, 'dismiss')}
                      >
                        Keep post
                      </button>
                      <button type="button" className={styles.remove} onClick={() => setConfirmId(post.postId)}>
                        Remove post
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className={styles.pager}>
              <button type="button" className="rk-btn rk-btn-ghost !h-9" disabled={page <= 1} onClick={() => load(page - 1)}>
                Previous
              </button>
              <span>Page {page} of {pages}</span>
              <button type="button" className="rk-btn rk-btn-ghost !h-9" disabled={page >= pages} onClick={() => load(page + 1)}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
