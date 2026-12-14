'use client';

// lib/reading-pdf.ts — okuma planındaki eserlerin PDF'leri (yalnızca yönetici).
//
// Dosyalar Supabase'te gizli "okuma-pdf" kovasında durur (SUPABASE-MIGRATION-v8.sql);
// hangi esere hangi dosyanın yüklendiği "okuma_pdf" tablosunda. Dosya herkese açık
// adresle sunulmaz: açarken 24 saatlik imzalı bağlantı üretilir. Aynı bağlantı bu
// tarayıcıda saklanıp tekrar kullanılır; böylece aynı gün yeniden açılan PDF
// çoğunlukla tarayıcının önbelleğinden gelir, Supabase trafiği harcanmaz.

export const PDF_BUCKET = 'okuma-pdf';
export const PDF_TABLE = 'okuma_pdf';
const SIGN_SECONDS = 24 * 3600;
const CACHE_PREFIX = 'zh-pdf:';

export type PdfInfo = { path: string; name: string | null; size: number | null };

/** "s. 142", "142", "142-143" → 142; sayı yoksa null. */
export function pageNumber(note: string | null | undefined): number | null {
  const m = /\d{1,5}/.exec(note || '');
  if (!m) return null;
  const n = parseInt(m[0], 10);
  return n > 0 ? n : null;
}

export function formatSize(bytes: number | null | undefined): string {
  if (!bytes || bytes < 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toLocaleString('tr-TR', { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
  return `${(mb / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} GB`;
}

/** Tablo ya da kova henüz kurulmamışsa (v8 çalıştırılmamış) true. */
export function isSetupMissing(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return err.code === '42P01' || err.code === 'PGRST205' || err.code === 'PGRST204'
    || msg.includes(PDF_TABLE) || msg.includes('bucket not found');
}

// ---------- İmzalı bağlantılar ----------
type Cached = { u: string; e: number };

function readCache(path: string): string | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + path);
    if (!raw) return null;
    const c = JSON.parse(raw) as Cached;
    // En az bir saat geçerliliği kalmışsa kullan
    if (c && typeof c.u === 'string' && c.e - Date.now() > 3600_000) return c.u;
  } catch { /* tarayıcı depolaması kapalı olabilir */ }
  return null;
}

function writeCache(path: string, url: string) {
  try {
    localStorage.setItem(CACHE_PREFIX + path, JSON.stringify({ u: url, e: Date.now() + SIGN_SECONDS * 1000 }));
  } catch { /* önemli değil */ }
}

export function forgetCache(path: string) {
  try { localStorage.removeItem(CACHE_PREFIX + path); } catch { /* önemli değil */ }
}

/** Sayfadaki PDF'lerin bağlantılarını tek istekte hazırlar (açarken beklenmesin diye). */
export async function prefetchSigned(supabase: any, paths: string[]) {
  const need = paths.filter((p) => !readCache(p));
  if (!need.length) return;
  const { data } = await supabase.storage.from(PDF_BUCKET).createSignedUrls(need, SIGN_SECONDS);
  for (const d of data || []) if (d?.path && d.signedUrl && !d.error) writeCache(d.path, d.signedUrl);
}

async function signedUrl(supabase: any, path: string): Promise<string | null> {
  const hit = readCache(path);
  if (hit) return hit;
  const { data, error } = await supabase.storage.from(PDF_BUCKET).createSignedUrl(path, SIGN_SECONDS);
  if (error || !data?.signedUrl) return null;
  writeCache(path, data.signedUrl);
  return data.signedUrl;
}

/**
 * PDF'i yeni sekmede, varsa kaldığın sayfada açar (#page=N; Chrome, Edge ve
 * Firefox'un PDF görüntüleyicisi destekler). Bağlantı hazırsa sekme hemen
 * açılır; değilse açılır pencere engeline takılmamak için önce boş sekme açılıp
 * bağlantı gelince oraya gidilir.
 */
export async function openPdf(supabase: any, path: string, note?: string | null): Promise<boolean> {
  const n = pageNumber(note);
  const frag = n ? `#page=${n}` : '';
  const ready = readCache(path);
  if (ready) {
    window.open(ready + frag, '_blank', 'noopener');
    return true;
  }
  const w = window.open('', '_blank');
  const url = await signedUrl(supabase, path);
  if (!url) { w?.close(); return false; }
  if (w) { w.opener = null; w.location.replace(url + frag); }
  else window.location.assign(url + frag);
  return true;
}

// ---------- Yükleme ----------

/** Dosyanın gerçekten PDF olup olmadığına ilk baytlarından bakar ("%PDF-"). */
export async function looksLikePdf(file: File): Promise<boolean> {
  try {
    const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
    const text = String.fromCharCode(...Array.from(head));
    return text.includes('%PDF-');
  } catch {
    return /\.pdf$/i.test(file.name);
  }
}

/**
 * Dosyayı kovaya yükler; ilerlemeyi 0–1 arası bildirir. supabase-js'in yükleme
 * isteğiyle aynıdır, yalnızca ilerleme görülebilsin diye XMLHttpRequest ile gider.
 */
export async function uploadPdf(
  supabase: any,
  postId: number,
  file: File,
  onProgress: (p: number) => void,
): Promise<{ path: string } | { error: string; setup?: boolean }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return { error: 'Oturum bulunamadı; yeniden giriş yap.' };
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, '');
  const path = `${postId}/${Date.now()}.pdf`;
  const body = new FormData();
  // Aynı yol bir daha kullanılmaz (değiştirince yeni ad); tarayıcı 30 gün önbellekte tutabilir
  body.append('cacheControl', String(30 * 24 * 3600));
  body.append('', file.type === 'application/pdf' ? file : new File([file], file.name || 'belge.pdf', { type: 'application/pdf' }));

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${base}/storage/v1/object/${PDF_BUCKET}/${path}`);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onerror = () => resolve({ error: 'Bağlantı koptu; tekrar dene.' });
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { onProgress(1); resolve({ path }); return; }
      let msg = '';
      try { const j = JSON.parse(xhr.responseText); msg = j.message || j.error || ''; } catch { msg = xhr.responseText.slice(0, 200); }
      const low = msg.toLowerCase();
      if (xhr.status === 413 || low.includes('maximum allowed size') || low.includes('too large')) {
        resolve({ error: 'Dosya, Supabase\'in dosya boyutu sınırını aşıyor (ücretsiz planda 50 MB).' });
      } else if (low.includes('bucket not found')) {
        resolve({ error: 'PDF deposu henüz kurulmamış.', setup: true });
      } else if (low.includes('mime type')) {
        resolve({ error: 'Yalnızca PDF dosyası yüklenebilir.' });
      } else {
        resolve({ error: `Yüklenemedi (${xhr.status}${msg ? ': ' + msg : ''}).` });
      }
    };
    xhr.send(body);
  });
}
