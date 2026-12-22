// lib/public-data.ts — herkese açık sayfaların verisi.
//
// Sayfalar statik üretilir (ISR): bu fonksiyonlar ziyaretçi başına değil,
// sayfa yenilendiğinde çalışır. Sorgu hata verirse boş sayfa üretmek yerine
// hata fırlatılır; böylece Vercel son sağlam sürümü sunmaya devam eder.
import { cache } from 'react';
import { publicClient } from './supabase-public';

export type EssaySummary = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  published_at: string | null;
  updated_at: string | null;
  reading_minutes: number | null;
};

export type Essay = EssaySummary & {
  content: string | null;
  content_format: string | null;
  bibliography: string | null;
};

const LIST_FIELDS = 'id, slug, title, subtitle, excerpt, published_at, updated_at, reading_minutes';
const FULL_FIELDS = `${LIST_FIELDS}, content, content_format, bibliography`;

function fail(where: string, error: { message: string }): never {
  throw new Error(`[veri] ${where}: ${error.message}`);
}

/** Yayındaki yazılar (içerik olmadan), en yeni önce. */
export const listEssays = cache(async (): Promise<EssaySummary[]> => {
  const { data, error } = await publicClient()
    .from('posts')
    .select(LIST_FIELDS)
    .eq('is_published', true)
    .eq('post_type', 'yazi')
    .order('published_at', { ascending: false })
    .limit(1000);
  if (error) fail('yazılar', error);
  return (data || []) as EssaySummary[];
});

/** Yayındaki tek bir yazı (tam metin). */
export const getEssay = cache(async (slug: string): Promise<Essay | null> => {
  const { data, error } = await publicClient()
    .from('posts')
    .select(FULL_FIELDS)
    .eq('slug', slug)
    .eq('post_type', 'yazi')
    .eq('is_published', true)
    .limit(1);
  if (error) fail('yazı', error);
  return ((data || [])[0] as Essay) || null;
});
