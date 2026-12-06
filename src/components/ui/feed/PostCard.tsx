import { EyeOff, Heart, MessageCircle, MoreHorizontal, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Post } from "@/store/useFeedStore";
import Avatar from "@/components/ui/common/Avatar";
import { useAuthStore } from "@/store/useAuthStore";
import RoleTag from "@/components/ui/common/RoleTag";
import ReportDialog from "@/components/ui/moderation/ReportDialog";
import { canModerate } from "@/lib/roles";
import SpoilerVeil from "@/components/ui/post/SpoilerVeil";
import { isRevealed, rememberRevealed, setPostSpoiler } from "@/lib/spoilers";

interface Props {
  post: Post;
  onLike?: (id: string) => void;
  onDelete?: (id: string) => void;
  fallbackRelatedAnimes?: Post["relatedAnimes"];
}

type RelatedAnime = Post["relatedAnimes"][number];

// Small covers shown under a post before collapsing into "+N".
const MAX_MENTIONS = 4;
const BODY_CLAMP_CHARS = 320;

const styles = {
  card: "rk-card relative font-gabarito",
  // Recommendations carry the orange rule on top, like section headings do.
  recRule: "absolute left-4 top-[-1.5px] h-[3px] w-12 bg-primary",
  header: "flex items-center gap-2.5 px-4 pt-3.5",
  meta: "flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 text-[13px] text-text-muted",
  username: "truncate font-medium text-text-main hover:text-primary",
  menuWrap: "relative -mr-2",
  menuBtn:
    "inline-flex h-9 w-9 items-center justify-center rounded-btn text-text-muted hover:bg-border-light/60 hover:text-text-main",
  menuPanel: "absolute right-0 top-full z-20 w-44 rounded-card border border-border bg-surface p-1 shadow-card",
  menuItem: "w-full rounded-[4px] px-3 py-2 text-left text-[13px] text-text-main hover:bg-border-light/60",
  menuItemDanger: "w-full rounded-[4px] px-3 py-2 text-left text-[13px] text-status-red hover:bg-border-light/60",

  spoilerTag: "inline-flex items-center gap-1 text-[12px] text-text-muted",
  veil: "px-4 pb-1 pt-3",
  body: "px-4 pb-1 pt-2.5",
  title: "text-[16px] font-medium leading-snug text-text-main hover:text-primary",
  text: "mt-1 whitespace-pre-line break-words text-[14px] leading-relaxed text-text-secondary",
  more: "rk-link ml-1",

  // Free post
  image: "mt-3 block w-full cursor-zoom-in overflow-hidden rounded-card border border-border-light bg-app-bg",
  img: "block max-h-[420px] w-full object-cover",

  // Recommendation
  recBody: "flex gap-4 px-4 pb-1 pt-3",
  recPoster: "rk-cover block h-[150px] w-[106px] flex-shrink-0 overflow-hidden rounded-card",
  recPosterImg: "h-full w-full object-cover",
  recMain: "min-w-0 flex-1",
  recLabel: "text-[12px] text-text-muted",
  recAnime: "block text-[18px] font-medium leading-tight text-text-main hover:text-primary",
  recTitle: "mt-2 block text-[15px] font-medium leading-snug text-text-main hover:text-primary",
  recThumb:
    "mt-3 block h-[88px] w-[140px] cursor-zoom-in overflow-hidden rounded-card border border-border-light bg-app-bg",
  recThumbImg: "h-full w-full object-cover",
  // Other animes of the post: small covers in a row, the rest behind "+N".
  also: "mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-border-light pt-2.5",
  alsoLabel: "text-[12px] text-text-muted",
  alsoCovers: "flex items-center gap-1.5",
  alsoCover: "rk-cover block h-[46px] w-[33px] overflow-hidden rounded-[3px] border border-border-light transition-colors hover:border-primary",
  alsoMore: "inline-flex h-[46px] min-w-[33px] items-center justify-center rounded-[3px] border border-dashed border-border px-1.5 text-[12px] text-text-secondary hover:border-primary hover:text-primary",
  alsoAll: "rk-link ml-auto",

  dialogWrap: "fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4",
  dialog: "flex max-h-[80vh] w-full flex-col rounded-t-card border-[1.5px] border-border bg-surface font-gabarito sm:max-w-md sm:rounded-card",
  dialogHead: "flex items-center justify-between border-b border-border-light py-2 pl-4 pr-2",
  dialogTitle: "text-[16px] font-medium text-text-main",
  dialogClose: "inline-flex h-9 w-9 items-center justify-center rounded-btn text-text-muted hover:bg-border-light/60 hover:text-text-main",
  dialogList: "overflow-y-auto p-2",
  dialogRow: "group flex items-center gap-3 rounded-[4px] p-2 hover:bg-border-light/50",
  dialogCover: "rk-cover h-[66px] w-[47px] flex-shrink-0 rounded-[3px]",
  dialogName: "text-[14px] font-medium leading-snug text-text-main group-hover:text-primary",
  dialogTag: "mt-0.5 block text-[12px] text-text-muted",

  actions: "flex items-center gap-1 px-2.5 pb-2 pt-1.5",
  actionBtn:
    "inline-flex h-9 items-center gap-1.5 rounded-btn px-2 text-[13px] text-text-secondary transition-colors hover:bg-border-light/60 hover:text-text-main",
  copied: "ml-1 text-[12px] text-text-muted",
  lightbox: "fixed inset-0 z-[100] flex cursor-zoom-out items-center justify-center bg-black/75 p-6",
  lightboxImage: "max-h-full max-w-full rounded-card object-contain",
};

function ClampedText({ text, postId }: { text: string; postId: string }) {
  if (text.length <= BODY_CLAMP_CHARS) return <p className={styles.text}>{text}</p>;
  // Cut on a word boundary so the ellipsis never splits a word.
  const cut = text.slice(0, BODY_CLAMP_CHARS).replace(/\s+\S*$/, "");
  return (
    <p className={styles.text}>
      {cut}…
      <Link to={`/post/${postId}`} className={styles.more}>
        Read more
      </Link>
    </p>
  );
}

export default function PostCard({ post, onLike, onDelete, fallbackRelatedAnimes = [] }: Props) {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [animesOpen, setAnimesOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isOwner = Boolean(currentUser && post.user === currentUser.username);
  const canDelete = isOwner || canModerate(currentUser?.role);
  const [reportOpen, setReportOpen] = useState(false);
  const canMark = isOwner || canModerate(currentUser?.role);
  const [spoiler, setSpoiler] = useState(Boolean(post.spoiler));
  const [revealed, setRevealed] = useState(() => isRevealed(post.id));
  // The author always sees their own post; everyone else asks first.
  const covered = spoiler && !revealed && !isOwner;

  const toggleSpoiler = async () => {
    const next = !spoiler;
    setSpoiler(next);
    try {
      await setPostSpoiler(post.id, next);
    } catch {
      setSpoiler(!next);
    }
  };
  const animes: RelatedAnime[] = post.relatedAnimes.length > 0 ? post.relatedAnimes : fallbackRelatedAnimes;
  const isRecommendation = post.type === "RECOMMENDATION" && animes.length > 0;
  const postHref = `/post/${post.id}`;

  const handleShare = async () => {
    const url = `${window.location.origin}${postHref}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy post link", url);
    }
  };

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!animesOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAnimesOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [animesOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const header = (
    <div className={styles.header}>
      <Link to={`/profile/${post.user}`} aria-label={`${post.user}'s profile`}>
        <Avatar src={post.avatar} username={post.user} size="sm" />
      </Link>
      <div className={styles.meta}>
        <Link to={`/profile/${post.user}`} className={styles.username}>
          {post.user}
        </Link>
        <RoleTag role={post.role} />
        {isRecommendation && <span>recommends</span>}
        <span aria-hidden="true">·</span>
        <span>{post.time}</span>
        {spoiler && !covered && (
          <span className={styles.spoilerTag}>
            <span aria-hidden="true">·</span>
            <EyeOff size={12} aria-hidden="true" /> Spoiler
          </span>
        )}
      </div>
      <div className={styles.menuWrap} ref={menuRef}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={() => setMenuOpen((value) => !value)}
          aria-label="Post options"
          aria-expanded={menuOpen}
        >
          <MoreHorizontal size={17} />
        </button>
        {menuOpen && (
          <div className={styles.menuPanel}>
            {canMark && (
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  void toggleSpoiler();
                }}
              >
                {spoiler ? 'Remove spoiler mark' : 'Mark as spoiler'}
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className={styles.menuItemDanger}
                onClick={() => {
                  setMenuOpen(false);
                  onDelete?.(post.id);
                }}
              >
                {isOwner ? 'Delete' : 'Remove post'}
              </button>
            )}
            {!isOwner && !canModerate(currentUser?.role) && (
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  if (!currentUser) navigate('/login');
                  else setReportOpen(true);
                }}
              >
                Report
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const actions = (
    <div className={styles.actions}>
      <button
        type="button"
        className={`${styles.actionBtn} ${post.liked ? "text-primary hover:text-primary" : ""}`}
        onClick={() => onLike?.(post.id)}
        aria-pressed={post.liked}
        aria-label={post.liked ? "Unlike" : "Like"}
      >
        <Heart size={16} fill={post.liked ? "#FF9E00" : "none"} />
        <span>{post.likes}</span>
      </button>
      <button
        type="button"
        className={styles.actionBtn}
        onClick={() => navigate(postHref)}
        aria-label="Comments"
      >
        <MessageCircle size={16} />
        <span>{post.comments}</span>
      </button>
      <button type="button" className={styles.actionBtn} onClick={handleShare} aria-label="Copy link">
        <Share2 size={15} />
      </button>
      {copied && (
        <span role="status" className={styles.copied}>
          Link copied
        </span>
      )}
    </div>
  );

  const lightbox = imageOpen && post.userImage && (
    <button type="button" className={styles.lightbox} onClick={() => setImageOpen(false)} aria-label="Close image">
      <img src={post.userImage} alt="" className={styles.lightboxImage} />
    </button>
  );

  // In a recommendation the first anime is the one being recommended and the
  // rest are mentions; a plain post only has mentions.
  const mentions = isRecommendation ? animes.slice(1) : animes;
  const shownMentions = mentions.slice(0, MAX_MENTIONS);
  const hiddenMentions = mentions.length - shownMentions.length;

  const mentionRow = mentions.length > 0 && (
    <div className={styles.also}>
      <span className={styles.alsoLabel}>{isRecommendation ? "Also mentioned" : "Mentions"}</span>
      <div className={styles.alsoCovers}>
        {shownMentions.map((anime) => (
          <Link key={anime.id} to={`/animes/${anime.id}`} className={styles.alsoCover} title={anime.title} aria-label={anime.title}>
            {anime.cover && <img src={anime.cover} alt="" className="h-full w-full object-cover" loading="lazy" />}
          </Link>
        ))}
        {hiddenMentions > 0 && (
          <button type="button" className={styles.alsoMore} onClick={() => setAnimesOpen(true)} aria-label={`${hiddenMentions} more animes`}>
            +{hiddenMentions}
          </button>
        )}
      </div>
      <button type="button" className={styles.alsoAll} onClick={() => setAnimesOpen(true)}>
        See all {animes.length}
      </button>
    </div>
  );

  const reportDialog = reportOpen && (
    <ReportDialog postId={Number(post.id)} onClose={() => setReportOpen(false)} />
  );

  const animesDialog = animesOpen && (
    <div className={styles.dialogWrap} onClick={() => setAnimesOpen(false)}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="Animes in this post" onClick={(e) => e.stopPropagation()}>
        <div className={styles.dialogHead}>
          <h2 className={styles.dialogTitle}>Animes in this post</h2>
          <button type="button" className={styles.dialogClose} onClick={() => setAnimesOpen(false)} aria-label="Close" autoFocus>
            <X size={17} />
          </button>
        </div>
        <div className={styles.dialogList}>
          {animes.map((anime, index) => (
            <Link key={anime.id} to={`/animes/${anime.id}`} className={styles.dialogRow}>
              {anime.cover ? (
                <img src={anime.cover} alt="" className={styles.dialogCover} loading="lazy" />
              ) : (
                <span className={styles.dialogCover} />
              )}
              <span className="min-w-0">
                <span className={`${styles.dialogName} block`}>{anime.title}</span>
                <span className={styles.dialogTag}>
                  {isRecommendation && index === 0 ? "Recommended" : "Mentioned"}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );

  if (covered) {
    return (
      <article className={styles.card}>
        {isRecommendation && <span className={styles.recRule} aria-hidden="true" />}
        {header}
        <div className={styles.veil}>
          <SpoilerVeil
            animes={animes.map((anime) => anime.title)}
            onReveal={() => {
              rememberRevealed(post.id);
              setRevealed(true);
            }}
          />
        </div>
        {actions}
        {reportDialog}
      </article>
    );
  }

  if (isRecommendation) {
    const lead = animes[0];

    return (
      <article className={styles.card}>
        <span className={styles.recRule} aria-hidden="true" />
        {header}

        <div className={styles.recBody}>
          <Link to={`/animes/${lead.id}`} className={styles.recPoster} aria-label={lead.title}>
            {lead.cover && <img src={lead.cover} alt="" className={styles.recPosterImg} loading="lazy" />}
          </Link>
          <div className={styles.recMain}>
            <Link to={`/animes/${lead.id}`} className={styles.recAnime}>
              {lead.title}
            </Link>
            <Link to={postHref} className={styles.recTitle}>
              {post.title}
            </Link>
            {post.body && <ClampedText text={post.body} postId={post.id} />}
            {post.userImage && (
              <button
                type="button"
                className={styles.recThumb}
                onClick={() => setImageOpen(true)}
                aria-label="Open post image"
              >
                <img src={post.userImage} alt="" className={styles.recThumbImg} loading="lazy" />
              </button>
            )}
          </div>
        </div>
        {mentionRow && <div className="px-4">{mentionRow}</div>}

        {actions}
        {lightbox}
        {animesDialog}
        {reportDialog}
      </article>
    );
  }

  return (
    <article className={styles.card}>
      {header}
      <div className={styles.body}>
        <Link to={postHref} className={styles.title}>
          {post.title}
        </Link>
        {post.body && <ClampedText text={post.body} postId={post.id} />}
        {post.userImage && (
          <button type="button" className={styles.image} onClick={() => setImageOpen(true)} aria-label="Open post image">
            <img src={post.userImage} alt="" className={styles.img} loading="lazy" />
          </button>
        )}
        {mentionRow}
      </div>
      {actions}
      {lightbox}
      {animesDialog}
        {reportDialog}
    </article>
  );
}
