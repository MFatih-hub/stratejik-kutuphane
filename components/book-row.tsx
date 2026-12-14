import Link from 'next/link';
import type { Book } from '@/lib/public-data';
import { bookHref } from '@/lib/public-data';
import { BookDrawer, BookState, BookTools } from './admin-bits';

/**
 * Okuma planında bir satır: sıra no, eser, yazar ve yayınevi; tahlili varsa sayfasına gider.
 * Yöneticiye ayrıca kaldığı sayfa, PDF düğmesi ve satırın altında açılan bir çekmece
 * (sayfa notu, PDF yükleme) görünür; ziyaretçi için hiçbiri çizilmez.
 */
export default function BookRow({ book }: { book: Book }) {
  const inner = (
    <>
      <span className="row-num">{book.order ?? ''}</span>
      <span className="row-main">
        <span className="row-title">
          {book.core && <span className="core-star" title="Çekirdek okuma" aria-label="Çekirdek okuma">★ </span>}
          {book.title}
        </span>
        {(book.author || book.publisher) && (
          <span className="row-sub">{[book.author, book.publisher].filter(Boolean).join(' · ')}</span>
        )}
      </span>
      <span className="row-end">
        <BookTools id={book.id} linked={!!book.written} />
        {book.written ? (
          <span className="row-tag">Tahlil</span>
        ) : (
          <BookState id={book.id} status={book.status} done={book.done} />
        )}
      </span>
    </>
  );
  const id = book.order != null ? `eser-${book.order}` : undefined;
  return (
    <>
      {book.written ? (
        <Link href={bookHref(book.slug)} className="row row-num-start" id={id}>{inner}</Link>
      ) : (
        <div className="row row-num-start" id={id}>{inner}</div>
      )}
      <BookDrawer id={book.id} />
    </>
  );
}
