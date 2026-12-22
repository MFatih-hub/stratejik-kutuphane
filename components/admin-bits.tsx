'use client';

// components/admin-bits.tsx — statik sayfalarda yalnızca yöneticiye görünen
// iki küçük bağlantı. Ziyaretçi için hiçbir şey çizmez.
import Link from 'next/link';
import { useIsAdmin } from '@/lib/admin-client';

export function AdminLinks() {
  const admin = useIsAdmin();
  if (!admin) return null;
  return (
    <nav className="yonetici" aria-label="Yönetim">
      <Link href="/admin">Yaz</Link>
    </nav>
  );
}

export function EditLink({ id }: { id: number }) {
  const admin = useIsAdmin();
  if (!admin) return null;
  return (
    <p className="duzenle">
      <Link href={`/admin/yazi/${id}/duzenle`}>Bu yazıyı düzenle</Link>
    </p>
  );
}
