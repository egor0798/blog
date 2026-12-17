import { NextRequest } from "next/server";
import {
  getRedirectUrl,
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { config, proxy } from "./proxy";

const ORIGIN = "http://localhost:3000";
const NOT_FOUND = `${ORIGIN}/_not-found-post`;

/** Отвечает как JSONPlaceholder: 100 постов, 10 авторов. */
const apiResponse = async (input: RequestInfo | URL) => {
  const count = String(input).endsWith("/users") ? 10 : 100;
  return Response.json(Array.from({ length: count }, (_, i) => ({ id: i + 1 })));
};

// Каждый тест получает свежий мок fetch (unstubGlobals снимает его после теста).
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(apiResponse);
  vi.stubGlobal("fetch", fetchMock);
});

const run = (path: string, headers?: HeadersInit) =>
  proxy(new NextRequest(`${ORIGIN}${path}`, { headers }));

describe("proxy matcher", () => {
  it.each(["/post-1", "/post-1-comments", "/post-abc", "/posts", "/posts/1", "/authors", "/authors/1"])(
    "runs for %s",
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, nextConfig, url })).toBe(true);
    },
  );

  it.each(["/", "/?page=2", "/sitemap.xml", "/_next/static/chunk.js", "/about"])(
    "skips %s",
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, nextConfig, url })).toBe(false);
    },
  );
});

describe("proxy routing", () => {
  it("rewrites /post-{id} to the internal post page", async () => {
    const res = await run("/post-42");
    expect(isRewrite(res)).toBe(true);
    expect(getRewrittenUrl(res)).toBe(`${ORIGIN}/posts/42`);
  });

  it("rewrites /post-{id}-comments to the internal comments page", async () => {
    const res = await run("/post-42-comments");
    expect(getRewrittenUrl(res)).toBe(`${ORIGIN}/posts/42/comments`);
  });

  it("keeps the query string when rewriting", async () => {
    const res = await run("/post-42?ref=feed");
    expect(getRewrittenUrl(res)).toBe(`${ORIGIN}/posts/42?ref=feed`);
  });

  it("rewrites unknown post ids to a 404 before rendering", async () => {
    expect(getRewrittenUrl(await run("/post-101"))).toBe(NOT_FOUND);
    expect(getRewrittenUrl(await run("/post-101-comments"))).toBe(NOT_FOUND);
  });

  it("fetches the id list once, even for concurrent requests", async () => {
    // Свежий экземпляр модуля — с пустым кэшем id.
    vi.resetModules();
    const fresh = await import("./proxy");
    const req = (path: string) => fresh.proxy(new NextRequest(`${ORIGIN}${path}`));

    await Promise.all([req("/post-1"), req("/post-2"), req("/post-3-comments")]);
    await req("/post-4");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("caches post and author id lists separately", async () => {
    vi.resetModules();
    const fresh = await import("./proxy");
    await fresh.proxy(new NextRequest(`${ORIGIN}/post-1`));
    await fresh.proxy(new NextRequest(`${ORIGIN}/authors/1`));
    await fresh.proxy(new NextRequest(`${ORIGIN}/authors/2`));
    expect(fetchMock.mock.calls.map(([url]) => String(url).split("/").pop())).toEqual([
      "posts",
      "users",
    ]);
  });

  it("fails open when the API is unavailable", async () => {
    vi.resetModules();
    const fresh = await import("./proxy");
    fetchMock.mockRejectedValue(new Error("network down"));

    const res = await fresh.proxy(new NextRequest(`${ORIGIN}/post-101`));
    // Без списка id не отклоняем запрос — страница сама разберётся.
    expect(getRewrittenUrl(res)).toBe(`${ORIGIN}/posts/101`);
  });

  it("leaves malformed /post-* URLs to the App Router (plain 404)", async () => {
    const res = await run("/post-abc");
    expect(isRewrite(res)).toBe(false);
    expect(getRedirectUrl(res)).toBeNull();
  });

  it("redirects internal paths to the canonical public URL with 308", async () => {
    const post = await run("/posts/5");
    expect(post.status).toBe(308);
    expect(getRedirectUrl(post)).toBe(`${ORIGIN}/post-5`);

    const comments = await run("/posts/5/comments");
    expect(getRedirectUrl(comments)).toBe(`${ORIGIN}/post-5-comments`);
  });

  it("lets its own rewrite through on the second routing pass", async () => {
    const res = await run("/posts/5", { "x-post-route": "/posts/5" });
    expect(isRewrite(res)).toBe(false);
    expect(getRedirectUrl(res)).toBeNull();
  });

  it("does not let the marker header unlock a different path", async () => {
    const res = await run("/posts/5", { "x-post-route": "/posts/6" });
    expect(getRedirectUrl(res)).toBe(`${ORIGIN}/post-5`);
  });

  it("serves 404 for other internal paths", async () => {
    expect(getRewrittenUrl(await run("/posts"))).toBe(NOT_FOUND);
    expect(getRewrittenUrl(await run("/posts/abc"))).toBe(NOT_FOUND);
  });
});

describe("proxy: authors", () => {
  it("passes existing authors through to the App Router", async () => {
    const res = await run("/authors/10");
    expect(isRewrite(res)).toBe(false);
    expect(getRedirectUrl(res)).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["/authors/11", "/authors/0", "/authors/abc", "/authors", "/authors/1/posts"])(
    "serves 404 for %s before rendering",
    async (path) => {
      expect(getRewrittenUrl(await run(path))).toBe(NOT_FOUND);
    },
  );
});
