import React, { useState } from 'react';
import '../src/index.css';
import { createRoot } from 'react-dom/client';
import ListEditModal from '../src/components/ui/list/ListEditModal';
import type { UserListEntry } from '../src/hooks/useUserList';
import { useUserList } from '../src/hooks/useUserList';
import api from '../src/lib/api';
import { useAuthStore } from '../src/store/useAuthStore';

const params = new URLSearchParams(location.search);
const initial = { malId: 1, name: 'Test', state: 'WATCHING', numEpisodesWatched: 1, numEpisodesTotal: 12, userRate: params.has('unrated') ? null : 4, mediaType: 'tv', imgMedium: '' } as UserListEntry;
const calls: string[] = [];
(window as unknown as { testCalls: string[] }).testCalls = calls;
let failRating = true;
let failWatchDelete = true;
let failDeleteRating = params.has('fail-rating-delete');
let serverHasRating = true;
let serverHasWatch = true;
if (params.has('real-watch')) {
  useAuthStore.setState({ user: { userId: 1, email: '', username: '', emailVerified: true } });
  api.defaults.adapter = async config => {
    if (config.method === 'get') {
      const data = config.url?.includes('/watch/')
        ? { watchList: [{ userWatchAnimeId: 1, animeId: 1, state: 'watching', numEpisodes: 1, anime: { malId: 1, name: 'Test', numEpisodes: 12, mediaType: 'tv' } }] }
        : { ratingList: [] };
      return { data: { data }, status: 200, statusText: 'OK', headers: {}, config };
    }
    calls.push('delete-watch');
    if (params.has('before-mutation')) throw { isAxiosError: true, config, response: { status: 500 } };
    if (params.has('other-404')) throw { isAxiosError: true, config, response: { status: 404, data: { error: { code: 'NOT_FOUND', context: { resource: 'Anime with MAL ID 1 not found.' } } } } };
    if (params.has('wrong-code')) throw { isAxiosError: true, config, response: { status: 404, data: { error: { code: 'OTHER', context: { resource: 'Watch progress for anime MAL ID 1 not found.' } } } } };
    if (serverHasWatch) {
      serverHasWatch = false;
      throw { isAxiosError: true, config };
    }
    throw { isAxiosError: true, config, response: { status: 404, data: { error: { code: 'NOT_FOUND', context: { resource: 'Watch progress for anime MAL ID 1 not found.' } } } } };
  };
}
if (params.has('real-hook')) {
  api.defaults.adapter = async config => {
    calls.push('delete-rating');
    if (params.has('before-mutation')) throw { config, response: { status: 500 } };
    if (params.has('other-404')) throw { isAxiosError: true, config, response: { status: 404, data: { error: { code: 'NOT_FOUND', context: { resource: 'Anime with MAL ID 1 not found.' } } } } };
    if (serverHasRating) {
      serverHasRating = false;
      throw { config, response: { status: 500 } };
    }
    throw { isAxiosError: true, config, response: { status: 404, data: { error: { code: 'NOT_FOUND', context: { resource: 'Rating for anime MAL ID 1 not found.' } } } } };
  };
}
function App() {
  const { deleteEntryRating, deleteEntry, entries, loading } = useUserList();
  const [entry, setEntry] = useState(initial);
  const [open, setOpen] = useState(true);
  const props = {
    entry: initial,
    onClose: () => setOpen(false),
    onUpdateState: async (_id: number, state: string, episodes: number) => {
      calls.push(`state:${state}:${episodes}`);
      setEntry(e => ({ ...e, state: state as UserListEntry['state'], numEpisodesWatched: episodes }));
    },
    onUpdateRating: async (_id: number, rating: number) => {
      calls.push(`rating:${rating}`);
      if (failRating) { failRating = false; throw new Error('rating failed'); }
      setEntry(e => ({ ...e, userRate: rating }));
    },
    onDeleteRating: async () => {
      if (params.has('real-hook')) return deleteEntryRating(1);
      calls.push('delete-rating');
      if (failDeleteRating) { failDeleteRating = false; throw new Error('rating delete failed'); }
      setEntry(e => ({ ...e, userRate: null }));
    },
    onDelete: async () => {
      if (params.has('real-watch')) return deleteEntry(1);
      calls.push('delete-watch');
      if (failWatchDelete) { failWatchDelete = false; throw new Error('watch delete failed'); }
      setOpen(false);
    },
  };
  return <><output id="calls">{JSON.stringify(calls)}</output><output id="entry">{JSON.stringify(entry)}</output><output id="hook-entries">{loading ? 'loading' : JSON.stringify(entries)}</output>{open && <ListEditModal {...props} />}</>;
}
createRoot(document.getElementById('root')!).render(<App />);
