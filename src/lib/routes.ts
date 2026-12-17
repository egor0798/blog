/**
 * Единственное место, где описан формат публичных URL.
 * Внутренние пути (`/posts/[id]`) наружу не отдаются — см. src/proxy.ts.
 */
export const routes = {
  home: () => "/",
  homePage: (page: number) => (page <= 1 ? "/" : `/?page=${page}`),
  post: (id: number) => `/post-${id}`,
  comments: (id: number) => `/post-${id}-comments`,
  author: (id: number) => `/authors/${id}`,
} as const;

export type PublicRoute = { page: "post" | "comments"; id: number };

const PUBLIC_POST_RE = /^\/post-([1-9]\d{0,8})(-comments)?\/?$/;

/** `/post-42` → { page: "post", id: 42 }; `/post-42-comments` → { page: "comments", id: 42 } */
export function matchPublicRoute(pathname: string): PublicRoute | null {
  const m = PUBLIC_POST_RE.exec(pathname);
  if (!m) return null;
  return { page: m[2] ? "comments" : "post", id: Number(m[1]) };
}

const INTERNAL_POST_RE = /^\/posts\/(\d+)(\/comments)?\/?$/;

/** `/posts/42` и `/posts/42/comments` — внутренние пути App Router. */
export function matchInternalRoute(pathname: string): PublicRoute | null {
  const m = INTERNAL_POST_RE.exec(pathname);
  if (!m) return null;
  return { page: m[2] ? "comments" : "post", id: Number(m[1]) };
}

/** Внутренний путь App Router, на который переписывается публичный URL. */
export function internalPath({ page, id }: PublicRoute): string {
  return page === "comments" ? `/posts/${id}/comments` : `/posts/${id}`;
}

export function publicPath({ page, id }: PublicRoute): string {
  return page === "comments" ? routes.comments(id) : routes.post(id);
}

/** Строгий разбор id из параметра маршрута: только положительные целые. */
export function parsePostId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

const AUTHOR_RE = /^\/authors\/(\d+)\/?$/;

/** `/authors/3` → 3. Обычный динамический маршрут App Router, без rewrite. */
export function matchAuthorRoute(pathname: string): number | null {
  const m = AUTHOR_RE.exec(pathname);
  return m ? Number(m[1]) : null;
}
