# 🎈 Kapadokya SHM Uçuş Durumu Arşivi

[shmkapadokya.kapadokya.edu.tr](https://shmkapadokya.kapadokya.edu.tr/) adresindeki Kapadokya
sıcak hava balonu uçuşu uygunluk (bayrak) durumlarını **sürekli izleyen ve her değişikliği
kalıcı olarak arşivleyen** ücretsiz bir sistem.

- **Ana sayfa:** en güncel sektör (A/B/C) ve ikincil bölge (2-5) durumlarını gösterir.
- **Tarihçe sayfası:** `tarihce.html` üzerinden istediğiniz tarihi seçip o günkü kayıtları ve
  değişiklikleri ("dün uçuluyor muydu?", "hangi saatte yeşile döndü?" vb.) görebilirsiniz.
- Arşiv **bizim tuttuğumuz kadar eskiye** gider: toplayıcı çalışmaya başladığından itibaren
  her değişiklik kayıtlıdır, öncesi tabii ki görünmez.

## Nasıl çalışır?

```
shmkapadokya.kapadokya.edu.tr
        │  (her ~10 dk, GitHub Actions cron)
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

1. **GitHub Actions** (`.github/workflows/collect.yml`) her 10 dakikada bir kaynak siteyi çeker.
2. `scripts/collect.mjs` sektör/bölge bayraklarını, güncelleme & geçerlilik saatlerini,
   METAR/TAF ve meteoroloji açıklamasını ayrıştırır. Son kayıttan fark varsa yeni bir snapshot
   üretip aylık arşiv dosyasına ekler ve repoya commit'ler. Değişiklik yoksa hiçbir şey yazmaz
   (gereksiz commit olmaz; sadece 2 saatte bir canlılık kaydı güncellenir).
3. **GitHub Pages** `docs/` klasörünü yayınlar; site verileri aynı depodaki JSON dosyalarından okunur.

Kaynak site ayrıca bayrak değişiminde `/api/general/getpublicflagversion` ucundaki sürüm numarasını
değiştirir; bu numara da her snapshot'a `flagVersion` alanı olarak işlenir.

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

## Kurulum (ilk seferlik, ~5 dakika)

1. GitHub'da **public** yeni bir depo oluşturun (ör. `shm-kapadokya-archive`).
   Ücretsiz GitHub Pages için depo public olmalıdır.
2. Bu klasörü depoya push'layın:

   ```powershell
   git init
   git add .
   git commit -m "ilk kurulum"
   git branch -M main
   git remote add origin https://github.com/KULLANICI/DEPO.git
   git push -u origin main
   ```

3. GitHub deposunda **Settings → Pages → Build and deployment → Source: "Deploy from a branch"**,
   **Branch: `main`, folder: `/docs`** seçip kaydedin.
4. **Actions** sekmesinde workflow'lar otomatik devreye girer. İlk kayıt ~10 dk içinde oluşur.
   İsterseniz **Actions → Veri topla ve arşivle → Run workflow** ile hemen tetikleyebilirsiniz.
5. Site adresiniz: `https://KULLANICI.github.io/DEPO/`

> **Not:** GitHub, 60 gün hiç commit olmadan repo'daki planlanmış (schedule) workflow'ları
> duraklatır. Bu repo düzenli olarak veri commit'lediği için sorun olmaz; yine de uzun
> arşivlerde ara sıra depoya elle bir push yapmanız yeterlidir.

## Yerelde çalıştırma

```bash
node scripts/collect.mjs        # bir kez topla + arşivle (docs/data/'ya yazar)
python -m http.server -d docs   # veya herhangi bir statik sunucuyla siteyi önizleyin
```

Node ≥ 18 gerekir (harici npm bağımlılığı yoktur).

## Ayarlar

| Ne | Nerede |
| --- | --- |
| Kontrol sıklığı | `.github/workflows/collect.yml` → `cron: "*/10 * * * *"` |
| Zaman aşımı / yeniden deneme | `scripts/collect.mjs` → `FETCH_TIMEOUT_MS`, `retries` |
| Canlılık kaydı aralığı | `scripts/collect.mjs` → `HEARTBEAT_INTERVAL_MS` |
| Ana sayfa tazeleme süresi | `docs/assets/js/home.js` → `REFRESH_MS` |

## Sorumluluk reddi

Bu site bağımsız, bilgilendirme amaçlı bir arşivdir; SHM / SHGM / T.C. Tarım ve Orman Bakanlığı
ile bağlantılı veya resmî değildir. Uçuş kararları her zaman resmî kaynak ve nihai olarak pilot
 ile işletmenin sorumluluğundadır.
