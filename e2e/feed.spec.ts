import { expect, test } from "@playwright/test";

// getByRole исключает скрытые элементы: с Cache Components предыдущие
// страницы остаются в DOM внутри <Activity mode="hidden">.
const postCards = (page: import("@playwright/test").Page) =>
  page.getByRole("main").getByRole("listitem");

test.describe("home feed", () => {
  test("shows 12 posts and loads 12 more with Show More", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Latest posts" })).toBeVisible();
    await expect(postCards(page)).toHaveCount(12);
    await expect(page.getByText("Showing 12 of 100 posts")).toBeVisible();

    await page.getByRole("link", { name: "Show More" }).click();

    await expect(page).toHaveURL(/\/\?page=2$/);
    await expect(postCards(page)).toHaveCount(24);
    await expect(page.getByRole("link", { name: /#13/ })).toBeVisible();
  });

  test("restores the feed length from the URL and ends on the last page", async ({ page }) => {
    await page.goto("/?page=9");
    await expect(postCards(page)).toHaveCount(100);
    await expect(page.getByText("You’ve reached the end")).toBeVisible();
    await expect(page.getByRole("link", { name: "Show More" })).toHaveCount(0);
  });

  test("clamps an out-of-range page and ignores garbage", async ({ page }) => {
    await page.goto("/?page=999");
    await expect(postCards(page)).toHaveCount(100);

    await page.goto("/?page=abc");
    await expect(postCards(page)).toHaveCount(12);
  });

  test("keeps the feed length when coming back from a post", async ({ page }) => {
    await page.goto("/?page=2");
    await expect(postCards(page)).toHaveCount(24);
    await page.getByRole("link", { name: /#20/ }).click();
    await expect(page).toHaveURL(/\/post-20$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/\?page=2$/);
    await expect(postCards(page)).toHaveCount(24);
  });
});

test.describe("post page", () => {
  test("navigates feed → post → comments using public URLs", async ({ page }) => {
    await page.goto("/");
    await postCards(page).first().getByRole("link").click();

    await expect(page).toHaveURL(/\/post-1$/);
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toContainText("Sunt aut facere");
    await expect(page.getByRole("main").getByRole("paragraph").first()).toBeVisible();

    await page.getByRole("link", { name: /View comments/ }).click();
    await expect(page).toHaveURL(/\/post-1-comments$/);
    await expect(page.getByRole("heading", { name: "5 comments" })).toBeVisible();
  });

  test("links to neighbouring posts", async ({ page }) => {
    await page.goto("/post-2");
    await page.getByRole("link", { name: "Post #3 →" }).click();
    await expect(page).toHaveURL(/\/post-3$/);
  });
});
