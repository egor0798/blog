"use client";

import { useSyncExternalStore } from "react";
import type { Comment } from "./types";

/**
 * Комментарии пользователя, сохранённые в localStorage.
 *
 * JSONPlaceholder имитирует POST, но ничего не сохраняет, поэтому
 * «свои» комментарии живут в браузере: ключ `placeholder-blog:comments:{postId}`.
 *
 * - useSyncExternalStore: без ошибок гидрации (на сервере — пустой список)
 *   и без useEffect-синхронизации.
 * - Событие `storage` синхронизирует открытые вкладки.
 * - Данные из хранилища не доверенные: битый JSON и чужие формы отбрасываются.
 *
 * localStorage, а не IndexedDB: объём крошечный, API синхронный и простой.
 * Если понадобится больше (вложения, офлайн-очередь) — слой меняется
 * только здесь.
 */

export type LocalComment = Comment & { clientKey: string; createdAt: number };

const PREFIX = "placeholder-blog:comments:";
const MAX_PER_POST = 50;
const EMPTY: LocalComment[] = [];

const keyFor = (postId: number) => `${PREFIX}${postId}`;

/* ----------------------------- подписки ----------------------------- */

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith(PREFIX)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/* ------------------------------ чтение ------------------------------ */

// Снимок должен быть стабильным по ссылке, пока строка в хранилище не изменилась.
const snapshotCache = new Map<number, { raw: string | null; value: LocalComment[] }>();

function isLocalComment(value: unknown): value is LocalComment {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.clientKey === "string" &&
    typeof c.createdAt === "number" &&
    typeof c.postId === "number" &&
    typeof c.id === "number" &&
    typeof c.name === "string" &&
    typeof c.email === "string" &&
    typeof c.body === "string"
  );
}

function readRaw(postId: number): string | null {
  try {
    return window.localStorage.getItem(keyFor(postId));
  } catch {
    return null; // приватный режим / хранилище запрещено
  }
}

function parse(raw: string | null): LocalComment[] {
  if (!raw) return EMPTY;
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isLocalComment) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function getSnapshot(postId: number): LocalComment[] {
  const raw = readRaw(postId);
  const cached = snapshotCache.get(postId);
  if (cached && cached.raw === raw) return cached.value;
  const value = parse(raw);
  snapshotCache.set(postId, { raw, value });
  return value;
}

/* ------------------------------ запись ------------------------------ */

function write(postId: number, comments: LocalComment[]): boolean {
  try {
    if (comments.length === 0) {
      window.localStorage.removeItem(keyFor(postId));
    } else {
      window.localStorage.setItem(keyFor(postId), JSON.stringify(comments.slice(-MAX_PER_POST)));
    }
    return true;
  } catch {
    return false; // квота исчерпана или хранилище недоступно
  } finally {
    emit();
  }
}

export function saveLocalComment(comment: LocalComment): boolean {
  return write(comment.postId, [...getSnapshot(comment.postId), comment]);
}

export function removeLocalComment(postId: number, clientKey: string): void {
  write(
    postId,
    getSnapshot(postId).filter((c) => c.clientKey !== clientKey),
  );
}

/* ------------------------------- хук -------------------------------- */

export function useLocalComments(postId: number): LocalComment[] {
  return useSyncExternalStore(
    subscribe,
    () => getSnapshot(postId),
    () => EMPTY,
  );
}
