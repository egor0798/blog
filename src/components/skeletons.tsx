const pulse = "animate-pulse rounded bg-border";

export function PostGridSkeleton({ count }: { count: number }) {
  return (
    <ul
      aria-busy
      aria-label="Loading posts"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="rounded-xl border border-border bg-surface p-5">
          <div className={`${pulse} h-3 w-8`} />
          <div className={`${pulse} mt-3 h-4 w-11/12`} />
          <div className={`${pulse} mt-2 h-4 w-2/3`} />
          <div className={`${pulse} mt-4 h-3 w-full`} />
          <div className={`${pulse} mt-2 h-3 w-5/6`} />
        </li>
      ))}
    </ul>
  );
}

export function ArticleSkeleton() {
  return (
    <div aria-busy aria-label="Loading" className="mx-auto max-w-2xl">
      <div className={`${pulse} h-3 w-24`} />
      <div className={`${pulse} mt-6 h-8 w-full`} />
      <div className={`${pulse} mt-3 h-8 w-2/3`} />
      <div className="mt-8 space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className={`${pulse} h-4 w-full`} />
        ))}
      </div>
    </div>
  );
}
