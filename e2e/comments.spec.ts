import { expect, test } from "@playwright/test";

/**
 * Отправка идёт через Server Action → настоящий POST в JSONPlaceholder
 * (он отвечает 201, но ничего не сохраняет). Перехватить его из браузера
 * нельзя — запрос делает сервер Next.js.
 */
test.describe("comments", () => {
  test("posts a comment, keeps it after reload and deletes it", async ({ page }) => {
    const body = `E2E comment ${Date.now()}`;

    await page.goto("/post-4-comments");
    await expect(page.getByRole("heading", { name: "5 comments" })).toBeVisible();

    await page.getByRole("textbox", { name: "Name" }).fill("E2E Tester");
    await page.getByRole("textbox", { name: "Email" }).fill("e2e@example.com");
    await page.getByRole("textbox", { name: "Comment" }).fill(body);
    await page.getByRole("button", { name: "Post comment" }).click();

    const mine = page.getByRole("listitem").filter({ hasText: body });
    await expect(mine).toBeVisible();
    await expect(mine.getByText(/^you ·/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "6 comments" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("Comment posted!");
    // Форма очищается после успешной отправки.
    await expect(page.getByRole("textbox", { name: "Comment" })).toHaveValue("");

    await page.reload();
    await expect(mine).toBeVisible();
    await expect(page.getByRole("heading", { name: "6 comments" })).toBeVisible();

    await mine.getByRole("button", { name: "Delete" }).click();
    await expect(mine).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "5 comments" })).toBeVisible();
  });

  test("keeps comments separate per post", async ({ page }) => {
    const body = `Only on post 6 — ${Date.now()}`;
    await page.goto("/post-6-comments");
    await page.getByRole("textbox", { name: "Name" }).fill("E2E Tester");
    await page.getByRole("textbox", { name: "Email" }).fill("e2e@example.com");
    await page.getByRole("textbox", { name: "Comment" }).fill(body);
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(page.getByText(body)).toBeVisible();

    await page.goto("/post-7-comments");
    await expect(page.getByRole("heading", { name: "5 comments" })).toBeVisible();
    await expect(page.getByText(body)).toHaveCount(0);
  });

  test("syncs a new comment to another open tab", async ({ context }) => {
    const body = `Cross-tab ${Date.now()}`;
    const [a, b] = [await context.newPage(), await context.newPage()];
    await a.goto("/post-8-comments");
    await b.goto("/post-8-comments");
    await expect(b.getByRole("heading", { name: "5 comments" })).toBeVisible();

    await a.getByRole("textbox", { name: "Name" }).fill("E2E Tester");
    await a.getByRole("textbox", { name: "Email" }).fill("e2e@example.com");
    await a.getByRole("textbox", { name: "Comment" }).fill(body);
    await a.getByRole("button", { name: "Post comment" }).click();

    await expect(b.getByText(body)).toBeVisible();
  });

  test("blocks submission of invalid input in the browser", async ({ page }) => {
    await page.goto("/post-4-comments");
    await page.getByRole("textbox", { name: "Name" }).fill("E2E Tester");
    await page.getByRole("textbox", { name: "Email" }).fill("not-an-email");
    await page.getByRole("textbox", { name: "Comment" }).fill("Hello");
    await page.getByRole("button", { name: "Post comment" }).click();

    const valid = await page
      .getByRole("textbox", { name: "Email" })
      .evaluate((el: HTMLInputElement) => el.validity.valid);
    expect(valid).toBe(false);
    await expect(page.getByRole("heading", { name: "5 comments" })).toBeVisible();
  });
});
