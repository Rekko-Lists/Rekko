import { Heart, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PostDetailData } from '@/lib/postService';

interface Props {
  post: PostDetailData;
}

const styles = {
  card: 'group flex min-w-0 flex-col overflow-hidden rounded-card border border-border-light bg-surface text-left',
  media: 'rk-cover block h-[132px] w-full',
  body: 'flex flex-1 flex-col p-3',
  author: 'mb-2 flex items-center gap-2',
  avatar: 'rk-cover h-6 w-6 shrink-0 rounded-full',
  username: 'truncate text-[13px] font-medium text-text-secondary hover:text-primary',
  title: 'line-clamp-2 text-[15px] font-medium leading-snug text-text-main group-hover:text-primary',
  text: 'mt-1 line-clamp-2 text-[13px] leading-snug text-text-secondary',
  meta: 'mt-auto flex items-center gap-4 pt-3 text-[12px] text-text-secondary',
  stat: 'flex items-center gap-1',
};

export default function ExplorePostPreviewCard({ post }: Props) {
  const username = post.user?.username ?? 'Deleted user';
  const profileLink = post.user?.username ? `/profile/${post.user.username}` : '#';
  const description = post.description?.trim();

  return (
    <article className={styles.card}>
      {post.photo ? (
        <Link to={`/post/${post.postId}`} aria-label={`Open post ${post.title}`}>
          <img src={post.photo} alt="" loading="lazy" className={styles.media} />
        </Link>
      ) : null}

      <div className={styles.body}>
        <div className={styles.author}>
          {post.user?.profileImage ? (
            <img src={post.user.profileImage} alt="" className={styles.avatar} />
          ) : (
            <div className={styles.avatar} />
          )}
          <Link to={profileLink} className={styles.username}>@{username}</Link>
        </div>

        <Link to={`/post/${post.postId}`}>
          <h3 className={styles.title}>{post.title}</h3>
          {description ? <p className={styles.text}>{description}</p> : null}
        </Link>

        <div className={styles.meta}>
          <span className={styles.stat}>
            <Heart size={15} className="text-primary" fill="currentColor" /> {post.likes}
          </span>
          <span className={styles.stat}>
            <MessageCircle size={15} /> {post.commentCount ?? 0}
          </span>
        </div>
      </div>
    </article>
  );
}
