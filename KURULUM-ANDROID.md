# WortKompass — Android Telefona Ücretsiz Kurulum Rehberi

Bu uygulama **tamamen ücretsiz** ve **tek kişilik kullanım** için tasarlandı. Sunucu maliyeti veya Play Store ücreti yoktur.

---

## 1. Adım: Ücretsiz Gemini API Anahtarı Al (1 dakika)

1. Bilgisayarından veya telefonundan **[aistudio.google.com/apikey](https://aistudio.google.com/apikey)** adresine gir ve Google hesabınla oturum aç.
2. **"Create API key"** (API anahtarı oluştur) butonuna tıkla.
3. Kredi kartı gerekmez — Google AI Studio'nun ücretsiz kotası kişisel Almanca çalışması için fazlasıyla yeterlidir.
4. Oluşan `AIza...` ile başlayan anahtarı kopyala (uygulamanın **Ayarlar** sekmesine yapıştıracaksın).

---

## 2. Adım: Uygulamayı Ücretsiz Yayına Al (30 saniye)

Android Chrome'un uygulamayı **"gerçek uygulama" (WebAPK)** olarak kurabilmesi için bir `https://` adresinden açılması gerekir. En kolay ve tamamen ücretsiz iki yol:

### Seçenek A — Netlify Drop (En Hızlı: Sürükle-Bırak)
1. Bilgisayarında **[app.netlify.com/drop](https://app.netlify.com/drop)** sayfasını aç (ücretsiz hesap oluşturman gerekebilir).
2. Bu `wortkompass` klasörünü sayfaya sürükleyip bırak.
3. Saniyeler içinde sana özel bir `https://....netlify.app` adresi verecek.

### Seçenek B — GitHub Pages (Ücretsiz, Kalıcı)
1. Ücretsiz bir GitHub reposu açıp bu klasördeki dosyaları yükle.
2. Repo ayarlarından **Settings → Pages → Branch: main** seç.
3. `https://<kullaniciadin>.github.io/<repo-adi>/` adresinden ömür boyu ücretsiz çalışır.

---

## 3. Adım: Android Telefonuna Uygulama Olarak Kur

1. Yukarıdaki `https://...` adresini Android telefonunda **Google Chrome** ile aç.
2. Ekranın sağ üstünde beliren **"Yükle"** butonuna (veya Chrome sağ üst **⋮ → Uygulamayı yükle / Ana ekrana ekle**) dokun.
3. Onayla — birkaç saniye içinde **WortKompass** ikonu telefonunun uygulama menüsüne eklenir!
4. Uygulamayı aç, alttaki **Ayarlar** sekmesine git, kopyaladığın `AIza...` Gemini API anahtarını yapıştır ve **Kaydet ve Test Et** butonuna bas.

---

## İpuçları

- **Türkçe yazarak da arayabilirsin:** Örneğin `"karar"` yazdığında Gemini otomatik olarak `die Entscheidung` kelimesini ve `eine Entscheidung treffen` kalıbını getirir.
- **Çekimli hal yazabilirsin:** `"getroffen"` veya `"traf"` yazdığında temel fiil olan `treffen` analizini açar.
- **Offline çalışma:** Daha önce aradığın ve defterine kaydettiğin tüm kelimeler telefonunda saklanır; internetin olmasa bile anında açılır ve **Kartlar** sekmesinde alıştırma yapabilirsin.
- **Kalıplara dokun:** Örneğin `eine Entscheidung treffen` kartındaki `→ treffen` butonuna dokunduğunda doğrudan `treffen` fiilinin Perfekt/Präteritum çekimlerine geçebilirsin!
