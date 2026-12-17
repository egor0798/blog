import type { MetadataRoute } from "next";
import { getAllPostIds, getUsers } from "@/lib/api";
import { routes } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

/** sitemap.xml с публичными (нестандартными) URL, а не внутренними /posts/[id]. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [ids, users] = await Promise.all([getAllPostIds(), getUsers()]);
  return [
    { url: `${SITE_URL}${routes.home()}`, changeFrequency: "daily", priority: 1 },
    ...ids.flatMap((id) => [
      { url: `${SITE_URL}${routes.post(id)}`, priority: 0.8 },
      { url: `${SITE_URL}${routes.comments(id)}`, priority: 0.5 },
    ]),
    ...users.map((u) => ({ url: `${SITE_URL}${routes.author(u.id)}`, priority: 0.6 })),
  ];
}
