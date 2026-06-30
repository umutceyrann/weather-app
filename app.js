/* AirMap TR — uygulama mantığı
   ADIM 1: Harita · ADIM 2: Konum · ADIM 3: OpenWeatherMap API
   ADIM 4-5: AQI bülteni + hava durumu
*/

"use strict";

/* =========================================================
   Yapılandırma
   ========================================================= */

// OpenWeatherMap API anahtarı.
// Anahtar, .gitignore'lu config.js dosyasından okunur (repoya girmez).
// Kurulum: config.example.js → config.js olarak kopyalayıp kendi anahtarınızı yazın
// (ücretsiz: https://openweathermap.org/api · güvenlik notu README'de).
const OWM_API_KEY =
  (window.OWM_CONFIG && window.OWM_CONFIG.key) || "BURAYA_KENDI_API_KEYINIZI_YAZIN";

const TURKEY_CENTER = [39.0, 35.0];
const TURKEY_ZOOM = 6;
const ADANA = [37.0, 35.32];
const LOCATION_ZOOM = 11;

// AQI 1-5 → renk + swatch metin rengi (aydınlık tema kontrastı, ADIM 4)
const AQI_COLOR = {
  1: { color: "#00a35a", ink: "#ffffff" },
  2: { color: "#e8c000", ink: "#17181c" },
  3: { color: "#ff7e00", ink: "#17181c" },
  4: { color: "#e8001d", ink: "#ffffff" },
  5: { color: "#8f3f97", ink: "#ffffff" },
};

/* =========================================================
   ADIM 6 — Dil desteği (TR/EN)
   ========================================================= */
const I18N = {
  tr: {
    htmlLang: "tr",
    tagline: "Soluduğun havanın kalitesi — tarayıcıda, kurulumsuz.",
    aqiEyebrow: "Hava Kalitesi İndeksi",
    waiting: "Veri bekleniyor",
    pollutants: "Kirleticiler",
    weather: "Hava Durumu",
    scaleLow: "İyi",
    scaleHigh: "Çok sağlıksız",
    figcaption: "Konumunuz — haritaya dokunarak başka bir nokta seçin.",
    colophon: "Veri: OpenWeatherMap · Harita: CARTO & OpenStreetMap · Açık kaynak PWA",
    locating: "Konum alınıyor…",
    loading: "Veriler yükleniyor…",
    live: "Canlı veri · son güncelleme şimdi.",
    place: "Konum",
    geo: {
      unsupported: "Konum desteklenmiyor — Adana gösteriliyor.",
      denied: "Konum izni yok — Adana gösteriliyor.",
      unavailable: "Konum alınamadı — Adana gösteriliyor.",
      timeout: "Konum zaman aşımı — Adana gösteriliyor.",
      error: "Konum hatası — Adana gösteriliyor.",
    },
    err: {
      apimissing: "API anahtarı ayarlanmamış (bkz. README).",
      e401: "API anahtarı geçersiz (401).",
      e429: "İstek limiti aşıldı (429).",
      server: "Sunucu hatası: ",
      fetch: "Veri alınamadı.",
    },
    hint: { pm25: "ince partikül madde", pm10: "kaba partikül madde", no2: "azot dioksit", o3: "ozon" },
    stat: { feels: "Hissedilen", humidity: "Nem", wind: "Rüzgar" },
    aqi: {
      1: { label: "İyi", desc: "Hava temiz, dışarısı için ideal." },
      2: { label: "Orta", desc: "Kabul edilebilir seviyede." },
      3: { label: "Hassas gruplar dikkat", desc: "Duyarlı kişiler temkinli olmalı." },
      4: { label: "Sağlıksız", desc: "Uzun süre dışarıda kalmaktan kaçının." },
      5: { label: "Çok sağlıksız", desc: "Ciddi sağlık riski, dışarı çıkmayın." },
    },
  },
  en: {
    htmlLang: "en",
    tagline: "The quality of the air you breathe — in your browser, no install.",
    aqiEyebrow: "Air Quality Index",
    waiting: "Waiting for data",
    pollutants: "Pollutants",
    weather: "Weather",
    scaleLow: "Good",
    scaleHigh: "Very poor",
    figcaption: "Your location — tap the map to pick another point.",
    colophon: "Data: OpenWeatherMap · Map: CARTO & OpenStreetMap · Open-source PWA",
    locating: "Getting your location…",
    loading: "Loading data…",
    live: "Live data · updated just now.",
    place: "Location",
    geo: {
      unsupported: "Location not supported — showing Adana.",
      denied: "Location denied — showing Adana.",
      unavailable: "Location unavailable — showing Adana.",
      timeout: "Location timed out — showing Adana.",
      error: "Location error — showing Adana.",
    },
    err: {
      apimissing: "API key not set (see README).",
      e401: "Invalid API key (401).",
      e429: "Rate limit exceeded (429).",
      server: "Server error: ",
      fetch: "Could not load data.",
    },
    hint: { pm25: "fine particulate matter", pm10: "coarse particulate matter", no2: "nitrogen dioxide", o3: "ozone" },
    stat: { feels: "Feels like", humidity: "Humidity", wind: "Wind" },
    aqi: {
      1: { label: "Good", desc: "Clean air, great for going outside." },
      2: { label: "Fair", desc: "Acceptable air quality." },
      3: { label: "Moderate", desc: "Sensitive groups should take care." },
      4: { label: "Poor", desc: "Avoid prolonged time outdoors." },
      5: { label: "Very poor", desc: "Serious health risk, stay indoors." },
    },
  },
};

let lang = localStorage.getItem("airmap-lang") || "tr";
function t() { return I18N[lang]; }

/* =========================================================
   Durum / referanslar
   ========================================================= */

let map;
let currentMarker = null;
let lastLat = null;
let lastLon = null;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const M = window.Motion; // Motion One (CDN) — yoksa animasyonlar atlanır

const root = document.documentElement;
const stripeEl = document.getElementById("stripe");
const locNameEl = document.getElementById("loc-name");
const locDotEl = document.querySelector(".loc-dot");
const statusBar = document.getElementById("status-bar");
const statusText = document.getElementById("status-text");
const swatchEl = document.getElementById("swatch");
const aqiValueEl = document.getElementById("aqi-value");
const aqiLabelEl = document.getElementById("aqi-label");
const aqiDescEl = document.getElementById("aqi-desc");
const rulerFillEl = document.getElementById("ruler-fill");
const pollutantsEl = document.getElementById("aqi-pollutants");
const weatherIconEl = document.getElementById("weather-icon");
const weatherTempEl = document.getElementById("weather-temp");
const weatherDescEl = document.getElementById("weather-desc");
const weatherStatsEl = document.getElementById("weather-stats");
const langToggle = document.getElementById("lang-toggle");

/* =========================================================
   Yardımcılar
   ========================================================= */

function showStatus(message, isError = false) {
  statusText.textContent = message;
  statusBar.classList.toggle("error", isError);
}

// Statik metinleri (data-i18n) aktif dile göre güncelle
function applyStaticI18n() {
  document.documentElement.lang = t().htmlLang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (t()[key] != null) el.textContent = t()[key];
  });
  langToggle.textContent = lang === "tr" ? "EN" : "TR";
  langToggle.setAttribute("aria-label", lang === "tr" ? "Switch to English" : "Türkçe'ye geç");
}

function setLanguage(next) {
  lang = next;
  localStorage.setItem("airmap-lang", lang);
  applyStaticI18n();
  // Veriyi yeni dilde (hava açıklaması + etiketler) yeniden çek
  if (lastLat != null && lastLon != null) loadData(lastLat, lastLon);
}

function countUp(el, to, suffix = "") {
  if (reduceMotion) {
    el.textContent = to + suffix;
    return;
  }
  const dur = 650;
  const start = performance.now();
  function tick(now) {
    const p = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(to * eased) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function staggerRows(container) {
  if (reduceMotion || !M) return;
  M.animate(
    container.querySelectorAll(".row"),
    { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0)"] },
    { duration: 0.4, delay: M.stagger(0.05), easing: [0.22, 1, 0.36, 1] }
  );
}

function tableRows(items) {
  return items
    .map(
      ([name, val, unit]) => `
      <div class="row">
        <span class="row-name">${name}</span>
        <span class="row-val">${val}</span>
        <span class="row-unit">${unit}</span>
      </div>`
    )
    .join("");
}

/* =========================================================
   ADIM 1 — Harita (aydınlık Positron karoları, "şekil")
   ========================================================= */

function initMap() {
  map = L.map("map", { zoomControl: false }).setView(TURKEY_CENTER, TURKEY_ZOOM);
  L.control.zoom({ position: "bottomright" }).addTo(map);

  L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    maxZoom: 19,
    subdomains: "abcd",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(map);

  map.on("click", (e) => setLocation(e.latlng.lat, e.latlng.lng, { focus: false }));
}

/* =========================================================
   ADIM 2 — Konum tespiti
   ========================================================= */

function detectLocation() {
  if (!("geolocation" in navigator)) {
    showStatus(t().geo.unsupported, true);
    setLocation(ADANA[0], ADANA[1]);
    return;
  }
  showStatus(t().locating);
  navigator.geolocation.getCurrentPosition(
    (pos) => setLocation(pos.coords.latitude, pos.coords.longitude),
    (err) => {
      const msgs = {
        [err.PERMISSION_DENIED]: t().geo.denied,
        [err.POSITION_UNAVAILABLE]: t().geo.unavailable,
        [err.TIMEOUT]: t().geo.timeout,
      };
      showStatus(msgs[err.code] || t().geo.error, true);
      setLocation(ADANA[0], ADANA[1]);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

function setLocation(lat, lon, { focus = true } = {}) {
  if (focus) map.setView([lat, lon], LOCATION_ZOOM);

  const icon = L.divIcon({
    className: "",
    html: '<div class="aqi-marker"></div>',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
  if (currentMarker) currentMarker.setLatLng([lat, lon]);
  else currentMarker = L.marker([lat, lon], { icon }).addTo(map);

  loadData(lat, lon);
}

/* =========================================================
   ADIM 3 — OpenWeatherMap API
   ========================================================= */

function isApiKeyMissing() {
  return !OWM_API_KEY || OWM_API_KEY === "BURAYA_KENDI_API_KEYINIZI_YAZIN";
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 401) throw new Error(t().err.e401);
    if (res.status === 429) throw new Error(t().err.e429);
    throw new Error(t().err.server + res.status);
  }
  return res.json();
}

async function loadData(lat, lon) {
  lastLat = lat;
  lastLon = lon;
  if (isApiKeyMissing()) {
    showStatus(t().err.apimissing, true);
    return;
  }
  const base = "https://api.openweathermap.org/data/2.5";
  const airUrl = `${base}/air_pollution?lat=${lat}&lon=${lon}&appid=${OWM_API_KEY}`;
  const weatherUrl = `${base}/weather?lat=${lat}&lon=${lon}&appid=${OWM_API_KEY}&units=metric&lang=${lang}`;

  try {
    showStatus(t().loading);
    const [air, weather] = await Promise.all([fetchJson(airUrl), fetchJson(weatherUrl)]);
    renderWeather(weather);
    renderAir(air);
    const place = weather && weather.name ? weather.name : t().place;
    locNameEl.textContent = place;
    locDotEl.classList.add("live");
    showStatus(t().live);
    openMarkerPopup(air, weather, place);
  } catch (err) {
    locDotEl.classList.remove("live");
    showStatus(err.message || t().err.fetch, true);
  }
}

/* Tıklanan/odaklanan noktada harita üstü özet popup'ı */
function openMarkerPopup(air, weather, place) {
  if (!currentMarker) return;
  const aqi = air && air.list && air.list[0] && air.list[0].main.aqi;
  const col = AQI_COLOR[aqi];
  const w = (weather && weather.weather && weather.weather[0]) || {};
  const temp = weather && weather.main ? Math.round(weather.main.temp) : "—";
  const iconImg = w.icon
    ? `<img src="https://openweathermap.org/img/wn/${w.icon}.png" width="30" height="30" alt="" />`
    : "";

  const badge = col
    ? `<span class="aqp-badge" style="background:${col.color};color:${col.ink}">${aqi}</span>`
    : "";
  const label = t().aqi[aqi] ? t().aqi[aqi].label : "—";

  const html = `
    <div class="aqp">
      ${badge}
      <div class="aqp-text">
        <strong>${place} · ${label}</strong>
        <span>${iconImg}${temp}° · ${w.description || ""}</span>
      </div>
    </div>`;

  currentMarker
    .bindPopup(html, { className: "aqp-popup", closeButton: true, offset: [0, -4], minWidth: 180 })
    .openPopup();
}

/* =========================================================
   ADIM 4 — AQI bülteni (swatch + cetvel + tablo)
   ========================================================= */

function renderAir(data) {
  const item = data && data.list && data.list[0];
  if (!item) return;

  const aqi = item.main.aqi;
  const col = AQI_COLOR[aqi];
  const info = t().aqi[aqi];
  if (col && info) {
    aqiLabelEl.textContent = info.label;
    aqiDescEl.textContent = info.desc;

    // Tek renk = anlık AQI (şerit, cetvel, swatch, marker)
    root.style.setProperty("--stripe", col.color);
    stripeEl.classList.remove("is-waiting");

    swatchEl.classList.remove("is-waiting");
    swatchEl.style.setProperty("--swatch-bg", col.color);
    swatchEl.style.setProperty("--swatch-ink", col.ink);

    rulerFillEl.style.width = (aqi / 5) * 100 + "%";

    if (currentMarker) {
      const el = currentMarker.getElement();
      const dot = el && el.querySelector(".aqi-marker");
      if (dot) dot.style.setProperty("--mk", col.color);
    }
  }

  countUp(aqiValueEl, aqi);

  const c = item.components;
  const h = t().hint;
  const hint = (txt) => ` <span class="row-hint">(${txt})</span>`;
  pollutantsEl.innerHTML = tableRows([
    ["PM2.5" + hint(h.pm25), Math.round(c.pm2_5), "µg/m³"],
    ["PM10" + hint(h.pm10), Math.round(c.pm10), "µg/m³"],
    ["NO₂" + hint(h.no2), Math.round(c.no2), "µg/m³"],
    ["O₃" + hint(h.o3), Math.round(c.o3), "µg/m³"],
  ]);
  staggerRows(pollutantsEl);
}

/* =========================================================
   ADIM 5 — Hava durumu
   ========================================================= */

function renderWeather(data) {
  if (!data || !data.main) return;
  const feels = Math.round(data.main.feels_like);
  const humidity = data.main.humidity;
  const wind = data.wind ? data.wind.speed : "—";
  const w = (data.weather && data.weather[0]) || {};

  weatherDescEl.textContent = w.description || "";
  countUp(weatherTempEl, Math.round(data.main.temp), "°");

  if (w.icon) {
    weatherIconEl.src = `https://openweathermap.org/img/wn/${w.icon}@2x.png`;
    weatherIconEl.alt = w.description || "Hava durumu";
    weatherIconEl.hidden = false;
  } else {
    weatherIconEl.hidden = true;
  }

  const st = t().stat;
  weatherStatsEl.innerHTML = tableRows([
    [st.feels, feels + "°", ""],
    [st.humidity, "%" + humidity, ""],
    [st.wind, wind, "m/s"],
  ]);
  staggerRows(weatherStatsEl);
}

/* =========================================================
   Başlat
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  applyStaticI18n();
  langToggle.addEventListener("click", () => setLanguage(lang === "tr" ? "en" : "tr"));
  initMap();
  detectLocation();

  // ADIM 7 — Service Worker kaydı (offline'da arayüz açılsın)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
});
