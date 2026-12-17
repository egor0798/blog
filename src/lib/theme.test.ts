// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isThemePreference,
  resolveTheme,
  THEME_PREFERENCES,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "./theme";

/** Выполняет inline-скрипт так же, как браузер в <head>. */
function runScript({ stored, systemDark }: { stored: string | null; systemDark: boolean }) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) => ({ matches: query.includes("dark") && systemDark }) as MediaQueryList,
  );
  if (stored === null) window.localStorage.removeItem(THEME_STORAGE_KEY);
  else window.localStorage.setItem(THEME_STORAGE_KEY, stored);

  new Function(THEME_SCRIPT)();
  const { theme, themePref } = document.documentElement.dataset;
  return { theme, themePref };
}

afterEach(() => {
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.themePref;
  window.localStorage.clear();
});

describe("resolveTheme", () => {
  it("follows the system only for the system preference", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("isThemePreference", () => {
  it("accepts only known values", () => {
    for (const value of THEME_PREFERENCES) expect(isThemePreference(value)).toBe(true);
    for (const value of ["", "auto", "Dark", null, undefined, 1]) {
      expect(isThemePreference(value)).toBe(false);
    }
  });
});

describe("THEME_SCRIPT (runs before hydration)", () => {
  const cases: [ThemePreference, boolean][] = THEME_PREFERENCES.flatMap((pref) => [
    [pref, true] as [ThemePreference, boolean],
    [pref, false] as [ThemePreference, boolean],
  ]);

  it.each(cases)("pref=%s, system dark=%s matches resolveTheme", (pref, systemDark) => {
    expect(runScript({ stored: pref, systemDark })).toEqual({
      theme: resolveTheme(pref, systemDark),
      themePref: pref,
    });
  });

  it("falls back to system for a missing or unknown value", () => {
    expect(runScript({ stored: null, systemDark: true })).toEqual({ theme: "dark", themePref: "system" });
    expect(runScript({ stored: "purple", systemDark: false })).toEqual({ theme: "light", themePref: "system" });
  });

  it("never throws when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(() => new Function(THEME_SCRIPT)()).not.toThrow();
  });
});
