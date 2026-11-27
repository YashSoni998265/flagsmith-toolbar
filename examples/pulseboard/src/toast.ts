import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  text: string;
}

let toasts: Toast[] = [];
const listeners = new Set<() => void>();
let next = 1;

function emit() {
  for (const listener of listeners) listener();
}

/** Shows a short message at the bottom of the screen. */
export function toast(text: string) {
  const id = next++;
  toasts = [...toasts, { id, text }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((item) => item.id !== id);
    emit();
  }, 3200);
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
  );
}
