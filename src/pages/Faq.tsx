import { useEffect, useMemo, useState } from "react";
import { isStaff } from '@/lib/roles';
import { Link, useNavigate } from "react-router-dom";

import NewsWidget from "@/components/ui/feed/widgets/NewsWidget";
import ReputationLeaderboard from "@/components/ui/feed/ReputationLeaderboard";
import PopularRecommendationsCard from "@/components/ui/feed/PopularRecommendationsCard";
import AnimeListWidget from "@/components/ui/feed/widgets/AnimeListWidget";

import SiteLinks from "@/components/ui/common/SiteLinks";
import type { SiteLinkItem } from "@/components/ui/common/SiteLinks";
import { useAuthStore } from "@/store/useAuthStore";
import type { RecommendationItem } from "@/components/ui/feed/PopularRecommendationsCard";

import faqs from "@/content/faq.json";

import { getPopularPosts } from "@/lib/postService";
import { getTopReputationUsers } from "@/lib/userService";

import {
    getAiringTodayAnimes,
    getPopularAnimes,
    getPopularUpcomingAnimes,
    getTopAiringAnimes,
    getTopSeasonalAnimes,
    getTopUpcomingAnimes,
} from "@/lib/animeService";
import Seo from "@/components/seo/Seo";
import {
    organizationJsonLd,
    pageJsonLd,
    websiteJsonLd,
} from "@/components/seo/jsonLd";


const BASE_SITE_LINKS: SiteLinkItem[] = [
    { label: "Rules of the site", icon: "Book",     href: "/rules" },
    { label: "About",             icon: "Book",     href: "/about" },
    { label: "FAQ",               icon: "Question", href: "/faq"   },
];

const styles = {
    page: "mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-5 px-3 pb-8 pt-4 font-gabarito lg:grid-cols-[250px_minmax(0,1fr)_280px] lg:gap-6 lg:px-6 lg:pt-5",
    sidebar:
        "hidden flex-col gap-4 lg:sticky lg:top-[calc(var(--header-height,70px)+20px)] lg:flex lg:max-h-[calc(100vh-var(--header-height,70px)-32px)] lg:self-start lg:overflow-y-auto",
    links: "px-1",
    center: "mx-auto w-full min-w-0 max-w-[720px]",
    sheet: "rk-card px-5 py-6 sm:px-8 sm:py-8",
    title: "rk-heading pb-3 text-[30px] sm:text-[34px]",
    lead: "mt-4 text-[17px] leading-7 text-text-secondary",
    h2: "rk-heading mt-10",
    h3: "mt-6 text-[16px] font-semibold leading-snug text-text-main",
    p: "mt-3 text-[15px] leading-7 text-text-main",
    footer: "mt-10 border-t border-border-light pt-4 text-[13px] leading-6 text-text-muted",
    footerLink: "underline-offset-2 hover:text-text-main hover:underline",
    seeAlso: "mt-2 flex flex-wrap gap-x-4 gap-y-1 lg:hidden",
    tools: "mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4",
    search: "rk-input sm:max-w-[320px]",
    count: "text-[13px] text-text-muted",
    empty: "mt-6 text-[15px] leading-7 text-text-secondary",
    list: "mt-5 border-y border-border-light",
    item: "group border-t border-border-light first:border-t-0",
    question:
        "flex cursor-pointer list-none items-baseline justify-between gap-4 py-3 text-[16px] font-medium leading-snug text-text-main hover:text-primary-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden",
    sign: "shrink-0 text-[18px] leading-none text-text-muted",
    answer: "pb-4 pr-8 text-[15px] leading-7 text-text-secondary",
};

export default function Faq() {
    const navigate = useNavigate();
    const user = useAuthStore((s) => s.user);
    const siteLinks = useMemo<SiteLinkItem[]>(
        () => [
            ...BASE_SITE_LINKS,
            ...(isStaff(user?.role)
                ? [{ label: 'Admin Panel', icon: 'Shield', href: '/admin' }]
                : []),
        ],
        [user?.role],
    );
    const [leaderboard, setLeaderboard] = useState<
        { rank: number; user: string; hearts: number; avatar?: string }[]
    >([]);
    const [recommendations, setRecommendations] = useState<
        RecommendationItem[]
    >([]);

    const randomWidgetLoaders = useMemo(
        () => [
            {
                key: "seasonal",
                title: "Seasonal animes",
                load: (signal?: AbortSignal) => getTopSeasonalAnimes(5, signal),
                onViewMore: () => navigate("/animes?season=current"),
            },
            {
                key: "popular",
                title: "Popular animes",
                load: (signal?: AbortSignal) => getPopularAnimes(5, signal),
            },
            {
                key: "airing-today",
                title: "Airing today",
                load: (signal?: AbortSignal) => getAiringTodayAnimes(5, signal),
                showBroadcastTime: true,
            },
            {
                key: "top-upcoming",
                title: "Top upcoming",
                load: (signal?: AbortSignal) => getTopUpcomingAnimes(5, signal),
            },
            {
                key: "popular-upcoming",
                title: "Popular upcoming",
                load: (signal?: AbortSignal) =>
                    getPopularUpcomingAnimes(5, signal),
            },
            {
                key: "top-airing",
                title: "Top airing",
                load: (signal?: AbortSignal) => getTopAiringAnimes(5, signal),
            },
        ],
        [navigate],
    );

    const randomWidgets = useMemo(() => {
        const shuffled = [...randomWidgetLoaders].sort(
            () => Math.random() - 0.5,
        );
        return shuffled.slice(0, 2);
    }, [randomWidgetLoaders]);

    useEffect(() => {
        const controller = new AbortController();

        getTopReputationUsers(4, controller.signal)
            .then((users) => {
                setLeaderboard(
                    users.map((user, index) => ({
                        rank: index + 1,
                        user: user.username,
                        hearts: user.reputation,
                        avatar: user.profileImage ?? undefined,
                    })),
                );
            })
            .catch(() => setLeaderboard([]));

        getPopularPosts(5, controller.signal)
            .then((result) => {
                setRecommendations(
                    result.map((post) => ({
                        id: String(post.postId),
                        title: post.title,
                        cover: post.photo ?? post.animes[0]?.imgMedium,
                        hearts: post.likes,
                    })),
                );
            })
            .catch(() => setRecommendations([]));

        return () => controller.abort();
    }, []);

    const [search, setSearch] = useState("");

    const filteredFaqs = useMemo(() => {
        if (!search.trim()) return faqs;

        const q = search.toLowerCase();

        return faqs.filter((f) =>
            (f.question + " " + f.answer).toLowerCase().includes(q),
        );
    }, [search]);

    return (
        <div className={styles.page}>
            <Seo
                title="FAQ - Frequently Asked Questions"
                description="Find answers to the most frequently asked questions about REKKO, anime recommendations, features and usage."
                canonicalPath="/faq"
                jsonLd={[
                    websiteJsonLd(),
                    organizationJsonLd(),
                    pageJsonLd({
                        type: "FAQPage",
                        path: "/faq",
                        name: "Frequently Asked Questions",
                        description:
                            "Answers to the most common questions about REKKO and how it works.",
                    }),
                    {
                        "@context": "https://schema.org",
                        "@type": "FAQPage",
                        mainEntity: faqs.map((f) => ({
                            "@type": "Question",
                            name: f.question,
                            acceptedAnswer: {
                                "@type": "Answer",
                                text: f.answer,
                            },
                        })),
                    },

                    {
                        "@context": "https://schema.org",
                        "@type": "BreadcrumbList",
                        itemListElement: [
                            {
                                "@type": "ListItem",
                                position: 1,
                                name: "Home",
                                item: "/",
                            },
                            {
                                "@type": "ListItem",
                                position: 2,
                                name: "FAQ",
                                item: "/faq",
                            },
                        ],
                    },
                ]}
            />
            <aside className={styles.sidebar}>
                <NewsWidget limit={5} />

                {randomWidgets[0] && <AnimeListWidget {...randomWidgets[0]} />}

                <div className={styles.links}>
                    <SiteLinks items={siteLinks} />
                </div>
            </aside>

            <main className={styles.center}>
                <article className={styles.sheet}>
                    <h1 className={styles.title}>Frequently asked questions</h1>

                    <div className={styles.tools}>
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search FAQ..."
                            aria-label="Search FAQ"
                            className={styles.search}
                        />
                        <p className={styles.count} role="status">
                            {search.trim()
                                ? `${filteredFaqs.length} of ${faqs.length} questions`
                                : `${faqs.length} questions`}
                        </p>
                    </div>

                    {filteredFaqs.length === 0 ? (
                        <p className={styles.empty}>
                            No matching questions.{" "}
                            <button type="button" className="rk-link text-[15px]" onClick={() => setSearch("")}>
                                Clear search
                            </button>
                        </p>
                    ) : (
                        <div className={styles.list}>
                            {filteredFaqs.map((faq) => (
                                <details key={faq.question} className={styles.item}>
                                    <summary className={styles.question}>
                                        <span>{faq.question}</span>
                                        <span className={styles.sign} aria-hidden="true">
                                            <span className="group-open:hidden">+</span>
                                            <span className="hidden group-open:inline">−</span>
                                        </span>
                                    </summary>
                                    <p className={styles.answer}>{faq.answer}</p>
                                </details>
                            ))}
                        </div>
                    )}

                    <footer className={styles.footer}>
                        <a href="https://github.com/Rekko-Lists" className={styles.footerLink}>
                            © 2026 Rekko · Made for the anime community.
                        </a>
                        <nav aria-label="More about Rekko" className={styles.seeAlso}>
                        <Link to="/rules" className="rk-link">Rules of the site</Link>
                        <Link to="/about" className="rk-link">About</Link>
                        </nav>
                    </footer>
                </article>
            </main>

            <aside className={styles.sidebar}>
                <ReputationLeaderboard
                    entries={leaderboard}
                    onViewMore={() => navigate("/leaderboard")}
                />

                <PopularRecommendationsCard items={recommendations} />

                {randomWidgets[1] && <AnimeListWidget {...randomWidgets[1]} />}
            </aside>
        </div>
    );
}
