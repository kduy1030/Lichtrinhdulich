(function () {
  window.TripApp = window.TripApp || {};
  const { escapeHtml, formatVND, getTripTotalCost, getDateInfo, uid } = window.TripApp.Utils;

  function renderHome() {
    const trips = window.TripApp.Store.loadAllTrips();
    const listEl = document.getElementById('trip-list');
    const summaryEl = document.getElementById('home-summary-strip');

    const totalEvents = trips.reduce((s, t) => s + t.events.length, 0);
    const totalBudget = trips.reduce((s, t) => s + getTripTotalCost(t), 0);

    summaryEl.innerHTML =
      '<div class="stat-tile"><span class="stat-val">' + trips.length + '</span><span class="stat-lbl">Chuyến đi</span></div>' +
      '<div class="stat-tile"><span class="stat-val">' + totalEvents + '</span><span class="stat-lbl">Hoạt động</span></div>' +
      '<div class="stat-tile"><span class="stat-val">' + escapeHtml(formatVND(totalBudget).replace(' đ', '')) + '</span><span class="stat-lbl">Tổng dự kiến (đ)</span></div>';

    if (trips.length === 0) {
      listEl.innerHTML =
        '<div class="empty-state">' +
        '<h3>Chưa có chuyến đi nào</h3>' +
        '<p>Tạo kế hoạch mới hoặc nạp lại chuyến mẫu Ninh Bình 2N1Đ để bắt đầu.</p>' +
        '<div style="display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-primary" id="empty-create-trip">+ Tạo chuyến mới</button>' +
        '<button type="button" class="btn btn-outline" id="empty-load-sample">Nạp dữ liệu mẫu</button>' +
        '</div></div>';
      document.getElementById('empty-create-trip').addEventListener('click', () => openTripForm(null));
      document.getElementById('empty-load-sample').addEventListener('click', function () {
        window.TripApp.Store.addSampleTripBack();
        window.TripApp.UI.toast('Đã nạp chuyến mẫu Ninh Bình 2N1Đ');
        renderHome();
      });
      return;
    }

    listEl.innerHTML = trips.map(trip => {
      const startInfo = getDateInfo(trip.startDate, 1);
      const endInfo = getDateInfo(trip.startDate, trip.daysCount);
      const dateRange = trip.startDate
        ? startInfo.full + ' – ' + endInfo.full
        : 'Chưa đặt ngày cụ thể';
      const totalCost = getTripTotalCost(trip);
      const ckDone = trip.checklist.filter(i => i.done).length;
      const ckTotal = trip.checklist.length;
      const perPerson = trip.membersCount > 0 ? Math.round(totalCost / trip.membersCount) : totalCost;

      return (
        '<article class="trip-card" data-open-id="' + escapeHtml(trip.id) + '">' +
          '<div class="trip-card-top">' +
            '<div style="min-width:0;">' +
              '<h2 class="trip-card-title">' + escapeHtml(trip.name) + '</h2>' +
              '<p class="trip-card-dates">' + escapeHtml(dateRange) + (trip.destination ? ' • ' + escapeHtml(trip.destination) : '') + '</p>' +
            '</div>' +
            '<span class="trip-badge">' + trip.daysCount + ' ngày</span>' +
          '</div>' +
          '<div class="trip-card-metrics">' +
            '<div class="metric-item">Chi phí nhóm (' + trip.membersCount + ' người)<strong>' + escapeHtml(formatVND(totalCost)) + '</strong></div>' +
            '<div class="metric-item">Bình quân / người<strong>' + escapeHtml(formatVND(perPerson)) + '</strong></div>' +
            '<div class="metric-item">Bản đồ & Lịch<strong>' + trip.mapPins.length + ' ghim • ' + trip.events.length + ' mốc</strong></div>' +
            '<div class="metric-item">Checklist<strong>' + ckDone + '/' + ckTotal + ' xong</strong></div>' +
          '</div>' +
          '<div class="trip-card-actions">' +
            '<span style="font-size:12px;color:var(--mint);font-weight:600;">Mở kế hoạch →</span>' +
            '<div style="display:flex;gap:4px;">' +
              '<button type="button" class="mini-btn" data-act="edit" data-id="' + escapeHtml(trip.id) + '" title="Sửa">Sửa</button>' +
              '<button type="button" class="mini-btn" data-act="dup" data-id="' + escapeHtml(trip.id) + '" title="Nhân bản">Nhân bản</button>' +
              '<button type="button" class="mini-btn" data-act="del" data-id="' + escapeHtml(trip.id) + '" title="Xóa" style="color:#F6B9BF;">Xóa</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    listEl.querySelectorAll('.trip-card').forEach(card => {
      card.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        window.TripApp.App.openTrip(card.getAttribute('data-open-id'));
      });
    });

    listEl.querySelectorAll('[data-act="edit"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const trip = window.TripApp.Store.getTrip(btn.getAttribute('data-id'));
        openTripForm(trip, function () {
          renderHome();
          if (window.TripApp.App.getCurrentTripId() === btn.getAttribute('data-id')) {
            window.TripApp.App.refreshHeader();
          }
        });
      });
    });

    listEl.querySelectorAll('[data-act="dup"]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.TripApp.Store.duplicateTrip(btn.getAttribute('data-id'));
        window.TripApp.UI.toast('Đã nhân bản kế hoạch');
        renderHome();
      });
    });

    listEl.querySelectorAll('[data-act="del"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const trip = window.TripApp.Store.getTrip(id);
        window.TripApp.UI.confirmDialog({
          title: 'Xóa chuyến đi',
          message: 'Bạn có chắc muốn xóa "' + (trip ? trip.name : '') + '"? Dữ liệu chỉ lưu cục bộ trên máy này.',
          confirmText: 'Xóa chuyến',
          danger: true,
          onConfirm: function () {
            window.TripApp.Store.deleteTrip(id);
            window.TripApp.UI.toast('Đã xóa chuyến đi');
            renderHome();
          }
        });
      });
    });
  }

  function openTripForm(existingTrip, onSaved) {
    const isEdit = !!existingTrip;
    const data = existingTrip || {
      name: '',
      destination: '',
      startDate: '2027-01-01',
      daysCount: 2,
      membersCount: 4,
      note: ''
    };

    const { bodyEl, footerEl, close } = window.TripApp.UI.openModal({
      title: isEdit ? 'Sửa thông tin chuyến đi' : 'Tạo kế hoạch chuyến đi mới',
      bodyHtml:
        '<form id="trip-meta-form" style="display:flex;flex-direction:column;gap:11px;">' +
          '<div class="form-field">' +
            '<label for="tm-name">Tên chuyến đi *</label>' +
            '<input id="tm-name" class="input" required value="' + escapeHtml(data.name) + '" placeholder="VD: Tam Đảo 2N1Đ cuối tuần" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="tm-dest">Điểm đến</label>' +
            '<input id="tm-dest" class="input" value="' + escapeHtml(data.destination) + '" placeholder="VD: Ninh Bình" />' +
          '</div>' +
          '<div class="form-row-2">' +
            '<div class="form-field">' +
              '<label for="tm-start">Ngày bắt đầu</label>' +
              '<input id="tm-start" type="date" class="input" value="' + escapeHtml(data.startDate) + '" />' +
            '</div>' +
            '<div class="form-field">' +
              '<label for="tm-days">Số ngày</label>' +
              '<input id="tm-days" type="number" min="1" max="30" class="input" value="' + escapeHtml(data.daysCount) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="tm-members">Số người trong nhóm</label>' +
            '<input id="tm-members" type="number" min="1" max="50" class="input" value="' + escapeHtml(data.membersCount) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="tm-note">Ghi chú chung</label>' +
            '<textarea id="tm-note" class="textarea" placeholder="Phương tiện, chỗ ở dự kiến, lưu ý...">' + escapeHtml(data.note) + '</textarea>' +
          '</div>' +
        '</form>',
      footerHtml:
        '<button type="button" class="btn btn-outline" data-act="cancel">Hủy</button>' +
        '<button type="button" class="btn btn-primary" data-act="save">' + (isEdit ? 'Lưu thay đổi' : 'Tạo & mở') + '</button>'
    });

    footerEl.querySelector('[data-act="cancel"]').addEventListener('click', close);
    footerEl.querySelector('[data-act="save"]').addEventListener('click', function () {
      const name = bodyEl.querySelector('#tm-name').value.trim();
      if (!name) {
        window.TripApp.UI.toast('Vui lòng nhập tên chuyến đi', true);
        return;
      }
      const daysCount = Math.max(1, Math.min(30, parseInt(bodyEl.querySelector('#tm-days').value, 10) || 2));
      const membersCount = Math.max(1, Math.min(50, parseInt(bodyEl.querySelector('#tm-members').value, 10) || 1));

      const updated = isEdit
        ? Object.assign({}, existingTrip, {
            name,
            destination: bodyEl.querySelector('#tm-dest').value.trim(),
            startDate: bodyEl.querySelector('#tm-start').value,
            daysCount,
            membersCount,
            note: bodyEl.querySelector('#tm-note').value.trim()
          })
        : {
            id: uid('trip'),
            name,
            destination: bodyEl.querySelector('#tm-dest').value.trim(),
            startDate: bodyEl.querySelector('#tm-start').value,
            daysCount,
            membersCount,
            note: bodyEl.querySelector('#tm-note').value.trim(),
            members: ['Cả nhóm', 'Thành viên 1', 'Thành viên 2'],
            checklistGroups: window.TripApp.Utils.deepClone(window.TripApp.Constants.DEFAULT_CHECK_GROUPS),
            events: [],
            mapPins: [],
            checklist: []
          };

      const saved = window.TripApp.Store.upsertTrip(updated);
      close();
      window.TripApp.UI.toast(isEdit ? 'Đã cập nhật thông tin chuyến' : 'Đã tạo chuyến đi mới');
      if (typeof onSaved === 'function') {
        onSaved(saved);
      } else {
        renderHome();
        window.TripApp.App.openTrip(saved.id);
      }
    });
  }

  function initHome() {
    document.getElementById('btn-new-trip').addEventListener('click', () => openTripForm(null));
    document.getElementById('btn-home-restore-sample').addEventListener('click', () => {
      window.TripApp.Store.addSampleTripBack();
      window.TripApp.UI.toast('Đã thêm chuyến mẫu Ninh Bình 2N1Đ');
      renderHome();
    });
  }

  window.TripApp.Home = { initHome, renderHome, openTripForm };
})();
