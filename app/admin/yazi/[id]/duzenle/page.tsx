import { redirect, notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase-server';
import EditorClient, { type EditorPost } from './editor-client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Yazı' };

const FIELDS = 'id, slug, title, subtitle, content, content_format, excerpt, bibliography, is_published, published_at';

export default async function EditPostPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');

  const { data: post } = await supabase.from('posts').select(FIELDS).eq('id', Number(params.id)).eq('post_type', 'yazi').maybeSingle();
  if (!post) notFound();
  return <EditorClient post={post as EditorPost} />;
}
