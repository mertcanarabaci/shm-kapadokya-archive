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
      ? S.sectorTitle(item.name)
      : S.localizeAreaName(item.name);
    var bigText = S.getLang() === 'tr'
      ? (item.statusText || info.label)
      : info.label;
    var html = '<div class="card status-card">';
    html += '<div class="sector-name">' + S.escapeHtml(title) + '</div>';
    html += '<span class="big ' + info.cls + '">' +
      S.escapeHtml(bigText) + '</span>';
    if (item.text) {
      html += '<p class="desc">' + S.escapeHtml(item.text) + '</p>';
    }
    html += '<p class="times">' + S.escapeHtml(S.t('update_label')) +
      ': <strong>' + S.escapeHtml(item.updateTime || '—') +
      '</strong><br>' + S.escapeHtml(S.t('valid_label')) +
      ': <strong>' + S.escapeHtml(item.validRange || '—') + '</strong></p>';
    html += '</div>';
    return html;
  }

  var STALE_COLLECTOR_MINUTES = 240; // sağlık kaydı 4 saatten eskiyse akış aksamış sayılır

  function renderBanner(snapshot, heartbeat) {
    var banner = document.getElementById('banner');
    var mins = S.minutesAgo(snapshot.capturedAt);
    var cls = 'banner';
    var text = S.t('banner_ok', {
      time: S.fmtTRT(snapshot.capturedAt),
      tsi: S.t('tsi'),
      mins: mins,
    });

    // Uyarı yalnızca GERÇEK arızalarda: toplayıcı hata verdiyse ya da
    // sağlık kaydı 4 saatten beri güncellenmediyse. Kaynak sitede değişiklik
    // olmaması (yeni kayıt oluşmaması) normaldir; uyarı değildir.
    if (heartbeat) {
      if (!heartbeat.ok) {
        cls += ' warn';
        text += S.t('banner_err', { err: S.escapeHtml(heartbeat.error || '?') });
      } else if (S.minutesAgo(heartbeat.at) > STALE_COLLECTOR_MINUTES) {
        cls += ' warn';
        text = S.t('banner_stale_collector', { mins: S.minutesAgo(heartbeat.at) });
      }
    }
    banner.className = cls;
    banner.innerHTML = text;
  }

  function render(snapshot, heartbeat) {
    renderBanner(snapshot, heartbeat);

    var sectorsEl = document.getElementById('sectors');
    sectorsEl.innerHTML = (snapshot.sectors || []).map(function (s) {
      return statusCard(s, 'sector');
    }).join('') || '<p class="loading">' + S.t('no_sector_data') + '</p>';

    var areasEl = document.getElementById('areas');
    areasEl.innerHTML = (snapshot.areas || []).map(function (a) {
      return statusCard(a, 'area');
    }).join('') || '<p class="loading">' + S.t('no_area_data') + '</p>';

    var meteoEl = document.getElementById('meteo');
    var m = '';
    if (snapshot.description) {
      m += '<p><strong>' + S.escapeHtml(S.t('meteorological_assessment')) + ':</strong> ' +
        S.escapeHtml(snapshot.description) + '</p>';
    }
    m += '<p class="mono"><strong>METAR:</strong> ' +
      S.escapeHtml(snapshot.metar || '—') + '</p>';
    m += '<p class="mono"><strong>TAF:</strong> ' +
      S.escapeHtml(snapshot.taf || '—') + '</p>';
    m += '<p class="muted" style="font-size:12px">' + S.t('meteo_source_note') + '</p>';
    meteoEl.innerHTML = m;
  }

  function renderChanges(monthly) {
    var el = document.getElementById('changes');
    if (!monthly || !monthly.snapshots || !monthly.snapshots.length) {
      el.innerHTML = '<p class="loading">' + S.t('no_records_yet') + '</p>';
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
          S.t('data_error') + error.message;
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
          '<p class="loading">' + S.t('no_change_history') + '</p>';
      });
  }

  load();
  setInterval(load, REFRESH_MS);
})();