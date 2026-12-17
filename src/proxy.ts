import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/config";
import {
  internalPath,
  matchAuthorRoute,
  matchInternalRoute,
  matchPublicRoute,
  publicPath,
  type PublicRoute,
} from "@/lib/routes";

/**
 * Нестандартный роутинг: /post-{id} и /post-{id}-comments.
 *
 * В App Router динамический сегмент занимает сегмент целиком — файл
 * `app/post-[id]/page.tsx` был бы статическим сегментом с буквальным именем
 * "post-[id]". Поэтому страницы лежат по внутренним путям `/posts/[id]` и
 * `/posts/[id]/comments`, а Proxy (бывший Middleware) переписывает на них
 * публичные URL. Адрес в браузере не меняется.
 *
 * Почему Proxy, а не `rewrites` в next.config:
 * 1. С Cache Components ответ начинает стримиться (статус 200) раньше, чем
 *    страница вызовет notFound(). Чтобы /post-999 честно отдавал 404,
 *    существование поста проверяется здесь, до рендера. Проверка дешёвая:
 *    список id загружается один раз и держится в памяти.
 * 2. Прямой заход на внутренний /posts/42 даёт 308 на /post-42 — у каждой
 *    страницы один канонический адрес. Через `redirects` в next.config так
 *    не выйти: Next.js прогоняет переписанный путь через роутинг повторно,
 *    и /post-42 зацикливается сам на себя. Proxy тоже вызывается повторно,
 *    поэтому свой rewrite он помечает заголовком и узнаёт его.
 */

const REWRITE_MARKER = "x-post-route";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/posts")) {
    // Повторный проход после нашего же rewrite — пропускаем как есть.
    if (request.headers.get(REWRITE_MARKER) === pathname) {
      return NextResponse.next();
    }
    // Прямой заход снаружи: канонический редирект или 404.
    const internal = matchInternalRoute(pathname);
    if (internal) {
      const url = request.nextUrl.clone();
      url.pathname = publicPath(internal);
      return NextResponse.redirect(url, 308);
    }
    return notFound(request);
  }

  const route = matchPublicRoute(pathname);
  if (route) return rewritePost(request, route);

  // /authors/{id} — обычный динамический маршрут; Proxy только отдаёт
  // честный 404 для несуществующего автора (та же проблема со стримингом).
  if (pathname.startsWith("/authors")) {
    const authorId = matchAuthorRoute(pathname);
    if (authorId === null) return notFound(request); // /authors, /authors/abc
    const ids = await getKnownIds("users");
    return ids && !ids.has(authorId) ? notFound(request) : NextResponse.next();
  }

  // Не наш формат (например /post-abc) — App Router сам отдаст 404.
  return NextResponse.next();
}

async function rewritePost(request: NextRequest, route: PublicRoute) {
  const ids = await getKnownIds("posts");
  if (ids && !ids.has(route.id)) return notFound(request);

  const target = internalPath(route);
  const headers = new Headers(request.headers);
  headers.set(REWRITE_MARKER, target);

  const url = request.nextUrl.clone();
  url.pathname = target;
  return NextResponse.rewrite(url, { request: { headers } });
}

/**
 * Rewrite на путь, которого нет в app/: Next.js отрендерит app/not-found.tsx
 * со статусом 404 ещё до начала стриминга.
 */
function notFound(request: NextRequest) {
  return NextResponse.rewrite(new URL("/_not-found-post", request.url));
}

export const config = {
  // Proxy запускается только для URL постов и авторов, а не для статики.
  matcher: ["/:slug(post-[^/]+)", "/posts", "/posts/:path*", "/authors", "/authors/:path*"],
};

/* ------------------------------------------------------------------ */

type Resource = "posts" | "users";

const TTL_MS = 60 * 60 * 1000;

const cache = new Map<Resource, { ids: Set<number>; expires: number }>();
const inflight = new Map<Resource, Promise<Set<number> | null>>();

/**
 * Множество существующих id (в памяти процесса, TTL 1 час).
 * Одновременные запросы ждут один и тот же fetch.
 * Если API недоступен — возвращает последний известный список или null;
 * при null проверка пропускается (fail-open) и ошибку покажет сама страница.
 */
async function getKnownIds(resource: Resource): Promise<Set<number> | null> {
  const cached = cache.get(resource);
  if (cached && cached.expires > Date.now()) return cached.ids;

  let pending = inflight.get(resource);
  if (!pending) {
    pending = (async () => {
      try {
        const res = await fetch(`${API_URL}/${resource}`, {
          signal: AbortSignal.timeout(3_000),
        });
        if (!res.ok) return cache.get(resource)?.ids ?? null;
        const items = (await res.json()) as { id: number }[];
        const ids = new Set(items.map((item) => item.id));
        cache.set(resource, { ids, expires: Date.now() + TTL_MS });
        return ids;
      } catch {
        return cache.get(resource)?.ids ?? null;
      } finally {
        inflight.delete(resource);
      }
    })();
    inflight.set(resource, pending);
  }
  return pending;
}
