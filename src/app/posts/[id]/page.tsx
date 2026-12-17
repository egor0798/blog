import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { postTitleTransition } from "@/components/post-card";
import { getAllPostIds, getComments, getPost, getUser } from "@/lib/api";
import { parsePostId, routes } from "@/lib/routes";
import { capitalize, toParagraphs, toSnippet } from "@/lib/text";

/**
 * Страница поста. Публичный URL — /post-{id} (rewrite в next.config.ts).
 * Все 100 постов пререндерятся на этапе сборки (SSG).
 */
export async function generateStaticParams() {
  const ids = await getAllPostIds();
  return ids.map((id) => ({ id: String(id) }));
}

export async function generateMetadata({
  params,
}: PageProps<"/posts/[id]">): Promise<Metadata> {
  const id = parsePostId((await params).id);
  const post = id ? await getPost(id) : null;
  if (!post) return { title: "Post not found" };
  return {
    title: capitalize(post.title),
    description: toSnippet(post.body, 160),
    alternates: { canonical: routes.post(post.id) },
  };
}

export default async function PostPage({ params }: PageProps<"/posts/[id]">) {
  const id = parsePostId((await params).id);
  if (!id) notFound();

  const [post, comments, ids] = await Promise.all([
    getPost(id),
    getComments(id).catch(() => null),
    getAllPostIds(),
  ]);
  if (!post) notFound();
  const author = await getUser(post.userId).catch(() => null);

  const index = ids.indexOf(post.id);
  const prevId = index > 0 ? ids[index - 1] : null;
  const nextId = index >= 0 && index < ids.length - 1 ? ids[index + 1] : null;

  return (
    <article className="mx-auto max-w-2xl animate-fade-in-up">
      <Link href={routes.home()} className="text-sm text-muted hover:text-foreground">
        ← All posts
      </Link>

      <p className="mt-6 font-mono text-xs text-muted">
        Post #{post.id} ·{" "}
        {author ? (
          <Link href={routes.author(author.id)} className="text-accent hover:underline">
            {author.name}
          </Link>
        ) : (
          <>author #{post.userId}</>
        )}
      </p>
      <ViewTransition name={postTitleTransition(post.id)} share="morph" default="none">
        <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          {capitalize(post.title)}
        </h1>
      </ViewTransition>

      <div className="mt-8 space-y-4 text-lg leading-relaxed">
        {toParagraphs(post.body).map((paragraph, i) => (
          <p key={i}>{paragraph}.</p>
        ))}
      </div>

      <div className="mt-10">
        <Link
          href={routes.comments(post.id)}
          className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          View comments
          {comments && (
            <span className="rounded-full bg-accent-foreground/20 px-2 py-0.5 text-xs">
              {comments.length}
            </span>
          )}
        </Link>
      </div>

      <nav
        aria-label="Post navigation"
        className="mt-12 flex justify-between gap-4 border-t border-border pt-6 text-sm"
      >
        {prevId ? (
          <Link href={routes.post(prevId)} className="text-muted hover:text-foreground">
            ← Post #{prevId}
          </Link>
        ) : (
          <span />
        )}
        {nextId && (
          <Link href={routes.post(nextId)} className="text-muted hover:text-foreground">
            Post #{nextId} →
          </Link>
        )}
      </nav>
    </article>
  );
}
