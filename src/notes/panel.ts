import { useSyncExternalStore } from "react";

/** Which sheet item's notes are open in the slide-out panel. */
let openItem: string | null = null;
const listeners = new Set<() => void>();
const set = (id: string | null) => {
  openItem = id;
  listeners.forEach((l) => l());
};

export const openNotesPanel = (itemId: string) => set(itemId);
export const closeNotesPanel = () => set(null);
export const useNotesPanel = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => openItem
  );
