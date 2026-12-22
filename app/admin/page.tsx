import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';
import { formatDate, timeAgo } from '@/lib/helpers';
import { Arma } from '@/components/ornaments';
import RefreshButton from './refresh-button';

export const dynamic = 'force-dynamic';

const TEMIZLIK_SQL = 'https://github.com/MFatih-hub/stratejik-kutuphane/blob/main/SUPABASE-TEMIZLIK.sql';

type Row = { id: number; slug: string; title: string; is_published: boolean | null; published_at: string | null; updated_at: string | null };

export default async function AdminPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');

  const [{ data, error }, eski] = await Promise.all([
    supabase.from('posts').select('id, slug, title, is_published, published_at, updated_at').eq('post_type', 'yazi')
      .order('updated_at', { ascending: false }).limit(500),
    // Eski siteden kalan kayıtlar (okuma planı, tahliller): temizlikten sonra 0
    supabase.from('posts').select('id', { count: 'exact', head: true }).neq('post_type', 'yazi'),
  ]);
  if (error) console.error('[oda] Supabase hatası:', error.message);

  const rows = (data || []) as Row[];
  const taslaklar = rows.filter((r) => !r.is_published);
  const yayinda = rows.filter((r) => r.is_published)
    .sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || '')));
  const eskiSayi = eski.count || 0;

  return (
    <div className="oda-sayfa">
      <header className="oda-ust">
        <Link href="/" className="oda-ad">
          <Arma />
          <span>Zihin Haritası</span>
        </Link>
        <Link href="/admin/yazi/yeni" className="dugme dugme-ana">Yeni yazı</Link>
      </header>

      {eskiSayi > 0 && (
        <section className="oda-not" aria-label="Eski veriler">
          <h2>Eski veriler hâlâ veritabanında</h2>
          <p>
            Sitede artık görünmüyorlar ama veritabanında eski siteden {eskiSayi.toLocaleString('tr-TR')} kayıt
            (okuma planı ve tahliller), fişler, okuma günleri ve aboneler duruyor. Silmek için:
          </p>
          <ol>
            <li><a href="/api/admin/yedek">Yedeği indir</a> (hepsi tek ZIP dosyasında; istersen sakla).</li>
            <li>Supabase → SQL Editor’de <a href={TEMIZLIK_SQL} target="_blank" rel="noopener noreferrer">SUPABASE-TEMIZLIK.sql</a> dosyasının tamamını çalıştır.</li>
            <li>Supabase → Storage’da <code>okuma-pdf</code> kovasını boşalt ve sil (yüklediğin PDF’ler).</li>
          </ol>
          <p className="oda-not-alt">Temizlik bitince bu not kendiliğinden kaybolur.</p>
        </section>
      )}

      {rows.length === 0 ? (
        <div className="oda-bos">
          <p>Henüz yazı yok.</p>
          <Link href="/admin/yazi/yeni" className="dugme dugme-ana">İlk yazıyı yaz</Link>
        </div>
      ) : (
        <>
          {taslaklar.length > 0 && (
            <section className="oda-bolum">
              <h2>Taslaklar</h2>
              <ul className="oda-liste">
                {taslaklar.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/yazi/${r.id}/duzenle`} className="oda-baslik">{r.title || 'Adsız'}</Link>
                    <span className="oda-tarih">{timeAgo(r.updated_at)}</span>
                    <span className="oda-eylem"><Link href={`/admin/onizle/${r.id}`}>Önizle</Link></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {yayinda.length > 0 && (
            <section className="oda-bolum">
              <h2>Yayında</h2>
              <ul className="oda-liste">
                {yayinda.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/yazi/${r.id}/duzenle`} className="oda-baslik">{r.title}</Link>
                    <span className="oda-tarih">{formatDate(r.published_at)}</span>
                    <span className="oda-eylem"><Link href={`/yazi/${r.slug}`}>Sayfası</Link></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <footer className="oda-alt">
        <a href="/api/admin/yedek" title="Bütün yazılar tek bir ZIP dosyasında (Markdown)">Yedek indir</a>
        <RefreshButton />
        <Link href="/admin/cikis">Çıkış</Link>
      </footer>
    </div>
  );
}
