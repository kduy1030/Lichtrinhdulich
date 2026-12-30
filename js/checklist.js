(function () {
  window.TripApp = window.TripApp || {};
  const { escapeHtml, uid } = window.TripApp.Utils;

  let statusFilter = 'ALL'; // ALL | TODO | DONE
  let assigneeFilter = 'ALL';

  function initChecklist() {
    document.getElementById('check-quick-add').addEventListener('submit', function (e) {
      e.preventDefault();
      const trip = window.TripApp.App.getCurrentTrip();
      if (!trip) return;
      const textInput = document.getElementById('check-new-text');
      const text = textInput.value.trim();
      if (!text) return;
      const group = document.getElementById('check-new-group').value || trip.checklistGroups[0] || 'Khác';
      const assignee = document.getElementById('check-new-assignee').value || trip.members[0] || 'Cả nhóm';

      trip.checklist.unshift({
        id: uid('ck'),
        group,
        text,
        assignee,
        note: '',
        done: false
      });
      if (!trip.checklistGroups.includes(group)) trip.checklistGroups.push(group);
      window.TripApp.Store.upsertTrip(trip);
      textInput.value = '';
      render();
      window.TripApp.UI.toast('Đã thêm vào checklist');
    });
  }

  function render() {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;

    // 1. Bảo đảm mọi group hiện có đều nằm trong checklistGroups
    trip.checklist.forEach(item => {
      if (item.group && !trip.checklistGroups.includes(item.group)) {
        trip.checklistGroups.push(item.group);
      }
      if (item.assignee && !trip.members.includes(item.assignee)) {
        trip.members.push(item.assignee);
      }
    });

    // 2. Thanh tiến độ + nút quản lý nhóm / thành viên
    const total = trip.checklist.length;
    const doneCount = trip.checklist.filter(i => i.done).length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    const progEl = document.getElementById('check-progress-card');
    progEl.innerHTML =
      '<div class="progress-head">' +
        '<strong>Tiến độ chuẩn bị: ' + doneCount + '/' + total + ' (' + pct + '%)</strong>' +
        '<div style="display:flex;gap:6px;">' +
          '<button type="button" class="mini-btn" id="btn-manage-groups">+ Nhóm</button>' +
          '<button type="button" class="mini-btn" id="btn-manage-members">Thành viên</button>' +
        '</div>' +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>';

    document.getElementById('btn-manage-groups').addEventListener('click', openManageGroupsModal);
    document.getElementById('btn-manage-members').addEventListener('click', openManageMembersModal);

    // 3. Dropdown thêm nhanh
    const groupSel = document.getElementById('check-new-group');
    const prevGroup = groupSel.value;
    groupSel.innerHTML = trip.checklistGroups.map(g =>
      '<option value="' + escapeHtml(g) + '">' + escapeHtml(g) + '</option>'
    ).join('');
    if (prevGroup && trip.checklistGroups.includes(prevGroup)) groupSel.value = prevGroup;

    const memberSel = document.getElementById('check-new-assignee');
    const prevMem = memberSel.value;
    memberSel.innerHTML = trip.members.map(m =>
      '<option value="' + escapeHtml(m) + '">' + escapeHtml(m) + '</option>'
    ).join('');
    if (prevMem && trip.members.includes(prevMem)) memberSel.value = prevMem;

    if (assigneeFilter !== 'ALL' && !trip.members.includes(assigneeFilter)) {
      assigneeFilter = 'ALL';
    }

    // 4. Filter chips (Trạng thái + Người phụ trách)
    const filterEl = document.getElementById('check-filters');
    filterEl.innerHTML =
      '<button type="button" class="filter-pill ' + (statusFilter === 'ALL' ? 'active' : '') + '" data-st="ALL">Tất cả</button>' +
      '<button type="button" class="filter-pill ' + (statusFilter === 'TODO' ? 'active' : '') + '" data-st="TODO">Chưa xong (' + (total - doneCount) + ')</button>' +
      '<button type="button" class="filter-pill ' + (statusFilter === 'DONE' ? 'active' : '') + '" data-st="DONE">Đã xong (' + doneCount + ')</button>' +
      '<select id="check-assignee-filter" class="select-compact" aria-label="Lọc theo người phụ trách">' +
        '<option value="ALL">Mọi người phụ trách</option>' +
        trip.members.map(m =>
          '<option value="' + escapeHtml(m) + '" ' + (assigneeFilter === m ? 'selected' : '') + '>' + escapeHtml(m) + '</option>'
        ).join('') +
      '</select>';

    filterEl.querySelectorAll('[data-st]').forEach(btn => {
      btn.addEventListener('click', function () {
        statusFilter = btn.getAttribute('data-st');
        render();
      });
    });
    document.getElementById('check-assignee-filter').addEventListener('change', function (e) {
      assigneeFilter = e.target.value;
      render();
    });

    // 5. Render theo nhóm
    const groupsEl = document.getElementById('check-groups');
    const filtered = trip.checklist.filter(item => {
      if (statusFilter === 'TODO' && item.done) return false;
      if (statusFilter === 'DONE' && !item.done) return false;
      if (assigneeFilter !== 'ALL' && item.assignee !== assigneeFilter) return false;
      return true;
    });

    if (filtered.length === 0) {
      groupsEl.innerHTML =
        '<div class="empty-state" style="padding:24px;">Không có mục nào khớp bộ lọc hiện tại.</div>';
      return;
    }

    let html = '';
    trip.checklistGroups.forEach(groupName => {
      const items = filtered.filter(i => i.group === groupName);
      if (items.length === 0) return;
      const gDone = items.filter(i => i.done).length;

      html +=
        '<div class="check-group-card">' +
          '<div class="check-group-head">' +
            '<h3 class="check-group-title">' + escapeHtml(groupName) + '</h3>' +
            '<span class="check-group-count">' + gDone + '/' + items.length + ' xong</span>' +
          '</div>' +
          '<div class="check-col-head">' +
            '<span></span><span>Mục chuẩn bị</span><span>Phụ trách</span><span></span>' +
          '</div>' +
          items.map(item =>
            '<div class="check-item-row ' + (item.done ? 'done' : '') + '" data-item-id="' + escapeHtml(item.id) + '">' +
              '<input type="checkbox" class="check-box" ' + (item.done ? 'checked' : '') + ' aria-label="Hoàn thành" />' +
              '<div class="check-item-content" data-edit-item="' + escapeHtml(item.id) + '">' +
                '<span class="check-item-text">' + escapeHtml(item.text) + '</span>' +
                (item.note ? '<span class="check-item-note">' + escapeHtml(item.note) + '</span>' : '') +
              '</div>' +
              '<select class="assignee-select" data-assignee-id="' + escapeHtml(item.id) + '" aria-label="Người phụ trách">' +
                trip.members.map(m =>
                  '<option value="' + escapeHtml(m) + '" ' + (item.assignee === m ? 'selected' : '') + '>' + escapeHtml(m) + '</option>'
                ).join('') +
              '</select>' +
              '<button type="button" class="check-del-btn" data-del-item="' + escapeHtml(item.id) + '" aria-label="Xóa">✕</button>' +
            '</div>'
          ).join('') +
        '</div>';
    });

    groupsEl.innerHTML = html;

    groupsEl.querySelectorAll('.check-box').forEach(cb => {
      cb.addEventListener('change', function () {
        const id = cb.closest('.check-item-row').getAttribute('data-item-id');
        const target = trip.checklist.find(i => i.id === id);
        if (target) {
          target.done = cb.checked;
          window.TripApp.Store.upsertTrip(trip);
          render();
        }
      });
    });

    groupsEl.querySelectorAll('.assignee-select').forEach(sel => {
      sel.addEventListener('change', function () {
        const id = sel.getAttribute('data-assignee-id');
        const target = trip.checklist.find(i => i.id === id);
        if (target) {
          target.assignee = sel.value;
          window.TripApp.Store.upsertTrip(trip);
        }
      });
    });

    groupsEl.querySelectorAll('[data-edit-item]').forEach(el => {
      el.addEventListener('click', function () {
        const target = trip.checklist.find(i => i.id === el.getAttribute('data-edit-item'));
        if (target) openEditItemModal(target);
      });
    });

    groupsEl.querySelectorAll('[data-del-item]').forEach(btn => {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-del-item');
        trip.checklist = trip.checklist.filter(i => i.id !== id);
        window.TripApp.Store.upsertTrip(trip);
        render();
      });
    });
  }

  function openEditItemModal(item) {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    const { bodyEl, footerEl, close } = window.TripApp.UI.openModal({
      title: 'Sửa mục checklist',
      bodyHtml:
        '<div class="form-field">' +
          '<label for="ck-ed-text">Nội dung *</label>' +
          '<input id="ck-ed-text" class="input" value="' + escapeHtml(item.text) + '" />' +
        '</div>' +
        '<div class="form-row-2">' +
          '<div class="form-field">' +
            '<label for="ck-ed-group">Nhóm</label>' +
            '<select id="ck-ed-group" class="select">' +
              trip.checklistGroups.map(g => '<option value="' + escapeHtml(g) + '" ' + (item.group === g ? 'selected' : '') + '>' + escapeHtml(g) + '</option>').join('') +
            '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="ck-ed-assignee">Người phụ trách</label>' +
            '<select id="ck-ed-assignee" class="select">' +
              trip.members.map(m => '<option value="' + escapeHtml(m) + '" ' + (item.assignee === m ? 'selected' : '') + '>' + escapeHtml(m) + '</option>').join('') +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="ck-ed-note">Ghi chú</label>' +
          '<input id="ck-ed-note" class="input" value="' + escapeHtml(item.note || '') + '" placeholder="Số lượng, nhắc nhở..." />' +
        '</div>',
      footerHtml:
        '<button type="button" class="btn btn-outline" data-act="cancel">Hủy</button>' +
        '<button type="button" class="btn btn-primary" data-act="save">Lưu</button>'
    });
    footerEl.querySelector('[data-act="cancel"]').addEventListener('click', close);
    footerEl.querySelector('[data-act="save"]').addEventListener('click', function () {
      const txt = bodyEl.querySelector('#ck-ed-text').value.trim();
      if (!txt) return;
      item.text = txt;
      item.group = bodyEl.querySelector('#ck-ed-group').value;
      item.assignee = bodyEl.querySelector('#ck-ed-assignee').value;
      item.note = bodyEl.querySelector('#ck-ed-note').value.trim();
      window.TripApp.Store.upsertTrip(trip);
      close();
      render();
    });
  }

  function openManageGroupsModal() {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    function renderBody(container) {
      container.innerHTML =
        '<div class="member-chips">' +
          trip.checklistGroups.map((g, idx) =>
            '<span class="member-chip">' + escapeHtml(g) +
              (trip.checklistGroups.length > 1 ? '<button type="button" data-rm-g="' + idx + '" title="Xóa nhóm">✕</button>' : '') +
            '</span>'
          ).join('') +
        '</div>' +
        '<div class="form-row-2" style="grid-template-columns:1fr auto;">' +
          '<input id="new-group-name" class="input" placeholder="Tên nhóm mới (VD: Thuốc men)" />' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-add-group-confirm">Thêm</button>' +
        '</div>' +
        '<p class="form-hint">Xóa nhóm sẽ chuyển các mục trong nhóm đó về nhóm đầu tiên.</p>';

      container.querySelector('#btn-add-group-confirm').addEventListener('click', function () {
        const val = container.querySelector('#new-group-name').value.trim();
        if (!val || trip.checklistGroups.includes(val)) return;
        trip.checklistGroups.push(val);
        window.TripApp.Store.upsertTrip(trip);
        renderBody(container);
        render();
      });
      container.querySelectorAll('[data-rm-g]').forEach(btn => {
        btn.addEventListener('click', function () {
          const idx = parseInt(btn.getAttribute('data-rm-g'), 10);
          const removed = trip.checklistGroups.splice(idx, 1)[0];
          const fallback = trip.checklistGroups[0] || 'Khác';
          trip.checklist.forEach(i => { if (i.group === removed) i.group = fallback; });
          window.TripApp.Store.upsertTrip(trip);
          renderBody(container);
          render();
        });
      });
    }
    const { bodyEl, footerEl, close } = window.TripApp.UI.openModal({
      title: 'Quản lý nhóm checklist',
      bodyHtml: '<div id="grp-mgr" style="display:flex;flex-direction:column;gap:12px;"></div>',
      footerHtml: '<button type="button" class="btn btn-primary" data-act="done">Xong</button>'
    });
    renderBody(bodyEl.querySelector('#grp-mgr'));
    footerEl.querySelector('[data-act="done"]').addEventListener('click', close);
  }

  function openManageMembersModal() {
    const trip = window.TripApp.App.getCurrentTrip();
    if (!trip) return;
    function renderBody(container) {
      container.innerHTML =
        '<div class="member-chips">' +
          trip.members.map((m, idx) =>
            '<span class="member-chip">' + escapeHtml(m) +
              (trip.members.length > 1 ? '<button type="button" data-rm-m="' + idx + '" title="Xóa">✕</button>' : '') +
            '</span>'
          ).join('') +
        '</div>' +
        '<div class="form-row-2" style="grid-template-columns:1fr auto;">' +
          '<input id="new-member-name" class="input" placeholder="Tên người phụ trách mới..." />' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-add-member-confirm">Thêm</button>' +
        '</div>' +
        '<p class="form-hint">Xóa tên sẽ chuyển các mục liên quan về "' + escapeHtml(trip.members[0]) + '".</p>';

      container.querySelector('#btn-add-member-confirm').addEventListener('click', function () {
        const val = container.querySelector('#new-member-name').value.trim();
        if (!val || trip.members.includes(val)) return;
        trip.members.push(val);
        window.TripApp.Store.upsertTrip(trip);
        renderBody(container);
        render();
      });
      container.querySelectorAll('[data-rm-m]').forEach(btn => {
        btn.addEventListener('click', function () {
          const idx = parseInt(btn.getAttribute('data-rm-m'), 10);
          const removed = trip.members.splice(idx, 1)[0];
          const fallback = trip.members[0] || 'Cả nhóm';
          trip.checklist.forEach(i => { if (i.assignee === removed) i.assignee = fallback; });
          if (assigneeFilter === removed) assigneeFilter = 'ALL';
          window.TripApp.Store.upsertTrip(trip);
          renderBody(container);
          render();
        });
      });
    }
    const { bodyEl, footerEl, close } = window.TripApp.UI.openModal({
      title: 'Danh sách người phụ trách',
      bodyHtml: '<div id="mem-mgr" style="display:flex;flex-direction:column;gap:12px;"></div>',
      footerHtml: '<button type="button" class="btn btn-primary" data-act="done">Xong</button>'
    });
    renderBody(bodyEl.querySelector('#mem-mgr'));
    footerEl.querySelector('[data-act="done"]').addEventListener('click', close);
  }

  window.TripApp.Checklist = { initChecklist, render };
})();
