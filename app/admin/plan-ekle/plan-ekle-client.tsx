'use client';

// Okuma planına yeni bir kısım ekler (lib/plan-muhendislik.json: sistem
// mühendisliği standartları ve el kitapları, #1016'dan itibaren). Mevcut
// eserlere dokunmaz, hiçbir şey silmez. Planın sıra numaralarını önceden başka
// bir eser kullanıyorsa o eser kısmın sonrasına kaydırılır.
// Yarıda kalırsa tekrar basmak güvenlidir: yerine oturmuş eserler atlanır.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-browser';
import { refreshSite } from '@/lib/admin-client';
import { slugify } from '@/lib/helpers';

// [sıra, başlık, kuruluş/yazar, yayın bilgisi, durak, çekirdek 0/1, okundu 0/1]
type Entry = [number, string, string | null, string | null, string, number, number];
export type PlanEki = { surum: string; kisim: string; eserler: Entry[] };
type Row = { id: number; slug: string; title: string; reading_order: number | null; reading_module: string | null };
type Scan = { rows: Row[]; placed: Map<number, Row>; conflicts: Row[]; slugs: Set<string>; maxOrder: number };

const PAGE = 1000;
const CORE_TAG = 'cekirdek';

async function fetchAll<T>(make: () => any): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await make().range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return out;
}
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export default function PlanEkleClient({ ek }: { ek: PlanEki }) {
  const eserler = ek.eserler;
  const N = eserler.length;
  const first = eserler[0]?.[0] ?? 0;
  const last = eserler[N - 1]?.[0] ?? 0;
  const byOrder = useMemo(() => new Map(eserler.map((e) => [e[0], e] as const)), [eserler]);
  const stats = useMemo(() => ({
    duraks: new Set(eserler.map((e) => e[4])).size,
    core: eserler.filter((e) => e[5]).length,
  }), [eserler]);

  const [scan, setScan] = useState<Scan | null>(null);
  const [mode, setMode] = useState<'tara' | 'uygula' | null>(null);
  const [done, setDone] = useState(false);
  const [progress, setProgress] = useState<{ label: string; n: number; total: number } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const say = (m: string) => setLog((l) => [...l, m]);
  const running = mode !== null;

  async function readSite(supabase: any): Promise<Scan> {
    const rows = await fetchAll<Row>(() => supabase.from('posts')
      .select('id, slug, title, reading_order, reading_module').eq('post_type', 'kitap_tahlili').order('id', { ascending: true }));
    const others = await fetchAll<{ slug: string }>(() => supabase.from('posts')
      .select('slug').neq('post_type', 'kitap_tahlili').order('id', { ascending: true }));
    const placed = new Map<number, Row>();
    for (const r of rows) {
      const e = r.reading_order != null ? byOrder.get(r.reading_order) : undefined;
      if (e && r.title === e[1] && r.reading_module === e[4] && !placed.has(e[0])) placed.set(e[0], r);
    }
    const placedIds = new Set([...placed.values()].map((r) => r.id));
    const conflicts = rows.filter((r) => !placedIds.has(r.id) && r.reading_order != null && r.reading_order >= first && r.reading_order <= last);
    const maxOrder = rows.reduce((m, r) => Math.max(m, r.reading_order ?? 0), 0);
    return { rows, placed, conflicts, slugs: new Set([...rows.map((r) => r.slug), ...others.map((o) => o.slug)]), maxOrder };
  }

  async function doScan() {
    if (running) return;
    setMode('tara'); setLog([]);
    try {
      setScan(await readSite(createClient()));
    } catch (e: any) {
      say('HATA: ' + (e?.message || String(e)));
    } finally {
      setMode(null);
    }
  }

  async function apply() {
    if (running || !scan) return;
    setMode('uygula'); setDone(false); setLog([]);
    const supabase = createClient();
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Oturum kapanmış görünüyor. Yeniden giriş yap.');
      const s = await readSite(supabase);

      // 1) Planın sıralarını kullanan başka eserler: kısmın sonrasına kaydır
      let next = Math.max(s.maxOrder, last) + 1;
      for (const r of s.conflicts.sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0))) {
        const { error } = await supabase.from('posts').update({ reading_order: next }).eq('id', r.id);
        if (error) throw new Error(`«${r.title}» kaydırılamadı: ${error.message}`);
        say(`«${r.title}» #${r.reading_order} → #${next} (kısmın sonrasına kaydırıldı).`);
        next++;
      }

      // 2) Eksik eserleri ekle (100'er satır)
      const used = new Set(s.slugs);
      const slugFor = (e: Entry) => {
        const base = slugify(e[1]).substring(0, 60).replace(/-+$/, '') || 'eser';
        let sl = base;
        for (let k = 2; used.has(sl); k++) sl = `${base}-${k}`;
        used.add(sl);
        return sl;
      };
      const nowIso = new Date().toISOString();
      const missing = eserler.filter((e) => !s.placed.has(e[0]));
      const rowFor = (e: Entry, slug: string) => ({
        slug, title: e[1], subtitle: null, content: '', content_format: 'html', excerpt: null, cover_image_url: null,
        category: 'teknoloji', tags: e[5] ? [CORE_TAG] : [], reading_minutes: 1, is_published: true, published_at: nowIso,
        post_type: 'kitap_tahlili', book_author: e[2], source_name: e[3], reading_order: e[0], reading_module: e[4],
      });
      let added = 0;
      setProgress({ label: 'Eserler ekleniyor', n: 0, total: missing.length });
      for (const part of chunks(missing, 100)) {
        const { error } = await supabase.from('posts').insert(part.map((e) => rowFor(e, slugFor(e))));
        if (error) {
          if (error.code !== '23505') throw new Error('Ekleme yarıda kaldı: ' + error.message);
          for (const e of part) {
            let ok = false;
            for (let attempt = 0; attempt < 6 && !ok; attempt++) {
              const sl = `${slugify(e[1]).substring(0, 54)}-${Math.random().toString(36).slice(2, 6)}`;
              const r = await supabase.from('posts').insert(rowFor(e, sl));
              if (!r.error) ok = true;
              else if (r.error.code !== '23505') throw new Error(`#${e[0]} «${e[1]}» eklenemedi: ${r.error.message}`);
            }
            if (!ok) throw new Error(`#${e[0]} «${e[1]}» için uygun adres bulunamadı`);
          }
        }
        added += part.length;
        setProgress({ label: 'Eserler ekleniyor', n: added, total: missing.length });
      }
      if (added) say(`${added} eser eklendi.`);
      else say('Eklenecek eser kalmamış; kısım zaten yerinde.');

      // 3) Denetle
      const after = await fetchAll<{ reading_order: number | null }>(() => supabase.from('posts')
        .select('reading_order').eq('post_type', 'kitap_tahlili').gte('reading_order', first).lte('reading_order', last).order('id', { ascending: true }));
      const orders = new Set(after.map((r) => r.reading_order));
      const gaps = eserler.filter((e) => !orders.has(e[0])).map((e) => e[0]);
      setProgress(null);
      if (!gaps.length) {
        say(`Tamam: ${ek.kisim} kısmında ${N} eser var (#${first}–${last}).`);
        setDone(true);
      } else {
        say(`Dikkat: eksik sıralar: ${gaps.slice(0, 20).join(', ')}${gaps.length > 20 ? '…' : ''}. Tekrar tara ve uygula.`);
      }
      refreshSite();
      setScan(null);
    } catch (e: any) {
      setProgress(null);
      say('HATA: ' + (e?.message || String(e)) + ' — Kaldığı yerden devam etmek için önce "Siteyi tara", sonra "Ekle".');
    } finally {
      setMode(null);
    }
  }

  const missingCount = scan ? N - scan.placed.size : 0;

  return (
    <div className="ld">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/admin">Admin</Link><span className="breadcrumb-sep">›</span><span>{ek.kisim} kısmını ekle</span>
      </nav>

      <section className="blog-hero" style={{ paddingBottom: 12 }}>
        <div className="hero-eyebrow"><span className="hero-dot"></span>Okuma planı · {ek.surum}</div>
        <h1 className="blog-hero-title">{ek.kisim} kısmını ekle</h1>
        <p className="blog-hero-sub">
          Okuma planının sonuna <strong>{N} eser</strong> eklenir (#{first}–{last}), {stats.duraks} durak, ★ {stats.core} çekirdek.
          Ev kütüphanesindeki eserlere dokunulmaz, hiçbir şey silinmez.
        </p>
      </section>

      <section className="ld-section">
        <p className="section-title">Nasıl uygulanır</p>
        <ol className="ld-steps">
          <li>&quot;Siteyi tara&quot;ya bas; kaç eserin ekleneceği görünür.</li>
          <li>&quot;Ekle&quot;ye bas. Bir dakika kadar sürer; sayfayı kapatma. Yarıda kalırsa tarayıp tekrar basmak güvenlidir.</li>
        </ol>
        <button className="btn" onClick={doScan} disabled={running}>{mode === 'tara' ? 'Taranıyor…' : 'Siteyi tara'}</button>
      </section>

      {scan && (
        <>
          <div className="ld-cards">
            <div className="ld-card"><span className="ld-num">{scan.rows.length}</span><span>eser şu an planda</span></div>
            <div className="ld-card"><span className="ld-num">{scan.placed.size}</span><span>bu kısımdan zaten yerinde</span></div>
            <div className="ld-card"><span className="ld-num">{missingCount}</span><span>eser eklenecek</span></div>
            <div className="ld-card"><span className="ld-num">{scan.conflicts.length}</span><span>eser sona kaydırılacak</span></div>
          </div>
          {scan.conflicts.length > 0 && (
            <ul className="ld-log">
              {scan.conflicts.map((r) => <li key={r.id}>#{r.reading_order} «{r.title}» bu kısmın sırasını kullanıyor; kısmın sonrasına kaydırılacak.</li>)}
            </ul>
          )}
        </>
      )}

      <section className="ld-apply">
        <button className="btn btn-primary" onClick={apply} disabled={running || !scan}>
          {mode === 'uygula' ? 'Ekleniyor…' : `Ekle (${N} eser)`}
        </button>
        {progress && (
          <div className="book-progress" aria-label="İlerleme" style={{ marginTop: 10 }}>
            <div className="book-progress-track">
              <div className="book-progress-fill" style={{ width: `${progress.total ? Math.round((progress.n / progress.total) * 100) : 0}%` }} />
            </div>
            <span className="book-progress-label">{progress.label} · {progress.n}/{progress.total}</span>
          </div>
        )}
        {log.length > 0 && <ul className="ld-log">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        {done && (
          <p className="form-hint" style={{ marginTop: 8 }}>
            Bitti. Plan bir dakika içinde sitede yenilenir: <Link href="/kitap-tahlilleri#duraklar">Okuma planı</Link>
          </p>
        )}
      </section>
    </div>
  );
}
