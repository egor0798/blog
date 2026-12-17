import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostCard } from "@/components/post-card";
import { getPostsByUser, getUser, getUsers } from "@/lib/api";
import { parsePostId, routes } from "@/lib/routes";

/**
 * Страница автора — обычный динамический маршрут /authors/[id]
 * (в отличие от постов, формат URL здесь не задан ТЗ).
 * Все 10 авторов пререндерятся на сборке; 404 для несуществующих
 * отдаёт Proxy до начала стриминга.
 */
export async function generateStaticParams() {
  const users = await getUsers();
  return users.map((u) => ({ id: String(u.id) }));
}

export async function generateMetadata({
  params,
}: PageProps<"/authors/[id]">): Promise<Metadata> {
  const id = parsePostId((await params).id);
  const user = id ? await getUser(id) : null;
  if (!user) return { title: "Author not found" };
  return {
    title: user.name,
    description: `${user.company.catchPhrase}. Posts by ${user.name}.`,
    alternates: { canonical: routes.author(user.id) },
  };
}

export default async function AuthorPage({ params }: PageProps<"/authors/[id]">) {
  const id = parsePostId((await params).id);
  if (!id) notFound();

  const [user, posts] = await Promise.all([getUser(id), getPostsByUser(id)]);
  if (!user) notFound();

  const website = user.website.startsWith("http") ? user.website : `https://${user.website}`;

  return (
    <div className="animate-fade-in-up">
      <Link href={routes.home()} className="text-sm text-muted hover:text-foreground">
        ← All posts
      </Link>

      <section className="mt-6 flex flex-col gap-6 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center">
        <span
          aria-hidden
          className="grid size-20 shrink-0 place-items-center rounded-full bg-accent text-2xl font-bold text-accent-foreground"
        >
          {user.name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight">{user.name}</h1>
          <p className="font-mono text-sm text-muted">@{user.username}</p>
          <p className="mt-2 italic text-muted">“{user.company.catchPhrase}”</p>
          <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="text-muted">Company</dt>
            <dd>{user.company.name}</dd>
            <dt className="text-muted">City</dt>
            <dd>{user.address.city}</dd>
            <dt className="text-muted">Email</dt>
            <dd>
              <a href={`mailto:${user.email.toLowerCase()}`} className="text-accent hover:underline">
                {user.email.toLowerCase()}
              </a>
            </dd>
            <dt className="text-muted">Website</dt>
            <dd>
              <a href={website} target="_blank" rel="noreferrer nofollow" className="text-accent hover:underline">
                {user.website} ↗
              </a>
            </dd>
          </dl>
        </div>
      </section>

      <h2 className="mt-10 text-sm font-medium uppercase tracking-wide text-muted">
        {posts.length} {posts.length === 1 ? "post" : "posts"}
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
    </div>
  );
}
