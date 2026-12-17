"use client";

import { useActionState, useEffect, useOptimistic, useRef } from "react";
import { addComment, type CommentFormState } from "@/app/posts/[id]/comments/actions";
import {
  removeLocalComment,
  saveLocalComment,
  useLocalComments,
} from "@/lib/local-comments";
import type { Comment } from "@/lib/types";
import { Spinner } from "./spinner";

type ThreadItem = Comment & { clientKey?: string; createdAt?: number; pending?: boolean };

const initialState: CommentFormState = { status: "idle" };

/**
 * Список комментариев + форма.
 *
 * - Server Action через useActionState: pending-состояние, ошибки валидации
 *   с сервера и сохранение введённых значений при ошибке.
 * - useOptimistic: комментарий появляется мгновенно (полупрозрачным),
 *   а после ответа API заменяется настоящим.
 * - JSONPlaceholder не сохраняет данные, поэтому добавленные комментарии
 *   сохраняются в localStorage (см. lib/local-comments.ts): переживают
 *   перезагрузку и синхронизируются между вкладками. Свои комментарии
 *   можно удалить.
 */
export function CommentsThread({
  postId,
  initialComments,
}: {
  postId: number;
  initialComments: Comment[];
}) {
  const saved = useLocalComments(postId);
  const [optimisticAdded, addOptimistic] = useOptimistic<ThreadItem[], ThreadItem>(
    saved,
    (current, next) => [...current, next],
  );
  const scrollToNew = useRef(false);

  const [state, formAction, isPending] = useActionState(
    async (prev: CommentFormState, formData: FormData) => {
      addOptimistic({
        id: -1,
        postId,
        name: String(formData.get("name") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
        body: String(formData.get("body") ?? "").trim(),
        clientKey: "optimistic",
        pending: true,
      });
      const result = await addComment(postId, prev, formData);
      if (result.status === "success") {
        scrollToNew.current = true;
        saveLocalComment({ ...result.comment, createdAt: Date.now() });
      }
      return result;
    },
    initialState,
  );

  // Прокручиваем к новому комментарию только после отправки,
  // а не когда список подгрузился из localStorage при открытии страницы.
  const listEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollToNew.current) {
      scrollToNew.current = false;
      listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [saved.length]);

  const items: ThreadItem[] = [...initialComments, ...optimisticAdded];
  const values = state.status === "error" ? state.values : undefined;
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <>
      <h2 className="mt-8 text-sm font-medium uppercase tracking-wide text-muted">
        {items.length} {items.length === 1 ? "comment" : "comments"}
      </h2>

      <ol className="mt-4 space-y-4">
        {items.map((comment) => (
          <li
            key={comment.clientKey ?? comment.id}
            className={`animate-fade-in-up rounded-xl border bg-surface p-5 transition-opacity ${
              comment.clientKey ? "border-accent/40" : "border-border"
            } ${comment.pending ? "opacity-60" : ""}`}
          >
            <CommentView
              comment={comment}
              onDelete={
                comment.clientKey && !comment.pending
                  ? () => removeLocalComment(postId, comment.clientKey!)
                  : undefined
              }
            />
          </li>
        ))}
      </ol>
      <div ref={listEndRef} />

      <form
        action={formAction}
        className="mt-10 space-y-4 rounded-xl border border-border bg-surface p-5"
      >
        <h2 className="text-lg font-semibold">Leave a comment</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" name="name" error={fieldErrors?.name}>
            <input
              id="name"
              name="name"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              defaultValue={values?.name}
              aria-invalid={!!fieldErrors?.name}
              aria-describedby={fieldErrors?.name ? "name-error" : undefined}
              className={inputClass}
            />
          </Field>
          <Field label="Email" name="email" error={fieldErrors?.email}>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              defaultValue={values?.email}
              aria-invalid={!!fieldErrors?.email}
              aria-describedby={fieldErrors?.email ? "email-error" : undefined}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Comment" name="body" error={fieldErrors?.body}>
          <textarea
            id="body"
            name="body"
            required
            minLength={3}
            maxLength={1000}
            rows={4}
            defaultValue={values?.body}
            aria-invalid={!!fieldErrors?.body}
            aria-describedby={fieldErrors?.body ? "body-error" : undefined}
            className={`${inputClass} resize-y`}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {isPending && <Spinner />}
            {isPending ? "Sending…" : "Post comment"}
          </button>
          <p role="status" aria-live="polite" className="text-sm">
            {state.status === "error" && <span className="text-red-600 dark:text-red-400">{state.message}</span>}
            {state.status === "success" && !isPending && (
              <span className="text-emerald-600 dark:text-emerald-400">Comment posted!</span>
            )}
          </p>
        </div>
      </form>
    </>
  );
}

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20 aria-invalid:border-red-500";

function Field({
  label,
  name,
  error,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${name}-error`} className="mt-1 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function timeAgo(timestamp: number): string {
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relativeTime.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

function CommentView({ comment, onDelete }: { comment: ThreadItem; onDelete?: () => void }) {
  return (
    <article className="flex gap-4">
      <Avatar seed={comment.email} label={comment.name} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="font-medium first-letter:uppercase">{comment.name}</h3>
          <span className="truncate text-xs text-muted">{comment.email.toLowerCase()}</span>
          {comment.clientKey && (
            <span
              className="rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent"
              title="Saved in this browser — JSONPlaceholder doesn’t store new comments"
            >
              {comment.pending
                ? "sending…"
                : `you · ${comment.createdAt ? timeAgo(comment.createdAt) : "just now"}`}
            </span>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="ml-auto text-xs text-muted hover:text-red-600 dark:hover:text-red-400"
            >
              Delete
            </button>
          )}
        </div>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed first-letter:uppercase">
          {comment.body}
        </p>
      </div>
    </article>
  );
}

function Avatar({ seed, label }: { seed: string; label: string }) {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold uppercase text-white"
      style={{ backgroundColor: `hsl(${hue} 55% 50%)` }}
    >
      {label.trim().charAt(0) || "?"}
    </span>
  );
}
