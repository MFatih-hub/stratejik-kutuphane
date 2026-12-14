// lib/plan.ts — okuma planının iskeleti: bölümler ve her bölümün durakları.
//
// Kitaplar veritabanında (posts, post_type = 'kitap_tahlili'): sıra
// (reading_order), durak (reading_module), yayınevi (source_name) ve çekirdek
// işareti (tags içinde 'cekirdek'). Bölüm ise duraktan çıkar; durakların hangi
// bölümde olduğu data/okuma-plani.json'da durur. Planda olmayan bir durak
// "Diğer" bölümüne düşer. Bölümler kısımlara ayrılır: "Ev kütüphanesi" (rafdaki
// kitaplar, #1–1015) ve "Mühendislik" (sistem mühendisliği standartları ve el
// kitapları, #1016'dan itibaren).
import data from '@/data/okuma-plani.json';

export const CORE_TAG = 'cekirdek';

export type PlanBolum = { no: number; roman: string; ad: string; kisim: string; duraklar: string[] };

export function roman(n: number): string {
  if (!(n > 0 && n < 4000)) return String(n);
  const t: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, r] of t) while (n >= v) { out += r; n -= v; }
  return out;
}

export const BOLUMLER: PlanBolum[] = (data as { bolumler: { ad: string; kisim?: string; duraklar: string[] }[] }).bolumler.map((b, i) => ({
  no: i + 1,
  roman: roman(i + 1),
  ad: b.ad,
  kisim: b.kisim || '',
  duraklar: b.duraklar,
}));

/** Kısımlar, plandaki sırasıyla */
export const KISIMLAR: string[] = Array.from(new Set(BOLUMLER.map((b) => b.kisim)));

const BY_DURAK = new Map<string, PlanBolum>();
for (const b of BOLUMLER) for (const d of b.duraklar) BY_DURAK.set(d, b);

/** Durağın bölümü (planda yoksa null). */
export function bolumOf(durak: string | null | undefined): PlanBolum | null {
  return durak ? BY_DURAK.get(durak) || null : null;
}

/** Çekirdek (★) eser mi? */
export function isCoreTags(tags: unknown): boolean {
  return Array.isArray(tags) && tags.includes(CORE_TAG);
}
