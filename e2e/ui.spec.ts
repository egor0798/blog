import { expect, test, type Page } from "@playwright/test";

const html = (page: Page) => page.locator("html");

test.describe("theme", () => {
  test("follows the system theme by default", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expect(html(page)).toHaveAttribute("data-theme-pref", "system");
    await expect(page.getByRole("button", { name: "System theme" })).toHaveAttribute("aria-pressed", "true");
  });

  test("applies the saved theme before the first paint", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.addInitScript(() => localStorage.setItem("theme", "light"));

    // Снимаем атрибут в момент DOMContentLoaded — до гидрации React.
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __themeAtParse: string | undefined }).__themeAtParse =
          document.documentElement.dataset.theme;
      });
    });
    await page.goto("/");
    const themeAtParse = await page.evaluate(
      () => (window as unknown as { __themeAtParse: string | undefined }).__themeAtParse,
    );
    expect(themeAtParse).toBe("light");
  });

  test("switching persists across navigation and reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.getByRole("button", { name: "Dark theme" }).click();

    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Dark theme" })).toHaveAttribute("aria-pressed", "true");
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background).toBe("rgb(12, 10, 9)");

    await page.goto("/post-1");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "System theme" }).click();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
  });

  test("system mode reacts to OS theme changes", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });
});

test.describe("authors", () => {
  test("feed shows author names and post links to the author page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("main").getByRole("listitem").first()).toContainText("Leanne Graham");

    await page.goto("/post-11");
    await page.getByRole("link", { name: "Ervin Howell" }).click();
    await expect(page).toHaveURL(/\/authors\/2$/);
    await expect(page.getByRole("heading", { level: 1, name: "Ervin Howell" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "10 posts" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(10);
  });

  for (const [path, status] of [
    ["/authors/1", 200],
    ["/authors/10", 200],
    ["/authors/11", 404],
    ["/authors/abc", 404],
    ["/authors", 404],
  ] as const) {
    test(`${path} → ${status}`, async ({ request }) => {
      expect((await request.get(path)).status()).toBe(status);
    });
  }
});

test.describe("navigation polish", () => {
  test("skip link moves focus to the main content", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard navigation is a desktop concern");
    await page.goto("/post-1");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
  });

  test("after the first Show More, the feed keeps loading on scroll", async ({ page }) => {
    await page.goto("/?page=2");
    const cards = page.getByRole("main").getByRole("listitem");
    await expect(cards).toHaveCount(24);

    // Ждём гидрации: до неё подписки на прокрутку ещё нет.
    await expect(page.getByRole("link", { name: "Show More" })).toHaveAttribute("data-auto-load", "ready");
    // Настоящий ввод пользователя — прокрутка колесом. (Синтетический End
    // в мобильной эмуляции иногда не прокручивает страницу.)
    await page.mouse.move(100, 300);
    await page.mouse.wheel(0, 10_000);
    await expect(page).toHaveURL(/\/\?page=3$/);
    await expect(cards).toHaveCount(36);
  });

  test("auto-load ignores scrolling the user didn't do", async ({ page }) => {
    // Программная прокрутка (как восстановление позиции при «Назад»)
    // не должна сама подгружать ленту.
    await page.goto("/?page=2");
    const cards = page.getByRole("main").getByRole("listitem");
    await expect(cards).toHaveCount(24);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1_000);
    await expect(page).toHaveURL(/\/\?page=2$/);
    await expect(cards).toHaveCount(24);
  });

  test("auto-load never overrides a click on a post near the end", async ({ page }) => {
    await page.goto("/?page=2");
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(24);
    // Карточка в последнем ряду: рядом с ней Show More уже в зоне подгрузки.
    await page.getByRole("link", { name: /#23/ }).click();
    await expect(page).toHaveURL(/\/post-23$/);
    await page.waitForTimeout(1_000);
    await expect(page).toHaveURL(/\/post-23$/);
  });

  test("the first page does not auto-load", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Show More" }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(1_000);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(12);
  });
});
