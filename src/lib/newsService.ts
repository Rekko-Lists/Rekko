import api from "./api";
import { cached, TTL } from "@/lib/clientCache";

export interface NewsArticle {
  id: number;
  malNewsId: number;
  title: string;
  excerpt: string;
  url: string;
  imageUrl: string | null;
  author: string | null;
  publishedAt: string;
  commentsCount: number;
  tags: string[];
}

interface NewsEnvelope {
  data?: { news?: NewsArticle[] };
}

/** Latest anime news, scraped from MyAnimeList by the backend worker. */
export function getLatestNews(limit = 6): Promise<NewsArticle[]> {
  return cached(`rekko-news:${limit}`, TTL.TEN_MINUTES, async () => {
    const response = await api.get<NewsEnvelope>("/news", { params: { limit } });
    return response.data.data?.news ?? [];
  });
}

export function formatNewsAge(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diff = Date.now() - date.getTime();
  const hour = 60 * 60 * 1000;
  if (diff < hour) return `${Math.max(1, Math.floor(diff / 60000))}m ago`;
  if (diff < 24 * hour) return `${Math.floor(diff / hour)}h ago`;
  if (diff < 7 * 24 * hour) return `${Math.floor(diff / (24 * hour))}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
