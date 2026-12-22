import type { Metadata } from 'next';
import './admin.css';

// Yazı odası: her sayfa kendi oturum denetimini yapar (middleware de çerezsiz
// istekleri baştan geri çevirir). Stiller yalnızca burada yüklenir.
export const metadata: Metadata = { title: { default: 'Yazı odası', template: '%s · Yazı odası' }, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="oda">{children}</div>;
}
