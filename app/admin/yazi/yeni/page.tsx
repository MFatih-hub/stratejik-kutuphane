import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase-server';
import EditorClient from '../[id]/duzenle/editor-client';

export const metadata: Metadata = { title: 'Yeni yazı' };

export default async function NewPostPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');
  return <EditorClient post={null} />;
}
