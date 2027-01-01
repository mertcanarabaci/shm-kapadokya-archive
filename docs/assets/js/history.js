/**
 * Tarihçe sayfası: seçilen tarihe (Türkiye saati) göre arşivden kayıt gösterir.
 * - O gün için kayıt varsa hepsi (en yeni önce) + her kaydın bir öncekine göre farkları
 * - O gün için kayıt yoksa: "değişiklik yok" + o tarihte yürürlükte olan son durum
 * - "Ayın tüm kayıtları" seçiliyse aydaki tüm kayıtlar listelenir
 */
(function () {
  'use strict';

  var S = window.SHM;

  var dateInput = document.getElementById('date');
  var monthSelect = document.getElementById('month');
  var todayButton = document.getElementById('today');
  var wholeMonthBox = document.getElementById('wholeMonth');
  var summaryEl = document.getElementById('summary');
  var timelineEl = document.getElementById('timeline');

  var indexData = null;       // data/index.json
  var monthCache = {};        // "2027-01" -> { month, snapshots: [] }

  function todayKey() {
    return S.trDateKey(new Date());
  }

  function findMonthMeta(monthKey) {
    if (!indexData || !indexData.months) return null;
    return indexData.months.find(function (m) { return m.month === monthKey; }) || null;
  }

  function loadMonth(monthKey) {
    if (monthCache[monthKey]) return Promise.resolve(monthCache[monthKey]);
    var meta = findMonthMeta(monthKey);
    if (!meta) return Promise.resolve(null);
    return S.getJson('data/' + meta.file).then(function (data) {
      monthCache[monthKey] = data;
      return data;
    });
  }

  function fillMonthSelect(selectedKey) {
    monthSelect.innerHTML = '';
    if (!indexData || !indexData.months || !indexData.months.length) {
      monthSelect.innerHTML = '<option value="">— kayıt yok —</option>';
      return;
    }
    indexData.months.forEach(function (m) {
      var option = document.createElement('option');
      option.value = m.month;
      option.textContent = S.monthLabel(m.month) + ' (' + m.count + ' kayıt)';
      monthSelect.appendChild(option);
    });
    if (selectedKey && findMonthMeta(selectedKey)) {
      monthSelect.value = selectedKey;
    }
  }

  function renderSnapshot(snapshot, prev) {
    var changes = prev ? S.diffSnapshots(prev, snapshot) : [];
    return S.renderSnapshotCard(snapshot, { changes: changes });
  }

  function renderForDate(dateKey) {
    var monthKey = dateKey.slice(0, 7);
    if (!findMonthMeta(monthKey)) {
      summaryEl.innerHTML = '';
      timelineEl.innerHTML =
        '<div class="info-box"><strong>' + dateKey + '</strong> için arşivde kayıt yok. ' +
        'Bu ay toplayıcı çalışmaya başlamamış ya da o ay hiç kayıt değişmemiş olabilir. ' +
        'Arşiv, toplayıcının ilk çalıştığı tarihten itibaren tutulur.</div>';
      return;
    }

    loadMonth(monthKey).then(function (data) {
      if (!data || !data.snapshots || !data.snapshots.length) {
        timelineEl.innerHTML = '<div class="info-box">Bu ay için kayıt bulunamadı.</div>';
        return;
      }
      var snapshots = data.snapshots; // kronolojik (eski → yeni)

      if (wholeMonthBox.checked) {
        renderWholeMonth(snapshots, monthKey);
        return;
      }

      // Seçili güne (TSİ) düşen kayıtlar
      var dayItems = [];
      snapshots.forEach(function (snapshot, i) {
        if (S.trDateKey(new Date(snapshot.capturedAt)) === dateKey) {
          dayItems.push({ snapshot: snapshot, prev: i > 0 ? snapshots[i - 1] : null });
        }
      });

      if (dayItems.length) {
        summaryEl.innerHTML =
          '<div class="info-box"><strong>' + dateKey + '</strong> tarihinde ' +
          dayItems.length + ' kayıt değişikliği var. En yeni en üstte; her kartın içindeki ' +
          '"Önceki kayda göre" bölümünde o andaki değişiklikler listelenir.</div>';
        timelineEl.innerHTML = dayItems.slice().reverse().map(function (item) {
          return renderSnapshot(item.snapshot, item.prev);
        }).join('');
        return;
      }

      // O gün kayıt yok: o tarihte yürürlükte olan son durumu göster
      var lastIndex = -1;
      snapshots.forEach(function (snapshot, i) {
        if (S.trDateKey(new Date(snapshot.capturedAt)) <= dateKey) lastIndex = i;
      });

      if (lastIndex === -1) {
        summaryEl.innerHTML = '';
        timelineEl.innerHTML =
          '<div class="info-box">Seçilen tarihten önceki en son kayda kadar arşiv kapsamıyor. ' +
          'İlk kayıt: <strong>' + S.fmtTRT(snapshots[0].capturedAt) + '</strong> (TSİ).</div>';
        return;
      }

      var last = snapshots[lastIndex];
      summaryEl.innerHTML =
        '<div class="info-box"><strong>' + dateKey + '</strong> tarihinde bayraklarında ' +
        'kaydedilebilir bir değişiklik <strong>yok</strong>. O gün yürürlükte olan son durum ' +
        'aşağıdadır (kaydı: <strong>' + S.fmtTRT(last.capturedAt) + '</strong>, TSİ).</div>';
      var prev = lastIndex > 0 ? snapshots[lastIndex - 1] : null;
      timelineEl.innerHTML = renderSnapshot(last, prev);
    });
  }

  function renderWholeMonth(snapshots, monthKey) {
    summaryEl.innerHTML =
      '<div class="info-box"><strong>' + S.monthLabel(monthKey) + '</strong> ayındaki tüm ' +
      'kayıtlar (' + snapshots.length + '). En yeni en üstte.</div>';
    timelineEl.innerHTML = snapshots.slice().reverse().map(function (snapshot, revIndex) {
      var realIndex = snapshots.length - 1 - revIndex;
      var prev = realIndex > 0 ? snapshots[realIndex - 1] : null;
      return renderSnapshot(snapshot, prev);
    }).join('');
  }

  function onDateChange() {
    var dateKey = dateInput.value || todayKey();
    var monthKey = dateKey.slice(0, 7);
    if (findMonthMeta(monthKey)) monthSelect.value = monthKey;
    renderForDate(dateKey);
  }

  function init() {
    dateInput.value = todayKey();
    dateInput.max = todayKey();

    S.getJson('data/index.json')
      .then(function (index) {
        indexData = index;
        var latestMonth = index.months && index.months[0];
        fillMonthSelect(latestMonth ? latestMonth.month : null);
        renderForDate(dateInput.value);
      })
      .catch(function (error) {
        summaryEl.innerHTML = '';
        timelineEl.innerHTML =
          '<div class="info-box">Arşiv indeksi okunamadı: ' + S.escapeHtml(error.message) +
          '. Henüz hiç kayıt oluşmamış olabilir.</div>';
      });

    dateInput.addEventListener('change', onDateChange);

    monthSelect.addEventListener('change', function () {
      var monthKey = monthSelect.value;
      if (!monthKey) return;
      // Ay değişince o ayın 1. gününü (ya da bugünü, ay buysa) göster
      var today = todayKey();
      var dateKey = today.slice(0, 7) === monthKey ? today : monthKey + '-01';
      dateInput.value = dateKey;
      renderForDate(dateKey);
    });

    todayButton.addEventListener('click', function () {
      dateInput.value = todayKey();
      onDateChange();
    });

    wholeMonthBox.addEventListener('change', onDateChange);
  }

  init();
})();
