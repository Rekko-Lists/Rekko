import { create } from 'zustand';
import type { PostType } from '@/lib/postService';

interface ComposerState {
  isOpen: boolean;
  type: PostType;
  /** Bumped after every published post so lists can reload. */
  published: number;
  open: (type?: PostType) => void;
  close: () => void;
  markPublished: () => void;
}

/** Opens the create-post modal from anywhere (navbar, feed composer). */
export const usePostComposer = create<ComposerState>()((set) => ({
  isOpen: false,
  type: 'POST',
  published: 0,
  open: (type = 'POST') => set({ isOpen: true, type }),
  close: () => set({ isOpen: false }),
  markPublished: () => set((s) => ({ published: s.published + 1 })),
}));
