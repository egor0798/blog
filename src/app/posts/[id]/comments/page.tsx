import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CommentsThread } from "@/components/comments-thread";
import { getAllPostIds, getComments, getPost } from "@/lib/api";
import { parsePostId, routes } from "@/lib/routes";
import { capitalize } from "@/lib/text";

/**
 * Комментарии к посту. Публичный URL — /post-{id}-comments.
 * Список пререндерится на сборке, форма — клиентский остров с Server Action.
 */
export async function generateStaticParams() {
  const ids = await getAllPostIds();
  return ids.map((id) => ({ id: String(id) }));
}

export async function generateMetadata({
  params,
}: PageProps<"/posts/[id]/comments">): Promise<Metadata> {
  const id = parsePostId((await params).id);
  const post = id ? await getPost(id) : null;
  if (!post) return { title: "Post not found" };
  return {
    title: `Comments — ${capitalize(post.title)}`,
    alternates: { canonical: routes.comments(post.id) },
  };
}

export default async function CommentsPage({
  params,
}: PageProps<"/posts/[id]/comments">) {
  const id = parsePostId((await params).id);
  if (!id) notFound();

  const [post, comments] = await Promise.all([getPost(id), getComments(id)]);
  if (!post) notFound();

  return (
    <div className="mx-auto max-w-2xl animate-fade-in-up">
      <Link href={routes.post(post.id)} className="text-sm text-muted hover:text-foreground">
        ← Back to post
      </Link>

      <h1 className="mt-6 text-2xl font-bold tracking-tight sm:text-3xl">Comments</h1>
      <p className="mt-1 text-muted">
        on{" "}
        <Link href={routes.post(post.id)} className="text-foreground underline-offset-4 hover:underline">
          {capitalize(post.title)}
        </Link>
      </p>

      <CommentsThread postId={post.id} initialComments={comments} />
    </div>
  );
}
