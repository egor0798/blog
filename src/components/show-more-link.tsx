"use client";

import Link, { useLinkStatus } from "next/link";
import { Spinner } from "./spinner";

/**
 * Show More — ссылка, а не onClick-кнопка: состояние ленты живёт в URL.
 * `scroll={false}` оставляет пользователя на месте, `replace` не засоряет
 * историю промежуточными страницами ленты.
 */
export function ShowMoreLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      replace
      prefetch={false}
      className="inline-flex min-w-40 items-center justify-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Label />
    </Link>
  );
}

function Label() {
  // useLinkStatus работает только внутри <Link>, поэтому отдельный компонент.
  const { pending } = useLinkStatus();
  return pending ? (
    <>
      <Spinner /> Loading…
    </>
  ) : (
    <>Show More</>
  );
}
