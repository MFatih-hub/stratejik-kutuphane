import type { MetadataRoute } from 'next';
import { listEssays } from '@/lib/public-data';
import { SITE_URL } from '@/lib/site';

// Saatte bir yenilenir (tek bir küçük dosya).
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const essays = await listEssays();
  const date = (s: string | null) => (s ? new Date(s) : undefined);
  return [
    { url: SITE_URL, lastModified: date(essays[0]?.published_at ?? null), changeFrequency: 'weekly', priority: 1 },
    ...essays.map((e) => ({
      url: `${SITE_URL}/yazi/${e.slug}`,
      lastModified: date(e.updated_at || e.published_at),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
