import { create } from 'zustand';
import type { PostType } from '@/lib/postService';

export interface ComposerCommunity {
  slug: string;
  name: string;
}

interface ComposerState {
  isOpen: boolean;
  type: PostType;
  /** Con comunidad, el post se publica dentro de ella. */
  community: ComposerCommunity | null;
  /** Bumped after every published post so lists can reload. */
  published: number;
  open: (type?: PostType, community?: ComposerCommunity) => void;
  close: () => void;
  markPublished: () => void;
}

/** Opens the create-post modal from anywhere (navbar, feed composer). */
export const usePostComposer = create<ComposerState>()((set) => ({
  isOpen: false,
  type: 'POST',
  community: null,
  published: 0,
  open: (type = 'POST', community) => set({ isOpen: true, type, community: community ?? null }),
  close: () => set({ isOpen: false }),
  markPublished: () => set((s) => ({ published: s.published + 1 })),
}));
