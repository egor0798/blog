/** Абсолютный адрес сайта для sitemap/robots/canonical. Задаётся при сборке. */
export const SITE_URL = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
