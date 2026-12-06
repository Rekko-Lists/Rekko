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
