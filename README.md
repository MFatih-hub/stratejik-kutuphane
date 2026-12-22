# Zihin Haritası

Muhammet Fatih Işık'ın düşünce yazıları. Next.js 14 + Supabase + Vercel.

Site Aralık 2026'da sadeleştirildi: yalnızca yazılar var. Okuma planı, kitap
tahlilleri, Dem, fişler, abonelik, arama, kategori ve dizi sayfaları kaldırıldı;
eski adresler ana sayfaya, eski yönetim ekranları yazı odasına yönlenir.

## Görünüm

Japon sadeliği ile 16.–17. yüzyıl Osmanlı süsünün buluşması:

- **Kâğıt ve mürekkep:** aharlı kâğıt rengi bir zemin, is mürekkebi bir metin; tek yazı tipi
  (EB Garamond), satır uzunluğu kitap sayfası ölçüsünde. Koyu tema cihaz koyu moddaysa kendiliğinden açılır.
- **Çini:** kenarlarda neredeyse görünmeyen bir İznik deseni — sivri kemerli bir kafes,
  kesişimlerinde gül, gözlerinde lale (`public/desen/`). Dar ekranda yalnızca sayfanın başında bir şerit.
- **Süsler** (`components/ornaments.tsx`): lale arması (çember içinde lale ve iki saz yaprağı;
  Japon "kamon"u gibi tek renk), yazı başlığının üstünde ince bir tezhip, ara başlıklarda ve
  ayırıcılarda altın "durak" gülü, yazının sonunda eski kitapların ters üçgen hâtimesi gibi üç gül.
- **Renkler** İznik paletinden: lacivert (kobalt), firuze, mercan ve tezhip altını.

Yazı tipi, Latin ve Türkçe harflerle sınırlanmış iki küçük dosya (`public/fonts/`, OFL lisanslı).
Türkçe küçük büyük harflerde "i"nin noktalı kalması için yazı tipine küçük bir düzeltme eklendi.

## Yazmak

1. `/giris` → e-posta ve şifre
2. `/admin` (yazı odası) → **Yeni yazı**
3. Başlık, alt başlık ve metin. Araç çubuğu: ara başlık, kalın, italik, liste, alıntı,
   ayırıcı (yazıda bir gül olur), dipnot, bağlantı, görsel. **Sessiz mod** her şeyi çeker,
   yalnızca kâğıt ve metin kalır (Esc ile çıkılır).
4. Dipnot: metne `((dipnot metni))` yaz; yazıda numaralanır ve sonda "Dipnotlar"da toplanır.
5. Yazarken birkaç saniyede bir kendiliğinden taslak olarak kaydedilir.
6. **Ayrıntılar:** özet (ana sayfada alt başlık yoksa görünür), adres, kaynakça (her satır bir
   kaynak), yayından kaldırma ve silme.
7. **Yayımla** → ana sayfa, yazının sayfası, RSS ve site haritası hemen yenilenir.

Yazı odasının altında **Yedek indir** (bütün yazılar Markdown olarak, tek ZIP) ve
**Sayfaları yenile** var. Haftalık otomatik yedek isteğe bağlıdır (aşağıda).

## Kurulum

### Var olan site: eski verilerin temizliği (bir kez)

1. Yazı odasında **Yedek indir** (eski veriler de ZIP'te, `eski/` klasöründe).
2. Supabase → SQL Editor → `SUPABASE-TEMIZLIK.sql`'in tamamı → Run. Tek işlem olarak çalışır;
   bir adım hata verirse hiçbir şey silinmez.
3. Supabase → Storage → `okuma-pdf` kovası → Empty bucket → Delete bucket.

Temizlik yapılana kadar yazı odasında bu adımları gösteren bir not durur.

### Sıfırdan

1. Supabase'de yeni proje → SQL Editor → `SUPABASE-SETUP.sql` → Run.
2. Authentication → Users → kendi kullanıcını ekle; Providers'ta yeni kayıtları kapat.
   E-posta adresinin SHA-256 özetini `SUPABASE-SETUP.sql`'deki `is_admin()` işlevine ve
   `lib/admin-identity.ts`'e yaz.
3. Vercel'de projeyi bu depoya bağla; ortam değişkenleri `.env.example`'daki adlarla.

### Ortam değişkenleri

| Ad | Ne için |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase bağlantısı |
| `NEXT_PUBLIC_BUCKET_NAME` | Yazılardaki görsellerin herkese açık kovası (`documentspdfs`) |
| `NEXT_PUBLIC_SITE_URL` | Canlı adres (RSS, site haritası, paylaşım etiketleri) |
| `NEXT_PUBLIC_GA_ID` | Google Analytics ölçüm kimliği (isteğe bağlı) |
| `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `MAIL_FROM`, `BACKUP_EMAIL`, `CRON_SECRET` | Haftalık yedeğin e-postayla gelmesi (isteğe bağlı; Pazartesi 03.00, `vercel.json`) |

## Maliyet ve önbellek

Herkese açık sayfalar statik üretilir ve CDN'den sunulur: ziyaretçi başına sunucu
fonksiyonu çalışmaz, veritabanına gidilmez. Bir yazı kaydedilince sayfalar yenilenir;
ayrıca günde bir kendiliğinden. Görsel dönüştürme kapalıdır. Yazı tipi ve desen
dosyaları adlarında sürüm taşır ve bir yıl önbellekte kalır.

## Yerel geliştirme

```bash
npm install
cp .env.example .env.local   # Supabase bilgilerini gir
npm run dev                  # http://localhost:3000
```

## Dosyalar

```
app/
  (site)/            herkese açık sayfalar: ana sayfa (fihrist) ve yazı sayfası
  admin/             yazı odası: liste, editör, önizleme, çıkış
  giris/             giriş
  api/admin/         yedek indirme, sayfaları yenileme
  api/cron/yedek/    haftalık yedek (isteğe bağlı)
  feed.xml/ sitemap.ts robots.ts manifest.ts
components/          süsler, yazı gövdesi, editör, yöneticiye özel bağlantılar
lib/                 veri, içerik işleme, yedek, yardımcılar
public/fonts/        EB Garamond (alt küme)    public/desen/  çini deseni
SUPABASE-SETUP.sql   sıfırdan kurulum          SUPABASE-TEMIZLIK.sql  eski verilerin temizliği
```
