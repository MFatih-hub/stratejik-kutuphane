'use client';

// components/book-tools.tsx — okuma planındaki her eser için yalnızca yöneticinin
// gördüğü küçük araçlar: kaldığın sayfa notu ve eserin PDF'i.
//
// Satıra dokununca altında bir çekmece açılır: sayfa notu yazılır, PDF yüklenir,
// değiştirilir ya da kaldırılır. PDF yüklüyse satırda "PDF" düğmesi çıkar ve
// dosya tek dokunuşla, kaldığın sayfada açılır.
//
// Sayfadaki bütün eserlerin bilgisi tek seferde okunur (her satır ayrı istek
// atmaz). Ziyaretçi bu dosyayı hiç indirmez: admin-bits yalnızca yönetici
// çerezi varsa yükler.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createClient } from '@/lib/supabase-browser';
import { markReadingDay } from '@/lib/reading';
import { refreshSite } from '@/lib/admin-client';
import {
  PDF_BUCKET, PDF_TABLE, type PdfInfo, forgetCache, formatSize, isSetupMissing,
  looksLikePdf, openPdf, pageNumber, prefetchSigned, uploadPdf,
} from '@/lib/reading-pdf';

// ---------- Ortak durum ----------
type Info = { page: string; status: string | null; started: string | null; pdf: PdfInfo | null };

const infos = new Map<number, Info>();
const opened = new Set<number>();
let pdfReady: boolean | null = null; // null: henüz bilinmiyor; false: v8 kurulmamış
let totals: { count: number; bytes: number } | null = null;
let version = 0;
const subs = new Set<() => void>();
const emit = () => { version++; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const useStore = () => useSyncExternalStore(subscribe, () => version, () => 0);

let client: ReturnType<typeof createClient> | null = null;
const sb = () => (client ??= createClient());

// Satırlar kaydolur; aynı anda gelenler tek istekte okunur.
const pending = new Set<number>();
let timer: ReturnType<typeof setTimeout> | null = null;

function request(id: number) {
  if (infos.has(id) || pending.has(id)) return;
  pending.add(id);
  if (!timer) timer = setTimeout(load, 0);
}

async function load() {
  timer = null;
  const ids = Array.from(pending);
  pending.clear();
  const supabase = sb();
  const paths: string[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    const part = ids.slice(i, i + 150);
    const [posts, pdfs] = await Promise.all([
      supabase.from('posts').select('id, current_page, reading_status, started_at').in('id', part),
      pdfReady === false
        ? Promise.resolve({ data: [] as any[], error: null })
        : supabase.from(PDF_TABLE).select('post_id, path, name, size').in('post_id', part),
    ]);
    if (pdfs.error) pdfReady = isSetupMissing(pdfs.error) ? false : pdfReady;
    else if (pdfReady !== false) pdfReady = true;
    const byPost = new Map<number, PdfInfo>();
    for (const r of (pdfs.data || []) as any[]) {
      byPost.set(r.post_id, { path: r.path, name: r.name, size: r.size });
      paths.push(r.path);
    }
    for (const r of (posts.data || []) as any[]) {
      infos.set(r.id, {
        page: r.current_page || '',
        status: r.reading_status ?? null,
        started: r.started_at ?? null,
        pdf: byPost.get(r.id) || null,
      });
    }
  }
  emit();
  if (paths.length) prefetchSigned(supabase, paths).catch(() => {});
}

async function loadTotals() {
  const { data, error } = await sb().from(PDF_TABLE).select('size');
  if (error) { if (isSetupMissing(error)) { pdfReady = false; emit(); } return; }
  totals = { count: data.length, bytes: data.reduce((s: number, r: any) => s + (r.size || 0), 0) };
  emit();
}

function toggle(id: number) {
  if (opened.has(id)) opened.delete(id); else { opened.add(id); if (totals == null) loadTotals(); }
  emit();
}

const INTERACTIVE = 'a, button, input, label, select, textarea, .row-drawer';

// ---------- Satırdaki parça ----------
export function BookTools({ id, linked = false }: { id: number; linked?: boolean }) {
  useStore();
  const ref = useRef<HTMLSpanElement>(null);
  const info = infos.get(id);
  const isOpen = opened.has(id);

  useEffect(() => { request(id); }, [id]);

  // Bağlantısız satırın tamamı çekmeceyi açıp kapatır
  useEffect(() => {
    if (linked) return;
    const row = ref.current?.closest('.row') as HTMLElement | null;
    if (!row) return;
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
      if (window.getSelection()?.toString()) return; // metin seçiliyorsa dokunma
      toggle(id);
    };
    row.classList.add('row-tap');
    row.addEventListener('click', onClick);
    return () => { row.classList.remove('row-tap'); row.removeEventListener('click', onClick); };
  }, [id, linked]);

  const n = pageNumber(info?.page);
  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); };

  return (
    <span className="book-tools" ref={ref}>
      {info?.page && <span className="book-page" title={`Kaldığın yer: ${info.page}`}>{n ? `s. ${n}` : info.page}</span>}
      {info?.pdf && (
        <button
          type="button"
          className="pdf-pill"
          title={n ? `PDF'i ${n}. sayfada aç` : "PDF'i aç"}
          onClick={(e) => { stop(e); openPdf(sb(), info.pdf!.path, info.page); }}
        >
          PDF
        </button>
      )}
      <button
        type="button"
        className={`drawer-toggle${isOpen ? ' is-open' : ''}`}
        aria-expanded={isOpen}
        aria-controls={`cekmece-${id}`}
        aria-label={isOpen ? 'Sayfa ve PDF araçlarını kapat' : 'Sayfa notu ve PDF'}
        onClick={(e) => { stop(e); toggle(id); }}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </span>
  );
}

// ---------- Satırın altındaki çekmece ----------
export function BookDrawer({ id }: { id: number }) {
  useStore();
  if (!opened.has(id)) return null;
  const info = infos.get(id);
  if (!info) return <div className="row-drawer" id={`cekmece-${id}`}><p className="drawer-hint">Yükleniyor…</p></div>;
  return <Drawer id={id} info={info} />;
}

function Drawer({ id, info }: { id: number; info: Info }) {
  const [page, setPage] = useState(info.page);
  const [saved, setSaved] = useState<'' | 'saving' | 'ok' | 'err'>('');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!confirmRemove) return;
    const t = setTimeout(() => setConfirmRemove(false), 4000);
    return () => clearTimeout(t);
  }, [confirmRemove]);

  async function savePage() {
    const value = page.trim().slice(0, 60);
    if (value === info.page) return;
    setSaved('saving');
    const patch: Record<string, any> = { current_page: value || null };
    // Sayfa not edilen eser okunmaya başlanmış sayılır
    const starts = !!value && (info.status == null || info.status === 'sirada');
    if (starts) {
      patch.reading_status = 'okunuyor';
      if (!info.started) patch.started_at = new Date().toISOString();
    }
    const supabase = sb();
    const { error: err } = await supabase.from('posts').update(patch).eq('id', id);
    if (err) { setSaved('err'); setError('Kaydedilemedi: ' + err.message); return; }
    info.page = value;
    if (starts) { info.status = 'okunuyor'; info.started = info.started || patch.started_at; }
    setPage(value);
    setSaved('ok');
    setError('');
    emit();
    if (value) markReadingDay(supabase);
    if (starts) refreshSite();
  }

  async function upload(file: File | undefined | null) {
    if (!file || progress != null) return;
    setError('');
    if (!(await looksLikePdf(file))) { setError('Bu dosya PDF değil.'); return; }
    const supabase = sb();
    setProgress(0);
    const res = await uploadPdf(supabase, id, file, setProgress);
    if ('error' in res) {
      setProgress(null);
      if (res.setup) { pdfReady = false; emit(); }
      setError(res.error);
      return;
    }
    const row = { post_id: id, path: res.path, name: file.name.slice(0, 200), size: file.size, uploaded_at: new Date().toISOString() };
    const { error: err } = await supabase.from(PDF_TABLE).upsert(row, { onConflict: 'post_id' });
    if (err) {
      await supabase.storage.from(PDF_BUCKET).remove([res.path]);
      setProgress(null);
      if (isSetupMissing(err)) { pdfReady = false; emit(); }
      setError('Kaydedilemedi: ' + err.message);
      return;
    }
    const old = info.pdf;
    if (old && old.path !== res.path) {
      await supabase.storage.from(PDF_BUCKET).remove([old.path]);
      forgetCache(old.path);
    }
    info.pdf = { path: res.path, name: row.name, size: row.size };
    pdfReady = true;
    if (totals) totals = { count: totals.count + (old ? 0 : 1), bytes: totals.bytes - (old?.size || 0) + row.size };
    setProgress(null);
    emit();
    prefetchSigned(supabase, [res.path]).catch(() => {});
  }

  async function remove() {
    const old = info.pdf;
    if (!old) return;
    if (!confirmRemove) { setConfirmRemove(true); return; }
    setConfirmRemove(false);
    const supabase = sb();
    const { error: err } = await supabase.from(PDF_TABLE).delete().eq('post_id', id);
    if (err) { setError('Kaldırılamadı: ' + err.message); return; }
    await supabase.storage.from(PDF_BUCKET).remove([old.path]);
    forgetCache(old.path);
    info.pdf = null;
    if (totals) totals = { count: Math.max(0, totals.count - 1), bytes: Math.max(0, totals.bytes - (old.size || 0)) };
    emit();
  }

  async function open() {
    if (!info.pdf) return;
    const ok = await openPdf(sb(), info.pdf.path, page || info.page);
    if (!ok) setError('PDF açılamadı; sayfayı yenileyip tekrar dene.');
  }

  const n = pageNumber(page || info.page);
  const picker = (
    <input
      ref={fileRef}
      type="file"
      accept="application/pdf,.pdf"
      hidden
      onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }}
    />
  );

  return (
    <div
      className={`row-drawer${drag ? ' is-drag' : ''}`}
      id={`cekmece-${id}`}
      onDragOver={(e) => { if (pdfReady === false) return; e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); if (pdfReady !== false) upload(e.dataTransfer.files?.[0]); }}
    >
      <form className="drawer-line" onSubmit={(e) => { e.preventDefault(); savePage(); }}>
        <label className="drawer-label" htmlFor={`sayfa-${id}`}>Kaldığım sayfa</label>
        <input
          id={`sayfa-${id}`}
          className="input drawer-page"
          value={page}
          onChange={(e) => { setPage(e.target.value); setSaved(''); }}
          onBlur={savePage}
          placeholder="ör. 42"
          maxLength={60}
          enterKeyHint="done"
          autoComplete="off"
        />
        <span className="drawer-hint" aria-live="polite">
          {saved === 'saving' ? 'Kaydediliyor…' : saved === 'ok' ? 'Kaydedildi' : ''}
        </span>
      </form>

      <div className="drawer-line">
        <span className="drawer-label">PDF</span>
        {pdfReady === false ? (
          <span className="drawer-hint drawer-setup">
            PDF yüklemek için bir kerelik kurulum gerekiyor: Supabase → SQL Editor'de
            {' '}<code>SUPABASE-MIGRATION-v8.sql</code> dosyasını çalıştır.
          </span>
        ) : progress != null ? (
          <span className="drawer-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <span className="drawer-bar"><span style={{ width: `${Math.round(progress * 100)}%` }} /></span>
            <span className="drawer-hint">Yükleniyor… %{Math.round(progress * 100)}</span>
          </span>
        ) : info.pdf ? (
          <>
            <button type="button" className="btn btn-sm btn-primary" onClick={open}>
              {n ? `Aç · s. ${n}` : 'Aç'}
            </button>
            <span className="drawer-file" title={info.pdf.name || ''}>
              <span className="drawer-file-name">{info.pdf.name || 'PDF'}</span>
              {info.pdf.size ? <span className="drawer-file-size">{'\u00a0· '}{formatSize(info.pdf.size)}</span> : null}
            </span>
            <span className="drawer-actions">
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => fileRef.current?.click()}>Değiştir</button>
              <button type="button" className={`btn btn-sm btn-quiet${confirmRemove ? ' btn-danger' : ''}`} onClick={remove}>
                {confirmRemove ? 'Emin misin? Kaldır' : 'Kaldır'}
              </button>
            </span>
            {picker}
          </>
        ) : (
          <>
            <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>PDF yükle</button>
            <span className="drawer-hint">ya da dosyayı buraya sürükle</span>
            {picker}
          </>
        )}
      </div>

      {error && <p className="drawer-error" role="alert">{error}</p>}
      {pdfReady !== false && totals && totals.count > 0 && (
        <p className="drawer-foot">Depoda {totals.count} PDF · {formatSize(totals.bytes)} <span className="drawer-foot-note">(Supabase ücretsiz planı: toplam 1 GB, dosya başına 50 MB)</span></p>
      )}
    </div>
  );
}
