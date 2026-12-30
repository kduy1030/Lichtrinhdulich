(function () {
  window.TripApp = window.TripApp || {};
  const { CATEGORIES, TILE_LAYERS } = window.TripApp.Constants;
  const {
    escapeHtml, getCategoryInfo, parseCoordinates, validateLatLng, uid, getGoogleMapsUrl
  } = window.TripApp.Utils;

  let map = null;
  let baseLayer = null;
  let labelOverlay = null;
  let markersLayer = null;
  let markerMap = {};
  let pinMode = false;
  let selectedPinId = null;
  let currentLayerKey = 'satellite-labels';
  let currentTripFitted = null;

  function initMap() {
    document.getElementById('btn-toggle-pin-mode').addEventListener('click', togglePinMode);
    document.getElementById('btn-cancel-pin-mode').addEventListener('click', () => setPinMode(false));
    document.getElementById('btn-add-pin-coord').addEventListener('click', () => openPinModal(null, null));
    document.getElementById('map-layer-select').addEventListener('change', function (e) {
      applyBaseLayer(e.target.value);
    });
    document.getElementById('btn-map-fit').addEventListener('click', fitAllPins);

    document.getElementById('map-drawer-handle').addEventListener('click', function (e) {
      if (window.innerWidth >= 860) return;
      document.getElementById('map-drawer').classList.toggle('collapsed');
      setTimeout(() => { if (map) map.invalidateSize(); }, 220);
    });
  }

  function ensureLeaflet() {
    if (map) return true;
    if (typeof L === 'undefined') {
      document.getElementById('leaflet-map').innerHTML =
        '<div style="padding:24px;color:var(--mint);text-align:center;">Không tải được thư viện bản đồ Leaflet (cần kết nối Internet để xem ảnh vệ tinh Esri).</div>';
      return false;
    }

    map = L.map('leaflet-map', {
      center: [20.2564, 105.935],
      zoom: 12,
      zoomControl: true
    });
    markersLayer = L.layerGroup().addTo(map);
    applyBaseLayer(currentLayerKey);

    map.on('click', function (e) {
      if (!pinMode) return;
      const coords = validateLatLng(e.latlng.lat, e.latlng.lng);
      setPinMode(false);
      if (coords) openPinModal(null, coords);
    });

    return true;
  }

  function applyBaseLayer(key) {
    currentLayerKey = key;
    if (!map) return;
    if (baseLayer) { map.removeLayer(baseLayer); baseLayer = null; }
    if (labelOverlay) { map.removeLayer(labelOverlay); labelOverlay = null; }

    if (key === 'street') {
      baseLayer = L.tileLayer(TILE_LAYERS.street.url, {
        attribution: TILE_LAYERS.street.attribution,
        maxZoom: TILE_LAYERS.street.maxZoom
      }).addTo(map);
    } else {
      baseLayer = L.tileLayer(TILE_LAYERS.satellite.url, {
        attribution: TILE_LAYERS.satellite.attribution,
        maxZoom: TILE_LAYERS.satellite.maxZoom
      }).addTo(map);
      if (key === 'satellite-labels') {
        labelOverlay = L.tileLayer(TILE_LAYERS.labels.url, {
          maxZoom: TILE_LAYERS.labels.maxZoom,
          opacity: 0.92
        }).addTo(map);
      }
    }
  }

  function setPinMode(enabled) {
    pinMode = !!enabled;
    const btn = document.getElementById('btn-toggle-pin-mode');
    const hint = document.getElementById('pin-mode-hint');
    btn.classList.toggle('pin-mode-active', pinMode);
    btn.textContent = pinMode ? 'Đang chờ chạm...' : '+ Chạm để ghim';
    hint.classList.toggle('hidden', !pinMode);
    const mapEl = document.getElementById('leaflet-map');
    if (mapEl) mapEl.style.cursor = pinMode ? 'crosshair' : '';
  }

  function togglePinMode() {
    setPinMode(!pinMode);
  }

  function render() {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    const ok = ensureLeaflet();

    // Đảm bảo thứ tự liên tục 1..N
    trip.mapPins.sort((a, b) => (a.order || 999) - (b.order || 999));
    trip.mapPins.forEach((p, idx) => { p.order = idx + 1; });

    renderDrawerList(trip);

    if (!ok) return;
    markersLayer.clearLayers();
    markerMap = {};

    trip.mapPins.forEach(pin => {
      const cat = getCategoryInfo(pin.category);
      const isSelected = pin.id === selectedPinId;
      const icon = L.divIcon({
        className: 'pin-marker-wrap',
        html: '<div class="pin-number-marker ' + cat.pinClass + (isSelected ? ' selected' : '') + '">' + pin.order + '</div>',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16]
      });

      const marker = L.marker([pin.lat, pin.lng], {
        icon,
        draggable: true,
        autoPan: true
      }).addTo(markersLayer);

      const linkedEvents = trip.events.filter(ev => ev.linkedPinId === pin.id);
      const popupHtml =
        '<div class="pin-popup">' +
          '<div class="pin-popup-head">' +
            '<span class="pin-popup-num">' + pin.order + '</span>' +
            '<span class="pin-popup-title">' + escapeHtml(pin.name) + '</span>' +
          '</div>' +
          (pin.area ? '<div>' + escapeHtml(pin.area) + '</div>' : '') +
          '<div class="pin-popup-coord">' + pin.lat.toFixed(6) + ', ' + pin.lng.toFixed(6) + '</div>' +
          (pin.note ? '<div style="margin-top:3px;color:var(--text-muted);">' + escapeHtml(pin.note) + '</div>' : '') +
          (linkedEvents.length
            ? '<div class="pin-popup-links">' +
                linkedEvents.map(ev =>
                  '<button type="button" class="pin-ev-link" data-jump-ev="' + escapeHtml(ev.id) + '">' +
                  'N' + ev.day + ' ' + escapeHtml(ev.start) + ' · ' + escapeHtml(ev.title.slice(0, 20)) + (ev.title.length > 20 ? '…' : '') +
                  '</button>'
                ).join('') +
              '</div>'
            : '') +
          '<div class="pin-popup-actions">' +
            '<button type="button" class="mini-btn" data-edit-pin="' + escapeHtml(pin.id) + '">Sửa ghim</button>' +
            '<a class="mini-btn" style="text-decoration:none;" href="' + getGoogleMapsUrl(pin.lat, pin.lng) + '" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>' +
          '</div>' +
        '</div>';

      marker.bindPopup(popupHtml);

      marker.on('click', () => {
        selectedPinId = pin.id;
        highlightDrawerRow(pin.id);
      });

      marker.on('popupopen', (ev) => {
        const node = ev.popup.getElement();
        if (!node) return;
        const editBtn = node.querySelector('[data-edit-pin]');
        if (editBtn) {
          editBtn.addEventListener('click', () => {
            map.closePopup();
            openPinModal(pin, null);
          });
        }
        node.querySelectorAll('[data-jump-ev]').forEach(btn => {
          btn.addEventListener('click', () => {
            window.TripApp.App.jumpToEvent(btn.getAttribute('data-jump-ev'));
          });
        });
      });

      marker.on('dragend', function () {
        const pos = marker.getLatLng();
        const valid = validateLatLng(pos.lat, pos.lng);
        if (!valid) return;
        pin.lat = valid.lat;
        pin.lng = valid.lng;
        window.TripApp.Store.upsertTrip(trip);
        window.TripApp.UI.toast('Đã cập nhật tọa độ ghim #' + pin.order);
        render();
      });

      markerMap[pin.id] = marker;
    });

    setTimeout(() => {
      if (!map) return;
      map.invalidateSize();
      if (currentTripFitted !== trip.id) {
        fitAllPins();
        currentTripFitted = trip.id;
      }
    }, 120);
  }

  function renderDrawerList(trip) {
    document.getElementById('map-pin-count').textContent = trip.mapPins.length + ' điểm ghim';
    const listEl = document.getElementById('map-pin-list');

    if (trip.mapPins.length === 0) {
      listEl.innerHTML =
        '<div style="text-align:center;color:var(--text-muted);padding:16px 8px;font-size:12px;">' +
        'Chưa có điểm ghim nào. Bấm <strong>+ Chạm để ghim</strong> hoặc <strong>Nhập tọa độ</strong> để thêm.' +
        '</div>';
      return;
    }

    listEl.innerHTML = trip.mapPins.map((pin, idx) => {
      const cat = getCategoryInfo(pin.category);
      const linkedEvents = trip.events.filter(ev => ev.linkedPinId === pin.id);
      return (
        '<div class="pin-row ' + (selectedPinId === pin.id ? 'active' : '') + '" data-pin-id="' + escapeHtml(pin.id) + '">' +
          '<div class="pin-row-badge ' + cat.pinClass + '">' + pin.order + '</div>' +
          '<div class="pin-row-info">' +
            '<div class="pin-row-title">' + escapeHtml(pin.name) + '</div>' +
            '<div class="pin-row-meta">' + pin.lat.toFixed(5) + ', ' + pin.lng.toFixed(5) + '</div>' +
            (linkedEvents.length
              ? '<div class="pin-row-links">' +
                  linkedEvents.map(ev =>
                    '<button type="button" class="pin-ev-link" data-jump-ev="' + escapeHtml(ev.id) + '">N' + ev.day + ' ' + escapeHtml(ev.start) + '</button>'
                  ).join('') +
                '</div>'
              : '') +
          '</div>' +
          '<div class="pin-row-controls">' +
            '<div class="pin-order-btns">' +
              '<button type="button" class="mini-btn" data-move="up" data-id="' + escapeHtml(pin.id) + '" ' + (idx === 0 ? 'disabled' : '') + ' title="Giảm số thứ tự">↑</button>' +
              '<button type="button" class="mini-btn" data-move="down" data-id="' + escapeHtml(pin.id) + '" ' + (idx === trip.mapPins.length - 1 ? 'disabled' : '') + ' title="Tăng số thứ tự">↓</button>' +
            '</div>' +
            '<button type="button" class="mini-btn" data-edit="' + escapeHtml(pin.id) + '">Sửa</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    listEl.querySelectorAll('.pin-row').forEach(row => {
      row.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        focusPin(row.getAttribute('data-pin-id'));
      });
    });
    listEl.querySelectorAll('[data-jump-ev]').forEach(btn => {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        window.TripApp.App.jumpToEvent(btn.getAttribute('data-jump-ev'));
      });
    });
    listEl.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const pin = trip.mapPins.find(p => p.id === btn.getAttribute('data-edit'));
        if (pin) openPinModal(pin, null);
      });
    });
    listEl.querySelectorAll('[data-move]').forEach(btn => {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        movePin(btn.getAttribute('data-id'), btn.getAttribute('data-move'));
      });
    });
  }

  function highlightDrawerRow(pinId) {
    document.querySelectorAll('.pin-row').forEach(r => {
      r.classList.toggle('active', r.getAttribute('data-pin-id') === pinId);
    });
  }

  function movePin(pinId, dir) {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    const idx = trip.mapPins.findIndex(p => p.id === pinId);
    if (idx < 0) return;
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= trip.mapPins.length) return;
    const temp = trip.mapPins[idx];
    trip.mapPins[idx] = trip.mapPins[target];
    trip.mapPins[target] = temp;
    trip.mapPins.forEach((p, i) => { p.order = i + 1; });
    window.TripApp.Store.upsertTrip(trip);
    render();
  }

  function fitAllPins() {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!map || !trip || trip.mapPins.length === 0) return;
    if (trip.mapPins.length === 1) {
      map.setView([trip.mapPins[0].lat, trip.mapPins[0].lng], 15);
      return;
    }
    const bounds = L.latLngBounds(trip.mapPins.map(p => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }

  function focusPin(pinId) {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    const pin = trip.mapPins.find(p => p.id === pinId);
    if (!pin) return;
    selectedPinId = pin.id;
    render();
    setTimeout(() => {
      if (!map) return;
      map.invalidateSize();
      map.setView([pin.lat, pin.lng], Math.max(map.getZoom(), 15), { animate: true });
      const marker = markerMap[pin.id];
      if (marker) marker.openPopup();
    }, 150);
  }

  function openPinModal(existingPin, presetCoords) {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    const isEdit = !!existingPin;
    const nextOrder = trip.mapPins.length + 1;
    const pin = existingPin || {
      order: nextOrder,
      name: '',
      area: '',
      lat: presetCoords ? presetCoords.lat : 20.2564,
      lng: presetCoords ? presetCoords.lng : 105.9182,
      category: 'Vé tham quan',
      note: ''
    };

    const catOpts = CATEGORIES.map(c =>
      '<option value="' + escapeHtml(c.key) + '" ' + (pin.category === c.key ? 'selected' : '') + '>' + escapeHtml(c.label) + '</option>'
    ).join('');

    const { bodyEl, footerEl, close } = window.TripApp.UI.openModal({
      title: isEdit ? 'Chỉnh sửa ghim #' + pin.order : 'Thêm điểm ghim mới (#' + nextOrder + ')',
      bodyHtml:
        '<div id="pin-form-err" class="form-error hidden"></div>' +
        '<div class="form-field">' +
          '<label for="pin-paste">Dán nhanh tọa độ hoặc link Google Maps</label>' +
          '<input id="pin-paste" class="input" placeholder="VD: 20.2564, 105.9182 hoặc link https://maps..." />' +
          '<p class="form-hint">Tự động tách Vĩ độ & Kinh độ ngay khi dán.</p>' +
        '</div>' +
        '<div class="form-row-2">' +
          '<div class="form-field">' +
            '<label for="pin-lat">Vĩ độ (Lat) *</label>' +
            '<input id="pin-lat" type="number" step="any" class="input" value="' + escapeHtml(pin.lat) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="pin-lng">Kinh độ (Lng) *</label>' +
            '<input id="pin-lng" type="number" step="any" class="input" value="' + escapeHtml(pin.lng) + '" />' +
          '</div>' +
        '</div>' +
        '<div class="form-row-2">' +
          '<div class="form-field">' +
            '<label for="pin-order">Số thứ tự</label>' +
            '<input id="pin-order" type="number" min="1" max="' + (isEdit ? trip.mapPins.length : nextOrder) + '" class="input" value="' + escapeHtml(pin.order) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="pin-cat">Phân loại màu</label>' +
            '<select id="pin-cat" class="select">' + catOpts + '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="pin-name">Tên địa điểm *</label>' +
          '<input id="pin-name" class="input" value="' + escapeHtml(pin.name) + '" placeholder="VD: Hang Múa (Đỉnh Ngọa Long)" />' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="pin-area">Khu vực / Địa chỉ</label>' +
          '<input id="pin-area" class="input" value="' + escapeHtml(pin.area || '') + '" placeholder="VD: Thôn Khê Đầu Hạ, Nam Hoa Lư" />' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="pin-note">Ghi chú</label>' +
          '<textarea id="pin-note" class="textarea" placeholder="Vé gửi xe, lưu ý giờ mở cửa...">' + escapeHtml(pin.note || '') + '</textarea>' +
        '</div>',
      footerHtml:
        (isEdit ? '<button type="button" class="btn btn-danger btn-sm" data-act="del">Xóa ghim</button><span class="spacer"></span>' : '') +
        '<button type="button" class="btn btn-outline" data-act="cancel">Hủy</button>' +
        '<button type="button" class="btn btn-primary" data-act="save">Lưu ghim</button>'
    });

    const pasteInput = bodyEl.querySelector('#pin-paste');
    pasteInput.addEventListener('input', function () {
      const parsed = parseCoordinates(pasteInput.value);
      if (parsed) {
        bodyEl.querySelector('#pin-lat').value = parsed.lat;
        bodyEl.querySelector('#pin-lng').value = parsed.lng;
      }
    });

    const errEl = bodyEl.querySelector('#pin-form-err');
    footerEl.querySelector('[data-act="cancel"]').addEventListener('click', close);

    const delBtn = footerEl.querySelector('[data-act="del"]');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        trip.mapPins = trip.mapPins.filter(p => p.id !== existingPin.id);
        // Gỡ liên kết sự kiện trỏ tới ghim đã xóa
        trip.events.forEach(ev => {
          if (ev.linkedPinId === existingPin.id) ev.linkedPinId = '';
        });
        trip.mapPins.forEach((p, idx) => { p.order = idx + 1; });
        window.TripApp.Store.upsertTrip(trip);
        if (selectedPinId === existingPin.id) selectedPinId = null;
        close();
        render();
        window.TripApp.UI.toast('Đã xóa ghim');
      });
    }

    footerEl.querySelector('[data-act="save"]').addEventListener('click', function () {
      const name = bodyEl.querySelector('#pin-name').value.trim();
      const valid = validateLatLng(
        parseFloat(bodyEl.querySelector('#pin-lat').value),
        parseFloat(bodyEl.querySelector('#pin-lng').value)
      );
      if (!name) {
        errEl.textContent = 'Vui lòng nhập tên địa điểm.';
        errEl.classList.remove('hidden');
        return;
      }
      if (!valid) {
        errEl.textContent = 'Tọa độ không hợp lệ (Lat: -90..90, Lng: -180..180).';
        errEl.classList.remove('hidden');
        return;
      }

      const targetOrder = Math.max(1, parseInt(bodyEl.querySelector('#pin-order').value, 10) || nextOrder);
      const savedPin = {
        id: isEdit ? existingPin.id : uid('pin'),
        order: targetOrder,
        name,
        area: bodyEl.querySelector('#pin-area').value.trim(),
        lat: valid.lat,
        lng: valid.lng,
        category: getCategoryInfo(bodyEl.querySelector('#pin-cat').value).key,
        note: bodyEl.querySelector('#pin-note').value.trim()
      };

      const others = trip.mapPins.filter(p => p.id !== savedPin.id);
      const insertAt = Math.max(0, Math.min(others.length, targetOrder - 1));
      others.splice(insertAt, 0, savedPin);
      others.forEach((p, idx) => { p.order = idx + 1; });
      trip.mapPins = others;

      selectedPinId = savedPin.id;
      window.TripApp.Store.upsertTrip(trip);
      close();
      render();
      if (map) map.setView([savedPin.lat, savedPin.lng], Math.max(map.getZoom(), 14));
      window.TripApp.UI.toast(isEdit ? 'Đã cập nhật ghim #' + savedPin.order : 'Đã thêm ghim #' + savedPin.order);
    });
  }

  function onTabShown() {
    setTimeout(() => {
      if (map) map.invalidateSize();
    }, 100);
  }

  function resetTripFit() {
    currentTripFitted = null;
    selectedPinId = null;
    setPinMode(false);
  }

  window.TripApp.Map = { initMap, render, focusPin, onTabShown, resetTripFit };
})();
