import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import FeedWidgetCard from './widgets/FeedWidgetCard';

const styles = {
  item:   'group flex items-center gap-2.5 border-t border-border-light py-2 first:border-0 first:pt-0',
  cover:  'rk-cover h-[54px] w-[38px] flex-shrink-0 rounded-[3px]',
  title:  'line-clamp-2 text-[13px] leading-snug text-text-main group-hover:text-primary',
  hearts: 'mt-0.5 flex items-center gap-1 text-[11px] text-text-muted',
};

export interface RecommendationItem {
  id: string;
  title: string;
  cover?: string;
  hearts: number;
}

interface Props {
  items: RecommendationItem[];
  /** Mobile in-feed mode: render without card background/border. */
  flat?: boolean;
}

export default function PopularRecommendationsCard({ items, flat = false }: Props) {
  if (items.length === 0) return null;

  return (
    <FeedWidgetCard title="Popular this week" flat={flat}>
      {items.map((item) => (
        <Link key={item.id} to={`/post/${item.id}`} className={styles.item}>
          {item.cover ? (
            <img src={item.cover} alt="" className={styles.cover} loading="lazy" />
          ) : (
            <div className={styles.cover} />
          )}
          <div className="min-w-0">
            <p className={styles.title}>{item.title}</p>
            <span className={styles.hearts}>
              <Heart size={10} fill="#FF9E00" className="text-primary" /> {item.hearts}
            </span>
          </div>
        </Link>
      ))}
    </FeedWidgetCard>
  );
}
