"use client";

import { useSyncExternalStore } from "react";
import { seedDatabase, SEED_VERSION } from "./seed";
import type { Database } from "./types";

const KEY = "flowpilot:db:v1";

let state: Database | null = null;
let serverSnap: Database | null = null;
let hydrated = false;
const listeners = new Set<() => void>();

function seed(): Database {
  return seedDatabase();
}

export function getSnapshot(): Database {
  if (!state) state = seed();
  return state;
}

export function getServerSnapshot(): Database {
  if (!serverSnap) serverSnap = seed();
  return serverSnap;
}

function emit() {
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function persist(next: Database) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 存储超限时静默失败，不影响当前会话 */
  }
}

export function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      state = seed();
      persist(state);
      return;
    }
    const parsed = JSON.parse(raw) as Database;
    if (parsed?.meta?.schemaVersion !== SEED_VERSION || !parsed.tasks) {
      state = seed();
      persist(state);
    } else {
      state = parsed;
    }
    emit();
  } catch {
    state = seed();
  }
}

export function mutate(updater: (draft: Database) => void) {
  const current = getSnapshot();
  const next: Database = JSON.parse(JSON.stringify(current));
  updater(next);
  next.meta.updatedAt = new Date().toISOString();
  state = next;
  persist(next);
  emit();
}

export function resetDemo() {
  state = seed();
  persist(state);
  emit();
}

export function exportJSON(): string {
  return JSON.stringify(getSnapshot(), null, 2);
}

export function importJSON(raw: string) {
  const parsed = JSON.parse(raw) as Database;
  if (!parsed.tasks || !parsed.meta) throw new Error("文件结构不匹配");
  parsed.meta.schemaVersion = SEED_VERSION;
  state = parsed;
  persist(parsed);
  emit();
}

export function useDB(): Database {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
