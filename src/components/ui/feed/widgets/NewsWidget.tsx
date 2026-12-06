import { useEffect, useState } from "react";
import FeedWidgetCard from "./FeedWidgetCard";
import { formatNewsAge, getLatestNews, type NewsArticle } from "@/lib/newsService";

interface Props {
  limit?: number;
  flat?: boolean;
}

const styles = {
  lead: "group mb-3 block",
  leadImage: "rk-cover block aspect-[16/9] w-full overflow-hidden rounded-card",
  leadImg: "h-full w-full object-cover",
  leadTitle: "mt-2 text-[14px] font-medium leading-snug text-text-main group-hover:text-primary",
  list: "flex flex-col",
  row: "group flex gap-2.5 border-t border-border-light py-2.5",
  thumb: "rk-cover h-[52px] w-[52px] flex-shrink-0 overflow-hidden rounded-[4px]",
  thumbImg: "h-full w-full object-cover",
  title: "line-clamp-3 text-[13px] leading-snug text-text-main group-hover:text-primary",
  meta: "mt-1 text-[11px] text-text-muted",
  source: "border-t border-border-light pt-2 text-[11px] text-text-muted",
  skeleton: "h-[52px] animate-shimmer rounded-[4px] bg-[linear-gradient(90deg,rgb(var(--border-light)/0.5)_25%,rgb(var(--border-light))_50%,rgb(var(--border-light)/0.5)_75%)] bg-[length:200%_100%]",
};

/** Latest MyAnimeList news kept by the backend; first article gets the picture. */
export default function NewsWidget({ limit = 5, flat = false }: Props) {
  const [news, setNews] = useState<NewsArticle[] | null>(null);

  useEffect(() => {
    let alive = true;
    getLatestNews(limit)
      .then((items) => alive && setNews(items))
      .catch(() => alive && setNews([]));
    return () => {
      alive = false;
    };
  }, [limit]);

  if (news && news.length === 0) return null;

  const [lead, ...rest] = news ?? [];

  return (
    <FeedWidgetCard title="Anime news" flat={flat}>
      {!news ? (
        <div className="flex flex-col gap-2.5" aria-hidden="true">
          <div className={`${styles.skeleton} !h-[110px]`} />
          <div className={styles.skeleton} />
          <div className={styles.skeleton} />
        </div>
      ) : (
        <>
          <a href={lead.url} target="_blank" rel="noreferrer" className={styles.lead}>
            <span className={styles.leadImage}>
              {lead.imageUrl && <img src={lead.imageUrl} alt="" className={styles.leadImg} loading="lazy" />}
            </span>
            <p className={styles.leadTitle}>{lead.title}</p>
            <p className={styles.meta}>{formatNewsAge(lead.publishedAt)}</p>
          </a>
          <div className={styles.list}>
            {rest.map((article) => (
              <a key={article.id} href={article.url} target="_blank" rel="noreferrer" className={styles.row}>
                <span className={styles.thumb}>
                  {article.imageUrl && <img src={article.imageUrl} alt="" className={styles.thumbImg} loading="lazy" />}
                </span>
                <span className="min-w-0">
                  <span className={styles.title}>{article.title}</span>
                  <span className={`${styles.meta} block`}>{formatNewsAge(article.publishedAt)}</span>
                </span>
              </a>
            ))}
          </div>
          <p className={styles.source}>From MyAnimeList</p>
        </>
      )}
    </FeedWidgetCard>
  );
}
