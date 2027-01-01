/**
 * Ortak yardımcılar: durum eşlemeleri, TRT saat biçimleri, JSON okuma,
 * snapshot kartı ve kayıtlar arası fark (diff) üretimi.
 */
window.SHM = (function () {
  'use strict';

  var STATUS = {
    'no-fly': { label: 'UÇULMAZ', cls: 'st-red' },
    warning: { label: 'DİKKAT', cls: 'st-yellow' },
    fly: { label: 'UÇULUR', cls: 'st-green' },
    unknown: { label: 'BİLİNMİYOR', cls: 'st-gray' },
  };

  function statusInfo(status) {
    return STATUS[status] || STATUS.unknown;
  }

  /** ISO (UTC) zamanı Europe/Istanbul'a çevirip "01.01.2027 10:30" üretir. */
  function fmtTRT(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return (
      new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d)
    );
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

  /** "YYYY-MM" anahtarını "Ocak 2027" diye gösterir. */
  function monthLabel(monthKey) {
    var d = new Date(monthKey + '-01T12:00:00Z');
    return new Intl.DateTimeFormat('tr-TR', {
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

  /** İki snapshot arasındaki anlamlı farkları insan okunur metinlere çevirir. */
  function diffSnapshots(prev, next) {
    var changes = [];
    if (!prev || !next) return changes;

    function label(item) {
      return item.statusText || item.name || '?';
    }

    (next.sectors || []).forEach(function (sector) {
      var old = (prev.sectors || []).find(function (s) { return s.name === sector.name; });
      if (!old) {
        changes.push('Sektör ' + sector.name + ' eklendi: ' + label(sector));
        return;
      }
      if (old.status !== sector.status) {
        changes.push(
          'Sektör ' + sector.name + ': ' + statusInfo(old.status).label +
          ' → ' + statusInfo(sector.status).label,
        );
      }
      if ((old.validRange || '') !== (sector.validRange || '')) {
        changes.push('Sektör ' + sector.name + ' geçerli saatları: ' +
          (old.validRange || '—') + ' → ' + (sector.validRange || '—'));
      }
      if ((old.text || '') !== (sector.text || '')) {
        changes.push('Sektör ' + sector.name + ' açıklaması güncellendi');
      }
    });

    (next.areas || []).forEach(function (area) {
      var old = (prev.areas || []).find(function (a) { return a.name === area.name; });
      if (!old) {
        changes.push(area.name + ' eklendi: ' + statusInfo(area.status).label);
        return;
      }
      if (old.status !== area.status) {
        changes.push(
          area.name + ': ' + statusInfo(old.status).label +
          ' → ' + statusInfo(area.status).label,
        );
      }
      if ((old.validRange || '') !== (area.validRange || '')) {
        changes.push(area.name + ' geçerli saatleri: ' +
          (old.validRange || '—') + ' → ' + (area.validRange || '—'));
      }
    });

    if ((prev.metar || '') !== (next.metar || '')) changes.push('METAR güncellendi');
    if ((prev.taf || '') !== (next.taf || '')) changes.push('TAF güncellendi');
    if ((prev.description || '') !== (next.description || '')) {
      changes.push('Meteoroloji açıklaması güncellendi');
    }
    return changes;
  }

  /** Tek bir snapshot'ı kart olarak HTML'e basar. */
  function renderSnapshotCard(snapshot, options) {
    options = options || {};
    var html = '<article class="card snapshot">';
    html += '<div class="snapshot-head"><h3>' + fmtTRT(snapshot.capturedAt) +
      ' <span class="muted">(TSİ)</span></h3>';
    if (options.changes && options.changes.length) {
      html += '<span class="badge badge-change">' + options.changes.length +
        ' değişiklik</span>';
    }
    html += '</div>';

    if (options.changes && options.changes.length) {
      html += '<div class="change-list"><strong>Önceki kayda göre:</strong><ul>' +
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
          escapeHtml(s.statusText || ('SEKTÖR ' + s.name)) + '</span>';
      });
      html += '</div>';
    }

    // İkincil bölgeler
    if (snapshot.areas && snapshot.areas.length) {
      html += '<div class="pill-row">';
      snapshot.areas.forEach(function (a) {
        var info = statusInfo(a.status);
        html += '<span class="pill pill-sm ' + info.cls + '">' +
          escapeHtml(a.name) + ': ' + info.label + '</span>';
      });
      html += '</div>';
    }

    // Saatler
    var first = (snapshot.sectors || [])[0] || (snapshot.areas || [])[0] || {};
    if (first.updateTime || first.validRange) {
      html += '<p class="times">SHM güncelleme: <strong>' +
        escapeHtml(first.updateTime || '—') + '</strong> &nbsp;•&nbsp; Geçerli: <strong>' +
        escapeHtml(first.validRange || '—') + '</strong></p>';
    }

    // Detaylar
    html += '<details><summary>Detaylar</summary>';
    if (snapshot.description) {
      html += '<p><strong>Meteoroloji değerlendirmesi:</strong> ' +
        escapeHtml(snapshot.description) + '</p>';
    }
    (snapshot.sectors || []).forEach(function (s) {
      if (s.text) {
        html += '<p><strong>Sektör ' + escapeHtml(s.name) + ':</strong> ' +
          escapeHtml(s.text) + '</p>';
      }
    });
    (snapshot.areas || []).forEach(function (a) {
      if (a.text) {
        html += '<p><strong>' + escapeHtml(a.name) + ':</strong> ' +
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
    STATUS: STATUS,
    statusInfo: statusInfo,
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
