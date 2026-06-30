# AirMap TR — Hava Kalitesi Bülteni

> **Canlı demo:** _(GitHub Pages yayınından sonra buraya eklenecek — bkz. [Yayınlama](#yayınlama-github-pages))_

Konumuna göre **hava kalitesi (AQI)** ve **hava durumunu** gösteren, mobil-öncelikli bir web uygulaması (PWA). Leaflet haritası üzerinde herhangi bir noktaya dokunarak o noktanın verisini anında görebilirsin.

![AirMap TR ekran görüntüsü](docs/screenshot.png)
<!-- Ekran görüntüsünü docs/screenshot.png olarak ekleyebilirsin -->

## Neden farklı?

IQAir ve Çevre Bakanlığı'nın "Ulusal Hava Kalitesi İzleme Ağı" uygulamaları **native mobil** (App Store / Google Play) ve **indirme** gerektiriyor. AirMap TR ise:

- **Tarayıcıda doğrudan açılır** — kurulum yok, mağaza yok.
- **Açık kaynak** ve framework'süz (düz HTML/CSS/JS).
- İstersen telefonun ana ekranına **PWA olarak** eklenir, çevrimdışıyken bile arayüz açılır.

## Özellikler

- 📍 Otomatik konum tespiti (izin yoksa Adana'ya düşer)
- 🗺️ Haritada **tıklanan noktanın** verisi (harita üstü özet + yan panel)
- 🎨 AQI 1–5 renk skalası, "renk kartelası" tarzı swatch + ölçüm cetveli
- 🌫️ Kirleticiler: PM2.5, PM10, NO₂, O₃ (kısa açıklamalarıyla)
- 🌤️ Hava durumu: sıcaklık, hissedilen, nem, rüzgar + OpenWeatherMap ikonu
- 🌍 **TR / EN dil desteği** (tercih hatırlanır)
- 📱 Mobil-öncelikli, PWA (manifest + service worker)

## Kullanılan teknolojiler

| Katman | Araç |
|--------|------|
| Harita | [Leaflet](https://leafletjs.com/) + [CARTO](https://carto.com/) (Positron) karoları |
| Veri | [OpenWeatherMap](https://openweathermap.org/api) — Air Pollution & Current Weather API |
| Animasyon | [Motion One](https://motion.dev/) (Framer Motion'ın vanilla halefi) |
| Tipografi | Bricolage Grotesque · Hanken Grotesk · IBM Plex Mono (Google Fonts) |

Tüm kütüphaneler **CDN** üzerinden gelir — `npm install` veya build adımı **yoktur**.

## Kurulum

### 1. API anahtarı al (ücretsiz)

1. [openweathermap.org/api](https://openweathermap.org/api) adresinden ücretsiz hesap oluştur.
2. Hesabındaki **"My API keys"** sekmesinden anahtarını kopyala.
3. > ⏳ Yeni anahtarlar aktifleşmesi **birkaç dakika–2 saat** sürebilir; bu sürede `401` hatası normaldir.

### 2. Anahtarı projeye ekle

Anahtar, **`.gitignore`'lu `config.js`** dosyasından okunur (repoya gönderilmez). Şablonu kopyala ve anahtarını yaz:

```bash
cp config.example.js config.js
```

`config.js` içindeki değeri düzenle:

```js
window.OWM_CONFIG = { key: "BURAYA_KENDI_API_KEYINIZI_YAZIN" };
```

### 3. Yerel olarak çalıştır

`file://` ile geolocation ve service worker çalışmaz; basit bir yerel sunucu kullan:

```bash
# Python 3
python -m http.server 8000
# veya Node
npx serve
```

Sonra tarayıcıda `http://localhost:8000` adresini aç.

## Yayınlama (GitHub Pages)

```bash
git init
git add .
git commit -m "AirMap TR"
git branch -M main
git remote add origin https://github.com/<kullanıcı-adı>/<repo>.git
git push -u origin main
```

Ardından GitHub'da **Settings → Pages → Source: `main` / root** seçip kaydet. Birkaç dakika içinde
`https://<kullanıcı-adı>.github.io/<repo>/` adresinde yayında olur. Yayın linkini bu README'nin
en üstüne eklemeyi unutma.

## 🔐 Güvenlik notu

API anahtarı **`config.js`** içinde tutulur ve bu dosya `.gitignore` ile **repodan dışlanır** —
yani anahtar git geçmişine hiç girmez. Yine de istemci taraflı bir uygulamada anahtar çalışırken
tarayıcıya iner; tamamen gizlemek mümkün değildir. Üretim için önerilenler:

- OpenWeatherMap panelinden anahtarı **HTTP referrer / kota** ile kısıtla.
- Veya çağrıları kendi **proxy** sunucun üzerinden yaparak anahtarı sunucuda tut.
- Anahtar yanlışlıkla paylaşıldıysa **yenile (rotate)**.

## Lisans

Açık kaynak. Dilediğin gibi kullan ve geliştir.
