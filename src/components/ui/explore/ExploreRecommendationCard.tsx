import { ArrowRight, Flame } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PostDetailData, PostAnimeSummary } from '@/lib/postService';

export interface ExploreRecommendationItem {
  post: PostDetailData;
  sourceAnime?: PostAnimeSummary;
  relatedAnimes: PostAnimeSummary[];
}

interface Props {
  item: ExploreRecommendationItem;
}

const styles = {
  card: 'flex min-w-0 flex-col rounded-card border border-border-light bg-surface p-3 text-left',
  covers: 'flex items-end gap-2',
  sourceLink: 'block w-[76px] shrink-0',
  sourceCover: 'rk-cover block aspect-[2/3] w-full rounded-[3px]',
  arrow: 'mb-8 shrink-0 text-text-muted',
  relatedLink: 'block w-[54px] shrink-0',
  relatedCover: 'rk-cover block aspect-[2/3] w-full rounded-[3px]',
  sourceName: 'mt-2 line-clamp-1 text-[12px] text-text-secondary',
  title: 'mt-2 line-clamp-2 text-[15px] font-medium leading-snug text-text-main hover:text-primary',
  text: 'mt-1 line-clamp-2 text-[13px] leading-snug text-text-secondary',
  footer: 'mt-auto flex items-center justify-between gap-3 pt-3',
  user: 'flex min-w-0 items-center gap-2',
  avatar: 'rk-cover h-6 w-6 shrink-0 rounded-full',
  username: 'truncate text-[13px] font-medium text-text-secondary hover:text-primary',
  likes: 'flex shrink-0 items-center gap-1 text-[13px] font-medium text-text-main',
};

function animeCover(anime?: PostAnimeSummary) {
  return anime ? anime.imgMedium || anime.imgLarge : '';
}

export default function ExploreRecommendationCard({ item }: Props) {
  const { post, sourceAnime, relatedAnimes } = item;
  const username = post.user?.username ?? 'Deleted user';
  const profileLink = post.user?.username ? `/profile/${post.user.username}` : '#';
  const postText = post.description?.trim();
  const related = relatedAnimes.filter((anime) => anime.malId !== sourceAnime?.malId).slice(0, 3);

  return (
    <article className={styles.card}>
      {sourceAnime ? (
        <>
          <div className={styles.covers}>
            <Link to={`/animes/${sourceAnime.malId}`} className={styles.sourceLink} title={sourceAnime.name}>
              {animeCover(sourceAnime) ? (
                <img src={animeCover(sourceAnime)} alt={sourceAnime.name} loading="lazy" className={styles.sourceCover} />
              ) : (
                <div className={styles.sourceCover} />
              )}
            </Link>
            {related.length > 0 ? <ArrowRight size={16} className={styles.arrow} aria-hidden="true" /> : null}
            {related.map((anime) => (
              <Link key={anime.malId} to={`/animes/${anime.malId}`} className={styles.relatedLink} title={anime.name}>
                {animeCover(anime) ? (
                  <img src={animeCover(anime)} alt={anime.name} loading="lazy" className={styles.relatedCover} />
                ) : (
                  <div className={styles.relatedCover} />
                )}
              </Link>
            ))}
          </div>
          <p className={styles.sourceName}>{sourceAnime.name}</p>
        </>
      ) : null}

      <Link to={`/post/${post.postId}`} className={styles.title}>
        {post.title}
      </Link>
      {post.spoiler ? (
        <p className={styles.text}>Marked as spoiler. Open the post to read it.</p>
      ) : postText ? (
        <p className={styles.text}>{postText}</p>
      ) : null}

      <div className={styles.footer}>
        <Link to={profileLink} className={styles.user}>
          {post.user?.profileImage ? (
            <img src={post.user.profileImage} alt="" className={styles.avatar} />
          ) : (
            <div className={styles.avatar} />
          )}
          <span className={styles.username}>@{username}</span>
        </Link>
        <span className={styles.likes} aria-label={`${post.likes} likes`}>
          <Flame size={15} className="text-primary" fill="currentColor" /> {post.likes}
        </span>
      </div>
    </article>
  );
}
