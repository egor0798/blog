import { Suspense } from "react";
import { PostFeed } from "@/components/post-feed";
import { PostGridSkeleton } from "@/components/skeletons";
import { POSTS_PER_PAGE } from "@/lib/api";

/**
 * Главная. Шапка страницы попадает в статический shell (PPR), а лента
 * зависит от `?page=N` и стримится внутри Suspense.
 *
 * Состояние «сколько постов показано» хранится в URL: кнопка Show More —
 * это обычная ссылка на `/?page=N+1`. Работает без JS, переживает
 * перезагрузку, ей можно поделиться, а кнопка «Назад» с поста
 * возвращает на ту же позицию ленты.
 */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <section className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Latest posts
        </h1>
        <p className="mt-2 text-muted">
          A feed of placeholder stories, {POSTS_PER_PAGE} at a time.
        </p>
      </section>

      <Suspense fallback={<PostGridSkeleton count={POSTS_PER_PAGE} />}>
        <PostFeed searchParams={searchParams} />
      </Suspense>
    </>
  );
}
