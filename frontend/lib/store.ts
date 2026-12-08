// What this device remembers: the reader's teams, players, streaks and calls.
// Browsers can block storage, so every read has a fallback and every write may be dropped.

"use client";

import { useSyncExternalStore } from "react";

const PREFIX = "innings.";
const CHANGED = "innings:stored";
const MAX_PLAYERS = 40;

export const store = {
  get<T>(key: string, fallback: T): T {
    try {
      return (JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as T | null) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // Storage is blocked. The page still works; it just forgets.
    }
    dispatchEvent(new Event(CHANGED));
  },
};

function subscribe(onChange: () => void): () => void {
  addEventListener(CHANGED, onChange);
  addEventListener("storage", onChange);
  return () => {
    removeEventListener(CHANGED, onChange);
    removeEventListener("storage", onChange);
  };
}

const rawValue = (key: string) => {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
};

/**
 * A stored value that redraws the component when it changes. The server, which cannot see
 * the device, renders the fallback; the browser swaps in the real value once it has loaded.
 */
export function useStored<T>(key: string, fallback: T): T {
  const raw = useSyncExternalStore(
    subscribe,
    () => rawValue(key),
    () => null,
  );
  if (raw == null) return fallback;
  try {
    return (JSON.parse(raw) as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

/** True once the page is running in the browser, so device-only parts can be shown. */
export function useOnDevice(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** Today's date as the reader's own calendar has it: 2026-10-08. */
export function today(): string {
  return new Date().toLocaleDateString("en-CA");
}
