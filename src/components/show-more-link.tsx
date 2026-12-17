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
 *
 * Подгрузка срабатывает только от прокрутки самим пользователем (колесо,
 * тач, клавиши). Иначе router.replace мог бы:
 *  - перебить переход, который пользователь уже начал (клик по карточке
 *    рядом с концом ленты → вместо поста открывается ?page=N+1);
 *  - сработать сам при возврате «Назад», когда браузер восстанавливает
 *    прокрутку у конца ленты.
 * Нажатие на любую другую ссылку снимает «взвод» до следующей прокрутки.
 */
const SCROLL_KEYS = new Set(["ArrowDown", "PageDown", "End", " ", "Spacebar"]);

export function ShowMoreLink({ href, autoLoad = false }: { href: string; autoLoad?: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLAnchorElement>(null);
  const [autoPending, startTransition] = useTransition();

  useEffect(() => {
    const el = ref.current;
    if (!autoLoad || !el) return;

    let armed = false; // пользователь прокручивал сам после последнего клика
    let visible = false; // ссылка у края экрана
    let done = false; // одна подгрузка на один href

    const maybeLoad = () => {
      if (done || !armed || !visible) return;
      done = true;
      cleanup();
      startTransition(() => router.replace(href, { scroll: false }));
    };
    const arm = () => {
      armed = true;
      maybeLoad();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.key)) arm();
    };
    const onPointerDown = (e: PointerEvent) => {
      const link = (e.target as Element | null)?.closest?.("a");
      if (link && link !== el) armed = false;
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        maybeLoad();
      },
      { rootMargin: "0px 0px 300px 0px" },
    );
    observer.observe(el);
    const passive = { passive: true } as const;
    window.addEventListener("wheel", arm, passive);
    window.addEventListener("touchmove", arm, passive);
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown, true);
    // Маркер для e2e: подписки установлены (после гидрации).
    el.dataset.autoLoad = "ready";

    function cleanup() {
      delete el!.dataset.autoLoad;
      observer.disconnect();
      window.removeEventListener("wheel", arm);
      window.removeEventListener("touchmove", arm);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown, true);
    }
    return cleanup;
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
