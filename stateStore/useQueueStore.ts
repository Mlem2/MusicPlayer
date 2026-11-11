import { create } from "zustand";

type QueueStore = {
  queue: string[];
  currentIndex: number | null;
  setQueue: (queue: string[]) => void;
  getQueue: () => string[];
  clearQueue: () => void;
  setCurrentIndex: (id: number | null) => void;
  setCurrentTrackById: (trackId: string) => void;
  getCurrentTrack: () => string | null;
  getNextTrack: () => string | null;
  getPrevTrack: () => string | null;
};

export const useQueueStore = create<QueueStore>()((set, get) => ({
  queue: [],
  currentIndex: null,
  setQueue: (queue: string[]) => set({ queue }),
  getQueue: () => get().queue,
  clearQueue: () => set({ queue: [], currentIndex: null }),
  setCurrentIndex: (id: number | null) => set({ currentIndex: id }),
  setCurrentTrackById: (trackId: string) => {
    const index = get().queue.indexOf(trackId);
    set({ currentIndex: index !== -1 ? index : null });
  },
  getCurrentTrack: () => {
    const { queue, currentIndex } = get();
    return currentIndex !== null ? (queue[currentIndex] ?? null) : null;
  },
  getNextTrack: () => {
    const { queue, currentIndex } = get();
    return currentIndex !== null && currentIndex + 1 < queue.length
      ? queue[currentIndex + 1]
      : null;
  },
  getPrevTrack: () => {
    const { queue, currentIndex } = get();
    return currentIndex !== null && currentIndex - 1 >= 0
      ? queue[currentIndex - 1]
      : null;
  },
}));
