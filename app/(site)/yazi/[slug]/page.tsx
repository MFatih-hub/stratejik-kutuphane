import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getEssay, listEssays } from '@/lib/public-data';
import Essay from '@/components/essay';
import { EditLink } from '@/components/admin-bits';
import { Arma } from '@/components/ornaments';
import { AUTHOR_NAME, OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';
// Yönetim panelinde kayıt olunca anında yenilenir; ayrıca günde bir kendiliğinden.
export const revalidate = 86400;

export async function generateStaticParams() {
  const essays = await listEssays();
  return essays.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = await getEssay(params.slug);
  if (!post) return { title: 'Bulunamadı', robots: { index: false, follow: false } };
  const url = `${SITE_URL}/yazi/${post.slug}`;
  const description = post.subtitle || post.excerpt || `${post.title} — ${AUTHOR_NAME}`;
  return {
    title: post.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article', url, title: post.title, description, siteName: SITE_NAME, locale: 'tr_TR',
      publishedTime: post.published_at || undefined, modifiedTime: post.updated_at || undefined, authors: [AUTHOR_NAME],
      images: [OG_IMAGE],
    },
    twitter: { card: 'summary_large_image', title: post.title, description, images: [OG_IMAGE.url] },
  };
}

export default async function EssayPage({ params }: { params: { slug: string } }) {
  const post = await getEssay(params.slug);
  if (!post) notFound();

  // Yazılar en yeniden eskiye: "önceki" daha eski olan, "sonraki" daha yeni olan
  const all = await listEssays();
  const i = all.findIndex((e) => e.id === post.id);
  const older = i >= 0 ? all[i + 1] : undefined;
  const newer = i > 0 ? all[i - 1] : undefined;
  const url = `${SITE_URL}/yazi/${post.slug}`;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.subtitle || post.excerpt || undefined,
    author: { '@type': 'Person', name: AUTHOR_NAME, url: SITE_URL },
    datePublished: post.published_at,
    dateModified: post.updated_at,
    mainEntityOfPage: url,
    url,
    inLanguage: 'tr-TR',
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <header className="ust">
        <Link href="/" className="ust-ad">
          <Arma />
          <span>{SITE_NAME}</span>
        </Link>
      </header>
      <main className="ana">
        <Essay post={post}>
          {(older || newer) && (
            <nav className="komsu" aria-label="Diğer yazılar">
              {older && (
                <Link href={`/yazi/${older.slug}`} className="komsu-onceki">
                  <span className="komsu-yon">← Önceki</span>
                  <span className="komsu-baslik">{older.title}</span>
                </Link>
              )}
              {newer && (
                <Link href={`/yazi/${newer.slug}`} className="komsu-sonraki">
                  <span className="komsu-yon">Sonraki →</span>
                  <span className="komsu-baslik">{newer.title}</span>
                </Link>
              )}
            </nav>
          )}
          <EditLink id={post.id} />
        </Essay>
      </main>
    </>
  );
}
