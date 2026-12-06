import { useEffect, useMemo, useState } from "react";
import { Crown } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { getTopReputationUsers } from "@/lib/userService";
import { getCommunityLeaderboard, myCommunities } from "@/lib/communityService";
import { useAuthStore } from "@/store/useAuthStore";
import Seo from "@/components/seo/Seo";
import { itemListJsonLd, pageJsonLd } from "@/components/seo/jsonLd";
import { seoPages } from "@/components/seo/pages";

type Board = "users" | "communities";

interface Entry {
  key: string;
  name: string;
  href: string;
  score: number;
  meta?: string;
  image?: string;
  /** Las comunidades llevan icono cuadrado sobre su color. */
  square: boolean;
  accent?: string;
}

const BOARDS: { id: Board; label: string; blurb: string }[] = [
  { id: "users", label: "Users", blurb: "Every like you earn on Rekko is a point of reputation." },
  { id: "communities", label: "Communities", blurb: "Communities ranked by the likes their posts have earned." },
];

/** Escalones del podio, por puesto: altura, numero y retrato. */
const STEPS = [
  {
    block: "h-[160px] sm:h-[240px]",
    numeral: "text-[72px] text-primary sm:text-[128px]",
    picture: "h-[76px] w-[76px] text-[30px] sm:h-[124px] sm:w-[124px] sm:text-[48px]",
    name: "text-[17px] sm:text-[26px]",
    delay: "0.24s",
  },
  {
    block: "h-[120px] sm:h-[180px]",
    numeral: "text-[52px] text-[#C9D0DA] sm:text-[92px]",
    picture: "h-[58px] w-[58px] text-[22px] sm:h-[92px] sm:w-[92px] sm:text-[36px]",
    name: "text-[14px] sm:text-[20px]",
    delay: "0.12s",
  },
  {
    block: "h-[98px] sm:h-[142px]",
    numeral: "text-[38px] text-[#E0975A] sm:text-[68px]",
    picture: "h-[58px] w-[58px] text-[22px] sm:h-[92px] sm:w-[92px] sm:text-[36px]",
    name: "text-[14px] sm:text-[20px]",
    delay: "0s",
  },
];

const styles = {
  page: "font-gabarito",
  stage: "relative overflow-hidden bg-primary",
  clouds: "pointer-events-none absolute inset-0 bg-[url('/bg_clouds.png')] bg-cover bg-center opacity-25 mix-blend-soft-light",
  stageInner: "relative mx-auto flex w-full max-w-[1000px] flex-col px-4 pt-7 sm:pt-10",
  head: "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
  title: "text-[44px] font-semibold leading-none tracking-tight text-[#212834] sm:text-[72px]",
  blurb: "mt-2 max-w-[440px] text-sm leading-snug text-[#212834]/80 sm:text-base",
  switch: "group inline-flex cursor-pointer items-center gap-3 self-start sm:self-auto sm:pb-1",
  switchLabel: "text-[15px] font-medium text-[#212834]/55 transition-colors group-hover:text-[#212834]/80",
  switchLabelOn: "text-[15px] font-semibold text-[#212834]",
  switchTrack: "flex h-[28px] w-[50px] flex-shrink-0 items-center rounded-full bg-[#212834] px-[3px]",
  switchKnob: "rk-motion h-[22px] w-[22px] rounded-full bg-[#ffffff] shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform duration-200",
  podium: "mx-auto mt-10 grid w-full max-w-[760px] grid-cols-3 items-end gap-2 sm:mt-14 sm:gap-4",
  spot: "group flex min-w-0 flex-col items-center",
  person: "lb-drop flex w-full min-w-0 flex-col items-center px-1 pb-3 text-center",
  crown: "mb-1 h-7 w-7 text-[#212834] sm:h-10 sm:w-10",
  picture: "flex flex-shrink-0 items-center justify-center overflow-hidden bg-[#212834] font-semibold text-white",
  frame: "border-[3px] border-white shadow-card sm:border-4",
  name: "mt-2 max-w-full truncate font-semibold leading-tight text-[#212834] group-hover:underline",
  meta: "max-w-full truncate text-[11px] text-[#212834]/75 sm:text-xs",
  you: "mt-1 rounded-[4px] bg-[#212834] px-1.5 py-px text-[11px] font-medium text-white",
  block: "lb-rise flex w-full flex-col items-center justify-start rounded-t-[10px] bg-[#212834] pt-2 sm:pt-3",
  numeral: "font-semibold leading-none tabular-nums",
  score: "mt-auto pb-3 text-center leading-none text-white sm:pb-4",
  scoreValue: "text-[18px] font-semibold tabular-nums sm:text-[28px]",
  scoreUnit: "mt-1 block text-[10px] uppercase tracking-[0.12em] text-white/60 sm:text-[11px]",
  body: "mx-auto w-full max-w-[1000px] px-4 pb-10 pt-6",
  listHead: "flex items-baseline justify-between px-1 pb-2 text-xs uppercase tracking-[0.12em] text-text-muted",
  list: "rk-card divide-y divide-border-light overflow-hidden",
  row: "flex items-center gap-3 border-l-[3px] border-transparent px-4 py-2.5 transition-colors hover:bg-border-light/40",
  rowMine: "border-l-primary bg-primary/[0.06]",
  rowRank: "w-8 flex-shrink-0 text-[17px] font-semibold tabular-nums text-text-muted",
  rowPicture: "h-[38px] w-[38px] text-[15px]",
  rowBody: "min-w-0 flex-1 sm:w-[240px] sm:flex-none",
  rowName: "flex items-center text-[15px] font-medium text-text-main",
  rowYou: "ml-2 flex-shrink-0 rounded-[4px] bg-primary px-1.5 py-px text-[11px] font-medium text-white",
  rowMeta: "truncate text-xs text-text-secondary",
  track: "hidden h-[6px] flex-1 overflow-hidden rounded-full bg-border-light/70 sm:block",
  fill: "h-full rounded-full bg-primary",
  rowScore: "w-16 flex-shrink-0 text-right text-[15px] font-semibold tabular-nums text-text-main",
  empty: "mx-auto mb-10 mt-10 max-w-[420px] rounded-card bg-white/90 px-6 py-10 text-center text-sm text-[#212834]",
  loading: "mx-auto mt-10 h-[260px] w-full max-w-[760px] sm:mt-14 sm:h-[420px]",
};

const format = (value: number) => value.toLocaleString("en-US");
const plural = (count: number, word: string) => `${format(count)} ${word}${count === 1 ? "" : "s"}`;

async function loadBoard(board: Board, signal: AbortSignal): Promise<Entry[]> {
  if (board === "users") {
    const users = await getTopReputationUsers(50, signal);
    return users.map((user) => ({
      key: user.username,
      name: user.username,
      href: `/profile/${user.username}`,
      score: user.reputation,
      image: user.profileImage ?? undefined,
      square: false,
    }));
  }
  const communities = await getCommunityLeaderboard(signal);
  return communities.map((community) => ({
    key: community.slug,
    name: community.name,
    href: `/c/${community.slug}`,
    score: community.reputation,
    meta: `${plural(community.members, "member")} · ${plural(community.posts, "post")}`,
    image: community.icon ?? undefined,
    square: true,
    accent: community.accentColor ?? undefined,
  }));
}

function Picture({ entry, className }: { entry: Entry; className: string }) {
  return (
    <span
      className={`${styles.picture} ${entry.square ? "rounded-[18%]" : "rounded-full"} ${className}`}
      style={entry.accent ? { background: entry.accent } : undefined}
    >
      {entry.image ? (
        <img src={entry.image} alt="" className="h-full w-full object-cover" />
      ) : (
        entry.name[0]?.toUpperCase()
      )}
    </span>
  );
}

export default function Leaderboard() {
  const [params, setParams] = useSearchParams();
  const board: Board = params.get("board") === "communities" ? "communities" : "users";
  const me = useAuthStore((state) => state.user?.username);
  const [entries, setEntries] = useState<Record<Board, Entry[] | null>>({ users: null, communities: null });
  const [joined, setJoined] = useState<Set<string>>(new Set());
  const loaded = entries[board] !== null;

  useEffect(() => {
    if (loaded) return;
    const controller = new AbortController();
    loadBoard(board, controller.signal)
      .catch(() => [] as Entry[])
      .then((items) => {
        if (!controller.signal.aborted) setEntries((current) => ({ ...current, [board]: items }));
      });
    return () => controller.abort();
  }, [board, loaded]);

  // Mis comunidades, para marcarlas en su ranking.
  useEffect(() => {
    if (!me || board !== "communities") return;
    let alive = true;
    myCommunities()
      .then((list) => {
        if (alive) setJoined(new Set(list.map((item) => item.slug)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [me, board]);

  const ranked = useMemo(() => entries[board] ?? [], [entries, board]);
  const isMine = (entry: Entry) => (board === "users" ? entry.key === me : joined.has(entry.key));
  const mineLabel = board === "users" ? "You" : "Yours";
  const podium = ranked.slice(0, 3);
  const rest = ranked.slice(3);
  const top = ranked[0]?.score || 1;
  const current = BOARDS.find((item) => item.id === board)!;
  // En pantalla: segundo, primero, tercero.
  const order = [1, 0, 2].filter((rank) => podium[rank]);

  return (
    <div className={styles.page}>
      <Seo
        title={seoPages.leaderboard.title}
        description={seoPages.leaderboard.description}
        canonicalPath={seoPages.leaderboard.path}
        jsonLd={[
          pageJsonLd({
            type: seoPages.leaderboard.schemaType,
            path: seoPages.leaderboard.path,
            name: seoPages.leaderboard.title,
            description: seoPages.leaderboard.description,
          }),
          itemListJsonLd(
            board === "users" ? "Rekko reputation leaderboard" : "Rekko community leaderboard",
            seoPages.leaderboard.path,
            ranked.slice(0, 20).map((entry) => ({ name: entry.name, url: entry.href, image: entry.image })),
          ),
        ]}
      />
      <style>{`
        @keyframes lb-rise { from { transform: scaleY(0); } to { transform: scaleY(1); } }
        @keyframes lb-drop { from { opacity: 0; transform: translateY(-18px); } to { opacity: 1; transform: translateY(0); } }
        .lb-rise { transform-origin: bottom; animation: lb-rise .55s cubic-bezier(.2,.8,.2,1) both; }
        .lb-rise > * { animation: lb-drop .35s ease-out .45s both; }
        .lb-drop { animation: lb-drop .4s ease-out both; }
        @media (prefers-reduced-motion: reduce) { .lb-rise, .lb-rise > *, .lb-drop { animation: none; } }
      `}</style>

      <section className={styles.stage}>
        <div className={styles.clouds} aria-hidden />
        <div className={styles.stageInner}>
          <header className={styles.head}>
            <div>
              <h1 className={styles.title}>Leaderboard</h1>
              <p className={styles.blurb}>{current.blurb}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={board === "communities"}
              aria-label="Show the communities leaderboard"
              className={styles.switch}
              onClick={() => setParams(board === "users" ? { board: "communities" } : {}, { replace: true })}
            >
              <span className={board === "users" ? styles.switchLabelOn : styles.switchLabel}>Users</span>
              <span className={styles.switchTrack}>
                <span className={`${styles.switchKnob} ${board === "communities" ? "translate-x-[22px]" : ""}`} />
              </span>
              <span className={board === "communities" ? styles.switchLabelOn : styles.switchLabel}>Communities</span>
            </button>
          </header>

          {!loaded && <div className={styles.loading} aria-busy />}

          {loaded && podium.length === 0 && (
            <div className={styles.empty}>
              {board === "communities" ? (
                <>
                  No communities yet.{" "}
                  <Link to="/communities" className="rk-link">
                    Start the first one
                  </Link>
                </>
              ) : (
                "Nobody has earned reputation yet."
              )}
            </div>
          )}

          {podium.length > 0 && (
            // key: al cambiar de ranking el podio vuelve a subir.
            <div key={board} className={styles.podium}>
              {order.map((rank) => {
                const entry = podium[rank];
                const step = STEPS[rank];
                return (
                  <Link
                    key={entry.key}
                    to={entry.href}
                    className={`${styles.spot} ${order.length === 1 ? "col-start-2" : ""}`}
                  >
                    <div className={styles.person} style={{ animationDelay: `calc(${step.delay} + .5s)` }}>
                      {rank === 0 && <Crown className={styles.crown} fill="currentColor" strokeWidth={1.5} aria-hidden />}
                      <Picture entry={entry} className={`${styles.frame} ${step.picture}`} />
                      <p className={`${styles.name} ${step.name}`}>{entry.name}</p>
                      {entry.meta && <p className={styles.meta}>{entry.meta}</p>}
                      {isMine(entry) && <span className={styles.you}>{mineLabel}</span>}
                    </div>
                    <div className={`${styles.block} ${step.block}`} style={{ animationDelay: step.delay }}>
                      <span className={`${styles.numeral} ${step.numeral}`}>{rank + 1}</span>
                      <p className={styles.score}>
                        <span className={styles.scoreValue}>{format(entry.score)}</span>
                        <span className={styles.scoreUnit}>reputation</span>
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {rest.length > 0 && (
        <section className={styles.body}>
          <div className={styles.listHead}>
            <span>The chasing pack</span>
            <span>Reputation</span>
          </div>
          <ol className={styles.list}>
            {rest.map((entry, index) => (
              <li key={entry.key}>
                <Link to={entry.href} className={`${styles.row} ${isMine(entry) ? styles.rowMine : ""}`}>
                  <span className={styles.rowRank}>{index + 4}</span>
                  <Picture entry={entry} className={styles.rowPicture} />
                  <div className={styles.rowBody}>
                    <p className={styles.rowName}>
                      <span className="truncate">{entry.name}</span>
                      {isMine(entry) && <span className={styles.rowYou}>{mineLabel}</span>}
                    </p>
                    {entry.meta && <p className={styles.rowMeta}>{entry.meta}</p>}
                  </div>
                  <div className={styles.track} aria-hidden>
                    <div
                      className={styles.fill}
                      style={{ width: entry.score > 0 ? `${Math.max(2, (entry.score / top) * 100)}%` : 0 }}
                    />
                  </div>
                  <span className={styles.rowScore}>{format(entry.score)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
