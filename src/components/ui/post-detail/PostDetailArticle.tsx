import { Heart, MessageCircle, MoreHorizontal, Share2, Trash2 } from "lucide-react";
import { EyeOff } from "lucide-react";
import SpoilerVeil from "@/components/ui/post/SpoilerVeil";
import { isRevealed, rememberRevealed, setPostSpoiler } from "@/lib/spoilers";
import { useAuthStore } from "@/store/useAuthStore";
import RoleTag from "@/components/ui/common/RoleTag";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "@/components/ui/common/Avatar";
import AnimeCovers from "@/components/ui/anime/AnimeCovers";
import { formatPostTime, type PostDetailData } from "@/lib/postService";

interface Props {
  post: PostDetailData;
  commentsTotal: number;
  relatedAnimes: { id: string; title: string; cover: string }[];
  isAuthenticated: boolean;
  isOwner: boolean;
  onLike: () => void;
  onShare: () => void;
  copied: boolean;
  onDelete: () => void;
  onAnimeClick: (anime: { id: string | number }) => void;
}

const styles = {
  card: "rk-card relative font-gabarito",
  // Las recomendaciones llevan la regla naranja arriba, como en el feed.
  recRule: "absolute left-5 top-[-1.5px] h-[3px] w-12 bg-primary",
  postHeader: "flex items-center gap-3 px-5 pt-4",
  meta: "min-w-0 flex-1",
  nameRow: "flex flex-wrap items-center gap-x-2 gap-y-1",
  username: "truncate text-[15px] font-medium leading-tight text-text-main hover:text-primary",
  time: "mt-0.5 block text-[12px] text-text-muted",
  menuWrap: "relative -mr-2",
  menuBtn:
    "inline-flex h-10 w-10 cursor-pointer select-none items-center justify-center rounded-btn text-text-muted hover:bg-border-light/60 hover:text-text-main",
  menuPanel: "absolute right-0 top-full z-20 w-48 rounded-card border border-border bg-surface p-1 shadow-card",
  menuItemDanger:
    "flex w-full items-center gap-1.5 rounded-[4px] px-3 py-2 text-left text-[13px] text-status-red hover:bg-border-light/60",
  postBody: "px-5 pb-4 pt-3",
  title: "break-words text-[22px] font-medium leading-snug text-text-main",
  text: "mt-2 max-w-[68ch] whitespace-pre-line break-words text-[15px] leading-relaxed text-text-main",
  photoWrap: "mt-4 overflow-hidden rounded-card border border-border-light bg-app-bg",
  photo: "mx-auto block max-h-[520px] w-full object-contain",
  related: "mt-4 border-t border-border-light pt-3",
  relLabel: "mb-2 block text-[12px] text-text-muted",
  actions: "flex items-center gap-1 border-t border-border-light px-3 py-1.5 text-[14px] text-text-secondary",
  actionBtn: "inline-flex h-10 items-center gap-1.5 rounded-btn px-2.5 hover:text-primary transition-colors",
};

export default function PostDetailArticle({
  post,
  commentsTotal,
  relatedAnimes,
  isOwner,
  onLike,
  onShare,
  copied,
  onDelete,
  onAnimeClick,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const isRecommendation = post.type === "RECOMMENDATION";
  const viewer = useAuthStore((s) => s.user);
  const isAuthor = Boolean(viewer && post.user?.username === viewer.username);
  const [spoiler, setSpoiler] = useState(Boolean(post.spoiler));
  const [revealed, setRevealed] = useState(() => isRevealed(post.postId));
  const covered = spoiler && !revealed && !isAuthor;

  const toggleSpoiler = async () => {
    const next = !spoiler;
    setSpoiler(next);
    try {
      await setPostSpoiler(post.postId, next);
    } catch {
      setSpoiler(!next);
    }
  };

  return (
    <article className={styles.card}>
      {isRecommendation && <span className={styles.recRule} aria-hidden="true" />}
      <header className={styles.postHeader}>
        <Avatar src={post.user?.profileImage} username={post.user?.username ?? "Unknown"} size="sm" />
        <div className={styles.meta}>
          <div className={styles.nameRow}>
            <Link to={post.user?.username ? `/profile/${post.user.username}` : "#"} className={styles.username}>
              {post.user?.username ?? "Deleted user"}
            </Link>
            <RoleTag role={post.user?.role} />
          </div>
          <span className={styles.time}>
            {isRecommendation ? "Recommendation · " : ""}
            {formatPostTime(post.createdAt)}
            {spoiler && !covered && (
              <span className="ml-1.5 inline-flex items-center gap-1">
                · <EyeOff size={12} aria-hidden="true" /> Spoiler
              </span>
            )}
          </span>
        </div>
        {isOwner && (
          <div className={styles.menuWrap} ref={menuRef}>
            <button
              type="button"
              className={styles.menuBtn}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Post options"
            >
              <MoreHorizontal size={18} />
            </button>
            {menuOpen && (
              <div className={styles.menuPanel}>
                <button
                  type="button"
                  className={`${styles.menuItemDanger} !text-text-main`}
                  onClick={() => {
                    setMenuOpen(false);
                    void toggleSpoiler();
                  }}
                >
                  <EyeOff size={13} /> {spoiler ? "Remove spoiler mark" : "Mark as spoiler"}
                </button>
                <button
                  type="button"
                  className={styles.menuItemDanger}
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <div className={styles.postBody}>
        {covered ? (
          <SpoilerVeil
            animes={relatedAnimes.map((anime) => anime.title)}
            onReveal={() => {
              rememberRevealed(post.postId);
              setRevealed(true);
            }}
          />
        ) : (
          <>
            <h1 className={styles.title}>{post.title}</h1>
            {post.description && <p className={styles.text}>{post.description}</p>}
          </>
        )}

        {!covered && post.photo && (
          <div className={styles.photoWrap}>
            <img src={post.photo} alt="" className={styles.photo} />
          </div>
        )}

        {relatedAnimes.length > 0 && (
          <div className={styles.related}>
            <span className={styles.relLabel}>{isRecommendation ? "Recommends" : "Anime in this post"}</span>
            <AnimeCovers
              animes={relatedAnimes.slice(0, 10)}
              showAddBtn={false}
              className="flex-wrap"
              onAnimeClick={onAnimeClick}
            />
          </div>
        )}
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={`${styles.actionBtn} ${post.hasLiked ? "text-primary" : ""}`}
          onClick={onLike}
          aria-label={post.hasLiked ? "Unlike" : "Like"}
        >
          <Heart size={17} fill={post.hasLiked ? "currentColor" : "none"} />
          <span>{post.likes}</span>
        </button>
        <span className={`${styles.actionBtn} hover:!text-text-secondary`}>
          <MessageCircle size={17} />
          <span>{commentsTotal}</span>
        </span>
        <button type="button" className={styles.actionBtn} onClick={onShare} aria-label="Copy link">
          <Share2 size={17} />
        </button>
        {copied && <span role="status" className="text-[12px] text-text-secondary">Link copied</span>}
      </div>
    </article>
  );
}
