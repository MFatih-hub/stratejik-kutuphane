import Link from 'next/link';
import { Arma } from '@/components/ornaments';

export default function NotFound() {
  return (
    <main className="yok">
      <Arma />
      <h1>Bu sayfa yok</h1>
      <p>
        Belki taşındı, belki hiç yazılmadı. <Link href="/">Ana sayfaya dön</Link>.
      </p>
    </main>
  );
}
