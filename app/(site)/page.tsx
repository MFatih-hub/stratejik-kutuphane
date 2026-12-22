import Link from 'next/link';
import { listEssays, type EssaySummary } from '@/lib/public-data';
import { formatDate, yearOf } from '@/lib/helpers';
import { Arma, Cetvel } from '@/components/ornaments';
import { AUTHOR_NAME, SITE_NAME } from '@/lib/site';

export const dynamic = 'force-static';
// Yönetim panelinde kayıt olunca anında yenilenir; ayrıca günde bir kendiliğinden.
export const revalidate = 86400;

export default async function HomePage() {
  const essays = await listEssays();

  // Yazılar birden çok yıla yayılınca yıl yıl ayrılır; o zaman tarihlerde yıl tekrar edilmez.
  const years: { year: number | null; items: EssaySummary[] }[] = [];
  for (const e of essays) {
    const y = yearOf(e.published_at);
    const last = years[years.length - 1];
    if (last && last.year === y) last.items.push(e);
    else years.push({ year: y, items: [e] });
  }
  const byYear = years.length > 1;

  return (
    <main className={`ana${essays.length ? '' : ' ana-bos'}`}>
      <section className="unvan">
        <Arma />
        <h1 className="unvan-ad">{SITE_NAME}</h1>
        <p className="unvan-yazar">{AUTHOR_NAME}</p>
        <Cetvel />
      </section>

      {essays.length === 0 ? (
        <p className="bos">Henüz yazı yok.</p>
      ) : (
        <div className="fihrist">
          {years.map((g) => (
            <section key={g.year ?? 'yok'} aria-label={byYear && g.year ? String(g.year) : 'Yazılar'}>
              {byYear && g.year && <h2 className="fihrist-yil">{g.year}</h2>}
              <ol>
                {g.items.map((e) => (
                  <li key={e.id} className="fihrist-oge">
                    <Link href={`/yazi/${e.slug}`}>
                      <span className="fihrist-tarih">
                        {e.published_at && <time dateTime={e.published_at}>{formatDate(e.published_at, byYear)}</time>}
                      </span>
                      <span className="fihrist-baslik">{e.title}</span>
                      {(e.excerpt || e.subtitle) && <span className="fihrist-ozet">{e.subtitle || e.excerpt}</span>}
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
