import axios from 'axios';
import { getStoredRefreshToken, storeRefreshToken, clearStoredRefreshToken } from '@/lib/tokenStorage';
import { useAuthStore } from '@/store/useAuthStore';
import { logger } from '@/lib/logger';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshing: Promise<string> | null = null;

// A suspended or banned account is signed out on the spot; the login page
// shows why.
export const SUSPENDED_NOTICE_KEY = 'rekko-suspended-notice';

function suspendedMessage(error: unknown): string | null {
  const data = (error as { response?: { data?: { error?: { code?: string; message?: string } } } })?.response?.data;
  return data?.error?.code === 'AUTH_ACCOUNT_SUSPENDED' ? data.error.message ?? 'Your account is suspended.' : null;
}

function signOutSuspended(message: string) {
  try {
    sessionStorage.setItem(SUSPENDED_NOTICE_KEY, message);
  } catch {
    // The login form still shows the reason on the next attempt.
  }
  clearStoredRefreshToken();
  useAuthStore.getState().logout();
  if (window.location.pathname !== '/login') window.location.href = '/login';
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const suspended = suspendedMessage(error);
    if (suspended && useAuthStore.getState().accessToken) {
      signOutSuspended(suspended);
      return Promise.reject(error);
    }
    if (error.response?.status !== 401 || original._retry) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      if (!refreshing) {
        const refreshToken = getStoredRefreshToken();
        if (!refreshToken) throw new Error('no refresh token');

        refreshing = axios
          .post<{ success: boolean; data: { accessToken: string } }>(
            `${import.meta.env.VITE_API_BASE_URL}/auth/refresh`,
            { refreshToken }
          )
          .then((res) => {
            const newToken = res.data.data.accessToken;
            useAuthStore.getState().setAccessToken(newToken);
            // keep refresh token stored as-is (same storage key)
            const stored = getStoredRefreshToken();
            if (stored) storeRefreshToken(stored, !!localStorage.getItem('rekko-refresh'));
            return newToken;
          })
          .finally(() => {
            refreshing = null;
          });
      }

      const newToken = await refreshing;
      original.headers.Authorization = `Bearer ${newToken}`;
      return api(original);
    } catch (refreshError) {
      const banned = suspendedMessage(refreshError);
      if (banned) {
        signOutSuspended(banned);
        return Promise.reject(refreshError);
      }
      logger.error('Token refresh failed, logging out');
      clearStoredRefreshToken();
      useAuthStore.getState().logout();
      window.location.href = '/login';
      return Promise.reject(error);
    }
  }
);

export default api;
