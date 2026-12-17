import { getAuthorNames, getPostsPage, POSTS_PER_PAGE } from "@/lib/api";
import { routes } from "@/lib/routes";
import { PostCard } from "./post-card";
import { ShowMoreLink } from "./show-more-link";

function parsePage(raw: string | string[] | undefined): number {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value > 0 ? value : 1;
}

export async function PostFeed({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { page: rawPage } = await searchParams;

  // Первая страница нужна в любом случае: из неё узнаём общее число постов.
  const [first, authors] = await Promise.all([getPostsPage(1), getAuthorNames()]);
  const lastPage = Math.max(1, Math.ceil(first.total / POSTS_PER_PAGE));
  const page = Math.min(parsePage(rawPage), lastPage);

  // Остальные страницы — параллельно; каждая кэшируется отдельно,
  // так что «Show More» докачивает из API только новые 12 постов.
  const rest = await Promise.all(
    Array.from({ length: page - 1 }, (_, i) => getPostsPage(i + 2)),
  );
  const posts = [first, ...rest].flatMap((p) => p.posts);

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, index) => (
          <li
            key={post.id}
            className="animate-fade-in-up"
            style={{ animationDelay: `${(index % POSTS_PER_PAGE) * 30}ms` }}
          >
            <PostCard post={post} authorName={authors.get(post.userId)} />
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-col items-center gap-3">
        <p className="text-sm text-muted" aria-live="polite">
          Showing {posts.length} of {first.total} posts
        </p>
        {page < lastPage ? (
          // После первого ручного клика лента дальше подгружается сама при прокрутке.
          <ShowMoreLink href={routes.homePage(page + 1)} autoLoad={page > 1} />
        ) : (
          <p className="text-sm text-muted">You’ve reached the end 🎉</p>
        )}
      </div>
    </>
  );
}
