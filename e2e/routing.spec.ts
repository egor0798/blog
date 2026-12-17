import { expect, test } from "@playwright/test";

/**
 * Нестандартный роутинг: коды ответов проверяются на уровне HTTP,
 * без браузера, чтобы видеть реальный статус, а не отрендеренную страницу.
 */
test.describe("routing", () => {
  for (const path of ["/", "/?page=2", "/post-1", "/post-1-comments", "/post-100"]) {
    test(`${path} → 200`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
    });
  }

  for (const path of [
    "/post-101",
    "/post-101-comments",
    "/post-0",
    "/post-abc",
    "/post-5-comment",
    "/posts",
    "/posts/abc",
  ]) {
    test(`${path} → 404`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(404);
      expect(await res.text()).toContain("Page not found");
    });
  }

  for (const [from, to] of [
    ["/posts/5", "/post-5"],
    ["/posts/5/comments", "/post-5-comments"],
  ]) {
    test(`${from} → 308 ${to}`, async ({ request }) => {
      const res = await request.get(from, { maxRedirects: 0 });
      expect(res.status()).toBe(308);
      // Location может быть относительным — разрешаем от адреса запроса.
      expect(new URL(res.headers()["location"], res.url()).pathname).toBe(to);
    });
  }

  test("canonical link and sitemap use public URLs", async ({ request }) => {
    const html = await (await request.get("/post-7")).text();
    expect(html).toMatch(/rel="canonical" href="[^"]*\/post-7"/);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/post-7</loc>");
    expect(sitemap).toContain("/post-7-comments</loc>");
    expect(sitemap).not.toContain("/posts/");
  });
});
