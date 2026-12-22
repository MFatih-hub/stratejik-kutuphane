// lib/backup.ts — sitenin tamamını tek bir ZIP dosyasına koyar. SADECE sunucuda kullan.
//
// ZIP içeriği:
//   BENIOKU.txt
//   yazilar/…md          her yazı (taslaklar dahil), Markdown olarak
//   veri/posts.json      yazılar tablosunun ham dökümü (geri yüklemek için)
//   eski/…               eski siteden kalan veriler (temizlik yapılmadıysa):
//                        tahlil metinleri Markdown olarak, tablolar JSON olarak
import { zipSync, strToU8 } from 'fflate';
import type { SupabaseClient } from '@supabase/supabase-js';
import { hasRealContent } from './helpers';
import { postToMarkdown } from './export';

async function fetchAll(supabase: SupabaseClient, table: string, order = 'id'): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order(order, { ascending: true }).range(from, from + 999);
    if (error) {
      if (from === 0) return []; // tablo yoksa (temizlikte kaldırıldıysa) atla
      break;
    }
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

// Eski siteden kalan tablolar: SUPABASE-TEMIZLIK.sql çalıştırılınca yok olurlar.
const ESKI_TABLOLAR: [string, string][] = [
  ['notes', 'id'], ['reading_days', 'day'], ['reading_log', 'id'], ['reading_sessions', 'id'],
  ['subscribers', 'id'], ['settings', 'key'], ['okuma_pdf', 'post_id'], ['post_revisions', 'id'],
];

const slugPart = (s: string) => (s || '').replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 70);

export async function buildBackupZip(supabase: SupabaseClient): Promise<{ zip: Uint8Array; summary: string }> {
  const [posts, ...eski] = await Promise.all([
    fetchAll(supabase, 'posts'),
    ...ESKI_TABLOLAR.map(([t, o]) => fetchAll(supabase, t, o)),
  ]);

  const files: Record<string, Uint8Array> = {};
  const now = new Date();
  const stamp = now.toISOString().slice(0, 10);

  const yazilar = posts.filter((p) => (p.post_type || 'yazi') === 'yazi');
  const eskiKayitlar = posts.filter((p) => (p.post_type || 'yazi') !== 'yazi');

  for (const p of yazilar) {
    files[`yazilar/${slugPart(p.slug) || p.id}.md`] = strToU8(postToMarkdown(p));
  }
  let eskiMetin = 0;
  for (const p of eskiKayitlar) {
    if (!hasRealContent(p.content)) continue;
    eskiMetin++;
    const sira = p.reading_order != null ? `${String(p.reading_order).padStart(4, '0')}-` : '';
    files[`eski/tahliller/${sira}${slugPart(p.slug) || p.id}.md`] = strToU8(postToMarkdown(p));
  }

  files['veri/posts.json'] = strToU8(JSON.stringify(yazilar, null, 1));
  if (eskiKayitlar.length) files['eski/veri/okuma-plani-ve-tahliller.json'] = strToU8(JSON.stringify(eskiKayitlar, null, 1));
  let eskiTablo = 0;
  ESKI_TABLOLAR.forEach(([t], i) => {
    if (eski[i].length) {
      eskiTablo++;
      files[`eski/veri/${t}.json`] = strToU8(JSON.stringify(eski[i], null, 1));
    }
  });

  const parts = [`${yazilar.length} yazı`];
  if (eskiKayitlar.length) parts.push(`eski siteden ${eskiKayitlar.length} kayıt (${eskiMetin} tahlil metni)`);
  if (eskiTablo) parts.push(`${eskiTablo} eski tablo`);
  const summary = parts.join(', ');

  files['BENIOKU.txt'] = strToU8(
    [
      'Zihin Haritası — yedek',
      `Tarih: ${now.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}`,
      '',
      summary,
      '',
      'yazilar/  — her yazı Markdown olarak (taslaklar dahil). Her dosyanın başında',
      '            başlık, tarih ve adres gibi bilgiler var.',
      'veri/     — yazılar tablosunun ham dökümü (JSON); site bozulursa ya da başka',
      '            bir yere taşınırsa yazılar buradan geri yüklenebilir.',
      ...(eskiKayitlar.length || eskiTablo
        ? ['eski/     — eski siteden kalanlar: okuma planı, tahliller, fişler, okuma',
           '            günleri ve aboneler. Temizlikten sonra yedekte bu klasör olmaz.']
        : []),
      '',
      'Markdown dosyaları herhangi bir metin düzenleyicide, Obsidian\'da ya da',
      'Typora gibi programlarda açılabilir.',
    ].join('\n')
  );

  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [`zihin-haritasi-yedek-${stamp}/${k}`, v])), { level: 6 });
  return { zip, summary };
}
