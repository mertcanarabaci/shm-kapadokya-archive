#!/usr/bin/env node
/**
 * Kapadokya SHM (shmkapadokya.kapadokya.edu.tr) veri toplayıcı.
 *
 * Ana sayfayı çeker, sektör (A/B/C) ve ikincil bölge (2-5) bayrak durumlarını,
 * güncelleme/geçerlilik saatlerini, METAR/TAF bilgisini ve meteoroloji açıklamasını
 * ayrıştırır. Önceki kayıttan fark varsa yeni bir anlık görüntü (snapshot) üretip
 * aylık arşiv dosyasına ekler, latest.json'ı günceller.
 *
 * Bağımlılık yok: sadece Node >= 18 (global fetch).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = join(ROOT, 'docs', 'data');
const HISTORY_DIR = join(DATA_DIR, 'history');

const SOURCE_URL = 'https://shmkapadokya.kapadokya.edu.tr/';
const VERSION_URL = 'https://shmkapadokya.kapadokya.edu.tr/api/general/getpublicflagversion';
const FETCH_TIMEOUT_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 2 * 60 * 60 * 1000; // canlılık kaydı en fazla 2 saatte bir yazılır

// ---------------------------------------------------------------- yardımcılar

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function stripTags(html) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

async function fetchText(url, { retries = 2 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'user-agent':
            'Mozilla/5.0 (compatible; shm-archive-bot/1.0; personal-archive)',
          accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
          'accept-language': 'tr-TR,tr;q=0.9,en;q=0.8',
        },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 3000 * (attempt + 1)));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

// ---------------------------------------------------------------- ayrıştırma

const FLAG_STATUS = {
  'red-flag.png': 'no-fly',
  'yellow-flag.png': 'warning',
  'green-flag.png': 'fly',
};

function chunksAround(html, marker) {
  const result = [];
  let index = html.indexOf(marker);
  while (index !== -1) {
    const next = html.indexOf(marker, index + marker.length);
    result.push(next === -1 ? html.slice(index) : html.slice(index, next));
    index = next;
  }
  return result;
}

/** "GÜNCELLEME TARİHİ ve SAATİ" / "GEÇERLİ TARİH ve SAATLER" h4 çiftlerini okur. */
function parseTimes(chunk) {
  const labels = [...chunk.matchAll(/<h4>([\s\S]*?)<\/h4>/g)].map((m) =>
    stripTags(m[1]),
  );
  let updateTime = null;
  let validRange = null;
  for (let i = 0; i < labels.length; i++) {
    if (labels[i].includes('GÜNCELLEME') && labels[i + 1]) {
      updateTime = labels[i + 1];
    }
    if (labels[i].includes('GEÇERLİ') && labels[i + 1]) {
      validRange = labels[i + 1];
    }
  }
  return { updateTime, validRange };
}

function pickVisibleText(matches) {
  for (const match of matches) {
    if (!match[0].includes('display:none') && !match[0].includes('display: none')) {
      const text = decodeEntities(stripTags(match[1]));
      if (text) return text;
    }
  }
  return null;
}

function parseSectors(html) {
  return chunksAround(html, '<div class="sector-div">').map((chunk) => {
    const nameMatch = chunk.match(/SEKTÖR\s+([A-C])\b/i);
    const statusMatch = chunk.match(/<li class="sector[^"]*">\s*<h3>([\s\S]*?)<\/h3>/);
    const flagMatch = chunk.match(/assets\/flags\/([a-z-]+\.png)/);
    const flag = flagMatch ? flagMatch[1] : null;
    const texts = [...chunk.matchAll(/<p class="sector-text"[^>]*>([\s\S]*?)<\/p>/g)];
    const times = parseTimes(chunk);
    return {
      name: nameMatch ? nameMatch[1].toUpperCase() : null,
      statusText: statusMatch ? decodeEntities(stripTags(statusMatch[1])) : null,
      flag,
      status: FLAG_STATUS[flag] ?? 'unknown',
      text: pickVisibleText(texts),
      ...times,
    };
  }).filter((sector) => sector.name !== null);
}

function parseAreas(html) {
  return chunksAround(html, '<div class="second-left">').map((chunk) => {
    const headMatch = chunk.match(/<h4 class="([^"]*)">([^<]*BÖLGE[^<]*)<\/h4>/);
    const flagMatch = chunk.match(/assets\/flags\/([a-z-]+\.png)/);
    const flag = flagMatch ? flagMatch[1] : null;
    const texts = [...chunk.matchAll(/<p class="second-info"[^>]*>([\s\S]*?)<\/p>/g)];
    const times = parseTimes(chunk);
    let status = FLAG_STATUS[flag] ?? 'unknown';
    if (status === 'unknown' && headMatch) {
      if (headMatch[1].includes('open-fly')) status = 'fly';
      else if (headMatch[1].includes('not-fly')) status = 'no-fly';
    }
    return {
      name: headMatch ? headMatch[2].replace(/\s+/g, ' ').trim() : null,
      headClass: headMatch ? headMatch[1] : null,
      flag,
      status,
      text: pickVisibleText(texts),
      ...times,
    };
  }).filter((area) => area.name !== null);
}

function parsePage(html) {
  const metarMatch = html.match(
    /<h3 class="bottom-head">METAR<\/h3>\s*<p class="bottom-text">\s*([\s\S]*?)<\/p>/,
  );
  // Not: kaynak sitede başlık zaman zaman "TAF" / "TAFF" olarak değişebiliyor.
  const tafMatch = html.match(
    /<h3 class="bottom-head">TAF+<\/h3>\s*<p class="bottom-text">\s*([\s\S]*?)<\/p>/,
  );
  const descriptionMatch = html.match(
    /<li class="meteorology-head-description">([\s\S]*?)<\/li>/,
  );
  const description = descriptionMatch ? decodeEntities(stripTags(descriptionMatch[1])) : '';

  return {
    sectors: parseSectors(html),
    areas: parseAreas(html),
    metar: metarMatch ? decodeEntities(stripTags(metarMatch[1])) : null,
    taf: tafMatch ? decodeEntities(stripTags(tafMatch[1])) : null,
    description: description || null,
  };
}

async function fetchFlagVersion() {
  try {
    const raw = await fetchText(VERSION_URL, { retries: 0 });
    const data = JSON.parse(raw);
    return data?.version ?? data?.Version ?? null;
  } catch {
    return null; // kritik değil; sessiz geç
  }
}

// ---------------------------------------------------------------- arşivleme

/** Türkiye saati (UTC+3, sabit) ile ay anahtarı: "2027-01". */
function istanbulMonthKey(date) {
  return new Date(date.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

/** capturedAt hariç içerik karşılaştırma anahtarı. */
function stableKey(snapshot) {
  const { capturedAt, ...rest } = snapshot;
  return JSON.stringify(rest);
}

function appendToHistory(snapshot) {
  const month = istanbulMonthKey(new Date(snapshot.capturedAt));
  const file = join(HISTORY_DIR, `${month}.json`);
  const archive = readJson(file, { month, snapshots: [] });
  archive.month = month;
  archive.snapshots.push(snapshot);
  writeJson(file, archive);
  return { month, file, count: archive.snapshots.length };
}

function updateIndex() {
  const months = [];
  try {
    for (const name of listHistoryFiles()) {
      const archive = readJson(join(HISTORY_DIR, name), null);
      if (!archive || !Array.isArray(archive.snapshots) || archive.snapshots.length === 0) {
        continue;
      }
      months.push({
        month: archive.month,
        file: `history/${name}`,
        count: archive.snapshots.length,
        firstCapturedAt: archive.snapshots[0].capturedAt,
        lastCapturedAt: archive.snapshots[archive.snapshots.length - 1].capturedAt,
      });
    }
  } catch {
    // dizin yoksa yok say
  }
  months.sort((a, b) => (a.month < b.month ? 1 : -1));
  writeJson(join(DATA_DIR, 'index.json'), {
    updatedAt: new Date().toISOString(),
    source: SOURCE_URL,
    months,
  });
}

function listHistoryFiles() {
  return readdirSync(HISTORY_DIR).filter((f) => /^\d{4}-\d{2}\.json$/.test(f));
}

function writeHeartbeat({ ok, error = null, snapshotWritten = false }) {
  const file = join(DATA_DIR, 'last-run.json');
  const previous = readJson(file, null);
  const now = Date.now();
  if (
    previous &&
    previous.ok &&
    !snapshotWritten &&
    now - new Date(previous.at).getTime() < HEARTBEAT_INTERVAL_MS
  ) {
    return false; // çok sık heartbeat yazma, gereksiz commit olmasın
  }
  writeJson(file, {
    at: new Date(now).toISOString(),
    ok,
    error,
    snapshotWritten,
  });
  return true;
}

// ---------------------------------------------------------------- ana akış

async function main() {
  mkdirSync(DATA_DIR, { recursive: true });
  mkdirSync(HISTORY_DIR, { recursive: true });

  // --quick: yalnızca bayrak sürüm ucunu (getpublicflagversion) kontrol eder.
  // Sürüm değişmediyse ana sayfayı hiç çekmez, birkaç saniyede çıkar.
  // Böylece dakikalarca bir tetikleyiciyle (ör. cron-job.org) çalıştırılabilir.
  if (process.argv.includes('--quick')) {
    const version = await fetchFlagVersion();
    if (version !== null) {
      const previous = readJson(join(DATA_DIR, 'latest.json'), null);
      if (previous && previous.flagVersion === version) {
        // Sağlık sinyali: arayüz "toplayıcı yaşıyor mu?" sorusunu buradan
        // cevaplar. writeHeartbeat 2 saatte bir yazmayı sınırlar, yani
        // dakikada bir koşsa bile commit spam'i oluşmaz.
        writeHeartbeat({ ok: true, snapshotWritten: false });
        console.log('Hızlı kontrol: bayrak sürümü değişmemiş, tam kontrol atlandı.');
        return;
      }
    } else {
      // Sürüm ucu erişilemezse her tetiklemede tam kontroşe girmemek için
      // son tam kontrolden bu yana en az 30 dk geçmiş olmalı.
      const hb = readJson(join(DATA_DIR, 'last-run.json'), null);
      if (hb && hb.ok && Date.now() - new Date(hb.at).getTime() < 30 * 60 * 1000) {
        console.log('Hızlı kontrol: sürüm ucu yanıtsız; son tam kontrol 30 dk içinden, atlandı.');
        return;
      }
    }
  }

  let html;
  try {
    html = await fetchText(SOURCE_URL);
  } catch (error) {
    writeHeartbeat({ ok: false, error: String(error?.message ?? error) });
    console.error(`::warning::Kaynak siteye erişilemedi: ${error?.message ?? error}`);
    return; // hata durumunda mevcut veriyi koru, commit sadece heartbeat için olabilir
  }

  const parsed = parsePage(html);
  const flagVersion = await fetchFlagVersion();
  const snapshot = {
    capturedAt: new Date().toISOString(),
    source: SOURCE_URL,
    flagVersion,
    ...parsed,
  };

  if (snapshot.sectors.length === 0 && snapshot.areas.length === 0) {
    writeHeartbeat({ ok: false, error: 'Sayfa ayrıştırılamadı (sektör/bölge bulunamadı)' });
    console.error('::warning::Sayfa ayrıştırılamadı; kaynak şablonu değişmiş olabilir.');
    return;
  }

  const previous = readJson(join(DATA_DIR, 'latest.json'), null);
  const changed = !previous || stableKey(previous) !== stableKey(snapshot);

  if (!changed) {
    writeHeartbeat({ ok: true, snapshotWritten: false });
    console.log(
      `Değişiklik yok. Son kayıt: ${previous.capturedAt} (${snapshot.sectors.length} sektör, ${snapshot.areas.length} bölge)`,
    );
    return;
  }

  writeJson(join(DATA_DIR, 'latest.json'), snapshot);
  const { month, count } = appendToHistory(snapshot);
  updateIndex();
  writeHeartbeat({ ok: true, snapshotWritten: true });

  console.log(
    `Yeni kayıt: ${snapshot.capturedAt} → ${month}.json (toplam ${count} kayıt)`,
  );
  for (const sector of snapshot.sectors) {
    console.log(`  Sektör ${sector.name}: ${sector.statusText ?? sector.status}`);
  }
  for (const area of snapshot.areas) {
    console.log(`  ${area.name}: ${area.status}`);
  }
}

main().catch((error) => {
  console.error(`::error::Beklenmeyen hata: ${error?.stack ?? error}`);
  process.exitCode = 1;
});
