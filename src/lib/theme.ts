/**
 * Тема: light / dark / system.
 *
 * Выбор хранится в localStorage (`theme`). Чтобы не было вспышки светлой
 * темы до гидрации, inline-скрипт в <head> (THEME_SCRIPT) выставляет
 * атрибуты на <html> синхронно, до первой отрисовки:
 *   data-theme       — применённая тема: "light" | "dark"
 *   data-theme-pref  — выбор пользователя: "light" | "dark" | "system"
 * CSS опирается только на эти атрибуты, поэтому активная кнопка
 * переключателя подсвечивается тоже без JS и без расхождений при гидрации.
 */

export const THEME_STORAGE_KEY = "theme";
export const THEME_PREFERENCES = ["light", "dark", "system"] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = "light" | "dark";

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

/**
 * Выполняется в браузере до гидрации — повторяет isThemePreference +
 * resolveTheme (совпадение проверяет theme.test.ts). Написан вручную на ES5:
 * сериализация функций через toString() ломается минификатором.
 * try/catch — на случай, если localStorage недоступен.
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(p!=="light"&&p!=="dark")p="system";var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.dataset.themePref=p;e.dataset.theme=d?"dark":"light"}catch(_){}})()`;
