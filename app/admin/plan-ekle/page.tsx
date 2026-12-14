import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase-server';
import ek from '@/lib/plan-muhendislik.json';
import PlanEkleClient, { type PlanEki } from './plan-ekle-client';

export const revalidate = 0;
export const metadata: Metadata = { title: 'Mühendislik kısmını ekle', robots: { index: false, follow: false } };

export default async function PlanEklePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');
  return <PlanEkleClient ek={ek as unknown as PlanEki} />;
}
