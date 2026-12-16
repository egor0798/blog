import Link from "next/link";
import { routes } from "@/lib/routes";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="font-mono text-sm text-accent">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-3 text-muted">
        This post doesn’t exist — or never did. JSONPlaceholder only has 100 of them.
      </p>
      <Link
        href={routes.home()}
        className="mt-8 inline-block rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground hover:opacity-90"
      >
        Back to all posts
      </Link>
    </div>
  );
}
