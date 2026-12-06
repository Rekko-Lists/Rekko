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

import {
    organizationJsonLd,
    pageJsonLd,
    websiteJsonLd,
} from "@/components/seo/jsonLd";
import Seo from "@/components/seo/Seo";


const BASE_SITE_LINKS: SiteLinkItem[] = [
    { label: "Rules of the site", icon: "Book",     href: "/rules" },
    { label: "About",             icon: "Book",     href: "/about" },
    { label: "FAQ",               icon: "Question", href: "/faq"   },
];

const WELCOME = [
    "Organize everything you watch",
    "Rate your favorite series",
    "Share your opinions with the community",
    "Discover new anime",
    "Play the daily Animedle",
    "Meet people who share your interests",
];

const MISSION = [
    { name: "Inclusive", text: "All fans are welcome" },
    { name: "Safe", text: "Active moderation and protection" },
    { name: "Authentic", text: "Real opinions from real users" },
    { name: "Innovative", text: "New ways to discover anime" },
];

const VALUES = [
    { name: "Inclusive community", text: "Every anime fan has a place in Rekko." },
    { name: "Mutual respect", text: "We respect different opinions and tastes." },
    { name: "Safety first", text: "We protect our community from abuse and harmful content." },
    { name: "Transparency", text: "We want you to always understand how the platform works." },
];

const TECHNOLOGY = [
    { name: "Frontend", text: "React 18, TypeScript, Vite, Tailwind CSS, DaisyUI" },
    { name: "Backend", text: "Node.js, Express, PostgreSQL, Prisma ORM, JWT, Firebase OAuth" },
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
    plain: "mt-3 list-disc pl-5 text-[15px] leading-7 text-text-main marker:text-text-muted",
    defs: "mt-4 border-y border-border-light",
    def: "flex flex-col gap-0.5 border-t border-border-light py-2.5 text-[15px] leading-6 first:border-t-0 sm:flex-row sm:items-baseline sm:gap-4",
    defName: "shrink-0 font-semibold text-text-main sm:w-40",
    defText: "text-text-main",
};

export default function About() {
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

    return (
        <div className={styles.page}>
            <Seo
                title="About REKKO"
                description="Information about REKKO and its purpose as a global anime recommendation platform."
                canonicalPath="/about"
                jsonLd={[
                    websiteJsonLd(),
                    organizationJsonLd(),
                    pageJsonLd({
                        type: "AboutPage",
                        path: "/about",
                        name: "About REKKO",
                        description:
                            "Information about REKKO and its purpose as a global anime recommendation platform.",
                    }),
                    {
                        "@context": "https://schema.org",
                        "@type": "CreativeWork",
                        name: "About REKKO",
                        description:
                            "Markdown-based informational page describing REKKO's purpose and concept.",
                        inLanguage: "en",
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
                                name: "About",
                                item: "/about",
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
                    <h1 className={styles.title}>About Rekko</h1>
                    <p className={styles.lead}>
                        The anime social network where you can discover, share and connect with fellow fans.
                    </p>

                    <h2 className={styles.h2}>Welcome to Rekko</h2>
                    <p className={styles.p}>Rekko is much more than just an anime list. Here you can:</p>
                    <ul className={styles.plain}>
                        {WELCOME.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>

                    <h2 className={styles.h2}>Our mission</h2>
                    <p className={styles.p}>
                        We believe anime is more than entertainment. It is a way to connect with others,
                        discover unique stories and express who we are. Our goal is to build a community that is:
                    </p>
                    <dl className={styles.defs}>
                        {MISSION.map((item) => (
                            <div key={item.name} className={styles.def}>
                                <dt className={styles.defName}>{item.name}</dt>
                                <dd className={styles.defText}>{item.text}</dd>
                            </div>
                        ))}
                    </dl>

                    <h2 className={styles.h2}>What you can do</h2>

                    <h3 className={styles.h3}>Your personal list</h3>
                    <p className={styles.p}>
                        Keep your entire anime history organized as Watching, Completed, Planned or Dropped.
                        You can also rate series, write reviews and track your statistics.
                    </p>

                    <h3 className={styles.h3}>Social feed</h3>
                    <p className={styles.p}>
                        Discover what the community is watching. Share your thoughts, react to posts and
                        find new recommendations.
                    </p>

                    <h3 className={styles.h3}>Advanced discovery</h3>
                    <p className={styles.p}>
                        Find anime by filtering through genre, season, popularity, year and ratings.
                    </p>

                    <h3 className={styles.h3}>Animedle</h3>
                    <p className={styles.p}>
                        Put your anime knowledge to the test. Guess a different anime every day and compete
                        with other users.
                    </p>

                    <h2 className={styles.h2}>Our values</h2>
                    <dl className={styles.defs}>
                        {VALUES.map((item) => (
                            <div key={item.name} className={styles.def}>
                                <dt className={styles.defName}>{item.name}</dt>
                                <dd className={styles.defText}>{item.text}</dd>
                            </div>
                        ))}
                    </dl>

                    <h2 className={styles.h2}>Technology</h2>
                    <dl className={styles.defs}>
                        {TECHNOLOGY.map((item) => (
                            <div key={item.name} className={styles.def}>
                                <dt className={styles.defName}>{item.name}</dt>
                                <dd className={styles.defText}>{item.text}</dd>
                            </div>
                        ))}
                    </dl>

                    <h2 className={styles.h2}>Ready to join?</h2>
                    <p className={styles.p}>
                        Share your passion for anime and discover a community built by fans, for fans.
                    </p>

                    <footer className={styles.footer}>
                        <a href="https://github.com/Rekko-Lists" className={styles.footerLink}>
                            © 2026 Rekko · Made for the anime community.
                        </a>
                        <nav aria-label="More about Rekko" className={styles.seeAlso}>
                        <Link to="/rules" className="rk-link">Rules of the site</Link>
                        <Link to="/faq" className="rk-link">FAQ</Link>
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
