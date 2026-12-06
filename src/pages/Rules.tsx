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

const ALLOWED = [
    "Sharing opinions",
    "Recommending anime",
    "Respectful discussions",
    "Posting fan art",
];

const PROHIBITED = ["Harassment", "Discrimination", "Unmarked spoilers", "Spam"];

const RULE_GROUPS = [
    {
        title: "Respect and community conduct",
        start: 1,
        rules: [
            {
                title: "No harassment or bullying",
                body: "This covers personal insults, threats, ongoing harassment and coordinated harassment campaigns.",
                consequence: "suspension",
            },
            {
                title: "No discrimination or hate speech",
                body: "This covers racism, xenophobia, homophobia and hate messages.",
                consequence: "permanent ban",
            },
            {
                title: "No toxic behavior",
                body: "This covers constant provocation, repeated insults and destructive behavior.",
                consequence: "warning",
            },
        ],
    },
    {
        title: "Appropriate content",
        start: 4,
        rules: [
            {
                title: "No sexual content",
                body: "Explicit sexual content is not allowed.",
                consequence: "permanent ban",
            },
            {
                title: "Mark your spoilers",
                body: "Tick “Contains spoilers” when your post discusses major plot points. It stays covered until the reader chooses to see it.",
                consequence: "warning",
            },
            {
                title: "No graphic violence",
                body: "Extreme gore or real-life violent content is not allowed.",
                consequence: "suspension",
            },
        ],
    },
];

const LEVELS = [
    { name: "Warning", text: "Private notice" },
    { name: "Suspension", text: "3 to 30 days" },
    { name: "Ban", text: "Permanent" },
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
    summary: "mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2",
    summaryLabel: "text-[14px] font-semibold text-text-main",
    summaryList: "mt-1.5 list-disc pl-5 text-[15px] leading-7 text-text-main marker:text-text-muted",
    group: "mt-6 text-[13px] font-medium text-text-secondary",
    rules: "mt-2 list-decimal pl-7 marker:text-[17px] marker:font-semibold marker:text-primary-dark",
    rule: "border-t border-border-light py-4 pl-1.5 first:border-t-0 first:pt-2",
    ruleTitle: "text-[16px] font-semibold leading-snug text-text-main",
    ruleBody: "mt-1 text-[15px] leading-7 text-text-main",
    ruleMeta: "mt-1 text-[14px] leading-6 text-text-secondary",
    levels: "mt-4 border-y border-border-light",
    level: "flex items-baseline gap-4 border-t border-border-light py-2.5 text-[15px] leading-6 first:border-t-0",
    levelName: "w-28 shrink-0 font-semibold text-text-main",
    levelText: "text-text-main",
    plain: "mt-3 list-disc pl-5 text-[15px] leading-7 text-text-main marker:text-text-muted",
};

export default function Rules() {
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
                title="Rules of the site"
                description="Community rules and guidelines for using REKKO. Learn how to interact, post and behave on the platform."
                canonicalPath="/rules"
                jsonLd={[
                    websiteJsonLd(),
                    organizationJsonLd(),
                    pageJsonLd({
                        type: "WebPage",
                        path: "/rules",
                        name: "Rules of REKKO",
                        description:
                            "Community rules and guidelines for using the REKKO platform.",
                    }),
                    {
                        "@context": "https://schema.org",
                        "@type": "CreativeWork",
                        name: "REKKO Community Rules",
                        description:
                            "Official community rules and behavioral guidelines for the REKKO platform.",
                        inLanguage: "en",
                        genre: "Community Guidelines",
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
                                name: "Rules",
                                item: "/rules",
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
                    <h1 className={styles.title}>Rules of the site</h1>
                    <p className={styles.lead}>
                        These guidelines exist to keep the community healthy, safe and enjoyable for everyone.
                    </p>

                    <h2 className={styles.h2}>Quick summary</h2>
                    <div className={styles.summary}>
                        <div>
                            <p className={styles.summaryLabel}>Allowed</p>
                            <ul className={styles.summaryList}>
                                {ALLOWED.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <p className={styles.summaryLabel}>Prohibited</p>
                            <ul className={styles.summaryList}>
                                {PROHIBITED.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    <h2 className={styles.h2}>The rules</h2>
                    {RULE_GROUPS.map((group) => (
                        <section key={group.title} aria-label={group.title}>
                            <h3 className={styles.group}>{group.title}</h3>
                            <ol start={group.start} className={styles.rules}>
                                {group.rules.map((rule) => (
                                    <li key={rule.title} className={styles.rule}>
                                        <p className={styles.ruleTitle}>{rule.title}</p>
                                        <p className={styles.ruleBody}>{rule.body}</p>
                                        <p className={styles.ruleMeta}>Consequence: {rule.consequence}</p>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    ))}

                    <h2 className={styles.h2}>Enforcement</h2>
                    <dl className={styles.levels}>
                        {LEVELS.map((level) => (
                            <div key={level.name} className={styles.level}>
                                <dt className={styles.levelName}>{level.name}</dt>
                                <dd className={styles.levelText}>{level.text}</dd>
                            </div>
                        ))}
                    </dl>

                    <h2 className={styles.h2}>How moderation works</h2>
                    <ul className={styles.plain}>
                        <li>Anyone can report a post from its "..." menu.</li>
                        <li>Moderators carry a lime "Moderator" tag and can remove content.</li>
                        <li>Admins carry an orange "Admin" tag.</li>
                        <li>Collaborators create the daily Animedle challenges.</li>
                    </ul>

                    <h2 className={styles.h2}>Mistakes and appeals</h2>
                    <h3 className={styles.h3}>What happens if I make a mistake?</h3>
                    <p className={styles.p}>Minor first-time violations will usually result in a warning.</p>
                    <h3 className={styles.h3}>Can I appeal?</h3>
                    <p className={styles.p}>Yes. You have 30 days to submit an appeal.</p>

                    <footer className={styles.footer}>
                        <a href="https://github.com/Rekko-Lists" className={styles.footerLink}>
                            © 2026 Rekko · Made for the anime community.
                        </a>
                        <nav aria-label="More about Rekko" className={styles.seeAlso}>
                        <Link to="/about" className="rk-link">About</Link>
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
