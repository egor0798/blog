"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  isThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/lib/theme";

const listeners = new Set<() => void>();
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readPreference(): ThemePreference {
  const value = document.documentElement.dataset.themePref;
  return isThemePreference(value) ? value : "system";
}

function apply(preference: ThemePreference) {
  const root = document.documentElement;
  root.dataset.themePref = preference;
  root.dataset.theme = resolveTheme(preference, matchMedia(DARK_QUERY).matches);
  for (const listener of listeners) listener();
}

function setPreference(preference: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Хранилище недоступно — тема применится только до перезагрузки.
  }
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Плавная смена темы через View Transitions API, где он есть.
  if (document.startViewTransition && !reduceMotion) {
    document.startViewTransition(() => apply(preference));
  } else {
    apply(preference);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const OPTIONS: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
  { value: "light", label: "Light theme", icon: <SunIcon /> },
  { value: "system", label: "System theme", icon: <MonitorIcon /> },
  { value: "dark", label: "Dark theme", icon: <MoonIcon /> },
];

/**
 * Активная кнопка подсвечивается CSS-селектором по data-theme-pref на <html>
 * (его выставляет inline-скрипт до отрисовки) — поэтому нет ни вспышки,
 * ни расхождения при гидрации. aria-pressed появляется после гидрации.
 */
export function ThemeToggle() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => null);

  useEffect(() => {
    // Режим "system": следим за сменой темы ОС.
    const media = matchMedia(DARK_QUERY);
    const onSystemChange = () => {
      if (readPreference() === "system") apply("system");
    };
    // Синхронизация с другими вкладками.
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        apply(isThemePreference(e.newValue) ? e.newValue : "system");
      }
    };
    media.addEventListener("change", onSystemChange);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", onSystemChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="flex items-center gap-0.5 rounded-full border border-border bg-surface p-0.5"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-label={option.label}
          title={option.label}
          aria-pressed={preference === null ? undefined : preference === option.value}
          onClick={() => setPreference(option.value)}
          data-theme-option={option.value}
          className="grid size-7 place-items-center rounded-full text-muted transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          {option.icon}
        </button>
      ))}
    </div>
  );
}

function SunIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

function MonitorIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}
