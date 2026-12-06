import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '@/lib/apiErrors';
import type { Community } from '@/lib/communityService';
import {
  createWatchParty,
  disconnectCommunityDiscord,
  followAnime,
  getCommunityDiscord,
  getDiscordChannels,
  setDiscordChannel,
  startBotInstall,
  unfollowAnime,
  type CommunityDiscord,
} from '@/lib/discordService';
import { searchAnimes } from '@/lib/searchService';
import type { Anime } from '@/types/anime';

const styles = {
  card: 'rk-card mb-4 p-4',
  title: 'rk-heading-sm mb-4',
  sub: 'mb-2 mt-5 text-[14px] font-medium text-text-main',
  hint: 'text-[12px] leading-snug text-text-secondary',
  note: 'mt-2 min-h-[18px] text-[13px] text-text-secondary',
  row: 'flex flex-wrap items-center gap-2',
  anime: 'flex items-center gap-2.5 border-t border-border-light py-2 first:border-t-0',
  cover: 'h-11 w-8 flex-shrink-0 rounded-[3px] bg-border-light object-cover',
  results: 'mt-1 max-h-[220px] overflow-y-auto rounded-[8px] border border-border',
  result: 'flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left text-[13px] text-text-main hover:bg-app-bg',
  icon: 'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-text-secondary hover:text-status-red',
};

/** Fecha y hora local por defecto de una watch party: manana a las 20:00. */
function defaultStart(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(20, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function CommunityDiscordPanel({ community }: { community: Community }) {
  const slug = community.slug;
  const isOwner = community.membership?.role === 'OWNER';
  const [status, setStatus] = useState<CommunityDiscord | null>(null);
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Anime[]>([]);
  const [partyAnime, setPartyAnime] = useState('');
  const [partyStart, setPartyStart] = useState(defaultStart);
  const [partyEpisode, setPartyEpisode] = useState('');
  const [partyNote, setPartyNote] = useState('');
  const [partyResult, setPartyResult] = useState<{ url?: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => getCommunityDiscord(slug).then(setStatus).catch(() => undefined),
    [slug],
  );

  useEffect(() => {
    load();
  }, [load]);

  const connected = status?.connected ?? false;
  useEffect(() => {
    if (!connected || !isOwner) return;
    getDiscordChannels(slug)
      .then(setChannels)
      .catch((err) => setNote(extractApiError(err, 'Could not read the channels of your server.')));
  }, [connected, isOwner, slug]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 3) return setResults([]);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchAnimes(text, controller.signal)
        .then((animes) => setResults(animes.slice(0, 8)))
        .catch(() => undefined);
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function run(action: () => Promise<unknown>, done = '') {
    setNote('');
    try {
      await action();
      await load();
      setNote(done);
    } catch (err) {
      setNote(extractApiError(err, 'That did not work. Try again.'));
    }
  }

  async function schedule(event: FormEvent) {
    event.preventDefault();
    setPartyResult(null);
    setBusy(true);
    try {
      const url = await createWatchParty(slug, {
        malId: Number(partyAnime),
        startsAt: new Date(partyStart).toISOString(),
        ...(partyEpisode ? { episode: Number(partyEpisode) } : {}),
        ...(partyNote.trim() ? { note: partyNote.trim() } : {}),
      });
      setPartyResult({ url, text: 'Scheduled. The event is in your Discord server:' });
      setPartyNote('');
    } catch (err) {
      setPartyResult({ text: extractApiError(err, 'Could not schedule the watch party.') });
    } finally {
      setBusy(false);
    }
  }

  if (!status) return null;

  if (!status.botAvailable) {
    return (
      <div className={styles.card}>
        <h2 className={styles.title}>Discord bot</h2>
        <p className={styles.hint}>
          The Rekko bot (episode notices, watch parties and the I watched it button) is not available yet.
          {isOwner ? ' For now you can announce posts with a webhook, below.' : ''}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <h2 className={styles.title}>Discord bot</h2>

      {!status.connected && (
        <>
          <p className={`${styles.hint} mb-3`}>
            Add the Rekko bot to your Discord server and it announces new posts, tells you when an episode of the
            anime you follow airs, and creates watch parties as Discord events. You need permission to manage that
            server.
          </p>
          {isOwner ? (
            <button type="button" className="rk-btn rk-btn-primary" onClick={() => startBotInstall(slug)}>
              Add the Rekko bot
            </button>
          ) : (
            <p className={styles.hint}>Only the owner of the community can add the bot.</p>
          )}
        </>
      )}

      {status.connected && (
        <>
          <p className="text-[14px] text-text-main">
            Connected to <strong className="font-medium">{status.guildName}</strong>
            {!status.channelId && '. Choose a channel to finish.'}
          </p>

          {isOwner && (
            <div className={`${styles.row} mt-3`}>
              <select
                className="rk-input min-w-0 flex-1"
                aria-label="Discord channel"
                value={status.channelId ?? ''}
                onChange={(e) => e.target.value && run(() => setDiscordChannel(slug, e.target.value), 'Channel saved.')}
              >
                <option value="">Choose a channel</option>
                {channels.map((channel) => (
                  <option key={channel.id} value={channel.id}>
                    #{channel.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="rk-btn rk-btn-ghost"
                onClick={() => {
                  if (window.confirm('Disconnect the bot from this community? You can remove it from the server in Discord.')) {
                    run(() => disconnectCommunityDiscord(slug));
                  }
                }}
              >
                Disconnect
              </button>
            </div>
          )}

          <h3 className={styles.sub}>
            Anime you follow · {status.animes.length} of {status.maxFollowedAnime}
          </h3>
          <p className={`${styles.hint} mb-2`}>
            When one of these airs a new episode in Japan, the bot says so in your channel with an I watched it button.
          </p>
          {status.animes.map((anime) => (
            <div key={anime.malId} className={styles.anime}>
              {anime.img ? <img src={anime.img} alt="" className={styles.cover} /> : <span className={styles.cover} />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] text-text-main">{anime.name}</p>
                <p className={styles.hint}>{anime.airing ? 'Airing now' : 'Not airing: no episode notices'}</p>
              </div>
              <button
                type="button"
                className={styles.icon}
                aria-label={`Stop following ${anime.name}`}
                onClick={() => run(() => unfollowAnime(slug, anime.malId))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          {status.animes.length < status.maxFollowedAnime && (
            <div className="mt-2">
              <input
                className="rk-input w-full"
                placeholder="Search an anime to follow"
                aria-label="Search an anime to follow"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {results.length > 0 && (
                <div className={styles.results}>
                  {results.map((anime) => (
                    <button
                      key={anime.malId}
                      type="button"
                      className={styles.result}
                      onClick={() => {
                        setQuery('');
                        setResults([]);
                        run(() => followAnime(slug, anime.malId));
                      }}
                    >
                      {anime.imgMedium && <img src={anime.imgMedium} alt="" className={styles.cover} />}
                      <span className="min-w-0 flex-1 truncate">{anime.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <h3 className={styles.sub}>Schedule a watch party</h3>
          {status.animes.length === 0 || !status.channelId ? (
            <p className={styles.hint}>
              {status.channelId ? 'Follow an anime first, then pick it here.' : 'Choose a channel first.'}
            </p>
          ) : (
            <form onSubmit={schedule}>
              <p className={`${styles.hint} mb-2`}>
                It becomes an event in your Discord server, in each person's own time zone. Everyone watches wherever
                they like and presses I watched it afterwards.
              </p>
              <div className={styles.row}>
                <select
                  className="rk-input min-w-0 flex-1"
                  aria-label="Anime"
                  required
                  value={partyAnime}
                  onChange={(e) => setPartyAnime(e.target.value)}
                >
                  <option value="">Which anime?</option>
                  {status.animes.map((anime) => (
                    <option key={anime.malId} value={anime.malId}>
                      {anime.name}
                    </option>
                  ))}
                </select>
                <input
                  className="rk-input w-[110px]"
                  type="number"
                  min={1}
                  placeholder="Episode"
                  aria-label="Episode (optional)"
                  value={partyEpisode}
                  onChange={(e) => setPartyEpisode(e.target.value)}
                />
              </div>
              <div className={`${styles.row} mt-2`}>
                <input
                  className="rk-input"
                  type="datetime-local"
                  aria-label="When (your local time)"
                  required
                  value={partyStart}
                  onChange={(e) => setPartyStart(e.target.value)}
                />
                <input
                  className="rk-input min-w-0 flex-1"
                  placeholder="Note (optional)"
                  aria-label="Note (optional)"
                  maxLength={300}
                  value={partyNote}
                  onChange={(e) => setPartyNote(e.target.value)}
                />
              </div>
              <button type="submit" className="rk-btn rk-btn-primary mt-3" disabled={busy}>
                {busy ? 'Scheduling…' : 'Schedule watch party'}
              </button>
              {partyResult && (
                <p className={styles.note} role="status">
                  {partyResult.text}{' '}
                  {partyResult.url && (
                    <a href={partyResult.url} target="_blank" rel="noreferrer" className="rk-link">
                      Open event
                    </a>
                  )}
                </p>
              )}
            </form>
          )}
        </>
      )}
      <p className={styles.note} role="status">{note}</p>
    </div>
  );
}
