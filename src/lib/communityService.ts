import api from '@/lib/api';
import type { PostDetailData } from '@/lib/postService';

export type MemberRole = 'OWNER' | 'MEMBER';

/** What a tag can let its wearers do, Discord-role style. */
export const COMMUNITY_PERMISSIONS = [
  { value: 'MEMBERS', label: 'Manage members', hint: 'Give and remove tags, remove members.' },
  { value: 'CONTENT', label: 'Moderate content', hint: 'Remove posts and chat messages.' },
  { value: 'CUSTOMIZE', label: 'Customise the community', hint: 'Images, colour, links, name, description and rules.' },
  { value: 'TAGS', label: 'Manage tags', hint: 'Create, edit and delete tags below their own.' },
] as const;

export type CommunityPermission = (typeof COMMUNITY_PERMISSIONS)[number]['value'];

export interface CommunitySummary {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  banner: string | null;
  accentColor: string | null;
  members: number;
  /** The official Rekko community: open to everyone, no member limit. */
  official?: boolean;
  /** Inhabilitada por el equipo de Rekko. */
  disabled?: boolean;
  role?: MemberRole;
}

export interface CommunityTag {
  tagId: number;
  name: string;
  color: string;
  /** Order is hierarchy: lower sits higher. */
  position: number;
  permissions: CommunityPermission[];
  /** Given automatically to whoever joins. */
  isDefault: boolean;
}

export interface CommunityLink {
  linkId: number;
  label: string;
  url: string;
  /** Fijado: sale tambien en la cabecera. */
  pinned: boolean;
}

export interface MemberCard {
  role: MemberRole;
  alias: string | null;
  tagIds: number[];
}

export interface Community extends CommunitySummary {
  communityId: number;
  rules: string | null;
  plan: string;
  limits: {
    /** null = no limit. */
    maxMembers: number | null;
    maxTags: number;
    maxTagsPerMember: number;
    maxLinks: number;
    maxPinnedLinks: number;
    iconMaxBytes: number;
    bannerMaxBytes: number;
    backgroundMaxBytes: number;
  };
  /** Fondo de pagina de la comunidad. */
  background: string | null;
  /** General chat: on or off, and seconds to wait between one member's messages. */
  chat: { enabled: boolean; slowmode: number };
  disabledAt: string | null;
  disabledReason: string | null;
  posts: number;
  owner: string;
  createdAt: string;
  /** Solo lo recibe el equipo de la comunidad. */
  discordConnected?: boolean;
  tags: CommunityTag[];
  links: CommunityLink[];
  /** What the viewer may do here (everything for the owner). */
  permissions: CommunityPermission[];
  /** Position of the viewer's highest tag with permissions; -1 owner, null none. */
  rank: number | null;
  membership: MemberCard | null;
}

export const can = (community: Community, permission: CommunityPermission) =>
  community.permissions.includes(permission);

/** Lowest position wins; no powered tag puts a member at the bottom. */
export function rankOfTags(community: Community, tagIds: number[], role?: MemberRole): number {
  if (role === 'OWNER') return -1;
  const positions = community.tags
    .filter((tag) => tagIds.includes(tag.tagId) && tag.permissions.length > 0)
    .map((tag) => tag.position);
  return positions.length > 0 ? Math.min(...positions) : Number.MAX_SAFE_INTEGER;
}

export const myRank = (community: Community) => community.rank ?? Number.MAX_SAFE_INTEGER;

export interface CommunityMember extends MemberCard {
  username: string;
  profileImage: string;
  joinedAt: string;
}

export type CommunityPost = PostDetailData & { member: MemberCard | null };

interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

const path = (slug: string) => `/community/${encodeURIComponent(slug)}`;

export async function listCommunities(page = 1, q = '', signal?: AbortSignal) {
  const res = await api.get<{ data: { communities: CommunitySummary[]; pagination: Pagination } }>('/community', {
    params: { page, ...(q ? { q } : {}) },
    signal,
  });
  return res.data.data;
}

export async function myCommunities(signal?: AbortSignal): Promise<CommunitySummary[]> {
  const res = await api.get<{ data: { communities: CommunitySummary[] } }>('/community/mine', { signal });
  return res.data.data.communities;
}

export async function getCommunity(slug: string, signal?: AbortSignal): Promise<Community> {
  const res = await api.get<{ data: { community: Community } }>(path(slug), { signal });
  return res.data.data.community;
}

export async function createCommunity(name: string, description: string): Promise<string> {
  const res = await api.post<{ data: { slug: string } }>('/community', {
    name,
    ...(description ? { description } : {}),
  });
  return res.data.data.slug;
}

export interface CommunityUpdate {
  name?: string;
  description?: string | null;
  rules?: string | null;
  accentColor?: string | null;
  chatEnabled?: boolean;
  chatSlowmode?: number;
  discordWebhookUrl?: string | null;
}

export async function updateCommunity(slug: string, changes: CommunityUpdate): Promise<void> {
  await api.patch(path(slug), changes);
}

export async function deleteCommunity(slug: string): Promise<void> {
  await api.delete(path(slug));
}

export type CommunityImageKind = 'icon' | 'banner' | 'background';

export async function removeCommunityImage(slug: string, kind: CommunityImageKind): Promise<void> {
  await api.delete(`${path(slug)}/${kind}`);
}

export async function uploadCommunityImage(slug: string, kind: CommunityImageKind, file: File): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  const res = await api.post<{ data: { url: string } }>(`${path(slug)}/${kind}`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data.url;
}

export const joinCommunity = (slug: string) => api.post(`${path(slug)}/join`);
export const leaveCommunity = (slug: string) => api.delete(`${path(slug)}/join`);
export const setMyAlias = (slug: string, alias: string | null) => api.patch(`${path(slug)}/me`, { alias });

export async function getMembers(slug: string, page = 1, signal?: AbortSignal) {
  const res = await api.get<{ data: { members: CommunityMember[]; pagination: Pagination } }>(`${path(slug)}/members`, {
    params: { page },
    signal,
  });
  return res.data.data;
}

const member = (slug: string, username: string) => `${path(slug)}/members/${encodeURIComponent(username)}`;

export const kickMember = (slug: string, username: string) => api.delete(member(slug, username));
export const setMemberTags = (slug: string, username: string, tagIds: number[]) =>
  api.put(`${member(slug, username)}/tags`, { tagIds });

export interface TagInput {
  name: string;
  color: string;
  permissions?: CommunityPermission[];
  isDefault?: boolean;
}

export async function createTag(slug: string, input: TagInput): Promise<CommunityTag> {
  const res = await api.post<{ data: { tag: CommunityTag } }>(`${path(slug)}/tags`, input);
  return res.data.data.tag;
}
export const updateTag = (slug: string, tagId: number, input: TagInput) =>
  api.patch(`${path(slug)}/tags/${tagId}`, input);
export const reorderTags = (slug: string, tagIds: number[]) => api.put(`${path(slug)}/tags/order`, { tagIds });
export const deleteTag = (slug: string, tagId: number) => api.delete(`${path(slug)}/tags/${tagId}`);

type LinkInput = Omit<CommunityLink, 'linkId'>;

export const createLink = (slug: string, link: LinkInput) => api.post(`${path(slug)}/links`, link);
export const updateLink = (slug: string, linkId: number, link: LinkInput) =>
  api.patch(`${path(slug)}/links/${linkId}`, link);
export const deleteLink = (slug: string, linkId: number) => api.delete(`${path(slug)}/links/${linkId}`);

export async function getCommunityPosts(slug: string, page = 1, signal?: AbortSignal) {
  const res = await api.get<{ data: { posts: CommunityPost[]; pagination: Pagination } }>(`${path(slug)}/posts`, {
    params: { page, limit: 10 },
    signal,
  });
  return res.data.data;
}

export const removeCommunityPost = (slug: string, postId: number) => api.delete(`${path(slug)}/posts/${postId}`);

export const ROLE_LABEL: Record<MemberRole, string> = { OWNER: 'Owner', MEMBER: 'Member' };

export interface RankedCommunity extends CommunitySummary {
  posts: number;
  /** Suma de likes de los posts de la comunidad. */
  reputation: number;
}

export async function getCommunityLeaderboard(signal?: AbortSignal): Promise<RankedCommunity[]> {
  const res = await api.get<{ data: { communities: RankedCommunity[] } }>('/community/leaderboard', { signal });
  return res.data.data.communities;
}

export const CHAT_MESSAGE_MAX = 500;
export const CHAT_SLOWMODE_CHOICES = [
  { value: 0, label: 'Off' },
  { value: 5, label: '5 seconds' },
  { value: 10, label: '10 seconds' },
  { value: 30, label: '30 seconds' },
  { value: 60, label: '1 minute' },
  { value: 300, label: '5 minutes' },
] as const;

export interface ChatMessage {
  id: number;
  body: string;
  createdAt: string;
  user: { username: string; profileImage: string } | null;
  member: MemberCard | null;
}

export interface ChatPage {
  messages: ChatMessage[];
  /** Ids removed recently, so open chats drop them too. */
  removed: number[];
  hasEarlier?: boolean;
  slowmode: number;
}

export async function readChat(slug: string, cursor: { after?: number; before?: number } = {}): Promise<ChatPage> {
  const res = await api.get<{ data: ChatPage }>(`${path(slug)}/chat`, { params: cursor });
  return res.data.data;
}

export async function sendChatMessage(slug: string, body: string): Promise<{ message: ChatMessage; slowmode: number }> {
  const res = await api.post<{ data: { message: ChatMessage; slowmode: number } }>(`${path(slug)}/chat`, { body });
  return res.data.data;
}

export const deleteChatMessage = (slug: string, id: number) => api.delete(`${path(slug)}/chat/${id}`);

/** Seconds left when the server refused a message because of slow mode. */
export function slowModeWait(err: unknown): number | null {
  const error = (err as { response?: { data?: { error?: { code?: string; context?: { waitSeconds?: number } } } } })
    ?.response?.data?.error;
  return error?.code === 'CHAT_SLOW_MODE' ? (error.context?.waitSeconds ?? 1) : null;
}
