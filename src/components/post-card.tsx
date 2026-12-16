import Link from "next/link";
import { routes } from "@/lib/routes";
import { capitalize, toSnippet } from "@/lib/text";
import type { Post } from "@/lib/types";

export function PostCard({ post }: { post: Post }) {
  return (
    <Link
      href={routes.post(post.id)}
      className="group flex h-full flex-col rounded-xl border border-border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg hover:shadow-accent/5 focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span className="font-mono text-xs text-muted">#{post.id}</span>
      <h2 className="mt-1 line-clamp-2 font-semibold leading-snug group-hover:text-accent">
        {capitalize(post.title)}
      </h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
        {toSnippet(post.body)}
      </p>
      <span className="mt-4 text-sm font-medium text-accent">
        Read more <span aria-hidden>→</span>
      </span>
    </Link>
  );
}
