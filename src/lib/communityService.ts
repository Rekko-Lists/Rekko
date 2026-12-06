import api from '@/lib/api';
import type { PostDetailData } from '@/lib/postService';

export type MemberRole = 'OWNER' | 'MOD' | 'MEMBER';

export interface CommunitySummary {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  banner: string | null;
  accentColor: string | null;
  members: number;
  /** Inhabilitada por el equipo de Rekko. */
  disabled?: boolean;
  role?: MemberRole;
}

export interface CommunityTag {
  tagId: number;
  name: string;
  color: string;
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
    maxMembers: number;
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
  disabledAt: string | null;
  disabledReason: string | null;
  posts: number;
  owner: string;
  createdAt: string;
  /** Solo lo recibe el equipo de la comunidad. */
  discordConnected?: boolean;
  tags: CommunityTag[];
  links: CommunityLink[];
  membership: MemberCard | null;
}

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

export const setMemberRole = (slug: string, username: string, role: 'MOD' | 'MEMBER') =>
  api.patch(`${member(slug, username)}/role`, { role });
export const kickMember = (slug: string, username: string) => api.delete(member(slug, username));
export const setMemberTags = (slug: string, username: string, tagIds: number[]) =>
  api.put(`${member(slug, username)}/tags`, { tagIds });

export async function createTag(slug: string, name: string, color: string): Promise<CommunityTag> {
  const res = await api.post<{ data: { tag: CommunityTag } }>(`${path(slug)}/tags`, { name, color });
  return res.data.data.tag;
}
export const updateTag = (slug: string, tagId: number, name: string, color: string) =>
  api.patch(`${path(slug)}/tags/${tagId}`, { name, color });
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

export const ROLE_LABEL: Record<MemberRole, string> = { OWNER: 'Owner', MOD: 'Mod', MEMBER: 'Member' };

export interface RankedCommunity extends CommunitySummary {
  posts: number;
  /** Suma de likes de los posts de la comunidad. */
  reputation: number;
}

export async function getCommunityLeaderboard(signal?: AbortSignal): Promise<RankedCommunity[]> {
  const res = await api.get<{ data: { communities: RankedCommunity[] } }>('/community/leaderboard', { signal });
  return res.data.data.communities;
}
