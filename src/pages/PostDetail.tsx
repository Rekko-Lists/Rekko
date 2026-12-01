import {
  FormEvent,
  UIEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { ArrowUp } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import {
  createComment,
  deletePost,
  getCommentThread,
  getPostById,
  getPopularPosts,
  likeComment,
  likePost,
  unlikeComment,
  unlikePost,
  type CommentData,
  type PostDetailData,
} from "@/lib/postService";
import { extractApiError } from "@/lib/apiErrors";
import { useAuthStore } from "@/store/useAuthStore";
import { getLatestAnimeNews, type AnimeNewsItem } from "@/lib/animeNewsService";
import type { RecommendationItem } from "@/components/ui/feed/PopularRecommendationsCard";
import PostDetailArticle from "@/components/ui/post-detail/PostDetailArticle";
import CommentComposer from "@/components/ui/post-detail/CommentComposer";
import CommentsVirtualList from "@/components/ui/post-detail/CommentsVirtualList";
import PostDetailSidebar from "@/components/ui/post-detail/PostDetailSidebar";
import Seo from "@/components/seo/Seo";
import { absoluteUrl, pageJsonLd } from "@/components/seo/jsonLd";

const COMMENTS_LIMIT = 30;

const styles = {
  page: "min-h-full bg-app-bg font-gabarito",
  shell:
    "mx-auto grid max-w-[1500px] grid-cols-1 gap-5 px-4 min-h-[calc(100vh-136px)] xl:grid-cols-[260px_minmax(0,920px)_260px] xl:px-[4%]",
  main: "min-w-0 border-x border-border bg-app-bg",
  state: "px-6 py-8 text-center text-text-muted",
  error: "px-6 py-8 text-center text-status-red",
  backTop:
    "fixed right-4 bottom-24 z-40 w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center shadow-card hover:bg-primary-dark transition-colors lg:right-[10%] lg:bottom-12",
};

function normalizeRelated(post: PostDetailData) {
  return post.animes.map((anime) => ({
    id: String(anime.malId),
    title: anime.name,
    cover: anime.imgMedium || anime.imgLarge || "",
  }));
}

/** Returns a new tree with the matching comment replaced by `updater(comment)`. */
function updateCommentInTree(
  list: CommentData[],
  commentId: number,
  updater: (comment: CommentData) => CommentData,
): CommentData[] {
  return list.map((comment) => {
    if (comment.commentId === commentId) return updater(comment);
    if (comment.replies?.length) {
      return { ...comment, replies: updateCommentInTree(comment.replies, commentId, updater) };
    }
    return comment;
  });
}

/** Returns a new tree with `reply` appended under the comment `parentId`. */
function insertReplyInTree(
  list: CommentData[],
  parentId: number,
  reply: CommentData,
): CommentData[] {
  return list.map((comment) => {
    if (comment.commentId === parentId) {
      return {
        ...comment,
        hasReplies: true,
        replyCount: (comment.replyCount ?? 0) + 1,
        replies: [...(comment.replies ?? []), reply],
      };
    }
    if (comment.replies?.length) {
      return { ...comment, replies: insertReplyInTree(comment.replies, parentId, reply) };
    }
    return comment;
  });
}

/** Finds a comment anywhere in the tree (used to read its current like state). */
function findCommentInTree(list: CommentData[], commentId: number): CommentData | undefined {
  for (const comment of list) {
    if (comment.commentId === commentId) return comment;
    if (comment.replies?.length) {
      const found = findCommentInTree(comment.replies, commentId);
      if (found) return found;
    }
  }
  return undefined;
}

export default function PostDetail() {
  const { postId: postIdParam } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const isAuthenticated = Boolean(currentUser);
  const postId = postIdParam ? Number(postIdParam) : NaN;

  const [post, setPost] = useState<PostDetailData | null>(null);
  const [comments, setComments] = useState<CommentData[]>([]);
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const [news, setNews] = useState<AnimeNewsItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [activeReplyId, setActiveReplyId] = useState<number | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const likingPostRef = useRef(false);
  const likingCommentsRef = useRef(new Set<number>());

  useEffect(() => {
    function handleWindowScroll() {
      setShowBackTop(
        window.scrollY > 240 || (viewportRef.current?.scrollTop ?? 0) > 240,
      );
    }

    handleWindowScroll();
    window.addEventListener("scroll", handleWindowScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleWindowScroll);
  }, []);

  useEffect(() => {
    if (!Number.isFinite(postId)) {
      setError("Invalid post ID");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    getPostById(postId, { page: 1, limit: COMMENTS_LIMIT }, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setPost(data.post);
        setComments(data.comments.comments);
        setCommentsTotal(data.comments.pagination.total);
        setPage(data.comments.pagination.page);
        setPages(data.comments.pagination.pages);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(extractApiError(err));
        setLoading(false);
      });

    return () => controller.abort();
  }, [postId]);

  useEffect(() => {
    const controller = new AbortController();
    const malIds = post?.animes.map((anime) => anime.malId) ?? [52991, 5114, 9253, 30276];
    void getLatestAnimeNews(malIds, 7, controller.signal).then((items) => {
      if (!controller.signal.aborted) setNews(items);
    }).catch(() => {
      if (!controller.signal.aborted) setNews([]);
    });
    void getPopularPosts(5, controller.signal).then((posts) => {
      if (controller.signal.aborted) return;
      setRecommendations(posts.map((item) => ({
        id: String(item.postId),
        title: item.title,
        cover: item.photo ?? item.animes[0]?.imgMedium,
        hearts: item.likes,
      })));
    }).catch(() => {
      if (!controller.signal.aborted) setRecommendations([]);
    });

    return () => controller.abort();
  }, [post?.postId]);

  async function loadMoreComments() {
    if (loadingMore || page >= pages || !Number.isFinite(postId)) return;
    const nextPage = page + 1;
    setLoadingMore(true);

    try {
      const data = await getCommentThread(postId, {
        page: nextPage,
        limit: COMMENTS_LIMIT,
      });
      setComments((prev) => [...prev, ...data.comments]);
      setCommentsTotal(data.pagination.total);
      setPage(data.pagination.page);
      setPages(data.pagination.pages);
    } catch (err: unknown) {
      setError(extractApiError(err));
    } finally {
      setLoadingMore(false);
    }
  }

  function handleCommentsScroll(event: UIEvent<HTMLDivElement>) {
    const element = event.currentTarget;
    setShowBackTop(window.scrollY > 240 || element.scrollTop > 240);

    if (element.scrollHeight - element.scrollTop - element.clientHeight < 420) {
      void loadMoreComments();
    }
  }

  async function handleSubmitComment(event: FormEvent) {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed || !Number.isFinite(postId)) return;

    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    setSubmitting(true);
    try {
      const newComment = await createComment({ postId, message: trimmed });
      setMessage("");
      if (newComment) {
        const enriched: CommentData = {
          ...newComment,
          user: newComment.user ?? (currentUser
            ? { username: currentUser.username, profileImage: currentUser.profileImage ?? "" }
            : null),
        };
        setComments((prev) => [...prev, enriched]);
        setCommentsTotal((prev) => prev + 1);
        setTimeout(() => {
          if (viewportRef.current) {
            viewportRef.current.scrollTop = viewportRef.current.scrollHeight;
          }
        }, 50);
      }
    } catch (err: unknown) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitReply(parentCommentId: number, replyMessage: string) {
    const trimmed = replyMessage.trim();
    if (!trimmed || !Number.isFinite(postId)) return;

    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    try {
      const newReply = await createComment({ postId, message: trimmed, parentCommentId });
      setActiveReplyId(null);
      if (newReply) {
        const enriched: CommentData = {
          ...newReply,
          replies: [],
          user: newReply.user ?? (currentUser
            ? { username: currentUser.username, profileImage: currentUser.profileImage ?? "" }
            : null),
        };
        setComments((prev) => insertReplyInTree(prev, parentCommentId, enriched));
        setCommentsTotal((prev) => prev + 1);
      }
    } catch (err: unknown) {
      setError(extractApiError(err));
    }
  }

  async function handlePostLike() {
    if (!post) return;
    if (likingPostRef.current) return;

    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    likingPostRef.current = true;
    const previous = post;
    setPost({
      ...post,
      hasLiked: !post.hasLiked,
      likes: post.hasLiked ? Math.max(0, post.likes - 1) : post.likes + 1,
    });

    try {
      const updated = post.hasLiked
        ? await unlikePost(post.postId)
        : await likePost(post.postId);
      if (updated) setPost(updated);
    } catch (err: unknown) {
      setPost(previous);
      setError(extractApiError(err));
    } finally {
      likingPostRef.current = false;
    }
  }

  async function handlePostDelete() {
    if (!post) return;
    try {
      await deletePost(post.postId);
      navigate(-1);
    } catch (err: unknown) {
      setError(extractApiError(err));
    }
  }

  async function handleCommentLike(commentId: number) {
    if (likingCommentsRef.current.has(commentId)) return;

    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    const current = findCommentInTree(comments, commentId);
    if (!current) return;

    likingCommentsRef.current.add(commentId);
    const wasLiked = current.hasLiked;
    setComments((prev) =>
      updateCommentInTree(prev, commentId, (c) => ({
        ...c,
        hasLiked: !c.hasLiked,
        likes: c.hasLiked ? Math.max(0, c.likes - 1) : c.likes + 1,
      })),
    );

    try {
      const updated = wasLiked
        ? await unlikeComment(commentId)
        : await likeComment(commentId);
      if (updated) {
        setComments((prev) =>
          updateCommentInTree(prev, commentId, (c) => ({
            ...c,
            likes: updated.likes ?? c.likes,
            hasLiked: !wasLiked,
          })),
        );
      }
    } catch (err: unknown) {
      // Revert to the pre-click state on failure.
      setComments((prev) =>
        updateCommentInTree(prev, commentId, (c) => ({
          ...c,
          hasLiked: wasLiked,
          likes: current.likes,
        })),
      );
      setError(extractApiError(err));
    } finally {
      likingCommentsRef.current.delete(commentId);
    }
  }

  async function handleSharePost() {
    const url = `${window.location.origin}/post/${postId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy post link", url);
    }
  }

  if (loading) return <p className={styles.state}>Loading post...</p>;
  if (error && !post) return <p className={styles.error}>{error}</p>;
  if (!post) return <p className={styles.state}>Post not found.</p>;

  const relatedAnimes = normalizeRelated(post);
  const postTitle = post.title || `Post by ${post.user?.username ?? "Rekko user"}`;
  const postDescription =
    post.description?.slice(0, 155) ||
    `Read this anime recommendation and discussion on Rekko.`;

  const isOwner = Boolean(
    currentUser && post.user?.username === currentUser.username,
  );

  return (
    <div className={styles.page}>
      <Seo
        title={postTitle}
        description={postDescription}
        canonicalPath={`/post/${post.postId}`}
        image={post.photo || post.animes[0]?.imgMedium || "/rekko_logo.png"}
        jsonLd={[
          pageJsonLd({
            type: "DiscussionForumPosting",
            path: `/post/${post.postId}`,
            name: postTitle,
            description: postDescription,
            image: post.photo || post.animes[0]?.imgMedium,
          }),
          {
            "@context": "https://schema.org",
            "@type": "SocialMediaPosting",
            headline: postTitle,
            text: post.description,
            image: post.photo ? absoluteUrl(post.photo) : undefined,
            url: absoluteUrl(`/post/${post.postId}`),
            author: {
              "@type": "Person",
              name: post.user?.username ?? "Rekko user",
            },
            interactionStatistic: [
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/LikeAction",
                userInteractionCount: post.likes,
              },
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/CommentAction",
                userInteractionCount: commentsTotal,
              },
            ],
          },
        ]}
      />
      <div className={styles.shell}>
        <PostDetailSidebar side="left" news={news} />
        <main className={styles.main}>
          <PostDetailArticle
            post={post}
            commentsTotal={commentsTotal}
            relatedAnimes={relatedAnimes}
            isAuthenticated={isAuthenticated}
            isOwner={isOwner}
            onLike={handlePostLike}
            onShare={handleSharePost}
            onDelete={handlePostDelete}
            onAnimeClick={(anime) => navigate(`/animes/${anime.id}`)}
          />
          {copied && <span role="status" className="text-xs text-text-secondary">Copied</span>}

          <CommentComposer
            currentUser={currentUser}
            isAuthenticated={isAuthenticated}
            message={message}
            submitting={submitting}
            onMessageChange={setMessage}
            onSubmit={handleSubmitComment}
          />

          <CommentsVirtualList
            comments={comments}
            loadingMore={loadingMore}
            error={error}
            viewportRef={viewportRef}
            onScroll={handleCommentsScroll}
            onLike={handleCommentLike}
            activeReplyId={activeReplyId}
            onReply={(id) => setActiveReplyId((prev) => (prev === id ? null : id))}
            onSubmitReply={handleSubmitReply}
            isAuthenticated={isAuthenticated}
          />
        </main>

        <PostDetailSidebar side="right" recommendations={recommendations} />
        {showBackTop && (
          <button
            type="button"
            className={styles.backTop}
            aria-label="Back to top"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });
              viewportRef.current?.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <ArrowUp size={24} />
          </button>
        )}
      </div>
    </div>
  );
}
