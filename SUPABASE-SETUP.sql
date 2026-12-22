-- =========================================================================
-- Zihin Haritası — veritabanı kurulumu (YENİ bir Supabase projesi için)
--
-- Mevcut siteye bunu çalıştırma: eski siteden geçiş için
-- SUPABASE-TEMIZLIK.sql yeterli. Bu dosya sitenin sıfırdan kurulumu içindir.
-- Supabase → SQL Editor → New query: tamamını yapıştır, Run.
-- =========================================================================

-- Yazılar
CREATE TABLE IF NOT EXISTS public.posts (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  content TEXT NOT NULL DEFAULT '',
  content_format TEXT NOT NULL DEFAULT 'html',
  excerpt TEXT,
  bibliography TEXT,
  reading_minutes INTEGER DEFAULT 1,
  post_type TEXT NOT NULL DEFAULT 'yazi',
  category TEXT NOT NULL DEFAULT 'yazi',
  is_published BOOLEAN DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_posts_published ON public.posts(post_type, is_published, published_at DESC);

-- Yönetici: girişteki e-posta adresinin SHA-256 özeti (adres açıkça yazılmaz).
-- Kendi adresinin özetini koy: SELECT encode(sha256(lower('adres@ornek.com')::bytea), 'hex');
-- Aynı özet lib/admin-identity.ts dosyasında da olmalı.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(
    pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.lower(auth.jwt() ->> 'email'), 'UTF8')),
      'hex'
    ) = '697475100bc035613b0d398a7192dd51f52928efa9f5419b2f6d2defaab68db6',
    FALSE
  );
$$;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Erişim: herkes yayındaki yazıları okur; yazmak yalnızca yöneticinin
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_published" ON public.posts;
DROP POLICY IF EXISTS "admin_all" ON public.posts;
CREATE POLICY "public_read_published" ON public.posts FOR SELECT USING (is_published = TRUE);
CREATE POLICY "admin_all" ON public.posts FOR ALL TO authenticated
  USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

-- updated_at kendiliğinden güncellensin
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS set_posts_updated_at ON public.posts;
CREATE TRIGGER set_posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Yazılardaki görseller için herkese açık kova (adı NEXT_PUBLIC_BUCKET_NAME ile aynı)
INSERT INTO storage.buckets (id, name, public)
VALUES ('documentspdfs', 'documentspdfs', TRUE)
ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "gorsel_yukle" ON storage.objects;
DROP POLICY IF EXISTS "gorsel_degistir" ON storage.objects;
DROP POLICY IF EXISTS "gorsel_sil" ON storage.objects;
CREATE POLICY "gorsel_yukle" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documentspdfs' AND (SELECT public.is_admin()));
CREATE POLICY "gorsel_degistir" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'documentspdfs' AND (SELECT public.is_admin()))
  WITH CHECK (bucket_id = 'documentspdfs' AND (SELECT public.is_admin()));
CREATE POLICY "gorsel_sil" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'documentspdfs' AND (SELECT public.is_admin()));

SELECT 'Zihin Haritası veritabanı hazır' AS durum;
