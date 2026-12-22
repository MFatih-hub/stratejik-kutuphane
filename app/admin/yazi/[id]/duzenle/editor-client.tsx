'use client';

// Yazı odası: başlık, alt başlık ve metin; gerisi "Ayrıntılar"ın içinde.
// Yazdıkça kendiliğinden taslak olarak kaydedilir.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { marked } from 'marked';
import { createClient } from '@/lib/supabase-browser';
import { excerptFromHtml, readingMinutes, slugify, stripHtml } from '@/lib/helpers';
import { SANITIZE_CONFIG } from '@/lib/content';
import { refreshSite } from '@/lib/admin-client';

const RichTextEditor = dynamic(() => import('@/components/rich-text-editor'), {
  ssr: false,
  loading: () => <div className="rte-wrap rte-loading">Kalem hazırlanıyor…</div>,
});

export type EditorPost = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  content: string | null;
  content_format: string | null;
  excerpt: string | null;
  bibliography: string | null;
  is_published: boolean | null;
  published_at: string | null;
};

/** Eski markdown içerik editörde açılınca bir kereliğine HTML'e çevrilir. */
function toInitialHtml(post: EditorPost | null): string {
  if (!post?.content) return '';
  if (post.content_format === 'markdown') {
    try {
      return marked.parse(post.content, { async: false, gfm: true, breaks: false }) as string;
    } catch {
      return post.content;
    }
  }
  return post.content;
}

const saat = (d: Date) => d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export default function EditorClient({ post }: { post: EditorPost | null }) {
  const router = useRouter();
  const supabase = createClient();
  const bucket = process.env.NEXT_PUBLIC_BUCKET_NAME || 'documentspdfs';

  const [postId, setPostId] = useState<number | null>(post?.id ?? null);
  const isNew = postId === null;

  const [title, setTitle] = useState(post?.title || '');
  const [subtitle, setSubtitle] = useState(post?.subtitle || '');
  const [content, setContent] = useState<string>(() => toInitialHtml(post));
  const [excerpt, setExcerpt] = useState(post?.excerpt || '');
  const [bibliography, setBibliography] = useState(post?.bibliography || '');
  const [isPublished, setIsPublished] = useState(!!post?.is_published);
  const [slug, setSlug] = useState(post?.slug || '');
  const [autoSlug, setAutoSlug] = useState(!post?.slug);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const isDirtyRef = useRef(false);
  const savingRef = useRef(false);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // save() otomatik kaydetmede de en güncel değerleri görsün diye
  const latestRef = useRef<any>(null);
  latestRef.current = { postId, title, subtitle, content, excerpt, bibliography, isPublished, slug };

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function showToast(msg: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }

  useEffect(() => {
    if (autoSlug && title) setSlug(slugify(title));
  }, [title, autoSlug]);

  useEffect(() => {
    function beforeUnload(e: BeforeUnloadEvent) {
      if (isDirtyRef.current) { e.preventDefault(); e.returnValue = ''; }
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  function markDirty() {
    isDirtyRef.current = true;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => save(null, { silent: true }), 2500);
  }

  async function uploadImage(file: File): Promise<string | null> {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const name = `yazi-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { data, error } = await supabase.storage.from(bucket).upload(name, file, { contentType: file.type });
    if (error) { showToast('Görsel yüklenemedi: ' + error.message); return null; }
    return supabase.storage.from(bucket).getPublicUrl(data.path).data.publicUrl;
  }

  async function save(publishNow: boolean | null = null, opts: { silent?: boolean } = {}) {
    const { silent = false } = opts;
    const s = latestRef.current;
    if (!s.title.trim()) { if (!silent) showToast('Önce bir başlık'); return; }
    if (!s.content || stripHtml(s.content).length < 10) { if (!silent) showToast('Metin çok kısa'); return; }
    // Otomatik kaydetme ile elle kaydetme çakışıp yazıyı ikiye bölmesin
    if (savingRef.current) return;
    if (autosaveTimer.current) { clearTimeout(autosaveTimer.current); autosaveTimer.current = null; }
    savingRef.current = true;
    setSaving(true);

    const shouldPublish = publishNow === null ? s.isPublished : publishNow;
    const finalSlug = slugify(s.slug) || slugify(s.title);
    // DOMPurify bilerek burada, tarayıcıda yüklenir (sunucu paketine girmesin)
    const DOMPurify = (await import('isomorphic-dompurify')).default;
    const clean = DOMPurify.sanitize(s.content, SANITIZE_CONFIG);

    const payload: Record<string, any> = {
      slug: finalSlug,
      title: s.title.trim(),
      subtitle: s.subtitle.trim() || null,
      content: clean,
      content_format: 'html',
      excerpt: s.excerpt.trim() || excerptFromHtml(clean),
      bibliography: s.bibliography.trim() || null,
      reading_minutes: readingMinutes(clean),
      is_published: shouldPublish,
      post_type: 'yazi',
    };
    if (shouldPublish && !s.isPublished) payload.published_at = new Date().toISOString();

    let result;
    try {
      result = s.postId === null
        // category: eski şemada zorunlu bir sütun; temizlikten sonra da varsayılanı bu
        ? await supabase.from('posts').insert({ ...payload, category: 'yazi' }).select('id').single()
        : await supabase.from('posts').update(payload).eq('id', s.postId).select('id').single();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }

    if (result.error) {
      const m = result.error.message || '';
      showToast(/duplicate key|posts_slug_key/i.test(m) ? 'Bu adresle başka bir yazı var; Ayrıntılar’dan adresi değiştir.' : 'Kaydedilemedi: ' + m);
      return;
    }

    isDirtyRef.current = false;
    setLastSavedAt(new Date());
    if (shouldPublish || s.isPublished) refreshSite(); // yayındaki sayfalar yenilensin
    setIsPublished(shouldPublish);
    if (finalSlug !== s.slug) setSlug(finalSlug);
    if (s.postId === null && result.data) {
      setPostId(result.data.id);
      // Editörü yeniden kurmadan adresi düzelt (imleç yerinde kalsın)
      window.history.replaceState(null, '', `/admin/yazi/${result.data.id}/duzenle`);
    }
    if (!silent) showToast(shouldPublish ? (s.isPublished ? 'Güncellendi' : 'Yayımlandı') : 'Taslak kaydedildi');
  }

  async function unpublish() {
    if (!confirm('Yazı yayından kalksın mı? Taslak olarak saklanır.')) return;
    await save(false);
  }

  async function handleDelete() {
    if (postId === null) return;
    if (!confirm(`"${title || 'Bu yazı'}" silinsin mi? Geri alınamaz.`)) return;
    const { error } = await supabase.from('posts').delete().eq('id', postId);
    if (error) { showToast('Silinemedi: ' + error.message); return; }
    isDirtyRef.current = false;
    refreshSite();
    router.push('/admin');
  }

  const minutes = readingMinutes(content);

  // Başlık ve alt başlık alanları uzun metinde satır satır büyüsün
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const subRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    for (const el of [titleRef.current, subRef.current]) {
      if (!el) continue;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [title, subtitle]);

  return (
    <div className="yazma">
      <header className="yazma-ust">
        <Link href="/admin" className="yazma-geri">← Yazılar</Link>
        <span className="yazma-durum" aria-live="polite">
          {isNew ? 'Yeni yazı' : isPublished ? 'Yayında' : 'Taslak'}
          {saving ? ' · kaydediliyor…' : lastSavedAt ? ` · ${saat(lastSavedAt)} kaydedildi` : ''}
        </span>
        <span className="yazma-eylem">
          {!isNew && <Link href={`/admin/onizle/${postId}`} target="_blank" className="dugme">Önizle</Link>}
          {!isPublished && <button type="button" onClick={() => save(false)} className="dugme" disabled={saving}>Taslağı kaydet</button>}
          <button type="button" onClick={() => save(true)} className="dugme dugme-ana" disabled={saving}>
            {isPublished ? 'Güncelle' : 'Yayımla'}
          </button>
        </span>
      </header>

      <div className="yazma-kagit">
        <textarea
          ref={titleRef}
          className="yazma-baslik"
          placeholder="Başlık"
          rows={1}
          value={title}
          onChange={(e) => { setTitle(e.target.value.replace(/\n/g, ' ')); markDirty(); }}
        />
        <textarea
          ref={subRef}
          className="yazma-alt"
          placeholder="Alt başlık (isteğe bağlı)"
          rows={1}
          value={subtitle}
          onChange={(e) => { setSubtitle(e.target.value.replace(/\n/g, ' ')); markDirty(); }}
        />

        <RichTextEditor
          content={content}
          placeholder="Yazmaya başla…"
          onChange={(html) => { setContent(html); markDirty(); }}
          onImageUpload={uploadImage}
        />
        <p className="yazma-ipucu">
          <span><code>((…))</code> dipnot olur</span>
          <span>~{minutes} dakikalık okuma</span>
        </p>

        <details className="yazma-ayrinti">
          <summary>Ayrıntılar</summary>
          <label className="alan">
            <span className="alan-ad">Özet</span>
            <textarea className="girdi" rows={3} value={excerpt} onChange={(e) => { setExcerpt(e.target.value); markDirty(); }}
              placeholder={excerptFromHtml(content) || 'Boş bırakırsan metnin başından üretilir'} />
            <span className="alan-not">Ana sayfada alt başlık yoksa bu görünür; arama motorları ve paylaşımlar da bunu kullanır.</span>
          </label>
          <label className="alan">
            <span className="alan-ad">Adres</span>
            <input className="girdi" value={slug} spellCheck={false}
              onChange={(e) => { setSlug(e.target.value.toLocaleLowerCase('tr-TR').replace(/\s+/g, '-')); setAutoSlug(false); markDirty(); }}
              onBlur={() => setSlug((v) => slugify(v))} />
            <span className="alan-not">zihinharitasi.org/yazi/{slug || 'yazinin-adresi'}</span>
          </label>
          <label className="alan">
            <span className="alan-ad">Kaynakça</span>
            <textarea className="girdi" rows={4} value={bibliography} onChange={(e) => { setBibliography(e.target.value); markDirty(); }}
              placeholder={'Her satıra bir kaynak\nÖrn. Platon, Devlet, çev. S. Eyüboğlu, İş Bankası, 2018.'} />
            <span className="alan-not">Yazının sonunda “Kaynakça” başlığıyla görünür.</span>
          </label>
          {!isNew && (
            <div className="yazma-tehlike">
              {isPublished && <button type="button" className="dugme" onClick={unpublish}>Yayından kaldır</button>}
              <button type="button" className="dugme dugme-sil" onClick={handleDelete}>Yazıyı sil</button>
            </div>
          )}
        </details>
      </div>

      {toast && <div className="bildirim" role="status">{toast}</div>}
    </div>
  );
}
