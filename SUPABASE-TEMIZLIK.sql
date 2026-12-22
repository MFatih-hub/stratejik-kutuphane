-- =========================================================================
-- Zihin Haritası — temizlik (Aralık 2026)
--
-- Site yalnızca düşünce yazılarına indi. Bu dosya eski sitenin bütün
-- verisini veritabanından siler; geriye yalnızca yazılar kalır.
--
-- ÖNCE: yazı odasında (/admin) "Yedek indir"e bas; eski veriler de o ZIP'te.
-- Supabase → SQL Editor → New query: bu dosyanın tamamını yapıştır, Run.
-- Tek bir işlem olarak çalışır: bir adım hata verirse hiçbir şey silinmez.
-- Bir kez çalıştırman yeter; yeniden çalıştırmak da zararsızdır.
--
-- SİLİNENLER
--   • Yazı olmayan her kayıt: okuma planındaki eserler, kitap tahlilleri
--     (Sokrates'in Savunması dahil) ve eski okuma bülteni kayıtları
--   • Fişler, okuma günleri, okuma kayıtları ve oturumları, aboneler,
--     sayfa görüntülenmeleri, sürüm geçmişi, ayarlar ve PDF kayıtları
--   • Bunlara bağlı işlevler, tetikleyiciler ve yazılar tablosundaki artık
--     kullanılmayan sütunlar
--   • okuma-pdf kovasının erişim kuralları
--
-- SONRA: Supabase → Storage → okuma-pdf kovasının menüsünden önce "Empty
-- bucket", sonra "Delete bucket". PDF dosyaları ancak oradan silinebilir.
-- =========================================================================

BEGIN;

-- 1) Eski tetikleyiciler ve işlevler (sütunlar ve tablolar kalkmadan önce)
DROP TRIGGER IF EXISTS trg_reading_status_on_content ON public.posts;
DROP TRIGGER IF EXISTS trg_save_post_revision ON public.posts;
DROP TRIGGER IF EXISTS trg_log_reading_progress ON public.posts;
DROP FUNCTION IF EXISTS public.set_reading_status_on_content();
DROP FUNCTION IF EXISTS public.save_post_revision();
DROP FUNCTION IF EXISTS public.log_reading_progress();
DROP FUNCTION IF EXISTS public.record_post_view(TEXT, UUID, TEXT, TEXT);

-- 2) Eski özelliklerin tabloları
DROP TABLE IF EXISTS public.okuma_pdf;
DROP TABLE IF EXISTS public.notes;
DROP TABLE IF EXISTS public.reading_days;
DROP TABLE IF EXISTS public.reading_log;
DROP TABLE IF EXISTS public.reading_sessions;
DROP TABLE IF EXISTS public.subscribers;
DROP TABLE IF EXISTS public.page_views;
DROP TABLE IF EXISTS public.post_revisions;
DROP TABLE IF EXISTS public.settings;

-- 3) Yazı olmayan her kayıt
DELETE FROM public.posts WHERE post_type IS DISTINCT FROM 'yazi';

-- 4) Yazılar tablosunda artık kullanılmayan sütunlar
ALTER TABLE public.posts
  DROP COLUMN IF EXISTS source_name,
  DROP COLUMN IF EXISTS source_url,
  DROP COLUMN IF EXISTS source_summary,
  DROP COLUMN IF EXISTS book_author,
  DROP COLUMN IF EXISTS reading_order,
  DROP COLUMN IF EXISTS reading_module,
  DROP COLUMN IF EXISTS reading_status,
  DROP COLUMN IF EXISTS started_at,
  DROP COLUMN IF EXISTS finished_at,
  DROP COLUMN IF EXISTS current_page,
  DROP COLUMN IF EXISTS series,
  DROP COLUMN IF EXISTS series_order,
  DROP COLUMN IF EXISTS durak_summary,
  DROP COLUMN IF EXISTS newsletter_sent_at,
  DROP COLUMN IF EXISTS written_at,
  DROP COLUMN IF EXISTS view_count,
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS cover_image_url;

-- Kategori artık yok; sütun eski şemayla uyum için kalır, yeni yazılarda değeri 'yazi'
ALTER TABLE public.posts ALTER COLUMN category SET DEFAULT 'yazi';
DROP INDEX IF EXISTS public.idx_posts_category;

-- 5) PDF kovasının erişim kuralları
DROP POLICY IF EXISTS "okuma_pdf_select" ON storage.objects;
DROP POLICY IF EXISTS "okuma_pdf_insert" ON storage.objects;
DROP POLICY IF EXISTS "okuma_pdf_update" ON storage.objects;
DROP POLICY IF EXISTS "okuma_pdf_delete" ON storage.objects;

COMMIT;

-- Kontrol: geriye kalan yazılar
SELECT 'temizlik tamam' AS durum,
       count(*) FILTER (WHERE is_published) AS yayindaki_yazi,
       count(*) FILTER (WHERE NOT is_published) AS taslak
FROM public.posts;
