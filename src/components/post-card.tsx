import Link from "next/link";
import { ViewTransition } from "react";
import { routes } from "@/lib/routes";
import { capitalize, toSnippet } from "@/lib/text";
import type { Post } from "@/lib/types";

/** Имя View Transition для заголовка поста — общее для карточки и страницы. */
export const postTitleTransition = (id: number) => `post-title-${id}`;

export function PostCard({ post, authorName }: { post: Post; authorName?: string }) {
  return (
    <Link
      href={routes.post(post.id)}
      // Полная предзагрузка: страница поста статична, и при клике она
      // отрисуется в том же коммите — тогда заголовок «перетечёт» в h1.
      prefetch
      className="group flex h-full flex-col rounded-xl border border-border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg hover:shadow-accent/5 focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span className="font-mono text-xs text-muted">
        #{post.id}
        {authorName && <> · {authorName}</>}
      </span>
      <ViewTransition name={postTitleTransition(post.id)} share="morph" default="none">
        <h2 className="mt-1 line-clamp-2 font-semibold leading-snug group-hover:text-accent">
          {capitalize(post.title)}
        </h2>
      </ViewTransition>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
        {toSnippet(post.body)}
      </p>
      <span className="mt-4 text-sm font-medium text-accent">
        Read more <span aria-hidden>→</span>
      </span>
    </Link>
  );
}
