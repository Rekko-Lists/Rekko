import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from '@/components/ui/common/Avatar';
import FeedWidgetCard from './widgets/FeedWidgetCard';

const RANK_COLORS: Record<number, string> = {
  1: '#FF9E00',
  2: '#788397',
  3: '#CC5F00',
};

const styles = {
  row:    'flex items-center gap-2.5 border-t border-border-light py-2 first:border-0 first:pt-0',
  rank:   'w-4 text-[13px] font-semibold text-text-muted',
  link:   'flex min-w-0 flex-1 items-center gap-2 hover:text-primary',
  name:   'truncate text-[13px] text-text-main',
  hearts: 'ml-auto flex items-center gap-1 text-[12px] tabular-nums text-text-secondary',
};

interface LeaderboardEntry {
  rank: number;
  user: string;
  hearts: number;
  avatar?: string;
}

interface Props {
  entries: LeaderboardEntry[];
  onViewMore?: () => void;
  /** Mobile in-feed mode: render without card background/border. */
  flat?: boolean;
}

export default function ReputationLeaderboard({ entries, onViewMore, flat = false }: Props) {
  if (entries.length === 0) return null;

  return (
    <FeedWidgetCard title="Top reputation" onViewMore={onViewMore} viewMoreLabel="Leaderboard" flat={flat}>
      {entries.map((e) => (
        <div key={e.rank} className={styles.row}>
          <span className={styles.rank} style={RANK_COLORS[e.rank] ? { color: RANK_COLORS[e.rank] } : undefined}>
            {e.rank}
          </span>
          <Link to={`/profile/${e.user}`} className={styles.link}>
            <Avatar username={e.user} src={e.avatar} size="sm" />
            <span className={styles.name}>{e.user}</span>
          </Link>
          <span className={styles.hearts}>
            <Heart size={12} fill="#FF9E00" className="text-primary" />
            {e.hearts}
          </span>
        </div>
      ))}
    </FeedWidgetCard>
  );
}
