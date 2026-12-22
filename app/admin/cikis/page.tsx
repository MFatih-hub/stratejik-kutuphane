'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-browser';

export default function LogoutPage() {
  const router = useRouter();
  useEffect(() => {
    createClient().auth.signOut().then(() => {
      router.push('/');
      router.refresh();
    });
  }, [router]);
  return <p className="oda-bekle">Çıkılıyor…</p>;
}
