import api from '@/lib/api';

const AUTHORIZE = 'https://discord.com/oauth2/authorize';
const STATE_KEY = 'discord-oauth-state';
// Ver canal, enviar mensajes, insertar enlaces y crear y gestionar eventos.
const BOT_PERMISSIONS = '17600775998464';

export type DiscordFlow = { kind: 'login' } | { kind: 'link' } | { kind: 'bot'; slug: string };

function authorize(scope: string, state: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({
    client_id: import.meta.env.VITE_DISCORD_CLIENT_ID,
    redirect_uri: import.meta.env.VITE_DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope,
    state,
    ...extra,
  });
  window.location.href = `${AUTHORIZE}?${params.toString()}`;
}

/** Guarda un valor aleatorio para comprobar a la vuelta que la peticion salio de aqui. */
function newState(prefix: string): string {
  const nonce = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, nonce);
  return `${prefix}.${nonce}`;
}

export function startDiscordLink() {
  authorize('identify', newState('link'));
}

export function startBotInstall(slug: string) {
  authorize('bot applications.commands identify', `${newState('bot')}.${slug}`, { permissions: BOT_PERMISSIONS });
}

/** Lee el `state` con el que vuelve Discord. Sin state es el login de siempre. */
export function readDiscordState(state: string | null): DiscordFlow | null {
  if (!state) return { kind: 'login' };
  const [kind, nonce, ...rest] = state.split('.');
  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  if (!nonce || nonce !== expected) return null;
  if (kind === 'link') return { kind: 'link' };
  if (kind === 'bot' && rest.length > 0) return { kind: 'bot', slug: rest.join('.') };
  return null;
}

export async function getDiscordAccount(signal?: AbortSignal): Promise<{ linked: boolean }> {
  const res = await api.get<{ data: { linked: boolean } }>('/discord/account', { signal });
  return res.data.data;
}

export async function linkDiscordAccount(code: string): Promise<void> {
  await api.post('/discord/account', { code });
}

export async function unlinkDiscordAccount(): Promise<void> {
  await api.delete('/discord/account');
}

export interface CommunityDiscord {
  botAvailable: boolean;
  guildName: string | null;
  connected: boolean;
  channelId: string | null;
  webhook: boolean;
  maxFollowedAnime: number;
  animes: { malId: number; name: string; img: string; airing: boolean }[];
}

const base = (slug: string) => `/community/${encodeURIComponent(slug)}`;

export async function getCommunityDiscord(slug: string, signal?: AbortSignal): Promise<CommunityDiscord> {
  const res = await api.get<{ data: CommunityDiscord }>(`${base(slug)}/discord`, { signal });
  return res.data.data;
}

export const connectCommunityDiscord = (slug: string, code: string) => api.post(`${base(slug)}/discord`, { code });
export const disconnectCommunityDiscord = (slug: string) => api.delete(`${base(slug)}/discord`);

export async function getDiscordChannels(slug: string): Promise<{ id: string; name: string }[]> {
  const res = await api.get<{ data: { channels: { id: string; name: string }[] } }>(`${base(slug)}/discord/channels`);
  return res.data.data.channels;
}

export const setDiscordChannel = (slug: string, channelId: string) =>
  api.put(`${base(slug)}/discord/channel`, { channelId });
export const followAnime = (slug: string, malId: number) => api.post(`${base(slug)}/discord/animes`, { malId });
export const unfollowAnime = (slug: string, malId: number) => api.delete(`${base(slug)}/discord/animes/${malId}`);

export async function createWatchParty(
  slug: string,
  input: { malId: number; startsAt: string; episode?: number; note?: string },
): Promise<string> {
  const res = await api.post<{ data: { url: string } }>(`${base(slug)}/watch-parties`, input);
  return res.data.data.url;
}
