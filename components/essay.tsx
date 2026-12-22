import { renderPost } from '@/lib/render-post';
import { formatDate } from '@/lib/helpers';
import { Hatime, Tezhip } from './ornaments';

/**
 * Bir yazının gövdesi: tezhipli başlık, metin, hâtime, dipnotlar ve kaynakça.
 * Sunucu bileşenidir; tarayıcıya kod gitmez. Metin lib/render-post.ts'ten geçer
 * (temizleme, başlık kimlikleri, ((dipnot)) → numaralı dipnot).
 */
export default function Essay({
  post, children,
}: {
  post: {
    title: string;
    subtitle?: string | null;
    content?: string | null;
    content_format?: string | null;
    bibliography?: string | null;
    published_at?: string | null;
    updated_at?: string | null;
    reading_minutes?: number | null;
  };
  children?: React.ReactNode;
}) {
  const r = renderPost(post);
  const date = post.published_at || post.updated_at;
  return (
    <article className="yazi">
      <header className="yazi-bas">
        <Tezhip />
        <h1 className="yazi-baslik">{post.title}</h1>
        {post.subtitle && <p className="yazi-alt">{post.subtitle}</p>}
        <p className="yazi-kunye">
          {date && <time dateTime={date}>{formatDate(date)}</time>}
          {date && post.reading_minutes ? ' · ' : null}
          {post.reading_minutes ? `${post.reading_minutes} dakika` : null}
        </p>
      </header>

      <div className="metin" dangerouslySetInnerHTML={{ __html: r.html }} />

      <Hatime />

      {(r.footnotes.length > 0 || r.bibliography.length > 0) && (
        <div className="notlar">
          {r.footnotes.length > 0 && (
            <section aria-label="Dipnotlar">
              <h2>Dipnotlar</h2>
              <ol>
                {r.footnotes.map((f, i) => (
                  <li key={i} id={`fn-${i + 1}`}>
                    <span dangerouslySetInnerHTML={{ __html: f }} />
                    <a href={`#fnref-${i + 1}`} className="fn-geri" aria-label="Metne dön">↩</a>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {r.bibliography.length > 0 && (
            <section aria-label="Kaynakça">
              <h2>Kaynakça</h2>
              <ul>
                {r.bibliography.map((b, i) => <li key={i} dangerouslySetInnerHTML={{ __html: b }} />)}
              </ul>
            </section>
          )}
        </div>
      )}

      {children}
    </article>
  );
}
