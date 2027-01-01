/**
 * Ortak yardımcılar: çok dillilik (TR/EN), durum eşlemeleri, saat biçimleri,
 * JSON okuma, snapshot kartı ve kayıtlar arası fark (diff) üretimi.
 *
 * Dil seçimi: ?lang=tr|en sorgu parametresi > localStorage > tarayıcı dili.
 * Dil değişince sayfa yenilenir; statik metinler data-i18n öznitelikleriyle,
 * dinamik metinler t() ile çevrilir.
 */
window.SHM = (function () {
  'use strict';

  // ---------------------------------------------------------------- çok dillilik

  var LANG_STORAGE_KEY = 'shm-lang';

  var I18N = {
    tr: {
      site_name: '🎈 Kapadokya SHM Arşivi',
      nav_current: 'Güncel Durum',
      nav_history: 'Geçmiş / Tarihçe',
      nav_source: 'Kaynak Site ↗',
      title_home: 'Kapadokya SHM Uçuş Durumu Arşivi — Güncel',
      desc_home: 'shmkapadokya.kapadokya.edu.tr üzerindeki Kapadokya balon uçuşu uygunluk (bayrak) durumlarının otomatik ve sürekli arşivi.',
      title_hist: 'Geçmiş Kayıtlar — Kapadokya SHM Arşivi',
      desc_hist: 'Kapadokya balon uçuşu uygunluk durumlarının geçmiş kayıtları; istediğiniz tarihi seçip o günkü bayrak durumlarını ve değişiklikleri görün.',
      loading: 'Yükleniyor…',
      sec_sectors: 'Sektörel Meteorolojik Değerlendirme',
      sec_areas: 'İkincil Uçuş Bölge Uygunluk Durumu',
      sec_meteo: 'Meteoroloji Verileri',
      sec_changes: 'Son Kayıtlar ve Değişiklikler',
      footer_home: 'Bu site bağımsız bir arşivdir; resmî kaynak <a href="https://shmkapadokya.kapadokya.edu.tr/" target="_blank" rel="noopener">shmkapadokya.kapadokya.edu.tr</a> adresidir. Veriler otomatik toplayıcıyla düzenli aralıklarla kaydedilir. Yeşil bayrak durumunda nihai uçma kararı pilot ve işletme sorumluluğundadır.',
      footer_hist: 'Kayıtlar <code>docs/data/history/</code> altında aylık JSON dosyalarında tutulur ve bu depoda saklanır. Resmî kaynak: <a href="https://shmkapadokya.kapadokya.edu.tr/" target="_blank" rel="noopener">shmkapadokya.kapadokya.edu.tr</a>',
      st_nofly: 'UÇULMAZ',
      st_warning: 'DİKKAT',
      st_fly: 'UÇULUR',
      st_unknown: 'BİLİNMİYOR',
      tsi: 'TSİ',
      update_label: 'Güncelleme',
      valid_label: 'Geçerli',
      shm_update: 'SHM güncelleme',
      details: 'Detaylar',
      meteorological_assessment: 'Meteorolojik değerlendirme',
      prev_record: 'Önceki kayda göre',
      changes_count: '{n} değişiklik',
      sector_added: 'Sektör {n} eklendi: {label}',
      sector_status: 'Sektör {n}: {a} → {b}',
      sector_valid: 'Sektör {n} geçerli saatları: {a} → {b}',
      sector_text_updated: 'Sektör {n} açıklaması güncellendi',
      area_added: '{n} eklendi: {label}',
      area_status: '{n}: {a} → {b}',
      area_valid: '{n} geçerli saatleri: {a} → {b}',
      metar_updated: 'METAR güncellendi',
      taf_updated: 'TAF güncellendi',
      desc_updated: 'Meteoroloji açıklaması güncellendi',
      meteo_source_note: 'METAR/TAF bilgileri kaynak siteden (MGM Hezarfen / AviationWeather) alınır.',
      no_sector_data: 'Sektör verisi yok.',
      no_area_data: 'Bölge verisi yok.',
      no_records_yet: 'Henüz kayıt yok.',
      no_change_history: 'Değişiklik geçmişi henüz oluşmadı.',
      data_error: 'Veri okunamadı: ',
      banner_ok: 'Bu sayfa en son <strong>{time}</strong> ({tsi}) kaydedilen durumu gösteriyor — <strong>{mins} dk önce</strong>. <span class="muted">Toplayıcı düzenli aralıklarla kontrol eder; SHM bayraklarındaki bir değişikliği dakikalar içinde yansıtır.</span>',
      banner_warn: '⚠️ <strong>Son kayıt {mins} dk önce ({time}).</strong> Bu süre normalden uzun; otomatik toplayıcıda gecikme ya da kaynak sitede sorun olabilir. <a href="https://shmkapadokya.kapadokya.edu.tr/" target="_blank" rel="noopener">Kaynak siteyi</a> kontrol edin.',
      banner_err: ' <span class="muted">(Toplayıcının son denemesi hata verdi: {err})</span>',
      howto_hist: '<strong>Nasıl kullanılır?</strong> Aşağıdan bir tarih seçin. O gün SHM bayraklarında gerçekleşen <em>her değişikliği</em> saat saat görebilirsiniz. Arşiv, toplayıcı çalışmaya başladığından beri tutulur; kaydı tutulmamış bir tarih seçilirse en son bilinen durum gösterilir.',
      label_date: 'Tarih:',
      label_month: 'Ay:',
      btn_today: 'Bugün',
      label_whole_month: 'Ayın tüm kayıtları',
      no_records_option: '— kayıt yok —',
      month_count: '{m} ({n} kayıt)',
      hist_no_month_meta: '<strong>{d}</strong> için arşivde kayıt yok. Bu ay toplayıcı çalışmaya başlamamış ya da o ay hiç kayıt değişmemiş olabilir. Arşiv, toplayıcının ilk çalıştığı tarihten itibaren tutulur.',
      hist_no_records_month: 'Bu ay için kayıt bulunamadı.',
      hist_day_changes: '<strong>{d}</strong> tarihinde {n} kayıt değişikliği var. En yeni en üstte; her kartın içindeki "Önceki kayda göre" bölümünde o andaki değişiklikler listelenir.',
      hist_before_archive: 'Seçilen tarihten önceki en son kayda kadar arşiv kapsamıyor. İlk kayıt: <strong>{t}</strong> ({tsi}).',
      hist_no_change_day: '<strong>{d}</strong> tarihinde bayraklarında kaydedilebilir bir değişiklik <strong>yok</strong>. O gün yürürlükte olan son durum aşağıdadır (kaydı: <strong>{t}</strong>, TSİ).',
      hist_whole_month: '<strong>{m}</strong> ayındaki tüm kayıtlar ({n}). En yeni en üstte.',
      hist_index_error: 'Arşiv indeksi okunamadı: {err}. Henüz hiç kayıt oluşmamış olabilir.',
    },
    en: {
      site_name: '🎈 Cappadocia SHM Archive',
      nav_current: 'Current Status',
      nav_history: 'History',
      nav_source: 'Source Site ↗',
      title_home: 'Cappadocia SHM Flight Status Archive — Current',
      desc_home: 'Automatically and continuously updated archive of hot-air balloon flight flag statuses (Cappadocia, Türkiye) from shmkapadokya.kapadokya.edu.tr.',
      title_hist: 'Historical Records — Cappadocia SHM Archive',
      desc_hist: 'Historical records of Cappadocia balloon flight suitability; pick a date to see that day\'s flag statuses and changes.',
      loading: 'Loading…',
      sec_sectors: 'Sector Meteorological Assessment',
      sec_areas: 'Secondary Flight Area Suitability',
      sec_meteo: 'Meteorological Data',
      sec_changes: 'Recent Records & Changes',
      footer_home: 'This site is an independent archive; the official source is <a href="https://shmkapadokya.kapadokya.edu.tr/" target="_blank" rel="noopener">shmkapadokya.kapadokya.edu.tr</a>. Data is collected automatically at short intervals. Even with a green flag, the final flight decision rests with the pilot and the operator.',
      footer_hist: 'Records are kept in monthly JSON files under <code>docs/data/history/</code> in this repository. Official source: <a href="https://shmkapadokya.kapadokya.edu.tr/" target="_blank" rel="noopener">shmkapadokya.kapadokya.edu.tr</a>',
      st_nofly: 'NO FLY',
      st_warning: 'CAUTION',
      st_fly: 'FLYABLE',
      st_unknown: 'UNKNOWN',
      tsi: 'TRT',
      update_label: 'Updated',
      valid_label: 'Valid',
      shm_update: 'SHM update',
      details: 'Details',
      meteorological_assessment: 'Meteorological assessment',
      prev_record: 'Changes from previous record',
      changes_count: '{n} change(s)',
      sector_added: 'Sector {n} added: {label}',
      sector_status: 'Sector {n}: {a} → {b}',
      sector_valid: 'Sector {n} valid hours: {a} → {b}',
      sector_text_updated: 'Sector {n} description updated',
      area_added: '{n} added: {label}',
      area_status: '{n}: {a} → {b}',
      area_valid: '{n} valid hours: {a} → {b}',
      metar_updated: 'METAR updated',
      taf_updated: 'TAF updated',
      desc_updated: 'Weather description updated',
      meteo_source_note: 'METAR/TAF data comes from the source site (MGM Hezarfen / AviationWeather).',
      no_sector_data: 'No sector data.',
      no_area_data: 'No area data.',
      no_records_yet: 'No records yet.',
      no_change_history: 'Change history has not been created yet.',
      data_error: 'Could not load data: ',
      banner_ok: 'This page shows the state recorded at <strong>{time}</strong> ({tsi}) — <strong>{mins} min ago</strong>. <span class="muted">The collector checks at short intervals; SHM flag changes appear within minutes.</span>',
      banner_warn: '⚠️ <strong>Last record {mins} min ago ({time}).</strong> This is longer than usual; there may be a delay in the collector or an issue on the source site. Check the <a href="https://shmkapadokya.kapadokya.edu.tr/" target="_blank" rel="noopener">source site</a>.',
      banner_err: ' <span class="muted">(Collector\'s last attempt failed: {err})</span>',
      howto_hist: '<strong>How to use?</strong> Pick a date below to see <em>every change</em> to the SHM flags that day, hour by hour. The archive is kept since the collector started; if you pick a date without records, the last known state is shown.',
      label_date: 'Date:',
      label_month: 'Month:',
      btn_today: 'Today',
      label_whole_month: 'All records of the month',
      no_records_option: '— no records —',
      month_count: '{m} ({n} records)',
      hist_no_month_meta: 'No archive records for <strong>{d}</strong>. The collector may not have started that month, or nothing changed. The archive is kept from the collector\'s first run onwards.',
      hist_no_records_month: 'No records found for this month.',
      hist_day_changes: '<strong>{n}</strong> recorded change(s) on <strong>{d}</strong>. Newest first; each card lists the changes under "Changes from previous record".',
      hist_before_archive: 'The archive does not cover dates before its first record. First record: <strong>{t}</strong> ({tsi}).',
      hist_no_change_day: '<strong>No</strong> recorded flag changes on <strong>{d}</strong>. The state in effect that day is below (recorded: <strong>{t}</strong>, TRT).',
      hist_whole_month: 'All <strong>{n}</strong> records of <strong>{m}</strong>. Newest first.',
      hist_index_error: 'Could not load the archive index: {err}. No records may exist yet.',
    },
  };

  function detectLang() {
    try {
      var q = new URLSearchParams(window.location.search).get('lang');
      if (q === 'tr' || q === 'en') return q;
    } catch (e) { /* yoksay */ }
    try {
      var stored = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (stored === 'tr' || stored === 'en') return stored;
    } catch (e) { /* yoksay */ }
    var nav = String(window.navigator.language || 'tr').toLowerCase();
    return nav.indexOf('tr') === 0 ? 'tr' : 'en';
  }

  var lang = detectLang();

  function getLang() {
    return lang;
  }

  function t(key, vars) {
    var dict = I18N[lang] || I18N.tr;
    var text = dict[key];
    if (text == null) text = I18N.tr[key];
    if (text == null) return key;
    if (vars) {
      text = String(text).replace(/\{(\w+)\}/g, function (m, k) {
        return vars[k] != null ? String(vars[k]) : m;
      });
    }
    return text;
  }

  /** Statik HTML metinlerini (data-i18n / data-i18n-html / data-i18n-content) uygular. */
  function applyI18nDom() {
    document.documentElement.lang = lang;
    var i, els;
    els = document.querySelectorAll('[data-i18n]');
    for (i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-i18n'));
    els = document.querySelectorAll('[data-i18n-html]');
    for (i = 0; i < els.length; i++) els[i].innerHTML = t(els[i].getAttribute('data-i18n-html'));
    els = document.querySelectorAll('[data-i18n-content]');
    for (i = 0; i < els.length; i++) {
      els[i].setAttribute('content', t(els[i].getAttribute('data-i18n-content')));
    }
    var toggle = document.getElementById('langToggle');
    if (toggle) {
      toggle.textContent = lang === 'tr' ? 'EN' : 'TR';
      toggle.setAttribute(
        'aria-label',
        lang === 'tr' ? 'Switch to English' : 'Türkçeye geç',
      );
    }
  }

  function switchLang() {
    var next = lang === 'tr' ? 'en' : 'tr';
    try { window.localStorage.setItem(LANG_STORAGE_KEY, next); } catch (e) { /* yoksay */ }
    try {
      var url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState(null, '', url);
    } catch (e) { /* yoksay */ }
    window.location.reload();
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyI18nDom();
    var toggle = document.getElementById('langToggle');
    if (toggle) toggle.addEventListener('click', switchLang);
  });

  // ---------------------------------------------------------------- durum

  var STATUS = {
    'no-fly': { key: 'st_nofly', cls: 'st-red' },
    warning: { key: 'st_warning', cls: 'st-yellow' },
    fly: { key: 'st_fly', cls: 'st-green' },
    unknown: { key: 'st_unknown', cls: 'st-gray' },
  };

  function statusInfo(status) {
    var s = STATUS[status] || STATUS.unknown;
    return { key: s.key, label: t(s.key), cls: s.cls };
  }

  /** Kaynak site Türkçe "SEKTÖR A UÇULMAZ" gibi metinler üretir; EN'de kendimiz kurarız. */
  function sectorTitle(name) {
    return lang === 'tr' ? 'SEKTÖR ' + name : 'SECTOR ' + name;
  }

  function sectorDisplayText(sector) {
    if (lang === 'tr') return sector.statusText || sectorTitle(sector.name);
    return sectorTitle(sector.name) + ': ' + statusInfo(sector.status).label;
  }

  /** Kaynak adları ("2.BÖLGE" vb.) EN modda çevrilir: "2.BÖLGE" → "Area 2". */
  function localizeAreaName(name) {
    if (lang === 'tr' || !name) return name;
    return String(name)
      .replace(/^(\d+)\s*\.?\s*BÖLGE$/i, 'Area $1')
      .replace(/BÖLGE/gi, 'AREA')
      .replace(/İKİNCİL/gi, 'SECONDARY')
      .replace(/UYGUNLUK/gi, 'SUITABILITY')
      .replace(/DURUMU/gi, 'STATUS');
  }

  // ---------------------------------------------------------------- zaman & biçim

  function locale() {
    return lang === 'tr' ? 'tr-TR' : 'en-GB';
  }

  /** ISO (UTC) zamanı Europe/Istanbul'a çevirip "01.01.2027 10:30" üretir. */
  function fmtTRT(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat(locale(), {
      timeZone: 'Europe/Istanbul',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  }

  /** Date nesnesini Türkiye saatiyle "YYYY-MM-DD" anahtarına çevirir. */
  function trDateKey(date) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }

  /** "YYYY-MM" anahtarını ay adı + yıl olarak gösterir. */
  function monthLabel(monthKey) {
    var d = new Date(monthKey + '-01T12:00:00Z');
    return new Intl.DateTimeFormat(locale(), {
      month: 'long',
      year: 'numeric',
      timeZone: 'Europe/Istanbul',
    }).format(d);
  }

  function minutesAgo(iso) {
    return Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Cache-buster'lı JSON okuma (GitHub Pages CDN önbelleğini atlatmak için). */
  function getJson(url) {
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    return fetch(url + sep + 't=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' — ' + url);
      return r.json();
    });
  }

  // ---------------------------------------------------------------- fark (diff)

  /** İki snapshot arasındaki anlamlı farkları insan okunur metinlere çevirir. */
  function diffSnapshots(prev, next) {
    var changes = [];
    if (!prev || !next) return changes;

    (next.sectors || []).forEach(function (sector) {
      var old = (prev.sectors || []).find(function (s) { return s.name === sector.name; });
      if (!old) {
        changes.push(t('sector_added', { n: sector.name, label: sectorDisplayText(sector) }));
        return;
      }
      if (old.status !== sector.status) {
        changes.push(
          t('sector_status', {
            n: sector.name,
            a: statusInfo(old.status).label,
            b: statusInfo(sector.status).label,
          }),
        );
      }
      if ((old.validRange || '') !== (sector.validRange || '')) {
        changes.push(
          t('sector_valid', {
            n: sector.name,
            a: old.validRange || '—',
            b: sector.validRange || '—',
          }),
        );
      }
      if ((old.text || '') !== (sector.text || '')) {
        changes.push(t('sector_text_updated', { n: sector.name }));
      }
    });

    (next.areas || []).forEach(function (area) {
      var old = (prev.areas || []).find(function (a) { return a.name === area.name; });
      if (!old) {
        changes.push(
          t('area_added', { n: localizeAreaName(area.name), label: statusInfo(area.status).label }),
        );
        return;
      }
      if (old.status !== area.status) {
        changes.push(
          t('area_status', {
            n: localizeAreaName(area.name),
            a: statusInfo(old.status).label,
            b: statusInfo(area.status).label,
          }),
        );
      }
      if ((old.validRange || '') !== (area.validRange || '')) {
        changes.push(
          t('area_valid', {
            n: localizeAreaName(area.name),
            a: old.validRange || '—',
            b: area.validRange || '—',
          }),
        );
      }
    });

    if ((prev.metar || '') !== (next.metar || '')) changes.push(t('metar_updated'));
    if ((prev.taf || '') !== (next.taf || '')) changes.push(t('taf_updated'));
    if ((prev.description || '') !== (next.description || '')) {
      changes.push(t('desc_updated'));
    }
    return changes;
  }

  // ---------------------------------------------------------------- kart

  /** Tek bir snapshot'ı kart olarak HTML'e basar. */
  function renderSnapshotCard(snapshot, options) {
    options = options || {};
    var html = '<article class="card snapshot">';
    html += '<div class="snapshot-head"><h3>' + fmtTRT(snapshot.capturedAt) +
      ' <span class="muted">(' + t('tsi') + ')</span></h3>';
    if (options.changes && options.changes.length) {
      html += '<span class="badge badge-change">' +
        escapeHtml(t('changes_count', { n: options.changes.length })) + '</span>';
    }
    html += '</div>';

    if (options.changes && options.changes.length) {
      html += '<div class="change-list"><strong>' + escapeHtml(t('prev_record')) +
        ':</strong><ul>' +
        options.changes.map(function (c) {
          return '<li>' + escapeHtml(c) + '</li>';
        }).join('') + '</ul></div>';
    }

    // Sektörler
    if (snapshot.sectors && snapshot.sectors.length) {
      html += '<div class="pill-row">';
      snapshot.sectors.forEach(function (s) {
        var info = statusInfo(s.status);
        html += '<span class="pill ' + info.cls + '">' +
          escapeHtml(sectorDisplayText(s)) + '</span>';
      });
      html += '</div>';
    }

    // İkincil bölgeler
    if (snapshot.areas && snapshot.areas.length) {
      html += '<div class="pill-row">';
      snapshot.areas.forEach(function (a) {
        var info = statusInfo(a.status);
        html += '<span class="pill pill-sm ' + info.cls + '">' +
          escapeHtml(localizeAreaName(a.name)) + ': ' + escapeHtml(info.label) + '</span>';
      });
      html += '</div>';
    }

    // Saatler
    var first = (snapshot.sectors || [])[0] || (snapshot.areas || [])[0] || {};
    if (first.updateTime || first.validRange) {
      html += '<p class="times">' + escapeHtml(t('shm_update')) + ': <strong>' +
        escapeHtml(first.updateTime || '—') + '</strong> &nbsp;•&nbsp; ' +
        escapeHtml(t('valid_label')) + ': <strong>' +
        escapeHtml(first.validRange || '—') + '</strong></p>';
    }

    // Detaylar
    html += '<details><summary>' + escapeHtml(t('details')) + '</summary>';
    if (snapshot.description) {
      html += '<p><strong>' + escapeHtml(t('meteorological_assessment')) + ':</strong> ' +
        escapeHtml(snapshot.description) + '</p>';
    }
    (snapshot.sectors || []).forEach(function (s) {
      if (s.text) {
        html += '<p><strong>' + escapeHtml(sectorTitle(s.name)) + ':</strong> ' +
          escapeHtml(s.text) + '</p>';
      }
    });
    (snapshot.areas || []).forEach(function (a) {
      if (a.text) {
        html += '<p><strong>' + escapeHtml(localizeAreaName(a.name)) + ':</strong> ' +
          escapeHtml(a.text) + '</p>';
      }
    });
    if (snapshot.metar) {
      html += '<p class="mono"><strong>METAR:</strong> ' + escapeHtml(snapshot.metar) + '</p>';
    }
    if (snapshot.taf) {
      html += '<p class="mono"><strong>TAF:</strong> ' + escapeHtml(snapshot.taf) + '</p>';
    }
    html += '</details></article>';
    return html;
  }

  return {
    getLang: getLang,
    t: t,
    applyI18nDom: applyI18nDom,
    switchLang: switchLang,
    STATUS: STATUS,
    statusInfo: statusInfo,
    sectorTitle: sectorTitle,
    sectorDisplayText: sectorDisplayText,
    localizeAreaName: localizeAreaName,
    fmtTRT: fmtTRT,
    trDateKey: trDateKey,
    monthLabel: monthLabel,
    minutesAgo: minutesAgo,
    escapeHtml: escapeHtml,
    getJson: getJson,
    diffSnapshots: diffSnapshots,
    renderSnapshotCard: renderSnapshotCard,
  };
})();