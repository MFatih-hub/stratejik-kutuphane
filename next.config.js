/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Görsel dönüştürme kapalı: görseller doğrudan Supabase'den gelir. Vercel'in
  // /_next/image servisi hiç kullanılmaz (dışarıdan kötüye kullanılamaz, ücret yazmaz).
  images: { unoptimized: true },
  async headers() {
    // Yazı tipi ve desen dosyalarının adında sürüm var (…-v2.woff2); değişince adı da değişir.
    const immutable = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];
    return [
      { source: '/fonts/:file*', headers: immutable },
      { source: '/desen/:file*', headers: immutable },
    ];
  },
  async redirects() {
    // Aralık 2026: site yalnızca düşünce yazılarına indi. Kaldırılan bölümlerin
    // adresleri ana sayfaya, eski yönetim ekranları yazı odasına gider.
    const gone = ['/yazilar', '/kitap-tahlilleri', '/durak', '/kategori', '/dizi', '/abone', '/okuma-bulteni', '/kavram', '/izleme-listesi', '/eser', '/yazdir'];
    const oldAdmin = 'dem|notlar|harita|ozet|hafta|analiz|aboneler|plan-kur|plan-ekle|kitap-tahlilleri|okuma-bulteni|bugun|liste-duzenle|yazdir';
    return [
      ...gone.flatMap((p) => [
        { source: p, destination: '/', permanent: p === '/yazilar' },
        { source: `${p}/:path*`, destination: '/', permanent: false },
      ]),
      { source: '/ara.json', destination: '/', permanent: false },
      { source: `/admin/:eski(${oldAdmin})`, destination: '/admin', permanent: false },
      { source: `/admin/:eski(${oldAdmin})/:path*`, destination: '/admin', permanent: false },
    ];
  },
};

module.exports = nextConfig;
