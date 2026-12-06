import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '@/components/seo/Seo';
import Spinner from '@/components/ui/common/Spinner';
import PostCard from '@/components/ui/feed/PostCard';
import CommunityIcon from '@/components/community/CommunityIcon';
import ReportDialog from '@/components/ui/moderation/ReportDialog';
import { LinkStack, PinnedLinks } from '@/components/community/CommunityLinks';
import CommunitySettings from '@/components/community/CommunitySettings';
import MembersPanel from '@/components/community/MembersPanel';
import TagChip from '@/components/community/TagChip';
import { extractApiError } from '@/lib/apiErrors';
import { disableCommunity } from '@/lib/moderationService';
import { canModerate } from '@/lib/roles';
import {
  getCommunity,
  getCommunityPosts,
  joinCommunity,
  leaveCommunity,
  removeCommunityPost,
  ROLE_LABEL,
  type Community as CommunityData,
  type MemberCard,
} from '@/lib/communityService';
import { deletePost, likePost, toFeedPost, unlikePost } from '@/lib/postService';
import { useAuthStore } from '@/store/useAuthStore';
import type { Post } from '@/store/useFeedStore';
import CommunityChat from '@/components/community/CommunityChat';
import { usePostComposer } from '@/store/usePostComposer';

const styles = {
  page: 'mx-auto w-full max-w-[860px] px-4 pb-16 pt-6 font-gabarito md:px-6',
  // Con fondo: la imagen queda fija detras y la columna va sobre un velo para que se lea.
  backdrop: 'min-h-[calc(100vh-var(--header-height,70px))] bg-cover bg-fixed bg-center',
  pageOnBackdrop: 'min-h-[calc(100vh-var(--header-height,70px))] bg-app-bg/90',
  header: 'rk-card mb-4 overflow-hidden',
  banner: 'h-[120px] w-full bg-cover bg-center sm:h-[150px]',
  // The official community wears Rekko's own look: the Explore banner and the clouds at the foot.
  officialBackdrop:
    "min-h-[calc(100vh-var(--header-height,70px))] bg-[url('/rekko_clouds_fullhd.png')] bg-[length:100%_auto] bg-fixed bg-bottom bg-no-repeat",
  officialBanner: 'relative flex h-[120px] items-center overflow-hidden bg-[#FF8A00] sm:h-[150px]',
  officialClouds: 'pointer-events-none absolute inset-0 bg-[url("/bg-clouds-banner.png")] bg-cover bg-center',
  officialLogo: 'relative ml-[7%] w-[220px] max-w-[42vw] object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.18)]',
  officialSword:
    'absolute right-[7%] top-1/2 h-[96px] -translate-y-[42%] object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.2)] sm:h-[124px]',
  headBody: 'flex flex-wrap items-start gap-3.5 p-4',
  name: 'text-[24px] font-medium leading-tight text-text-main',
  meta: 'mt-1 text-[13px] text-text-secondary',
  text: 'mt-2 max-w-[60ch] whitespace-pre-line text-[14px] leading-snug text-text-main',
  actions: 'flex flex-wrap items-center gap-2',
  tabs: 'mb-4 flex flex-wrap gap-1.5',
  note: 'mb-3 text-[13px] text-text-secondary',
  strip: 'mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[13px] text-text-secondary',
  stripName: 'font-medium text-text-main',
  empty: 'rk-card p-6 text-[14px] text-text-secondary',
  disabled: 'mb-4 rounded-card border-[1.5px] border-status-red/50 bg-status-red/[0.06] p-4 text-[14px] leading-snug text-text-secondary',
  about: 'rk-card p-4',
  aboutText: 'whitespace-pre-line text-[14px] leading-relaxed text-text-main',
};

type Tab = 'posts' | 'chat' | 'members' | 'links' | 'about' | 'settings';
type CommunityFeedPost = Post & { member: MemberCard | null };

export default function Community() {
  const { slug = '' } = useParams<{ slug: string }>();
  const me = useAuthStore((s) => s.user);
  const openComposer = usePostComposer((s) => s.open);
  const published = usePostComposer((s) => s.published);

  const [community, setCommunity] = useState<CommunityData | null>(null);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();
  // ?tab=settings: a donde vuelve Discord tras anadir el bot.
  const [tab, setTab] = useState<Tab>(() => {
    const asked = searchParams.get('tab');
    return asked === 'settings' || asked === 'chat' ? asked : 'posts';
  });
  const [note, setNote] = useState('');
  const [reporting, setReporting] = useState(false);
  const [posts, setPosts] = useState<CommunityFeedPost[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [postsLoading, setPostsLoading] = useState(true);
  const liking = useRef(new Set<string>());

  const load = useCallback(() => {
    return getCommunity(slug)
      .then((data) => {
        setCommunity(data);
        setError('');
      })
      .catch((err) => setError(extractApiError(err, 'Could not load this community.')));
  }, [slug]);

  useEffect(() => {
    setCommunity(null);
    load();
  }, [load, me?.username]);

  const loadPosts = useCallback(
    (target: number) => {
      setPostsLoading(true);
      return getCommunityPosts(slug, target)
        .then((res) => {
          const mapped = res.posts.map((post) => ({ ...toFeedPost(post), member: post.member }));
          setPosts((prev) => (target === 1 ? mapped : [...prev, ...mapped]));
          setPage(target);
          setPages(res.pagination.pages);
        })
        .catch(() => undefined)
        .finally(() => setPostsLoading(false));
    },
    [slug],
  );

  // Al entrar y cada vez que se publica algo desde el modal.
  useEffect(() => {
    loadPosts(1);
  }, [loadPosts, published]);

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>
          <p className="text-[18px] font-medium text-text-main">No community here</p>
          <p className="mt-1">{error}</p>
          <Link to="/communities" className="rk-link mt-3 inline-block">See all communities</Link>
        </div>
      </div>
    );
  }
  if (!community) return <div className="flex justify-center py-24"><Spinner /></div>;

  const role = community.membership?.role;
  // Settings y moderacion dependen de los permisos que den sus tags.
  const manages = community.permissions.length > 0;
  const moderates = community.permissions.includes('CONTENT');
  const isStaff = canModerate(me?.role);
  // Inhabilitada: el dueno solo ve el aviso; el equipo de Rekko, tambien los posts.
  const locked = Boolean(community.disabledAt) && !isStaff;

  async function disable() {
    const reason = window.prompt('Why is this community being disabled? Its owner will see this.');
    if (!reason || reason.trim().length < 3) return;
    try {
      await disableCommunity(slug, reason.trim());
      await load();
    } catch (err) {
      setNote(extractApiError(err, 'Could not disable the community.'));
    }
  }

  const maxMembers = community.limits.maxMembers;
  const full = maxMembers !== null && community.members >= maxMembers;
  const tagById = new Map(community.tags.map((tag) => [tag.tagId, tag]));
  // Settings solo existe para el equipo.
  const hasLinks = community.links.length > 0;
  const shown: Tab =
    (tab === 'settings' && !manages) || (tab === 'links' && !hasLinks) || (tab === 'chat' && !community.chat.enabled)
      ? 'posts'
      : tab;
  const tabs: { id: Tab; label: string }[] = [
    { id: 'posts', label: 'Posts' },
    ...(community.chat.enabled ? [{ id: 'chat' as Tab, label: 'Chat' }] : []),
    { id: 'members', label: `Members · ${community.members}` },
    ...(hasLinks ? [{ id: 'links' as Tab, label: 'Links' }] : []),
    { id: 'about', label: 'About' },
    ...(manages ? [{ id: 'settings' as Tab, label: 'Settings' }] : []),
  ];

  async function membership(action: 'join' | 'leave') {
    setNote('');
    try {
      await (action === 'join' ? joinCommunity(slug) : leaveCommunity(slug));
      await load();
    } catch (err) {
      setNote(extractApiError(err, 'That did not work. Try again.'));
    }
  }

  async function like(id: string) {
    const current = posts.find((p) => p.id === id);
    if (!current || liking.current.has(id)) return;
    liking.current.add(id);
    const set = (liked: boolean, likes: number) =>
      setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, liked, likes } : p)));
    set(!current.liked, current.liked ? Math.max(0, current.likes - 1) : current.likes + 1);
    try {
      await (current.liked ? unlikePost(Number(id)) : likePost(Number(id)));
    } catch {
      set(current.liked, current.likes);
    } finally {
      liking.current.delete(id);
    }
  }

  async function remove(id: string, asTeam: boolean) {
    try {
      await (asTeam ? removeCommunityPost(slug, Number(id)) : deletePost(Number(id)));
      setPosts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setNote(extractApiError(err, 'Could not remove the post.'));
    }
  }

  return (
    <div
      className={community.background ? styles.backdrop : community.official ? styles.officialBackdrop : undefined}
      style={community.background ? { backgroundImage: `url(${community.background})` } : undefined}
    >
    <div className={`${styles.page} ${community.background ? styles.pageOnBackdrop : ''}`}>
      <Seo title={community.name} description={community.description ?? `${community.name}, a community on Rekko.`} />

      <header className={styles.header} style={{ borderTop: `3px solid ${community.accentColor ?? '#FF9E00'}` }}>
        {community.banner ? (
          <div className={styles.banner} style={{ backgroundImage: `url(${community.banner})` }} />
        ) : community.official ? (
          <div className={styles.officialBanner} aria-hidden="true">
            <div className={styles.officialClouds} />
            <img src="/RekkoText.png" alt="" className={styles.officialLogo} />
            <img src="/RekkoSwordBanner.png" alt="" className={styles.officialSword} />
          </div>
        ) : null}
        <div className={styles.headBody}>
          <CommunityIcon name={community.name} icon={community.icon} accentColor={community.accentColor} size={64} />
          <div className="min-w-0 flex-1">
            <h1 className={styles.name}>{community.name}</h1>
            <p className={styles.meta}>
              {community.official && <span className="font-medium text-primary-dark">Official · </span>}
              {maxMembers === null ? `${community.members} members` : `${community.members} of ${maxMembers} members`} · started by{' '}
              <Link to={`/profile/${community.owner}`} className="rk-link">@{community.owner}</Link>
              {role ? ` · you are ${role === 'OWNER' ? 'the owner' : 'a member'}` : ''}
            </p>
            {community.description && <p className={styles.text}>{community.description}</p>}
            <PinnedLinks links={community.links} />
          </div>
          <div className={styles.actions}>
            {role && !community.disabledAt && (
              <button
                type="button"
                className="rk-btn rk-btn-primary"
                onClick={() => openComposer('POST', { slug: community.slug, name: community.name })}
              >
                New post
              </button>
            )}
            {!role && me && !community.disabledAt && (
              <button type="button" className="rk-btn rk-btn-primary" disabled={full} onClick={() => membership('join')}>
                {full ? 'Community full' : 'Join'}
              </button>
            )}
            {!me && <Link to="/login" className="rk-btn rk-btn-primary">Log in to join</Link>}
            {me && role !== 'OWNER' && !community.disabledAt && (
              <button type="button" className="rk-btn rk-btn-ghost" onClick={() => setReporting(true)}>
                Report
              </button>
            )}
            {isStaff && !community.disabledAt && (
              <button type="button" className="rk-btn rk-btn-ghost !text-status-red" onClick={disable}>
                Disable
              </button>
            )}
            {role && role !== 'OWNER' && !community.disabledAt && (
              <button
                type="button"
                className="rk-btn rk-btn-ghost"
                onClick={() => {
                  if (window.confirm(`Leave ${community.name}?`)) membership('leave');
                }}
              >
                Leave
              </button>
            )}
          </div>
        </div>
      </header>

      {reporting && <ReportDialog communitySlug={community.slug} onClose={() => setReporting(false)} />}

      {community.disabledAt && (
        <div className={styles.disabled} role="status">
          <p className="font-medium text-text-main">This community is disabled</p>
          <p className="mt-1">
            The Rekko team has disabled it{community.disabledReason ? `: ${community.disabledReason}` : '.'} Nobody can
            see it or post in it until an admin reviews the case.
          </p>
        </div>
      )}

      {note && <p className={styles.note} role="status">{note}</p>}

      {!locked && (
      <>
      <div className={styles.tabs} role="tablist" aria-label="Community sections">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={shown === item.id}
            className={`rk-chip ${shown === item.id ? 'rk-chip-on' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {shown === 'posts' && (
        <div className="flex flex-col gap-4">
          {posts.map((post) => {
            const mine = post.user === me?.username;
            const member = post.member;
            const showStrip = member && (member.alias || member.tagIds.length > 0 || member.role !== 'MEMBER');
            return (
              <div key={post.id}>
                {(showStrip || (moderates && !mine)) && (
                  <div className={styles.strip}>
                    {member?.alias && <span className={styles.stripName}>{member.alias}</span>}
                    {member && member.role !== 'MEMBER' && <span>{ROLE_LABEL[member.role]}</span>}
                    {member?.tagIds.map((id) => {
                      const tag = tagById.get(id);
                      return tag ? <TagChip key={id} tag={tag} /> : null;
                    })}
                    {moderates && !mine && (
                      <button
                        type="button"
                        className="ml-auto text-status-red hover:underline"
                        onClick={() => {
                          if (window.confirm('Remove this post from the community?')) remove(post.id, true);
                        }}
                      >
                        Remove post
                      </button>
                    )}
                  </div>
                )}
                <PostCard post={post} onLike={like} onDelete={(id) => remove(id, false)} />
              </div>
            );
          })}
          {postsLoading && <div className="flex justify-center py-8"><Spinner /></div>}
          {!postsLoading && posts.length === 0 && (
            <p className={styles.empty}>
              {role ? 'Nothing posted yet. Start the conversation.' : 'Nothing posted yet. Join to write the first post.'}
            </p>
          )}
          {!postsLoading && page < pages && (
            <div className="flex justify-center">
              <button type="button" className="rk-btn rk-btn-ghost" onClick={() => loadPosts(page + 1)}>
                Show more
              </button>
            </div>
          )}
        </div>
      )}

      {shown === 'chat' && <CommunityChat community={community} onJoin={() => membership('join')} />}

      {shown === 'members' && <MembersPanel community={community} onChanged={load} />}

      {shown === 'links' && <LinkStack links={community.links} accentColor={community.accentColor} />}

      {shown === 'about' && (
        <div className={styles.about}>
          <h2 className="rk-heading-sm mb-4">Rules</h2>
          <p className={styles.aboutText}>{community.rules || 'This community has not written its rules yet. The Rekko rules apply.'}</p>
          {community.tags.length > 0 && (
            <>
              <h2 className="rk-heading-sm mb-4 mt-6">Tags</h2>
              <div className="flex flex-wrap gap-1.5">
                {community.tags.map((tag) => (
                  <TagChip key={tag.tagId} tag={tag} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {shown === 'settings' && <CommunitySettings community={community} onChanged={load} />}
      </>
      )}
    </div>
    </div>
  );
}
