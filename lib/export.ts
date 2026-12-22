// lib/export.ts — yazıları Markdown'a çevirme (yedek için). SADECE sunucuda kullan.
import TurndownService from 'turndown';
import { stripHtml } from './helpers';
import { absolutizeLinks, renderPost } from './render-post';
import { AUTHOR_NAME, SITE_URL } from './site';

const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '*' });
td.addRule('footnoteRef', {
  filter: (node) => node.nodeName === 'SUP' && /\bfn-ref\b/.test((node as any).getAttribute?.('class') || ''),
  replacement: (_content, node) => `[^${String((node as any).textContent || '').replace(/\D+/g, '')}]`,
});
td.addRule('strike', { filter: ['s', 'del'] as any, replacement: (c) => `~~${c}~~` });

export function htmlToMarkdown(html: string): string {
  return td.turndown(html || '').replace(/\n{3,}/g, '\n\n').trim();
}

const yaml = (v: string) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** Content-Disposition: Türkçe karakterli dosya adları için RFC 5987 biçimi. */
export function attachmentHeader(filename: string): string {
  const ascii = filename.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

/** Bir yazıyı başında künyesiyle Markdown dosyasına çevirir. */
export function postToMarkdown(post: any): string {
  const r = renderPost(post);
  const body = htmlToMarkdown(absolutizeLinks(r.html, SITE_URL));
  const fm = [
    '---',
    `baslik: ${yaml(post.title)}`,
    post.subtitle ? `alt_baslik: ${yaml(post.subtitle)}` : null,
    post.post_type && post.post_type !== 'yazi' ? `tur: ${post.post_type}` : null,
    post.book_author ? `eserin_yazari: ${yaml(post.book_author)}` : null,
    `yazar: ${yaml(AUTHOR_NAME)}`,
    post.published_at ? `tarih: ${String(post.published_at).slice(0, 10)}` : null,
    post.post_type === 'yazi' || !post.post_type ? `adres: ${SITE_URL}/yazi/${post.slug}` : null,
    `yayinda: ${post.is_published ? 'evet' : 'hayir'}`,
    '---',
  ].filter(Boolean).join('\n');

  const parts = [fm, '', `# ${post.title}`];
  if (post.subtitle) parts.push('', `*${post.subtitle}*`);
  parts.push('', body);
  if (r.bibliography.length) parts.push('', '## Kaynakça', '', ...r.bibliography.map((b) => `- ${stripHtml(b)}`));
  if (r.footnotes.length) {
    parts.push('', ...r.footnotes.map((f, i) => `[^${i + 1}]: ${htmlToMarkdown(absolutizeLinks(f, SITE_URL)).replace(/\n+/g, ' ')}`));
  }
  return parts.join('\n') + '\n';
}
