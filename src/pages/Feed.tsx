import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isStaff } from '@/lib/roles';
import { useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/useMediaQuery";
import PostCard from "@/components/ui/feed/PostCard";
import NewsWidget from "@/components/ui/feed/widgets/NewsWidget";
import Avatar from "@/components/ui/common/Avatar";
import { usePostComposer } from "@/store/usePostComposer";
import ReputationLeaderboard from "@/components/ui/feed/ReputationLeaderboard";
import PopularRecommendationsCard from "@/components/ui/feed/PopularRecommendationsCard";
import SiteLinks from "@/components/ui/common/SiteLinks";
import { useFeedStore } from "@/store/useFeedStore";
import type { RecommendationItem } from "@/components/ui/feed/PopularRecommendationsCard";
import type { SiteLinkItem } from "@/components/ui/common/SiteLinks";
import { useAuthStore } from "@/store/useAuthStore";
import { extractApiError } from "@/lib/apiErrors";
import {
  deletePost,
  getPopularPosts,
  getPosts,
  likePost,
  toFeedPost,
  unlikePost,
  type PostType,
} from "@/lib/postService";
import { getTopReputationUsers } from "@/lib/userService";
import AnimeListWidget from "@/components/ui/feed/widgets/AnimeListWidget";
import Seo from "@/components/seo/Seo";
import {
  itemListJsonLd,
  organizationJsonLd,
  pageJsonLd,
  websiteJsonLd,
} from "@/components/seo/jsonLd";
import { seoPages } from "@/components/seo/pages";
import {
  getAiringTodayAnimes,
  getPopularAnimes,
  getPopularUpcomingAnimes,
  getTopAiringAnimes,
  getTopSeasonalAnimes,
  getTopUpcomingAnimes,
} from "@/lib/animeService";

const FEED_LIMIT = 10;
// On mobile a widget is interleaved into the feed after every N posts (Reddit-style)
const MOBILE_WIDGET_EVERY = 3;

const SITE_LINKS: SiteLinkItem[] = [
  {
    label: "Rules of the site",
    icon: "Book",
    href: "/rules",
  },
  {
    label: "About",
    icon: "Book",
    href: "/about",
  },
  {
    label: "FAQ",
    icon: "Question",
    href: "/faq",
  },
];

const ADMIN_LINK: SiteLinkItem = {
  label: "Admin Panel",
  icon: "Shield",
  href: "/admin",
};

type FeedFilter = "ALL" | PostType;

const FILTERS: { value: FeedFilter; label: string }[] = [
  { value: "ALL", label: "Everything" },
  { value: "RECOMMENDATION", label: "Recommendations" },
  { value: "POST", label: "Posts" },
];

const styles = {
  page: "mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-5 px-3 pb-8 pt-4 font-gabarito lg:grid-cols-[250px_minmax(0,1fr)_280px] lg:gap-6 lg:px-6 lg:pt-5",
  sidebar: "hidden flex-col gap-4 lg:sticky lg:top-[calc(var(--header-height,70px)+20px)] lg:flex lg:max-h-[calc(100vh-var(--header-height,70px)-32px)] lg:self-start lg:overflow-y-auto",
  center: "mx-auto flex w-full min-w-0 max-w-[680px] flex-col gap-3",
  composer: "rk-card flex items-center gap-2.5 p-2.5",
  composerInput: "h-10 min-w-0 flex-1 cursor-pointer truncate rounded-btn bg-app-bg px-3 text-left text-sm text-text-muted hover:text-text-secondary",
  filters: "flex items-center gap-1.5 overflow-x-auto",
  state: "rk-card px-4 py-6 text-center text-sm text-text-muted",
  error: "rounded-card border-[1.5px] border-status-red/40 bg-surface px-4 py-6 text-center text-sm text-status-red",
  links: "px-1",
};

export default function Feed() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const posts = useFeedStore((s) => s.posts);
  const loading = useFeedStore((s) => s.loading);
  const hasMore = useFeedStore((s) => s.hasMore);
  const setPosts = useFeedStore((s) => s.setPosts);
  const appendPosts = useFeedStore((s) => s.appendPosts);
  const setLoading = useFeedStore((s) => s.setLoading);
  const setHasMore = useFeedStore((s) => s.setHasMore);
  const toggleLike = useFeedStore((s) => s.toggleLike);
  const updatePost = useFeedStore((s) => s.updatePost);
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = Boolean(user);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FeedFilter>("ALL");
  const openComposer = usePostComposer((s) => s.open);
  const published = usePostComposer((s) => s.published);
  const [leaderboard, setLeaderboard] = useState<
    { rank: number; user: string; hearts: number; avatar?: string }[]
  >([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingPagesRef = useRef(new Set<number>());
  const likingPostsRef = useRef(new Set<string>());
  const randomWidgetLoaders = useMemo(
    () => [
      {
        key: "seasonal",
        title: "Seasonal animes",
        load: (signal?: AbortSignal) => getTopSeasonalAnimes(5, signal),
        onViewMore: () => navigate("/animes?season=current"),
      },
      {
        key: "popular",
        title: "Popular animes",
        load: (signal?: AbortSignal) => getPopularAnimes(5, signal),
      },
      {
        key: "airing-today",
        title: "Airing today",
        load: (signal?: AbortSignal) => getAiringTodayAnimes(5, signal),
        showBroadcastTime: true,
      },
      {
        key: "top-upcoming",
        title: "Top upcoming",
        load: (signal?: AbortSignal) => getTopUpcomingAnimes(5, signal),
      },
      {
        key: "popular-upcoming",
        title: "Popular upcoming",
        load: (signal?: AbortSignal) => getPopularUpcomingAnimes(5, signal),
      },
      {
        key: "top-airing",
        title: "Top airing",
        load: (signal?: AbortSignal) => getTopAiringAnimes(5, signal),
      },
    ],
    [navigate],
  );
  const randomWidgets = useMemo(() => {
    const shuffled = [...randomWidgetLoaders].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 2);
  }, [randomWidgetLoaders]);

  const loadPosts = useCallback(
    async (targetPage: number, signal?: AbortSignal) => {
      if (loadingPagesRef.current.has(targetPage)) return;
      loadingPagesRef.current.add(targetPage);
      setLoading(true);
      setError(null);

      try {
        const result = await getPosts(
          {
            page: targetPage,
            limit: FEED_LIMIT,
            sortField: "createdAt",
            sortOrder: "desc",
            ...(filter !== "ALL" ? { filters: { "type[eq]": filter } } : {}),
          },
          signal,
        );
        const normalized = result.posts.map(toFeedPost);

        if (targetPage === 1) setPosts(normalized);
        else appendPosts(normalized);

        setPage(result.pagination.page);
        setHasMore(result.pagination.page < result.pagination.pages);
      } catch (err: unknown) {
        if (signal?.aborted) return;
        // The API answers 404 when a filter matches nothing: that is an empty feed, not a failure.
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 404 && targetPage === 1) setPosts([]);
        else setError(extractApiError(err));
        setHasMore(false);
      } finally {
        loadingPagesRef.current.delete(targetPage);
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [appendPosts, filter, setHasMore, setLoading, setPosts],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadPosts(1, controller.signal);
    return () => {
      controller.abort();
      loadingPagesRef.current.delete(1);
    };
  }, [loadPosts, published]);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!element) return;

    const observer = new IntersectionObserver((entries) => {
      const [entry] = entries;
      if (entry.isIntersecting && hasMore && !loading) {
        void loadPosts(page + 1);
      }
    }, { rootMargin: "500px" });

    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, loadPosts, loading, page]);

  useEffect(() => {
    const controller = new AbortController();

    getTopReputationUsers(4, controller.signal)
      .then((users) => {
        if (controller.signal.aborted) return;
        setLeaderboard(
          users.map((user, index) => ({
            rank: index + 1,
            user: user.username,
            hearts: user.reputation,
            avatar: user.profileImage ?? undefined,
          })),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setLeaderboard([]);
      });

    getPopularPosts(5, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRecommendations(
          result.map((post) => ({
            id: String(post.postId),
            title: post.title,
            cover: post.photo ?? post.animes[0]?.imgMedium,
            hearts: post.likes,
          })),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setRecommendations([]);
      });

    return () => controller.abort();
  }, []);

  async function handleDelete(id: string) {
    const postId = Number(id);
    if (!Number.isFinite(postId)) return;
    try {
      await deletePost(postId);
      setPosts(posts.filter((p) => p.id !== id));
    } catch {
      // silently ignore
    }
  }

  async function handleLike(id: string) {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (likingPostsRef.current.has(id)) return;

    const current = posts.find((post) => post.id === id);
    const postId = Number(id);
    if (!current || !Number.isFinite(postId)) return;

    likingPostsRef.current.add(id);
    toggleLike(id);

    try {
      const updated = current.liked ? await unlikePost(postId) : await likePost(postId);
      if (updated) updatePost(toFeedPost(updated));
    } catch {
      toggleLike(id);
    } finally {
      likingPostsRef.current.delete(id);
    }
  }

  const siteLinks = isStaff(user?.role) ? [...SITE_LINKS, ADMIN_LINK] : SITE_LINKS;

  // Mobile: widgets interleaved between posts (Reddit-style), rendered "flat"
  // (no card bg/border — content floats on the page background).
  const mobileWidgets: { key: string; node: ReactNode }[] = [];
  if (isMobile) {
    mobileWidgets.push({ key: "news", node: <NewsWidget limit={4} flat /> });
    if (randomWidgets[0]) {
      const { key, ...props } = randomWidgets[0];
      mobileWidgets.push({ key, node: <AnimeListWidget {...props} flat /> });
    }
    if (leaderboard.length > 0) {
      mobileWidgets.push({
        key: "leaderboard",
        node: (
          <ReputationLeaderboard
            entries={leaderboard}
            onViewMore={() => navigate("/leaderboard")}
            flat
          />
        ),
      });
    }
    if (recommendations.length > 0) {
      mobileWidgets.push({
        key: "recommendations",
        node: <PopularRecommendationsCard items={recommendations} flat />,
      });
    }
    if (randomWidgets[1]) {
      const { key, ...props } = randomWidgets[1];
      mobileWidgets.push({ key, node: <AnimeListWidget {...props} flat /> });
    }
  }

  const mobileFeedItems: ReactNode[] = [];
  if (isMobile) {
    let widgetIndex = 0;
    posts.forEach((post, index) => {
      mobileFeedItems.push(
        <PostCard key={post.id} post={post} onLike={handleLike} onDelete={handleDelete} />,
      );
      if ((index + 1) % MOBILE_WIDGET_EVERY === 0 && widgetIndex < mobileWidgets.length) {
        const widget = mobileWidgets[widgetIndex];
        widgetIndex += 1;
        mobileFeedItems.push(<div key={`widget-${widget.key}`}>{widget.node}</div>);
      }
    });
    // Con pocos posts no se alcanza el primer intervalo — mete al menos un widget
    if (posts.length > 0 && posts.length < MOBILE_WIDGET_EVERY && mobileWidgets.length > 0) {
      mobileFeedItems.push(
        <div key={`widget-${mobileWidgets[0].key}`}>{mobileWidgets[0].node}</div>,
      );
    }
  }

  return (
    <div className={styles.page}>
      <Seo
        title={seoPages.feed.title}
        description={seoPages.feed.description}
        canonicalPath={seoPages.feed.path}
        jsonLd={[
          websiteJsonLd(),
          organizationJsonLd(),
          pageJsonLd({
            type: seoPages.feed.schemaType,
            path: seoPages.feed.path,
            name: seoPages.feed.title,
            description: seoPages.feed.description,
          }),
          itemListJsonLd(
            "Latest Rekko posts",
            seoPages.feed.path,
            posts.slice(0, 10).map((post) => ({
              name: post.text.slice(0, 90) || "Rekko post",
              url: `/post/${post.id}`,
              image: post.userImage,
            })),
          ),
        ]}
      />
      <aside className={styles.sidebar}>
        <NewsWidget limit={5} />
        <div className={styles.links}>
          <SiteLinks items={siteLinks} />
        </div>
      </aside>

      <main className={styles.center}>
        {user && (
          <div className={styles.composer}>
            <Avatar src={user.profileImage} username={user.username} size="sm" />
            <button type="button" className={styles.composerInput} onClick={() => openComposer("POST")}>
              What are you watching, {user.username}?
            </button>
            <button type="button" className="rk-btn-amber" onClick={() => openComposer("RECOMMENDATION")}>
              Recommend
            </button>
          </div>
        )}

        <div className={styles.filters} role="tablist" aria-label="Feed filter">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={filter === option.value}
              className={`rk-chip ${filter === option.value ? "rk-chip-on" : ""}`}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {error && <p className={styles.error}>{error}</p>}
        {isMobile
          ? mobileFeedItems
          : posts.map((post) => (
              <PostCard key={post.id} post={post} onLike={handleLike} onDelete={handleDelete} />
            ))}
        {loading && <p className={styles.state}>Loading posts...</p>}
        {!loading && posts.length === 0 && !error && (
          <p className={styles.state}>
            {filter === "RECOMMENDATION" ? "No recommendations yet." : "Nothing here yet."}
          </p>
        )}
        {!error && <div ref={sentinelRef} />}
        {isMobile && (
          <div className="px-1 pb-2">
            <SiteLinks items={siteLinks} />
          </div>
        )}
      </main>

      <aside className={styles.sidebar}>
        <PopularRecommendationsCard items={recommendations} />
        {randomWidgets.map(({ key, ...props }) => (
          <AnimeListWidget key={key} {...props} />
        ))}
        <ReputationLeaderboard entries={leaderboard} onViewMore={() => navigate("/leaderboard")} />
      </aside>
    </div>
  );
}
