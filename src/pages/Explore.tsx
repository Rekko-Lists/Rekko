import ExploreShowcase from '@/components/ui/explore/ExploreShowcase';
import ExploreCloudToggle from '@/components/ui/explore/ExploreCloudToggle';
import MovingCloudBackground from '@/components/ui/explore/MovingCloudBackground';
import type { ExploreRecommendationItem } from '@/components/ui/explore/ExploreRecommendationCard';
import {
  getPopularAnimes,
  getTopAiringAnimes,
  getTopSeasonalAnimes,
  getTopUpcomingAnimes,
  getWeeklyAiringSchedule,
  type WeeklyAiringScheduleSlot,
} from '@/lib/animeService';
import { getPopularPosts, getPosts, type PostDetailData } from '@/lib/postService';
import type { Anime } from '@/types/anime';
import { useEffect, useState } from 'react';
import Seo from '@/components/seo/Seo';
import { itemListJsonLd, pageJsonLd } from '@/components/seo/jsonLd';
import { seoPages } from '@/components/seo/pages';

interface ExploreData {
  seasonal: Anime[];
  popular: Anime[];
  topAiring: Anime[];
  topUpcoming: Anime[];
  weeklyAiring: Anime[];
  weeklySchedule: Record<string, WeeklyAiringScheduleSlot>;
  latestPosts: PostDetailData[];
  popularRecommendations: ExploreRecommendationItem[];
}

const EMPTY_DATA: ExploreData = {
  seasonal: [],
  popular: [],
  topAiring: [],
  topUpcoming: [],
  weeklyAiring: [],
  weeklySchedule: {},
  latestPosts: [],
  popularRecommendations: [],
};

// Widget endpoints accept up to 20 items.
const POSTER_ROW_SIZE = 14;
const RANKED_LIST_SIZE = 8;

const styles = {
  page: 'relative min-h-full overflow-hidden bg-app-bg px-4 pb-6 pt-4 font-gabarito md:px-8',
  content: 'relative z-10 mx-auto w-full max-w-[1400px]',
};

async function loadExploreData(signal: AbortSignal): Promise<ExploreData> {
  const [seasonal, popular, topAiring, topUpcoming, weeklyAiring, latestPosts, popularPosts] = await Promise.allSettled([
    getTopSeasonalAnimes(POSTER_ROW_SIZE, signal),
    getPopularAnimes(POSTER_ROW_SIZE, signal),
    getTopAiringAnimes(RANKED_LIST_SIZE, signal),
    getTopUpcomingAnimes(RANKED_LIST_SIZE, signal),
    getWeeklyAiringSchedule(signal),
    getPosts({ page: 1, limit: 3, sortField: 'createdAt', sortOrder: 'desc' }, signal).then((page) => page.posts),
    getPopularPosts(3, signal),
  ]);

  const popularPostItems = popularPosts.status === 'fulfilled' ? popularPosts.value : [];
  const popularRecommendations = popularPostItems.map((post) => ({
    post,
    sourceAnime: post.animes[0],
    relatedAnimes: post.animes.slice(1, 4),
  }));

  return {
    seasonal: seasonal.status === 'fulfilled' ? seasonal.value : [],
    popular: popular.status === 'fulfilled' ? popular.value : [],
    topAiring: topAiring.status === 'fulfilled' ? topAiring.value : [],
    topUpcoming: topUpcoming.status === 'fulfilled' ? topUpcoming.value : [],
    weeklyAiring: weeklyAiring.status === 'fulfilled' ? weeklyAiring.value.animes : [],
    weeklySchedule: weeklyAiring.status === 'fulfilled' ? weeklyAiring.value.schedule : {},
    latestPosts: latestPosts.status === 'fulfilled' ? latestPosts.value : [],
    popularRecommendations,
  };
}

export default function Explore() {
  const [cloudsEnabled, setCloudsEnabled] = useState(true);
  const [data, setData] = useState<ExploreData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    loadExploreData(controller.signal)
      .then((nextData) => {
        if (!controller.signal.aborted) setData(nextData);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return (
    <div className={styles.page}>
      <Seo
        title={seoPages.explore.title}
        description={seoPages.explore.description}
        canonicalPath={seoPages.explore.path}
        jsonLd={[
          pageJsonLd({
            type: seoPages.explore.schemaType,
            path: seoPages.explore.path,
            name: seoPages.explore.title,
            description: seoPages.explore.description,
          }),
          itemListJsonLd(
            "Featured anime on Rekko",
            seoPages.explore.path,
            [...data.seasonal, ...data.popular].slice(0, 10).map((anime) => ({
              name: anime.name,
              url: `/animes/${anime.malId}`,
              image: anime.imgMedium || anime.imgLarge,
            })),
          ),
        ]}
      />
      <MovingCloudBackground enabled={cloudsEnabled} />
      <ExploreCloudToggle enabled={cloudsEnabled} onToggle={() => setCloudsEnabled((value) => !value)} />

      <div className={styles.content}>
        <ExploreShowcase
          loading={loading}
          seasonal={data.seasonal}
          popular={data.popular}
          topAiring={data.topAiring}
          topUpcoming={data.topUpcoming}
          weeklyAiring={data.weeklyAiring}
          weeklySchedule={data.weeklySchedule}
          latestPosts={data.latestPosts}
          popularRecommendations={data.popularRecommendations}
        />
      </div>
    </div>
  );
}
