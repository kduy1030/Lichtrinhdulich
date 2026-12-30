(function () {
  window.TripApp = window.TripApp || {};

  let currentTripId = null;
  let currentTab = 'calendar';

  function getCurrentTripId() {
    return currentTripId;
  }

  function getCurrentTrip() {
    if (!currentTripId) return null;
    return window.TripApp.Store.getTrip(currentTripId);
  }

  function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
  }

  function refreshHeader() {
    const trip = getCurrentTrip();
    if (!trip) return;
    document.getElementById('trip-title').textContent = trip.name;
    const totalCost = window.TripApp.Utils.getTripTotalCost(trip);
    const metaParts = [
      trip.daysCount + ' ngày',
      trip.membersCount + ' người',
      window.TripApp.Utils.formatVND(totalCost)
    ];
    document.getElementById('trip-meta').textContent = metaParts.join(' • ');

    const snaps = window.TripApp.Store.getSnapshots(trip.id);
    const quickBtn = document.getElementById('btn-quick-restore');
    quickBtn.classList.toggle('hidden', snaps.length === 0);
  }

  function openTrip(tripId) {
    const trip = window.TripApp.Store.getTrip(tripId);
    if (!trip) return;
    currentTripId = trip.id;
    window.TripApp.Calendar.resetForTrip(trip.id);
    window.TripApp.Map.resetTripFit();
    document.getElementById('restore-banner').classList.add('hidden');
    showView('view-trip');
    refreshHeader();
    switchTab('calendar');
  }

  function backToHome() {
    currentTripId = null;
    document.getElementById('restore-banner').classList.add('hidden');
    showView('view-home');
    window.TripApp.Home.renderHome();
  }

  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    const targetPanel = document.getElementById('tab-' + tab);
    if (targetPanel) targetPanel.classList.add('active');

    document.querySelectorAll('.bottom-nav-item, .seg-tab').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
    });

    if (tab === 'calendar') {
      window.TripApp.Calendar.render();
    } else if (tab === 'map') {
      window.TripApp.Map.render();
      window.TripApp.Map.onTabShown();
    } else if (tab === 'checklist') {
      window.TripApp.Checklist.render();
    }
  }

  function refreshAllTripViews() {
    refreshHeader();
    window.TripApp.Calendar.render();
    window.TripApp.Map.render();
    window.TripApp.Checklist.render();
    const snaps = getCurrentTrip() ? window.TripApp.Store.getSnapshots(getCurrentTrip().id) : [];
    if (snaps.length === 0) {
      document.getElementById('restore-banner').classList.add('hidden');
    }
  }

  function onTripOverwritten(message) {
    refreshAllTripViews();
    const banner = document.getElementById('restore-banner');
    document.getElementById('restore-banner-text').textContent = message || 'Đã ghi đè chuyến đi.';
    banner.classList.remove('hidden');
    window.TripApp.UI.toast('Đã cập nhật từ JSON — có thể Khôi phục');
  }

  function quickRestoreLatest() {
    if (!currentTripId) return;
    const snaps = window.TripApp.Store.getSnapshots(currentTripId);
    if (snaps.length === 0) {
      window.TripApp.UI.toast('Không có bản snapshot nào để khôi phục', true);
      return;
    }
    const latest = snaps[0];
    window.TripApp.UI.confirmDialog({
      title: 'Khôi phục trạng thái trước đó',
      message: 'Quay lại bản lưu "' + latest.label + '" (' + latest.eventsCount + ' mốc, ' + latest.pinsCount + ' ghim, ' + latest.checklistCount + ' checklist)?',
      confirmText: 'Khôi phục',
      onConfirm: function () {
        window.TripApp.Store.restoreSnapshot(currentTripId, latest.id);
        refreshAllTripViews();
        document.getElementById('restore-banner').classList.add('hidden');
        window.TripApp.UI.toast('Đã khôi phục trạng thái cũ');
      }
    });
  }

  // Liên kết 2 chiều Lịch trình <-> Bản đồ
  function jumpToPin(pinId) {
    switchTab('map');
    window.TripApp.Map.focusPin(pinId);
  }

  function jumpToEvent(eventId) {
    switchTab('calendar');
    window.TripApp.Calendar.focusEvent(eventId);
  }

  function init() {
    window.TripApp.Home.initHome();
    window.TripApp.Calendar.initCalendar();
    window.TripApp.Map.initMap();
    window.TripApp.Checklist.initChecklist();

    document.getElementById('btn-back-home').addEventListener('click', backToHome);
    document.getElementById('trip-header-info').addEventListener('click', function () {
      const trip = getCurrentTrip();
      if (!trip) return;
      window.TripApp.Home.openTripForm(trip, function () {
        refreshAllTripViews();
      });
    });
    document.getElementById('btn-open-json').addEventListener('click', function () {
      window.TripApp.JsonImporter.openJsonModal();
    });
    document.getElementById('btn-quick-restore').addEventListener('click', quickRestoreLatest);
    document.getElementById('btn-banner-restore').addEventListener('click', quickRestoreLatest);
    document.getElementById('btn-banner-dismiss').addEventListener('click', function () {
      document.getElementById('restore-banner').classList.add('hidden');
    });

    document.querySelectorAll('.bottom-nav-item, .seg-tab').forEach(btn => {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    window.addEventListener('resize', function () {
      if (currentTripId && currentTab === 'map') {
        window.TripApp.Map.onTabShown();
      }
    });

    window.TripApp.Home.renderHome();
  }

  window.TripApp.App = {
    getCurrentTripId,
    getCurrentTrip,
    openTrip,
    backToHome,
    switchTab,
    refreshHeader,
    refreshAllTripViews,
    onTripOverwritten,
    jumpToPin,
    jumpToEvent
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
