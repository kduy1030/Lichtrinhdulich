(function () {
  window.TripApp = window.TripApp || {};
  const { CATEGORIES, DAY_MIN_END, MAX_VISIBLE_DAYS, DEFAULT_HOUR_PX } = window.TripApp.Constants;
  const {
    escapeHtml, formatVND, formatVNDShort, timeToMinutes, minutesToTime,
    isValidTime, getDateInfo, getCategoryInfo, uid, safeNumber
  } = window.TripApp.Utils;

  let hourPx = DEFAULT_HOUR_PX;
  let windowStartDay = 1; // Chỉ số ngày đầu tiên trong cặp tối đa 2 ngày đang xem
  let activeCategory = 'ALL';
  let hasAutoScrolled = false;
  let lastTripId = null;

  function initCalendar() {
    document.getElementById('btn-cal-prev').addEventListener('click', function () {
      windowStartDay = Math.max(1, windowStartDay - MAX_VISIBLE_DAYS);
      render();
    });
    document.getElementById('btn-cal-next').addEventListener('click', function () {
      const trip = window.TripApp.App.getCurrentTrip();
      if (!trip) return;
      const maxStart = Math.max(1, trip.daysCount - (trip.daysCount >= 2 ? 1 : 0));
      windowStartDay = Math.min(maxStart, windowStartDay + MAX_VISIBLE_DAYS);
      render();
    });
    document.getElementById('cal-zoom-select').addEventListener('change', function (e) {
      hourPx = parseInt(e.target.value, 10) || DEFAULT_HOUR_PX;
      render();
    });
    document.getElementById('btn-cal-add-day').addEventListener('click', function () {
      const trip = window.TripApp.App.getCurrentTrip();
      if (!trip) return;
      trip.daysCount = Math.min(30, trip.daysCount + 1);
      window.TripApp.Store.upsertTrip(trip);
      windowStartDay = Math.max(1, trip.daysCount - 1);
      window.TripApp.App.refreshHeader();
      render();
      window.TripApp.UI.toast('Đã thêm Ngày ' + trip.daysCount);
    });
    document.getElementById('btn-fab-add-event').addEventListener('click', function () {
      openEventModal(null, { day: windowStartDay, start: '09:00', end: '10:30' });
    });
  }

  function resetForTrip(tripId) {
    if (tripId !== lastTripId) {
      windowStartDay = 1;
      activeCategory = 'ALL';
      hasAutoScrolled = false;
      lastTripId = tripId;
    }
  }

  function getVisibleDays(trip) {
    if (trip.daysCount <= 1) {
      windowStartDay = 1;
      return [1];
    }
    const maxStart = Math.max(1, trip.daysCount - 1);
    if (windowStartDay > maxStart) windowStartDay = maxStart;
    if (windowStartDay < 1) windowStartDay = 1;
    return [windowStartDay, windowStartDay + 1];
  }

  // Thuật toán xếp cột không chồng lấn cho sự kiện trùng giờ (KHÔNG cảnh báo, KHÔNG đẩy giờ)
  function layoutOverlapColumns(dayEvents) {
    const items = dayEvents.map(ev => {
      const s = timeToMinutes(ev.start);
      let e = timeToMinutes(ev.end);
      if (e <= s) e = Math.min(DAY_MIN_END, s + 30);
      return { ev, start: s, end: Math.min(DAY_MIN_END, e), col: 0, totalCols: 1 };
    }).sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

    const clusters = [];
    let currentCluster = [];
    let clusterEnd = -1;

    items.forEach(item => {
      if (currentCluster.length === 0 || item.start < clusterEnd) {
        currentCluster.push(item);
        clusterEnd = Math.max(clusterEnd, item.end);
      } else {
        clusters.push(currentCluster);
        currentCluster = [item];
        clusterEnd = item.end;
      }
    });
    if (currentCluster.length) clusters.push(currentCluster);

    clusters.forEach(cluster => {
      const colEnds = [];
      cluster.forEach(item => {
        let placed = false;
        for (let c = 0; c < colEnds.length; c++) {
          if (item.start >= colEnds[c]) {
            item.col = c;
            colEnds[c] = item.end;
            placed = true;
            break;
          }
        }
        if (!placed) {
          item.col = colEnds.length;
          colEnds.push(item.end);
        }
      });
      const total = colEnds.length;
      cluster.forEach(item => { item.totalCols = total; });
    });

    return items;
  }

  function render() {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    resetForTrip(trip.id);

    const visibleDays = getVisibleDays(trip);
    const singleDay = visibleDays.length === 1;
    const rangeLabel = singleDay
      ? 'Ngày ' + visibleDays[0] + '/' + trip.daysCount
      : 'Ngày ' + visibleDays[0] + ' – ' + visibleDays[1] + ' / ' + trip.daysCount;
    document.getElementById('cal-range-label').textContent = rangeLabel;
    document.getElementById('btn-cal-prev').disabled = visibleDays[0] <= 1;
    document.getElementById('btn-cal-next').disabled = visibleDays[visibleDays.length - 1] >= trip.daysCount;

    // 1. Thanh chi phí nhóm & lọc phân loại
    const totalTripCost = trip.events.reduce((s, e) => s + (Number(e.groupCost) || 0), 0);
    const visibleCost = trip.events
      .filter(e => visibleDays.includes(e.day))
      .reduce((s, e) => s + (Number(e.groupCost) || 0), 0);
    const perPerson = trip.membersCount > 0 ? Math.round(totalTripCost / trip.membersCount) : totalTripCost;

    const catSums = {};
    CATEGORIES.forEach(c => { catSums[c.key] = 0; });
    trip.events.forEach(e => {
      const k = catSums.hasOwnProperty(e.category) ? e.category : 'Khác';
      catSums[k] += (Number(e.groupCost) || 0);
    });

    const costBar = document.getElementById('cal-cost-bar');
    costBar.innerHTML =
      '<div class="cost-totals-row">' +
        '<div class="cost-total-main">Chi phí nhóm: <strong>' + escapeHtml(formatVND(totalTripCost)) + '</strong></div>' +
        '<div class="cost-total-sub">' +
          escapeHtml(formatVND(perPerson)) + '/người • ' +
          visibleDays.length + ' ngày xem: ' + escapeHtml(formatVND(visibleCost)) +
        '</div>' +
      '</div>' +
      '<div class="cat-filter-row">' +
        '<button type="button" class="cat-chip ' + (activeCategory === 'ALL' ? 'active' : '') + '" data-cat="ALL">Tất cả (' + trip.events.length + ')</button>' +
        CATEGORIES.map(c => {
          const cnt = trip.events.filter(e => e.category === c.key).length;
          if (cnt === 0 && c.key === 'Khác') return '';
          return '<button type="button" class="cat-chip ' + (activeCategory === c.key ? 'active' : '') + '" data-cat="' + escapeHtml(c.key) + '">' +
            '<span class="cat-dot" style="background:' + c.dot + '"></span>' +
            escapeHtml(c.label) + (catSums[c.key] ? ' · ' + escapeHtml(formatVNDShort(catSums[c.key])) : '') +
            '</button>';
        }).join('') +
      '</div>';

    costBar.querySelectorAll('.cat-chip').forEach(btn => {
      btn.addEventListener('click', function () {
        const cat = btn.getAttribute('data-cat');
        activeCategory = (activeCategory === cat && cat !== 'ALL') ? 'ALL' : cat;
        render();
      });
    });

    // 2. Header cột ngày
    const headRow = document.getElementById('cal-head-row');
    headRow.classList.toggle('single-day', singleDay);
    headRow.innerHTML = '<div class="cal-tz-cell">GMT+7</div>' +
      visibleDays.map(dayNum => {
        const info = getDateInfo(trip.startDate, dayNum);
        const daySum = trip.events
          .filter(e => e.day === dayNum)
          .reduce((s, e) => s + (Number(e.groupCost) || 0), 0);
        return '<div class="cal-day-head ' + (info.isToday ? 'is-today' : '') + '">' +
          '<span class="cal-day-dow">Ngày ' + dayNum + (trip.startDate ? ' · ' + escapeHtml(info.dow) : '') + '</span>' +
          '<span class="cal-day-num">' + escapeHtml(info.dayNum) + '</span>' +
          '<span class="cal-day-cost">' + (daySum ? escapeHtml(formatVNDShort(daySum)) : '0 đ') + '</span>' +
          '</div>';
      }).join('');

    // 3. Lưới 00:00 -> 23:59 (đúng 24h)
    const totalHeight = 24 * hourPx;
    const pxPerMin = hourPx / 60;
    const grid = document.getElementById('cal-grid');
    grid.classList.toggle('single-day', singleDay);
    grid.style.height = totalHeight + 'px';

    let timeColHtml = '<div class="cal-time-col" style="height:' + totalHeight + 'px;">';
    for (let h = 0; h < 24; h++) {
      const top = h * hourPx;
      const lbl = String(h).padStart(2, '0') + ':00';
      timeColHtml += '<div class="cal-hour-label" style="top:' + top + 'px;">' + (h === 0 ? '' : lbl) + '</div>';
    }
    timeColHtml += '<div class="cal-hour-label" style="top:' + (totalHeight - 10) + 'px;">23:59</div></div>';

    const pinOrderMap = {};
    trip.mapPins.forEach(p => { pinOrderMap[p.id] = p.order; });

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    let colsHtml = '';
    visibleDays.forEach(dayNum => {
      const info = getDateInfo(trip.startDate, dayNum);
      let colInner = '';
      for (let h = 0; h < 24; h++) {
        colInner += '<div class="cal-hour-line" style="top:' + (h * hourPx) + 'px;"></div>';
        colInner += '<div class="cal-half-line" style="top:' + (h * hourPx + hourPx / 2) + 'px;"></div>';
      }
      if (info.isToday) {
        colInner += '<div class="cal-now-line" style="top:' + (nowMin * pxPerMin) + 'px;"></div>';
      }

      const dayEvents = trip.events.filter(e => {
        if (e.day !== dayNum) return false;
        if (activeCategory !== 'ALL' && e.category !== activeCategory) return false;
        return true;
      });

      const laidOut = layoutOverlapColumns(dayEvents);
      laidOut.forEach(item => {
        const ev = item.ev;
        const topPx = item.start * pxPerMin;
        const rawHeight = (item.end - item.start) * pxPerMin;
        const heightPx = Math.max(20, rawHeight);
        const widthPct = 100 / item.totalCols;
        const leftPct = item.col * widthPct;
        const isCompact = heightPx < 36;
        const costText = ev.groupCost > 0 ? formatVNDShort(ev.groupCost) : '';
        const pinOrder = ev.linkedPinId && pinOrderMap[ev.linkedPinId];

        colInner +=
          '<div class="cal-event ' + (isCompact ? 'cal-ev-compact' : '') + '"' +
          ' data-event-id="' + escapeHtml(ev.id) + '"' +
          ' data-cat="' + escapeHtml(ev.category) + '"' +
          ' style="top:' + topPx.toFixed(1) + 'px;height:' + heightPx.toFixed(1) + 'px;' +
          'left:calc(' + leftPct.toFixed(2) + '% + 2px);width:calc(' + widthPct.toFixed(2) + '% - 4px);">' +
            '<div class="cal-ev-title">' + escapeHtml(ev.title) + '</div>' +
            (!isCompact
              ? '<div class="cal-ev-meta">' +
                  '<span class="cal-ev-time">' + escapeHtml(ev.start + '–' + ev.end) + '</span>' +
                  (costText ? '<span class="cal-ev-cost">' + escapeHtml(costText) + '</span>' : '') +
                  (pinOrder ? '<span class="cal-ev-pin-badge">#' + pinOrder + '</span>' : '') +
                '</div>'
              : (costText ? '<span class="cal-ev-cost" style="flex-shrink:0;font-size:9.5px;">' + escapeHtml(costText) + '</span>' : '')) +
          '</div>';
      });

      colsHtml += '<div class="cal-day-col" data-day="' + dayNum + '" style="height:' + totalHeight + 'px;">' + colInner + '</div>';
    });

    grid.innerHTML = timeColHtml + colsHtml;

    // Gắn sự kiện chạm vào event block để sửa trực tiếp
    grid.querySelectorAll('.cal-event').forEach(el => {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        const evId = el.getAttribute('data-event-id');
        const found = trip.events.find(x => x.id === evId);
        if (found) openEventModal(found);
      });
    });

    // Chạm ô trống để tạo mới tại đúng ngày & giờ vừa chạm
    grid.querySelectorAll('.cal-day-col').forEach(col => {
      col.addEventListener('click', function (e) {
        if (e.target.closest('.cal-event')) return;
        const rect = col.getBoundingClientRect();
        const y = Math.max(0, e.clientY - rect.top);
        const clickedMin = Math.floor((y / pxPerMin) / 30) * 30;
        const startMin = Math.max(0, Math.min(1409, clickedMin));
        const endMin = Math.min(DAY_MIN_END, startMin + 60);
        openEventModal(null, {
          day: parseInt(col.getAttribute('data-day'), 10),
          start: minutesToTime(startMin),
          end: minutesToTime(endMin)
        });
      });
    });

    // Tự cuộn tới sự kiện sớm nhất (trừ 1 giờ) ở lần mở đầu tiên
    if (!hasAutoScrolled) {
      const visibleEvs = trip.events.filter(e => visibleDays.includes(e.day));
      const earliest = visibleEvs.length
        ? Math.min.apply(null, visibleEvs.map(e => timeToMinutes(e.start)))
        : 420; // 07:00
      const scrollEl = document.getElementById('cal-scroll');
      const targetY = Math.max(0, (earliest - 60) * pxPerMin);
      requestAnimationFrame(() => { scrollEl.scrollTop = targetY; });
      hasAutoScrolled = true;
    }
  }

  function openEventModal(existingEvent, preset) {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    const isEdit = !!existingEvent;
    const ev = existingEvent || {
      day: (preset && preset.day) || 1,
      start: (preset && preset.start) || '09:00',
      end: (preset && preset.end) || '10:30',
      title: '',
      location: '',
      groupCost: 0,
      category: 'Ăn uống',
      note: '',
      linkedPinId: ''
    };

    const dayOpts = [];
    for (let d = 1; d <= trip.daysCount; d++) {
      const info = getDateInfo(trip.startDate, d);
      dayOpts.push('<option value="' + d + '" ' + (ev.day === d ? 'selected' : '') + '>Ngày ' + d + (trip.startDate ? ' (' + escapeHtml(info.full) + ')' : '') + '</option>');
    }
    const catOpts = CATEGORIES.map(c =>
      '<option value="' + escapeHtml(c.key) + '" ' + (ev.category === c.key ? 'selected' : '') + '>' + escapeHtml(c.label) + '</option>'
    ).join('');
    const pinOpts = '<option value="">— Không liên kết ghim —</option>' +
      trip.mapPins.map(p =>
        '<option value="' + escapeHtml(p.id) + '" ' + (ev.linkedPinId === p.id ? 'selected' : '') + '>#' + p.order + ' ' + escapeHtml(p.name) + '</option>'
      ).join('');

    const { bodyEl, footerEl, close } = window.TripApp.UI.openModal({
      title: isEdit ? 'Chỉnh sửa sự kiện' : 'Thêm sự kiện mới',
      bodyHtml:
        '<div id="ev-form-error" class="form-error hidden"></div>' +
        '<div class="form-field">' +
          '<label for="ev-title">Hoạt động / Điểm đến *</label>' +
          '<input id="ev-title" class="input" value="' + escapeHtml(ev.title) + '" placeholder="VD: Tham quan Cố đô Hoa Lư" />' +
        '</div>' +
        '<div class="form-row-2">' +
          '<div class="form-field">' +
            '<label for="ev-day">Ngày</label>' +
            '<select id="ev-day" class="select">' + dayOpts.join('') + '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="ev-cat">Phân loại</label>' +
            '<select id="ev-cat" class="select">' + catOpts + '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-row-2">' +
          '<div class="form-field">' +
            '<label for="ev-start">Bắt đầu (00:00–23:59)</label>' +
            '<input id="ev-start" type="time" class="input" value="' + escapeHtml(ev.start) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="ev-end">Kết thúc (00:00–23:59)</label>' +
            '<input id="ev-end" type="time" class="input" value="' + escapeHtml(ev.end) + '" />' +
          '</div>' +
        '</div>' +
        '<div class="form-row-2">' +
          '<div class="form-field">' +
            '<label for="ev-cost">Chi phí cả nhóm (VNĐ)</label>' +
            '<input id="ev-cost" type="number" min="0" step="1000" class="input" value="' + escapeHtml(ev.groupCost) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="ev-pin">Ghim bản đồ liên kết</label>' +
            '<select id="ev-pin" class="select">' + pinOpts + '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="ev-loc">Địa chỉ / Khu vực</label>' +
          '<input id="ev-loc" class="input" value="' + escapeHtml(ev.location || '') + '" placeholder="VD: Tây Hoa Lư, Ninh Bình" />' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="ev-note">Chi tiết & Lưu ý</label>' +
          '<textarea id="ev-note" class="textarea" placeholder="Vé, gửi xe, lưu ý giờ giấc...">' + escapeHtml(ev.note || '') + '</textarea>' +
        '</div>' +
        (isEdit && ev.linkedPinId
          ? '<button type="button" class="btn btn-outline btn-sm" id="btn-jump-pin" style="align-self:flex-start;">⌖ Xem điểm này trên bản đồ</button>'
          : ''),
      footerHtml:
        (isEdit ? '<button type="button" class="btn btn-danger btn-sm" data-act="delete">Xóa</button><span class="spacer"></span>' : '') +
        '<button type="button" class="btn btn-outline" data-act="cancel">Hủy</button>' +
        '<button type="button" class="btn btn-primary" data-act="save">Lưu</button>'
    });

    const errEl = bodyEl.querySelector('#ev-form-error');
    const jumpBtn = bodyEl.querySelector('#btn-jump-pin');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', function () {
        const pinId = bodyEl.querySelector('#ev-pin').value;
        close();
        if (pinId) window.TripApp.App.jumpToPin(pinId);
      });
    }

    footerEl.querySelector('[data-act="cancel"]').addEventListener('click', close);
    const delBtn = footerEl.querySelector('[data-act="delete"]');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        trip.events = trip.events.filter(x => x.id !== existingEvent.id);
        window.TripApp.Store.upsertTrip(trip);
        close();
        render();
        window.TripApp.App.refreshHeader();
        window.TripApp.UI.toast('Đã xóa sự kiện');
      });
    }

    footerEl.querySelector('[data-act="save"]').addEventListener('click', function () {
      const title = bodyEl.querySelector('#ev-title').value.trim();
      const start = bodyEl.querySelector('#ev-start').value.trim();
      const end = bodyEl.querySelector('#ev-end').value.trim();

      if (!title) {
        errEl.textContent = 'Vui lòng nhập tên hoạt động.';
        errEl.classList.remove('hidden');
        return;
      }
      if (!isValidTime(start) || !isValidTime(end)) {
        errEl.textContent = 'Giờ phải đúng định dạng HH:MM trong khoảng 00:00 – 23:59.';
        errEl.classList.remove('hidden');
        return;
      }
      if (timeToMinutes(end) <= timeToMinutes(start)) {
        errEl.textContent = 'Giờ kết thúc phải lớn hơn giờ bắt đầu (tối đa 23:59 trong ngày).';
        errEl.classList.remove('hidden');
        return;
      }

      const day = Math.max(1, Math.min(trip.daysCount, parseInt(bodyEl.querySelector('#ev-day').value, 10) || 1));
      const payload = {
        id: isEdit ? existingEvent.id : uid('ev'),
        day,
        start,
        end,
        title,
        category: getCategoryInfo(bodyEl.querySelector('#ev-cat').value).key,
        groupCost: safeNumber(bodyEl.querySelector('#ev-cost').value),
        linkedPinId: bodyEl.querySelector('#ev-pin').value,
        location: bodyEl.querySelector('#ev-loc').value.trim(),
        note: bodyEl.querySelector('#ev-note').value.trim()
      };

      if (isEdit) {
        const idx = trip.events.findIndex(x => x.id === existingEvent.id);
        if (idx >= 0) trip.events[idx] = payload;
      } else {
        trip.events.push(payload);
      }

      window.TripApp.Store.upsertTrip(trip);
      close();
      // Đảm bảo đang xem đúng cặp ngày chứa sự kiện vừa lưu
      if (day < windowStartDay || day > windowStartDay + 1) {
        windowStartDay = Math.max(1, Math.min(trip.daysCount - 1, day));
      }
      render();
      window.TripApp.App.refreshHeader();
      window.TripApp.UI.toast(isEdit ? 'Đã cập nhật lịch trình' : 'Đã thêm sự kiện');
    });
  }

  function focusEvent(eventId) {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    const ev = trip.events.find(e => e.id === eventId);
    if (!ev) return;

    if (trip.daysCount > 1) {
      windowStartDay = Math.max(1, Math.min(trip.daysCount - 1, ev.day));
    } else {
      windowStartDay = 1;
    }
    activeCategory = 'ALL';
    hasAutoScrolled = true;
    render();

    requestAnimationFrame(() => {
      const pxPerMin = hourPx / 60;
      const scrollEl = document.getElementById('cal-scroll');
      scrollEl.scrollTop = Math.max(0, (timeToMinutes(ev.start) - 45) * pxPerMin);
      const block = document.querySelector('.cal-event[data-event-id="' + (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(eventId) : eventId) + '"]');
      if (block) {
        block.classList.remove('highlight-pulse');
        void block.offsetWidth;
        block.classList.add('highlight-pulse');
      }
    });
  }

  window.TripApp.Calendar = { initCalendar, render, openEventModal, focusEvent, resetForTrip };
})();
