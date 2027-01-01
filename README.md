# 🎈 Kapadokya SHM Uçuş Durumu Arşivi

[shmkapadokya.kapadokya.edu.tr](https://shmkapadokya.kapadokya.edu.tr/) adresindeki Kapadokya
sıcak hava balonu uçuşu uygunluk (bayrak) durumlarını **sürekli izleyen ve her değişikliği
kalıcı olarak arşivleyen** bir sistem.

- **Ana sayfa:** en güncel sektör (A/B/C) ve ikincil bölge (2-5) durumlarını, son kayıttan
  itibaren değişikliklerin dökümüyle birlikte gösterir.
- **Tarihçe sayfası:** `tarihce.html` üzerinden istediğiniz tarihi seçip o günkü kayıtları ve
  değişiklikleri ("dün uçuluyor muydu?", "hangi saatte yeşile döndü?" vb.) görebilirsiniz.
- Arşiv **bizim tuttuğumuz kadar eskiye** gider: toplayıcı çalışmaya başladığından itibaren
  her değişiklik kalıcı olarak kaydedilir.

## Nasıl çalışır?

```
shmkapadokya.kapadokya.edu.tr
        │  (her 5 dk, GitHub Actions cron)
        ▼
scripts/collect.mjs  ── ayrıştır ──►  değişiklik var mı?
        │                                 │ evet
        ▼                                 ▼
docs/data/latest.json            docs/data/history/YYYY-MM.json
docs/data/index.json             docs/data/last-run.json
        │
        ▼
GitHub Pages (docs/ klasörü)  →  index.html + tarihce.html
```

1. **GitHub Actions** (`.github/workflows/collect.yml`) kaynak siteyi her 5 dakikada bir
   kontrol eder (GitHub'ın planlanmış workflow'lar için tanıdığı en kısa aralık).
2. `scripts/collect.mjs` sektör/bölge bayraklarını, güncelleme & geçerlilik saatlerini,
   METAR/TAF ve meteoroloji açıklamasını ayrıştırır. Son kayıttan fark varsa yeni bir snapshot
   üretip aylık arşiv dosyasına ekler ve repoya commit'ler. Değişiklik yoksa hiçbir şey yazmaz
   (gereksiz commit olmaz; sadece 2 saatte bir canlılık kaydı güncellenir).
3. **GitHub Pages** `docs/` klasörünü yayınlar; site verileri aynı depodaki JSON dosyalarından
   okunur.

Kaynak site ayrıca bayrak değişiminde `/api/general/getpublicflagversion` ucundaki sürüm
numarasını değiştirir; bu numara da her snapshot'a `flagVersion` alanı olarak işlenir.

## Veri biçimi

`docs/data/history/2027-01.json` gibi aylık dosyalar:

```json
{
  "month": "2027-01",
  "snapshots": [
    {
      "capturedAt": "2027-01-01T04:30:00.000Z",
      "source": "https://shmkapadokya.kapadokya.edu.tr/",
      "flagVersion": "…",
      "sectors": [
        { "name": "A", "statusText": "SEKTÖR A UÇULMAZ", "flag": "red-flag.png",
          "status": "no-fly", "text": "…", "updateTime": "…", "validRange": "…" }
      ],
      "areas": [ … ],
      "metar": "METAR LTAZ …",
      "taf": "TAF LTAZ …",
      "description": null
    }
  ]
}
```

`status` alanı bayrak rengine göre Normalleştirir: `no-fly` (kırmızı), `warning` (sarı),
`fly` (yeşil).

## Ayarlar

| Ne | Nerede |
| --- | --- |
| Kontrol sıklığı | `.github/workflows/collect.yml` → `cron: "2-59/5"` |
| Zaman aşımı / yeniden deneme | `scripts/collect.mjs` → `FETCH_TIMEOUT_MS`, `retries` |
| Canlılık kaydı aralığı | `scripts/collect.mjs` → `HEARTBEAT_INTERVAL_MS` |
| Ana sayfa tazeleme süresi | `docs/assets/js/home.js` → `REFRESH_MS` |

## Sorumluluk reddi

Bu site bağımsız, bilgilendirme amaçlı bir arşivdir; SHM / SHGM / T.C. Tarım ve Orman Bakanlığı
ile bağlantılı veya resmî değildir. Uçuş kararları her zaman resmî kaynak ve nihai olarak pilot
ile işletmenin sorumluluğundadır.