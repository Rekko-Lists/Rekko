import type { PostDetailData } from '@/lib/postService';
import type { Anime } from '@/types/anime';
import ExploreAnimeSection from './ExploreAnimeSection';
import ExploreHeroBanner from './ExploreHeroBanner';
import ExplorePostPreviewCard from './ExplorePostPreviewCard';
import ExploreRankedList from './ExploreRankedList';
import ExploreRecommendationCard, { type ExploreRecommendationItem } from './ExploreRecommendationCard';
import ExploreWeeklyCalendar from './ExploreWeeklyCalendar';
import type { WeeklyAiringSlot } from './ExploreSchedule.ts';
import { exploreStyles } from './exploreStyles';

interface Props {
  loading: boolean;
  seasonal: Anime[];
  popular: Anime[];
  topAiring: Anime[];
  topUpcoming: Anime[];
  weeklyAiring: Anime[];
  weeklySchedule: Record<string, WeeklyAiringSlot>;
  latestPosts: PostDetailData[];
  popularRecommendations: ExploreRecommendationItem[];
}

const styles = {
  stack: 'flex flex-col gap-4',
  pair: 'grid grid-cols-1 gap-4 md:grid-cols-2',
  cards: 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3',
};

function CardsSkeleton() {
  return (
    <div className={styles.cards} aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className={`${exploreStyles.skeleton} h-[190px]`} />
      ))}
    </div>
  );
}

export default function ExploreShowcase({
  loading,
  seasonal,
  popular,
  topAiring,
  topUpcoming,
  weeklyAiring,
  weeklySchedule,
  latestPosts,
  popularRecommendations,
}: Props) {
  return (
    <div className={styles.stack}>
      <ExploreHeroBanner />

      <ExploreWeeklyCalendar animes={weeklyAiring} schedule={weeklySchedule} loading={loading} />

      <ExploreAnimeSection title="Seasonal anime" animes={seasonal} seeAllLink="/animes?tab=seasonal" loading={loading} />

      {loading || popular.length > 0 ? (
        <ExploreAnimeSection title="Popular this week" animes={popular} seeAllLink="/animes?tab=all" loading={loading} />
      ) : null}

      <div className={styles.pair}>
        <ExploreRankedList
          title="Top airing"
          animes={topAiring}
          meta="score"
          seeAllLink="/animes?tab=seasonal&status=currently_airing"
          loading={loading}
        />
        <ExploreRankedList
          title="Top upcoming"
          animes={topUpcoming}
          meta="premiere"
          seeAllLink="/animes?tab=all&status=not_yet_aired"
          loading={loading}
        />
      </div>

      {loading || latestPosts.length > 0 ? (
        <section className={exploreStyles.section}>
          <div className={exploreStyles.header}>
            <h2 className="rk-heading">Latest posts</h2>
          </div>
          {loading ? (
            <CardsSkeleton />
          ) : (
            <div className={styles.cards}>
              {latestPosts.map((post) => (
                <ExplorePostPreviewCard key={post.postId} post={post} />
              ))}
            </div>
          )}
        </section>
      ) : null}

      {loading || popularRecommendations.length > 0 ? (
        <section className={exploreStyles.section}>
          <div className={exploreStyles.header}>
            <h2 className="rk-heading">Popular recommendations</h2>
          </div>
          {loading ? (
            <CardsSkeleton />
          ) : (
            <div className={styles.cards}>
              {popularRecommendations.map((item) => (
                <ExploreRecommendationCard key={item.post.postId} item={item} />
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
