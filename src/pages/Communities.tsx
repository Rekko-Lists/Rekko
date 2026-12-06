import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import Seo from '@/components/seo/Seo';
import Spinner from '@/components/ui/common/Spinner';
import CommunityIcon from '@/components/community/CommunityIcon';
import { extractApiError } from '@/lib/apiErrors';
import {
  createCommunity,
  listCommunities,
  myCommunities,
  ROLE_LABEL,
  type CommunitySummary,
} from '@/lib/communityService';
import { useAuthStore } from '@/store/useAuthStore';

const styles = {
  page: 'mx-auto w-full max-w-[1080px] px-4 pb-16 pt-6 font-gabarito md:px-6',
  head: 'mb-6 flex flex-wrap items-end justify-between gap-3',
  sub: 'mt-3 max-w-[60ch] text-[14px] leading-snug text-text-secondary',
  section: 'mb-8',
  sectionHead: 'mb-3 flex flex-wrap items-center justify-between gap-3',
  grid: 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3',
  item: 'rk-card flex items-start gap-3 p-3.5 transition-colors hover:border-text-secondary',
  itemName: 'truncate text-[16px] font-medium leading-tight text-text-main',
  itemMeta: 'mt-1 text-[12px] text-text-secondary',
  itemText: 'mt-1.5 line-clamp-2 text-[13px] leading-snug text-text-secondary',
  search: 'relative w-full sm:w-[260px]',
  searchIcon: 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted',
  form: 'rk-card mb-8 max-w-[560px] p-4',
  formRow: 'mb-3',
  formActions: 'flex items-center gap-2',
  error: 'mb-3 text-[13px] text-status-red',
  empty: 'rk-card p-6 text-[14px] text-text-secondary',
};

function CommunityCard({ community }: { community: CommunitySummary }) {
  return (
    <Link to={`/c/${community.slug}`} className={styles.item}>
      <CommunityIcon name={community.name} icon={community.icon} accentColor={community.accentColor} />
      <div className="min-w-0 flex-1">
        <p className={styles.itemName}>{community.name}</p>
        <p className={styles.itemMeta}>
          {community.members === 1 ? '1 member' : `${community.members} members`}
          {community.role && community.role !== 'MEMBER' ? ` · ${ROLE_LABEL[community.role]}` : ''}
          {community.disabled && <span className="text-status-red"> · Disabled</span>}
        </p>
        {community.description && <p className={styles.itemText}>{community.description}</p>}
      </div>
    </Link>
  );
}

export default function Communities() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [mine, setMine] = useState<CommunitySummary[]>([]);
  const [all, setAll] = useState<CommunitySummary[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return setMine([]);
    const controller = new AbortController();
    myCommunities(controller.signal).then(setMine).catch(() => undefined);
    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listCommunities(page, search, controller.signal)
      .then((res) => {
        setAll((prev) => (page === 1 ? res.communities : [...prev, ...res.communities]));
        setPages(res.pagination.pages);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, search]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const slug = await createCommunity(name.trim(), description.trim());
      navigate(`/c/${slug}`);
    } catch (err) {
      setError(extractApiError(err, 'Could not create the community.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <Seo title="Communities" description="Small anime communities inside Rekko, each with its own posts, members and tags." />

      <div className={styles.head}>
        <div>
          <h1 className="rk-heading !text-[26px]">Communities</h1>
          <p className={styles.sub}>
            Small groups with their own posts, members and tags. What is posted inside one stays there.
          </p>
        </div>
        {user && !creating && (
          <button type="button" className="rk-btn rk-btn-primary gap-2" onClick={() => setCreating(true)}>
            <Plus size={16} /> New community
          </button>
        )}
      </div>

      {creating && (
        <form className={styles.form} onSubmit={submit}>
          <h2 className="rk-heading-sm mb-4">New community</h2>
          <div className={styles.formRow}>
            <label className="rk-label" htmlFor="community-name">Name</label>
            <input
              id="community-name"
              className="rk-input w-full"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={3}
              maxLength={60}
              required
              autoFocus
            />
          </div>
          <div className={styles.formRow}>
            <label className="rk-label" htmlFor="community-description">What is it about? (optional)</label>
            <textarea
              id="community-description"
              className="rk-input h-auto w-full py-2"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.formActions}>
            <button type="submit" className="rk-btn rk-btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create community'}
            </button>
            <button type="button" className="rk-btn rk-btn-ghost" onClick={() => setCreating(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {mine.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className="rk-heading-sm">Yours</h2>
          </div>
          <div className={styles.grid}>
            {mine.map((community) => (
              <CommunityCard key={community.slug} community={community} />
            ))}
          </div>
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className="rk-heading-sm">All communities</h2>
          <div className={styles.search}>
            <Search size={15} className={styles.searchIcon} />
            <input
              className="rk-input w-full !pl-9"
              placeholder="Search communities"
              aria-label="Search communities"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        {all.length > 0 && (
          <div className={styles.grid}>
            {all.map((community) => (
              <CommunityCard key={community.slug} community={community} />
            ))}
          </div>
        )}
        {loading && <div className="flex justify-center py-10"><Spinner /></div>}
        {!loading && all.length === 0 && (
          <p className={styles.empty}>
            {search ? `No community matches "${search}".` : 'There are no communities yet. Start the first one.'}
          </p>
        )}
        {!loading && page < pages && (
          <div className="mt-4 flex justify-center">
            <button type="button" className="rk-btn rk-btn-ghost" onClick={() => setPage((p) => p + 1)}>
              Show more
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
