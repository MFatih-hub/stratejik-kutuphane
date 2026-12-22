// lib/helpers.ts — küçük yardımcılar (hem sunucuda hem tarayıcıda çalışır).

const TZ = 'Europe/Istanbul';
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Tarihin İstanbul saatine göre gün, ay ve yılı. */
function parcalar(date: string | Date): { gun: number; ay: number; yil: number } {
  const d = typeof date === 'string' ? new Date(date) : date;
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value || 0);
  return { gun: get('day'), ay: get('month') - 1, yil: get('year') };
}

/** "22 Aralık 2026"; yılsız istenirse "22 Aralık". */
export function formatDate(date: string | Date | null | undefined, yilsiz = false): string {
  if (!date) return '';
  const { gun, ay, yil } = parcalar(date);
  return yilsiz ? `${gun} ${AYLAR[ay]}` : `${gun} ${AYLAR[ay]} ${yil}`;
}

export function yearOf(date: string | Date | null | undefined): number | null {
  return date ? parcalar(date).yil : null;
}

export function timeAgo(date: string | Date | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'az önce';
  if (s < 3600) return `${Math.floor(s / 60)} dakika önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} saat önce`;
  if (s < 604800) return `${Math.floor(s / 86400)} gün önce`;
  return formatDate(d);
}

export function slugify(text: string): string {
  return (text || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    // Şapkalı harfler (â, î, û…) harf olarak kalsın
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 70)
    .replace(/-+$/g, '');
}

export function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** İçerikte gerçek metin var mı? */
export function hasRealContent(content?: string | null): boolean {
  return !!content && stripHtml(content).length > 0;
}

/** Dipnot işaretleri (( )) özetlere girmesin. */
function dipnotsuz(text: string): string {
  return text.replace(/\(\((?:(?!\)\)).){0,1500}\)\)/g, '').replace(/\s+/g, ' ').trim();
}

export function excerptFromHtml(html: string, max = 180): string {
  const plain = dipnotsuz(stripHtml(html));
  if (plain.length <= max) return plain;
  return plain.substring(0, max).replace(/\s+\S*$/, '') + '…';
}

export function readingMinutes(html: string): number {
  const words = dipnotsuz(stripHtml(html)).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
