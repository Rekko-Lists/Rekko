import NewsWidget from "@/components/ui/feed/widgets/NewsWidget";
import PopularRecommendationsCard, { type RecommendationItem } from "@/components/ui/feed/PopularRecommendationsCard";

interface Props {
  side: "left" | "right";
  recommendations?: RecommendationItem[];
}

const styles = {
  side: "hidden xl:flex sticky top-[calc(var(--header-height,70px)+20px)] max-h-[calc(100vh-var(--header-height,70px)-32px)] flex-col gap-4 overflow-y-auto py-6",
};

export default function PostDetailSidebar({ side, recommendations = [] }: Props) {
  return (
    <aside className={styles.side} aria-label={side === "left" ? "Anime news" : "Popular recommendations"}>
      {side === "left" ? <NewsWidget limit={5} /> : <PopularRecommendationsCard items={recommendations} />}
    </aside>
  );
}
