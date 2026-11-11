import { create } from "zustand";

type QueueStore = {
  queue: string[];
  currentIndex: number | null;
  setQueue: (queue: string[]) => void;
  getQueue: () => string[];
  clearQueue: () => void;
  setCurrentIndex: (id: number | null) => void;
  getCurrentTrack: () => string | null;
  getNextTrack: () => string;
  getPrevTrack: () => string;
};

export const useQueueStore = create<QueueStore>()((set, get) => ({
  queue: [],
  currentIndex: null,
  setQueue: (queue: string[]) => set({ queue }),
  getQueue: () => get().queue,
  clearQueue: () => set({ queue: [], currentIndex: null }),
  setCurrentIndex: (id: number | null) => set({ currentIndex: id }),
  getCurrentTrack: () => {
    const { queue, currentIndex } = get();
    return currentIndex !== null ? queue[currentIndex] : "0";
  },
  getNextTrack: () => {
    const { queue, currentIndex } = get();
    console.log(currentIndex);
    return currentIndex !== null && currentIndex + 1 < queue.length
      ? queue[currentIndex + 1]
      : "0";
  },
  getPrevTrack: () => {
    const { queue, currentIndex } = get();
    return currentIndex !== null && currentIndex - 1 >= 0
      ? queue[currentIndex - 1]
      : "0";
  },
}));
