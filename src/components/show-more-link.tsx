"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Spinner } from "./spinner";

/**
 * Show More — ссылка, а не onClick-кнопка: состояние ленты живёт в URL.
 * `scroll={false}` оставляет пользователя на месте, `replace` не засоряет
 * историю промежуточными страницами ленты.
 *
 * autoLoad — бесконечная прокрутка: когда ссылка подходит к краю экрана,
 * следующая порция грузится сама. Включается только после первого ручного
 * клика, чтобы кнопка из ТЗ оставалась кнопкой, а футер — досягаемым.
 */
export function ShowMoreLink({ href, autoLoad = false }: { href: string; autoLoad?: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLAnchorElement>(null);
  const [autoPending, startTransition] = useTransition();

  useEffect(() => {
    const el = ref.current;
    if (!autoLoad || !el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect(); // одна подгрузка на один href
        startTransition(() => router.replace(href, { scroll: false }));
      },
      { rootMargin: "0px 0px 300px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [autoLoad, href, router]);

  return (
    <Link
      ref={ref}
      href={href}
      scroll={false}
      replace
      prefetch={false}
      className="inline-flex min-w-40 items-center justify-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Label autoPending={autoPending} />
    </Link>
  );
}

function Label({ autoPending }: { autoPending: boolean }) {
  // useLinkStatus работает только внутри <Link>, поэтому отдельный компонент.
  const { pending } = useLinkStatus();
  return pending || autoPending ? (
    <>
      <Spinner /> Loading…
    </>
  ) : (
    <>Show More</>
  );
}
