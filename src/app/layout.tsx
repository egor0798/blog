import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import { ThemeToggle } from "@/components/theme-toggle";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Placeholder Blog",
    template: "%s · Placeholder Blog",
  },
  description: "Posts and comments from JSONPlaceholder, rendered with Next.js",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: data-theme* на <html> выставляет inline-скрипт
    // до гидрации — React должен принять DOM как есть (только этот элемент).
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#main"
          className="sr-only z-20 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
            <Link
              href={routes.home()}
              className="flex items-center gap-2 font-semibold tracking-tight"
            >
              <span
                aria-hidden
                className="grid size-7 place-items-center rounded-md bg-accent font-mono text-sm text-accent-foreground"
              >
                {"{}"}
              </span>
              Placeholder Blog
            </Link>
            <div className="flex items-center gap-4">
              <a
                href="https://jsonplaceholder.typicode.com/"
                target="_blank"
                rel="noreferrer"
                className="hidden text-sm text-muted hover:text-foreground sm:inline"
              >
                data: JSONPlaceholder ↗
              </a>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 outline-none"
        >
          {children}
        </main>

        <footer className="border-t border-border py-6 text-center text-xs text-muted">
          Next.js App Router · Cache Components · Server Actions
        </footer>
      </body>
    </html>
  );
}
