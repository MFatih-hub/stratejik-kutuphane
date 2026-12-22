import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase-server';
import { readingMinutes } from '@/lib/helpers';
import { contentToHtml } from '@/lib/render-post';
import Essay from '@/components/essay';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Önizleme' };

const FIELDS = 'id, slug, title, subtitle, content, content_format, bibliography, is_published, published_at, updated_at, reading_minutes';

// Yazının veritabanındaki son hâli (taslaklar dahil), sitedeki görünümüyle.
export default async function OnizlePage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');

  const { data: post } = await supabase.from('posts').select(FIELDS).eq('id', Number(params.id)).maybeSingle();
  if (!post) notFound();
  const minutes = post.reading_minutes || readingMinutes(contentToHtml(post.content, post.content_format));

  return (
    <>
      <div className="onizleme-serit">
        <span>{post.is_published ? 'Yayında' : 'Taslak'} · önizleme</span>
        <span className="onizleme-eylem">
          {post.is_published && <Link href={`/yazi/${post.slug}`}>Sayfası</Link>}
          <Link href={`/admin/yazi/${post.id}/duzenle`}>Düzenle</Link>
        </span>
      </div>
      <main className="ana">
        <Essay post={{ ...post, reading_minutes: minutes }} />
      </main>
    </>
  );
}
