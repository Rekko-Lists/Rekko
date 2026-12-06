import api from '@/lib/api';
import type { UserRole } from '@/lib/roles';

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'spoilers', label: 'Unmarked spoilers' },
  { value: 'harassment', label: 'Harassment or hate' },
  { value: 'nsfw', label: 'Adult or explicit content' },
  { value: 'off_topic', label: 'Not about anime' },
  { value: 'other', label: 'Something else' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export const reasonLabel = (value: string) =>
  REPORT_REASONS.find((r) => r.value === value)?.label ?? value;

export interface ReportedPost {
  postId: number;
  title: string;
  description: string | null;
  photo: string | null;
  type: 'POST' | 'RECOMMENDATION';
  spoiler: boolean;
  createdAt: string;
  author: string | null;
  reports: number;
  collaboratorReports: number;
  lastReportAt: string;
  reasons: string[];
  notes: string[];
}

export interface ReportedPostsPage {
  posts: ReportedPost[];
  total: number;
  page: number;
  pages: number;
}

export interface StaffMember {
  username: string;
  profileImage: string;
  role: UserRole;
}

export async function reportPost(postId: number, reason: ReportReason, note?: string): Promise<void> {
  await api.post(`/post/${postId}/report`, { reason, note: note?.trim() || undefined });
}

export interface QueuedCommunity {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  accentColor: string | null;
  createdAt: string;
  owner: string;
  members: number;
  posts: number;
  disabledAt: string | null;
  disabledReason: string | null;
  disabledBy: string | null;
  reports: number;
  lastReportAt: string | null;
  reasons: string[];
  notes: string[];
}

const community = (slug: string) => `/admin/communities/${encodeURIComponent(slug)}`;

export async function reportCommunity(slug: string, reason: ReportReason, note?: string): Promise<void> {
  await api.post(`/community/${encodeURIComponent(slug)}/report`, { reason, note: note?.trim() || undefined });
}

/** Without a query: reported or disabled communities. With one: any community matching it. */
export async function getCommunityQueue(query = '', signal?: AbortSignal): Promise<QueuedCommunity[]> {
  const res = await api.get<{ data: { communities: QueuedCommunity[] } }>('/admin/communities', {
    params: query ? { q: query } : undefined,
    signal,
  });
  return res.data.data.communities;
}

export const dismissCommunityReports = (slug: string) => api.delete(`${community(slug)}/reports`);
export const disableCommunity = (slug: string, reason: string) => api.post(`${community(slug)}/disable`, { reason });
export const enableCommunity = (slug: string) => api.post(`${community(slug)}/enable`);
export const deleteCommunityAsAdmin = (slug: string) => api.delete(community(slug));

export async function getReportedPosts(page = 1): Promise<ReportedPostsPage> {
  const res = await api.get<{ data: ReportedPostsPage }>(`/admin/reports?page=${page}`);
  return res.data.data;
}

export async function dismissReports(postId: number): Promise<void> {
  await api.delete(`/admin/reports/${postId}`);
}

export async function getStaff(): Promise<StaffMember[]> {
  const res = await api.get<{ data: { staff: StaffMember[] } }>('/admin/staff');
  return res.data.data.staff;
}

export async function setUserRole(username: string, role: UserRole): Promise<StaffMember['role']> {
  const res = await api.patch<{ data: { username: string; role: UserRole } }>(
    `/admin/users/${encodeURIComponent(username)}/role`,
    { role },
  );
  return res.data.data.role;
}

export type SanctionKind = 'WARNING' | 'SUSPENSION' | 'BAN';

export const SUSPENSION_DAYS = [3, 7, 14, 30] as const;

export interface Sanction {
  sanctionId: number;
  kind: SanctionKind;
  reason: string;
  note: string | null;
  postId: number | null;
  createdAt: string;
  expiresAt: string | null;
  liftedAt: string | null;
  seen: boolean;
  active: boolean;
  issuer: string | null;
  username: string | null;
  profileImage: string | null;
}

export interface SanctionedUser {
  user: { username: string; role: UserRole; profileImage: string; createdAt: string };
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED';
  until: string | null;
  history: Sanction[];
}

export interface NewSanction {
  kind: SanctionKind;
  reason: ReportReason;
  note?: string;
  days?: number;
  postId?: number;
}

export interface PendingWarning {
  sanctionId: number;
  reason: string;
  note: string | null;
  createdAt: string;
  post: { postId: number; title: string } | null;
}

const userSanctions = (username: string) => `/admin/users/${encodeURIComponent(username)}/sanctions`;

export async function getUserSanctions(username: string): Promise<SanctionedUser> {
  const res = await api.get<{ data: SanctionedUser }>(userSanctions(username));
  return res.data.data;
}

export async function createSanction(username: string, input: NewSanction): Promise<void> {
  await api.post(userSanctions(username), { ...input, note: input.note?.trim() || undefined });
}

export const liftSanction = (sanctionId: number) => api.delete(`/admin/sanctions/${sanctionId}`);

export async function getRecentSanctions(): Promise<Sanction[]> {
  const res = await api.get<{ data: { sanctions: Sanction[] } }>('/admin/sanctions');
  return res.data.data.sanctions;
}

export async function getMyWarnings(): Promise<PendingWarning[]> {
  const res = await api.get<{ data: { warnings: PendingWarning[] } }>('/admin/my-warnings');
  return res.data.data.warnings;
}

export const acknowledgeWarning = (sanctionId: number) => api.post(`/admin/my-warnings/${sanctionId}/ack`);

export interface MemberMatch {
  username: string;
  profileImage: string;
  role: UserRole;
}

export async function searchMembers(query: string, signal?: AbortSignal): Promise<MemberMatch[]> {
  const res = await api.get<{ data: { users: MemberMatch[] } }>('/admin/users/search', { params: { q: query }, signal });
  return res.data.data.users;
}
