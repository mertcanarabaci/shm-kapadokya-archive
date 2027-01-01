/**
 * Ana sayfa: en güncel durumu (data/latest.json) ve son değişiklikleri gösterir.
 * Her 2 dakikada bir kendiliğinden tazelenir.
 */
(function () {
  'use strict';

  var S = window.SHM;
  var REFRESH_MS = 2 * 60 * 1000;

  function statusCard(item, titlePrefix) {
    var info = S.statusInfo(item.status);
    var title = titlePrefix === 'sector'
      ? ('SEKTÖR ' + item.name)
      : item.name;
    var html = '<div class="card status-card">';
    html += '<div class="sector-name">' + S.escapeHtml(title) + '</div>';
    html += '<span class="big ' + info.cls + '">' +
      S.escapeHtml(item.statusText || info.label) + '</span>';
    if (item.text) {
      html += '<p class="desc">' + S.escapeHtml(item.text) + '</p>';
    }
    html += '<p class="times">Güncelleme: <strong>' + S.escapeHtml(item.updateTime || '—') +
      '</strong><br>Geçerli: <strong>' + S.escapeHtml(item.validRange || '—') + '</strong></p>';
    html += '</div>';
    return html;
  }

  function renderBanner(snapshot, heartbeat) {
    var banner = document.getElementById('banner');
    var mins = S.minutesAgo(snapshot.capturedAt);
    var cls = 'banner';
    var text = 'Bu sayfa en son <strong>' + S.fmtTRT(snapshot.capturedAt) +
      '</strong> (TSİ) kaydedilen durumu gösteriyor — <strong>' + mins +
      ' dk önce</strong>. <span class="muted">Toplayıcı her 10 dakikada bir kontrol eder; ' +
      'SHM bayraklarındaki bir değişikliği dakikalar içinde yansıtır.</span>';

    if (mins > 45) {
      cls += ' warn';
      text = '⚠️ <strong>Son kayıt ' + mins + ' dk önce (' + S.fmtTRT(snapshot.capturedAt) +
        ').</strong> Bu süre normalden uzun; otomatik toplayıcıda gecikme ya da kaynak sitede sorun olabilir. ' +
        '<a href="https://shmkapadokya.kapadokya.edu.tr/" target="_blank" rel="noopener">Kaynak siteyi</a> kontrol edin.';
    } else if (heartbeat && !heartbeat.ok) {
      cls += ' warn';
      text += ' <span class="muted">(Toplayıcının son denemesi hata verdi: ' +
        S.escapeHtml(heartbeat.error || '?') + ')</span>';
    }
    banner.className = cls;
    banner.innerHTML = text;
  }

  function render(snapshot, heartbeat) {
    renderBanner(snapshot, heartbeat);

    var sectorsEl = document.getElementById('sectors');
    sectorsEl.innerHTML = (snapshot.sectors || []).map(function (s) {
      return statusCard(s, 'sector');
    }).join('') || '<p class="loading">Sektör verisi yok.</p>';

    var areasEl = document.getElementById('areas');
    areasEl.innerHTML = (snapshot.areas || []).map(function (a) {
      return statusCard(a, 'area');
    }).join('') || '<p class="loading">Bölge verisi yok.</p>';

    var meteoEl = document.getElementById('meteo');
    var m = '';
    if (snapshot.description) {
      m += '<p><strong>Meteorolojik değerlendirme:</strong> ' +
        S.escapeHtml(snapshot.description) + '</p>';
    }
    m += '<p class="mono"><strong>METAR:</strong> ' +
      S.escapeHtml(snapshot.metar || '—') + '</p>';
    m += '<p class="mono"><strong>TAF:</strong> ' +
      S.escapeHtml(snapshot.taf || '—') + '</p>';
    m += '<p class="muted" style="font-size:12px">METAR/TAF bilgileri kaynak siteden (MGM Hezarfen / AviationWeather) alınır.</p>';
    meteoEl.innerHTML = m;
  }

  function renderChanges(monthly) {
    var el = document.getElementById('changes');
    if (!monthly || !monthly.snapshots || !monthly.snapshots.length) {
      el.innerHTML = '<p class="loading">Henüz kayıt yok.</p>';
      return;
    }
    var start = Math.max(0, monthly.snapshots.length - 8);
    var html = '';
    for (var i = monthly.snapshots.length - 1; i >= start; i--) {
      var snapshot = monthly.snapshots[i];
      var prev = i > 0 ? monthly.snapshots[i - 1] : null;
      var changes = prev ? S.diffSnapshots(prev, snapshot) : [];
      html += S.renderSnapshotCard(snapshot, { changes: changes });
    }
    el.innerHTML = html;
  }

  function load() {
    S.getJson('data/latest.json')
      .then(function (snapshot) {
        return S.getJson('data/last-run.json')
          .catch(function () { return null; })
          .then(function (heartbeat) {
            render(snapshot, heartbeat);
          });
      })
      .catch(function (error) {
        document.getElementById('banner').className = 'banner warn';
        document.getElementById('banner').textContent =
          'Veri okunamadı: ' + error.message;
      });

    S.getJson('data/index.json')
      .then(function (index) {
        var latestMonth = index.months && index.months[0];
        if (!latestMonth) throw new Error('arşiv boş');
        return S.getJson('data/' + latestMonth.file);
      })
      .then(renderChanges)
      .catch(function () {
        document.getElementById('changes').innerHTML =
          '<p class="loading">Değişiklik geçmişi henüz oluşmadı.</p>';
      });
  }

  load();
  setInterval(load, REFRESH_MS);
})();
