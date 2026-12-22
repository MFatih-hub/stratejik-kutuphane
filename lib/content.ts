// lib/content.ts — editörden gelen HTML için izin listesi ve başlık kimlikleri.
import GithubSlugger from 'github-slugger';

// Hem tarayıcıda (editör kaydederken, DOMPurify) hem sunucuda (yazı sayfası,
// sanitize-html) aynı kurallar geçerli olsun diye tek yerden tanımlanır.
const ALLOWED_HTML_TAGS = ['p', 'h1', 'h2', 'h3', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'hr', 'img', 'br'];
const ALLOWED_HTML_ATTRS = ['href', 'src', 'alt', 'title', 'rel', 'target', 'id'];

/** Tarayıcıda (editör kaydederken) çalışan DOMPurify için ayar — SADECE client component'lerde kullan. */
export const SANITIZE_CONFIG = {
  ALLOWED_TAGS: ALLOWED_HTML_TAGS,
  ALLOWED_ATTR: ALLOWED_HTML_ATTRS,
};

/**
 * Sunucuda çalışan sanitize-html için ayar. isomorphic-dompurify sunucuda
 * BİLEREK kullanılmıyor: Node tarafı jsdom'a dayanıyor ve Vercel'de
 * ESM/CJS çakışmasıyla çöküyor (Temmuz 2026'da görüldü).
 */
export const SANITIZE_HTML_OPTIONS = {
  allowedTags: ALLOWED_HTML_TAGS,
  allowedAttributes: { '*': ALLOWED_HTML_ATTRS },
  allowedSchemes: ['http', 'https', 'mailto'],
};

function stripInlineTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .trim();
}

/** HTML içindeki H1–H3 etiketlerine bağlantı verilebilsin diye kimlik ekler. */
export function injectHeadingIds(html: string): string {
  const slugger = new GithubSlugger();
  return (html || '').replace(/<h([1-3])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi, (full, level, attrs, inner) => {
    if (/\sid=/.test(attrs)) return full;
    const text = stripInlineTags(inner);
    if (!text) return full;
    return `<h${level} id="${slugger.slug(text)}"${attrs}>${inner}</h${level}>`;
  });
}
