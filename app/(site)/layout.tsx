import Link from 'next/link';
import { AdminLinks } from '@/components/admin-bits';
import { Durak } from '@/components/ornaments';
import { AUTHOR_NAME } from '@/lib/site';

// Herkese açık sayfaların çerçevesi: sayfa, altında künye.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminLinks />
      {children}
      <footer className="alt">
        <Durak />
        <p>
          © {new Date().getFullYear()} {AUTHOR_NAME}
          <span className="alt-ayrac" aria-hidden="true">·</span>
          <Link href="/feed.xml">RSS</Link>
        </p>
      </footer>
    </>
  );
}
