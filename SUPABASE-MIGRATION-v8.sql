-- =========================================================================
-- Zihin Haritası — v8: okuma planındaki eserlere PDF
--
-- Supabase → SQL Editor → New query: bu dosyanın tamamını yapıştır, Run.
-- Birden fazla kez çalıştırmak güvenlidir. v7'nin (is_admin) çalışmış
-- olması gerekir.
--
-- Ne yapar:
--   1) "okuma-pdf" adında GİZLİ bir depolama kovası (bucket) açar. Yalnızca
--      PDF kabul eder; dosyalar herkese açık adresle sunulmaz, yönetici
--      açtığında kısa süreli imzalı bağlantı üretilir.
--   2) Kovaya yalnızca yönetici yükleyip okuyabilir, silebilir.
--   3) Hangi esere hangi PDF'in yüklendiğini tutan "okuma_pdf" tablosu
--      (yalnızca yöneticiye açık; eserlerin herkese açık verisine dokunmaz).
--
-- Kaldığın sayfa notu için yeni bir şey gerekmez: v5'teki posts.current_page
-- kullanılır (Dem ekranıyla aynı alan).
-- =========================================================================

-- 1) Gizli kova --------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES ('okuma-pdf', 'okuma-pdf', FALSE, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = FALSE,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2) Kova kuralları: yalnızca yönetici -----------------------------------------
DROP POLICY IF EXISTS "okuma_pdf_select" ON storage.objects;
DROP POLICY IF EXISTS "okuma_pdf_insert" ON storage.objects;
DROP POLICY IF EXISTS "okuma_pdf_update" ON storage.objects;
DROP POLICY IF EXISTS "okuma_pdf_delete" ON storage.objects;

CREATE POLICY "okuma_pdf_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'okuma-pdf' AND (SELECT public.is_admin()));
CREATE POLICY "okuma_pdf_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'okuma-pdf' AND (SELECT public.is_admin()));
CREATE POLICY "okuma_pdf_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'okuma-pdf' AND (SELECT public.is_admin()))
  WITH CHECK (bucket_id = 'okuma-pdf' AND (SELECT public.is_admin()));
CREATE POLICY "okuma_pdf_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'okuma-pdf' AND (SELECT public.is_admin()));

-- 3) Eser ↔ PDF -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.okuma_pdf (
  post_id INTEGER PRIMARY KEY REFERENCES public.posts(id) ON DELETE CASCADE,
  path TEXT NOT NULL,            -- kovadaki yol: <post_id>/<zaman>.pdf
  name TEXT,                     -- yüklenen dosyanın adı
  size BIGINT,                   -- bayt
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.okuma_pdf ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "okuma_pdf_admin" ON public.okuma_pdf;
CREATE POLICY "okuma_pdf_admin" ON public.okuma_pdf FOR ALL TO authenticated
  USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

-- Kontrol
SELECT 'okuma-pdf kovası ve okuma_pdf tablosu hazır' AS durum,
       (SELECT public FROM storage.buckets WHERE id = 'okuma-pdf') AS kova_herkese_acik_mi;
