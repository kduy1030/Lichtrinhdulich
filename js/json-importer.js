(function () {
  window.TripApp = window.TripApp || {};
  const {
    escapeHtml, normalizeCategory, normalizeTime, isValidTime,
    timeToMinutes, safeNumber, validateLatLng, formatVND, formatTimestamp, uid
  } = window.TripApp.Utils;

  const AI_PROMPT = [
    'Bạn là trợ lý chuẩn hóa dữ liệu lịch trình du lịch. Hãy chuyển bảng Excel / Google Sheet kế hoạch du lịch tôi cung cấp thành DUY NHẤT 1 khối JSON hợp lệ (không thêm giải thích ngoài JSON, không markdown thừa) đúng schema sau để nhập vào web TripBoard:',
    '',
    '{',
    '  "name": "Tên chuyến đi",',
    '  "destination": "Địa điểm chính",',
    '  "startDate": "YYYY-MM-DD",',
    '  "daysCount": 2,',
    '  "membersCount": 4,',
    '  "members": ["Cả nhóm", "Thành viên 1", "Thành viên 2"],',
    '  "note": "Ghi chú tổng quan chuyến đi",',
    '  "mapPins": [',
    '    {',
    '      "order": 1,',
    '      "name": "Tên địa điểm",',
    '      "area": "Khu vực / Địa chỉ",',
    '      "lat": 20.2564,',
    '      "lng": 105.9182,',
    '      "category": "Lưu trú",',
    '      "note": "Ghi chú ghim"',
    '    }',
    '  ],',
    '  "events": [',
    '    {',
    '      "day": 1,',
    '      "start": "08:30",',
    '      "end": "11:00",',
    '      "title": "Hoạt động / Điểm đến",',
    '      "location": "Địa chỉ / Khu vực",',
    '      "groupCost": 250000,',
    '      "category": "Xăng xe",',
    '      "note": "Chi tiết & lưu ý",',
    '      "linkedPinOrder": 1',
    '    }',
    '  ],',
    '  "checklist": [',
    '    {',
    '      "group": "Giấy tờ & Tài chính",',
    '      "text": "CCCD bản gốc",',
    '      "assignee": "Cả nhóm",',
    '      "note": "Mang theo bản gốc",',
    '      "done": false',
    '    }',
    '  ]',
    '}',
    '',
    'Quy tắc bắt buộc:',
    '1. Khung giờ mỗi ngày chỉ trong khoảng "00:00" đến "23:59" (định dạng 24h HH:MM).',
    '2. Nếu có hoạt động vắt qua nửa đêm (VD: 22:00 – 07:30 ngày hôm sau), hãy TÁCH thành 2 mục: ngày X từ "22:00" đến "23:59" (giữ nguyên groupCost) và ngày X+1 từ "00:00" đến "07:30" (groupCost = 0).',
    '3. "groupCost" là số nguyên VNĐ của CẢ NHÓM (không dấu chấm, không chữ "đ").',
    '4. "category" chỉ dùng đúng 1 trong 5 giá trị: "Xăng xe", "Lưu trú", "Ăn uống", "Vé tham quan", "Khác".',
    '5. Không tự bịa tọa độ sai: nếu bảng không có tọa độ, hãy bỏ qua "mapPins" (để mảng []) hoặc ghi rõ tọa độ gần đúng trong "note".',
    '6. "linkedPinOrder" khớp với số "order" trong "mapPins" (nếu có); không liên kết thì để null.',
    '7. Bỏ qua dòng tổng cộng cuối bảng (TỔNG CỘNG CHI PHÍ...), chỉ giữ các dòng hoạt động.',
    '8. Nếu bảng chỉ có lịch trình (chưa có checklist), để "checklist": [].',
    '',
    'Dưới đây là bảng / ảnh kế hoạch du lịch của tôi:'
  ].join('\n');

  function parseAndNormalizeJson(rawText, currentTrip, options) {
    let data;
    try {
      // Gỡ markdown code fence ```json ... ``` nếu người dùng dán nguyên từ AI
      const cleaned = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      data = JSON.parse(cleaned);
    } catch (e) {
      return { error: 'JSON không hợp lệ: ' + e.message };
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { error: 'JSON phải là một đối tượng {...} chứa "events" (và tùy chọn "mapPins", "checklist").' };
    }

    const rawEvents = Array.isArray(data.events) ? data.events : (Array.isArray(data.schedule) ? data.schedule : null);
    if (!rawEvents) {
      return { error: 'Không tìm thấy mảng "events" trong JSON.' };
    }

    const notes = [];
    const pinOrderToId = {};
    let mapPins = [];

    if (Array.isArray(data.mapPins) && (!options.keepPinsIfEmpty || data.mapPins.length > 0)) {
      data.mapPins.forEach((p, idx) => {
        const coords = validateLatLng(Number(p.lat), Number(p.lng));
        if (!coords) {
          notes.push('Bỏ qua ghim "' + (p.name || idx + 1) + '" do thiếu/sai tọa độ.');
          return;
        }
        const order = parseInt(p.order, 10) || (mapPins.length + 1);
        const id = uid('pin');
        pinOrderToId[order] = id;
        mapPins.push({
          id,
          order,
          name: String(p.name || 'Điểm ' + order).trim(),
          area: String(p.area || '').trim(),
          lat: coords.lat,
          lng: coords.lng,
          category: normalizeCategory(p.category),
          note: String(p.note || '').trim()
        });
      });
      mapPins.sort((a, b) => a.order - b.order);
      mapPins.forEach((p, idx) => {
        const oldOrder = p.order;
        p.order = idx + 1;
        pinOrderToId[oldOrder] = p.id;
      });
    } else if (options.keepPinsIfEmpty) {
      mapPins = window.TripApp.Utils.deepClone(currentTrip.mapPins);
      mapPins.forEach(p => { pinOrderToId[p.order] = p.id; });
    }

    let maxDay = Math.max(1, parseInt(data.daysCount, 10) || currentTrip.daysCount || 2);
    const events = [];
    let splitOvernightCount = 0;

    rawEvents.forEach((ev, idx) => {
      if (!ev || typeof ev !== 'object') return;
      const day = Math.max(1, parseInt(ev.day, 10) || 1);
      const start = isValidTime(ev.start) ? normalizeTime(ev.start) : '08:00';
      const end = isValidTime(ev.end) ? normalizeTime(ev.end) : '09:00';
      const title = String(ev.title || ev.activity || 'Hoạt động ' + (idx + 1)).trim();
      const location = String(ev.location || ev.area || '').trim();
      const groupCost = safeNumber(ev.groupCost !== undefined ? ev.groupCost : ev.cost);
      const category = normalizeCategory(ev.category);
      const note = String(ev.note || '').trim();
      const linkedPinId = (ev.linkedPinOrder && pinOrderToId[ev.linkedPinOrder])
        ? pinOrderToId[ev.linkedPinOrder]
        : (ev.linkedPinId && mapPins.some(p => p.id === ev.linkedPinId) ? ev.linkedPinId : '');

      const sMin = timeToMinutes(start);
      const eMin = timeToMinutes(end);
      maxDay = Math.max(maxDay, day);

      if (eMin <= sMin) {
        // Hoạt động vắt qua 23:59 -> tự tách sang 00:00 ngày hôm sau (giữ chi phí ở phần 1)
        splitOvernightCount++;
        events.push({
          id: uid('ev'),
          day,
          start,
          end: '23:59',
          title,
          location,
          groupCost,
          category,
          note: note || ('Qua đêm tới ' + end + ' ngày ' + (day + 1)),
          linkedPinId
        });
        events.push({
          id: uid('ev'),
          day: day + 1,
          start: '00:00',
          end: end === '00:00' ? '00:30' : end,
          title: title + ' (tiếp)',
          location,
          groupCost: 0,
          category,
          note: 'Tiếp nối từ ' + start + ' ngày ' + day,
          linkedPinId
        });
        maxDay = Math.max(maxDay, day + 1);
      } else {
        events.push({
          id: uid('ev'),
          day,
          start,
          end,
          title,
          location,
          groupCost,
          category,
          note,
          linkedPinId
        });
      }
    });

    if (splitOvernightCount > 0) {
      notes.push('Tự tách ' + splitOvernightCount + ' hoạt động qua đêm cho vừa khung 00:00–23:59 (chi phí chỉ tính 1 lần).');
    }

    let checklist = [];
    let checklistGroups = window.TripApp.Utils.deepClone(currentTrip.checklistGroups);
    let members = Array.isArray(data.members) && data.members.length
      ? data.members.map(m => String(m).trim()).filter(Boolean)
      : window.TripApp.Utils.deepClone(currentTrip.members);

    if (Array.isArray(data.checklist) && (!options.keepChecklistIfEmpty || data.checklist.length > 0)) {
      const grpSet = new Set();
      checklist = data.checklist.map(item => {
        const g = String(item.group || 'Khác').trim();
        const a = String(item.assignee || members[0] || 'Cả nhóm').trim();
        grpSet.add(g);
        if (!members.includes(a)) members.push(a);
        return {
          id: uid('ck'),
          group: g,
          text: String(item.text || '').trim(),
          assignee: a,
          note: String(item.note || '').trim(),
          done: !!item.done
        };
      }).filter(i => i.text);
      if (grpSet.size > 0) checklistGroups = Array.from(grpSet);
    } else if (options.keepChecklistIfEmpty) {
      checklist = window.TripApp.Utils.deepClone(currentTrip.checklist);
    }

    const updatedTrip = {
      id: currentTrip.id,
      name: data.name ? String(data.name).trim() : currentTrip.name,
      destination: data.destination !== undefined ? String(data.destination).trim() : currentTrip.destination,
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(data.startDate || '') ? data.startDate : currentTrip.startDate,
      daysCount: maxDay,
      membersCount: Math.max(1, parseInt(data.membersCount, 10) || currentTrip.membersCount || 1),
      members,
      checklistGroups,
      note: data.note !== undefined ? String(data.note).trim() : currentTrip.note,
      events,
      mapPins,
      checklist,
      updatedAt: Date.now()
    };

    const totalCost = events.reduce((s, e) => s + e.groupCost, 0);
    return {
      trip: updatedTrip,
      summary: {
        eventsCount: events.length,
        daysCount: maxDay,
        pinsCount: mapPins.length,
        checklistCount: checklist.length,
        totalCost
      },
      notes
    };
  }

  function exportTripPayload(trip) {
    const pinIdToOrder = {};
    trip.mapPins.forEach(p => { pinIdToOrder[p.id] = p.order; });
    return {
      name: trip.name,
      destination: trip.destination,
      startDate: trip.startDate,
      daysCount: trip.daysCount,
      membersCount: trip.membersCount,
      members: trip.members,
      note: trip.note,
      mapPins: trip.mapPins.map(p => ({
        order: p.order,
        name: p.name,
        area: p.area,
        lat: p.lat,
        lng: p.lng,
        category: p.category,
        note: p.note
      })),
      events: trip.events.map(e => ({
        day: e.day,
        start: e.start,
        end: e.end,
        title: e.title,
        location: e.location,
        groupCost: e.groupCost,
        category: e.category,
        note: e.note,
        linkedPinOrder: e.linkedPinId ? (pinIdToOrder[e.linkedPinId] || null) : null
      })),
      checklist: trip.checklist.map(i => ({
        group: i.group,
        text: i.text,
        assignee: i.assignee,
        note: i.note,
        done: i.done
      }))
    };
  }

  function openJsonModal() {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    let activeSubTab = 'import';
    let parsedPreview = null;

    const { bodyEl, footerEl, close } = window.TripApp.UI.openModal({
      title: 'Nhập / Xuất JSON & Prompt AI',
      maxWidth: '680px',
      bodyHtml:
        '<div class="json-tabs">' +
          '<button type="button" class="json-tab-btn active" data-jt="import">Nhập ghi đè</button>' +
          '<button type="button" class="json-tab-btn" data-jt="prompt">Prompt AI</button>' +
          '<button type="button" class="json-tab-btn" data-jt="history">Khôi phục / Xuất</button>' +
        '</div>' +
        '<div id="json-tab-content" style="display:flex;flex-direction:column;gap:10px;"></div>',
      footerHtml: '<button type="button" class="btn btn-outline" data-act="close">Đóng</button>'
    });

    footerEl.querySelector('[data-act="close"]').addEventListener('click', close);

    const contentEl = bodyEl.querySelector('#json-tab-content');

    function switchTab(tab) {
      activeSubTab = tab;
      bodyEl.querySelectorAll('.json-tab-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-jt') === tab);
      });
      renderSubTab();
    }

    bodyEl.querySelectorAll('.json-tab-btn').forEach(b => {
      b.addEventListener('click', () => switchTab(b.getAttribute('data-jt')));
    });

    function renderSubTab() {
      if (activeSubTab === 'import') {
        parsedPreview = null;
        contentEl.innerHTML =
          '<p class="form-hint">Dán JSON để <strong>ghi đè chuyến đang mở</strong> ("' + escapeHtml(trip.name) + '"). Hệ thống sẽ <strong>tự lưu bản sao khôi phục</strong> ngay trước khi ghi đè.</p>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
            '<label class="btn btn-outline btn-sm" style="cursor:pointer;">' +
              'Chọn file .json<input type="file" id="json-file-input" accept=".json,application/json" style="display:none;" />' +
            '</label>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="btn-go-prompt">Lấy Prompt AI →</button>' +
          '</div>' +
          '<textarea id="json-paste-area" class="textarea textarea-mono" placeholder=\'Dán khối JSON tại đây, ví dụ: { "events": [ ... ] }\'></textarea>' +
          '<label class="checkbox-line"><input type="checkbox" id="opt-keep-pins" checked /> Giữ lại ghim bản đồ hiện tại nếu JSON không có "mapPins"</label>' +
          '<label class="checkbox-line"><input type="checkbox" id="opt-keep-check" checked /> Giữ lại checklist hiện tại nếu JSON không có "checklist"</label>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-outline btn-sm" id="btn-validate-json">Kiểm tra & Xem trước</button>' +
            '<button type="button" class="btn btn-primary btn-sm hidden" id="btn-confirm-overwrite">Xác nhận ghi đè chuyến này</button>' +
          '</div>' +
          '<div id="json-msg-area"></div>';

        const ta = contentEl.querySelector('#json-paste-area');
        const msgArea = contentEl.querySelector('#json-msg-area');
        const confirmBtn = contentEl.querySelector('#btn-confirm-overwrite');

        contentEl.querySelector('#btn-go-prompt').addEventListener('click', () => switchTab('prompt'));
        contentEl.querySelector('#json-file-input').addEventListener('change', function (e) {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = function () {
            ta.value = String(reader.result || '');
            validateNow();
          };
          reader.readAsText(file, 'utf-8');
        });

        function validateNow() {
          const raw = ta.value;
          if (!raw.trim()) {
            msgArea.innerHTML = '<div class="form-error">Bạn chưa dán nội dung JSON.</div>';
            confirmBtn.classList.add('hidden');
            return;
          }
          const res = parseAndNormalizeJson(raw, trip, {
            keepPinsIfEmpty: contentEl.querySelector('#opt-keep-pins').checked,
            keepChecklistIfEmpty: contentEl.querySelector('#opt-keep-check').checked
          });
          if (res.error) {
            parsedPreview = null;
            msgArea.innerHTML = '<div class="form-error">' + escapeHtml(res.error) + '</div>';
            confirmBtn.classList.add('hidden');
            return;
          }
          parsedPreview = res.trip;
          msgArea.innerHTML =
            '<div class="json-preview-box">' +
              '<strong>JSON hợp lệ — sẵn sàng ghi đè "' + escapeHtml(res.trip.name) + '"</strong>' +
              '<div>• ' + res.summary.eventsCount + ' hoạt động (' + res.summary.daysCount + ' ngày)</div>' +
              '<div>• Tổng chi phí nhóm: <strong>' + escapeHtml(formatVND(res.summary.totalCost)) + '</strong></div>' +
              '<div>• ' + res.summary.pinsCount + ' ghim bản đồ • ' + res.summary.checklistCount + ' mục checklist</div>' +
              (res.notes.length ? '<div style="color:#FDEFCF;margin-top:4px;">' + res.notes.map(n => '⚠ ' + escapeHtml(n)).join('<br/>') + '</div>' : '') +
            '</div>';
          confirmBtn.classList.remove('hidden');
        }

        contentEl.querySelector('#btn-validate-json').addEventListener('click', validateNow);
        confirmBtn.addEventListener('click', function () {
          if (!parsedPreview) return;
          window.TripApp.Store.pushSnapshot(trip.id, 'Trước khi ghi đè JSON');
          window.TripApp.Store.upsertTrip(parsedPreview);
          close();
          window.TripApp.App.onTripOverwritten('Đã ghi đè chuyến đi bằng JSON. Bạn có thể bấm "Khôi phục bản cũ" bất cứ lúc nào.');
        });
        return;
      }

      if (activeSubTab === 'prompt') {
        contentEl.innerHTML =
          '<p class="form-hint">Cách dùng: Sao chép prompt bên dưới → dán vào AI kèm ảnh chụp hoặc bảng copy từ Excel/Google Sheet → copy khối JSON AI trả về và dán ở tab <strong>Nhập ghi đè</strong>.</p>' +
          '<textarea id="ai-prompt-box" class="textarea textarea-mono" style="min-height:260px;" readonly>' + escapeHtml(AI_PROMPT) + '</textarea>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="btn-copy-prompt">Sao chép Prompt</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="btn-back-import">Chuyển sang Nhập ghi đè</button>' +
          '</div>';
        contentEl.querySelector('#btn-copy-prompt').addEventListener('click', () => copyText(AI_PROMPT, 'Đã sao chép Prompt AI'));
        contentEl.querySelector('#btn-back-import').addEventListener('click', () => switchTab('import'));
        return;
      }

      // history & export
      const snaps = window.TripApp.Store.getSnapshots(trip.id);
      const exportStr = JSON.stringify(exportTripPayload(trip), null, 2);

      contentEl.innerHTML =
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-dl-json">Tải file .json</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-copy-json">Sao chép JSON hiện tại</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-reset-sample">Nạp lại dữ liệu mẫu Ninh Bình</button>' +
        '</div>' +
        '<div style="border-top:1px solid var(--border-subtle);padding-top:10px;">' +
          '<strong style="color:var(--mint);font-size:13px;">Lịch sử trạng thái có thể khôi phục (' + snaps.length + ')</strong>' +
          '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' +
            (snaps.length === 0
              ? '<p class="form-hint">Chưa có bản snapshot nào. Mỗi khi bạn nhập JSON ghi đè, hệ thống sẽ tự động lưu trạng thái cũ tại đây.</p>'
              : snaps.map(s =>
                  '<div class="snapshot-item">' +
                    '<div class="snapshot-info">' +
                      '<strong>' + escapeHtml(s.label) + '</strong>' +
                      '<span>' + escapeHtml(formatTimestamp(s.timestamp)) + ' · ' + s.eventsCount + ' mốc · ' + s.pinsCount + ' ghim · ' + s.checklistCount + ' checklist</span>' +
                    '</div>' +
                    '<button type="button" class="btn btn-restore btn-sm" data-restore-id="' + escapeHtml(s.id) + '">↺ Khôi phục</button>' +
                  '</div>'
                ).join('')) +
          '</div>' +
        '</div>';

      contentEl.querySelector('#btn-dl-json').addEventListener('click', function () {
        const blob = new Blob([exportStr], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (trip.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'trip') + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        window.TripApp.UI.toast('Đã tải xuống file JSON');
      });

      contentEl.querySelector('#btn-copy-json').addEventListener('click', () => copyText(exportStr, 'Đã sao chép JSON chuyến đi'));

      contentEl.querySelector('#btn-reset-sample').addEventListener('click', function () {
        window.TripApp.UI.confirmDialog({
          title: 'Ghi đè bằng dữ liệu mẫu',
          message: 'Ghi đè chuyến đang mở bằng lịch trình mẫu Ninh Bình 2N1Đ? Trạng thái hiện tại sẽ được tự động sao lưu để khôi phục.',
          confirmText: 'Nạp mẫu',
          onConfirm: function () {
            window.TripApp.Store.pushSnapshot(trip.id, 'Trước khi nạp lại mẫu Ninh Bình');
            const sample = window.TripApp.SampleData.createSampleTrip();
            sample.id = trip.id;
            window.TripApp.Store.upsertTrip(sample);
            close();
            window.TripApp.App.onTripOverwritten('Đã nạp lại dữ liệu mẫu Ninh Bình 2N1Đ.');
          }
        });
      });

      contentEl.querySelectorAll('[data-restore-id]').forEach(btn => {
        btn.addEventListener('click', function () {
          const snapId = btn.getAttribute('data-restore-id');
          const restored = window.TripApp.Store.restoreSnapshot(trip.id, snapId);
          if (restored) {
            close();
            window.TripApp.App.refreshAllTripViews();
            window.TripApp.UI.toast('Đã khôi phục trạng thái trước đó');
          }
        });
      });
    }

    renderSubTab();
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => window.TripApp.UI.toast(okMsg),
        () => fallbackCopy(text, okMsg)
      );
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    tmp.style.position = 'fixed';
    tmp.style.opacity = '0';
    document.body.appendChild(tmp);
    tmp.select();
    try {
      document.execCommand('copy');
      window.TripApp.UI.toast(okMsg);
    } catch (e) {
      window.TripApp.UI.toast('Không tự sao chép được — hãy bôi đen và Ctrl+C.', true);
    }
    tmp.remove();
  }

  window.TripApp.JsonImporter = { openJsonModal, AI_PROMPT, parseAndNormalizeJson };
})();
