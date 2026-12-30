(function () {
  window.TripApp = window.TripApp || {};
  const { STORAGE_KEY, SNAPSHOT_KEY, MAX_SNAPSHOTS } = window.TripApp.Constants;
  const { deepClone, uid } = window.TripApp.Utils;

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      window.TripApp.UI && window.TripApp.UI.toast('Bộ nhớ trình duyệt đã đầy hoặc bị chặn!', true);
      return false;
    }
  }

  function ensureTripShape(trip) {
    const t = trip || {};
    t.id = t.id || uid('trip');
    t.name = t.name || 'Chuyến đi chưa đặt tên';
    t.destination = t.destination || '';
    t.startDate = t.startDate || '';
    t.daysCount = Math.max(1, parseInt(t.daysCount, 10) || 2);
    t.membersCount = Math.max(1, parseInt(t.membersCount, 10) || 1);
    t.members = Array.isArray(t.members) && t.members.length ? t.members : ['Cả nhóm'];
    t.checklistGroups = Array.isArray(t.checklistGroups) && t.checklistGroups.length
      ? t.checklistGroups
      : deepClone(window.TripApp.Constants.DEFAULT_CHECK_GROUPS);
    t.note = t.note || '';
    t.events = Array.isArray(t.events) ? t.events : [];
    t.mapPins = Array.isArray(t.mapPins) ? t.mapPins : [];
    t.checklist = Array.isArray(t.checklist) ? t.checklist : [];
    t.updatedAt = t.updatedAt || Date.now();
    // Bảo đảm thứ tự ghim 1..N liên tục
    t.mapPins.sort((a, b) => (a.order || 999) - (b.order || 999));
    t.mapPins.forEach((p, idx) => { p.order = idx + 1; });
    return t;
  }

  function loadAllTrips() {
    const raw = readStorage(STORAGE_KEY, null);
    if (!raw || !Array.isArray(raw)) {
      const sample = window.TripApp.SampleData.createSampleTrip();
      writeStorage(STORAGE_KEY, [sample]);
      return [sample];
    }
    return raw.map(ensureTripShape);
  }

  function saveAllTrips(trips) {
    return writeStorage(STORAGE_KEY, trips);
  }

  function getTrip(tripId) {
    return loadAllTrips().find(t => t.id === tripId) || null;
  }

  function upsertTrip(trip) {
    const trips = loadAllTrips();
    const clean = ensureTripShape(trip);
    clean.updatedAt = Date.now();
    const idx = trips.findIndex(t => t.id === clean.id);
    if (idx >= 0) {
      trips[idx] = clean;
    } else {
      trips.unshift(clean);
    }
    saveAllTrips(trips);
    return clean;
  }

  function deleteTrip(tripId) {
    const trips = loadAllTrips().filter(t => t.id !== tripId);
    saveAllTrips(trips);
    // Dọn snapshot gắn với chuyến đã xóa
    const allSnaps = readStorage(SNAPSHOT_KEY, {});
    if (allSnaps[tripId]) {
      delete allSnaps[tripId];
      writeStorage(SNAPSHOT_KEY, allSnaps);
    }
    return trips;
  }

  function duplicateTrip(tripId) {
    const orig = getTrip(tripId);
    if (!orig) return null;
    const copy = deepClone(orig);
    copy.id = uid('trip');
    copy.name = orig.name + ' (Bản sao)';
    copy.updatedAt = Date.now();
    upsertTrip(copy);
    return copy;
  }

  function addSampleTripBack() {
    const sample = window.TripApp.SampleData.createSampleTrip();
    const trips = loadAllTrips();
    if (trips.some(t => t.id === sample.id)) {
      sample.id = uid('sample');
      sample.name = sample.name + ' (Mẫu)';
    }
    trips.unshift(sample);
    saveAllTrips(trips);
    return sample;
  }

  // ==================== SNAPSHOT & KHÔI PHỤC ====================
  function getSnapshots(tripId) {
    const allSnaps = readStorage(SNAPSHOT_KEY, {});
    return Array.isArray(allSnaps[tripId]) ? allSnaps[tripId] : [];
  }

  function pushSnapshot(tripId, label) {
    const current = getTrip(tripId);
    if (!current) return null;
    const allSnaps = readStorage(SNAPSHOT_KEY, {});
    const list = Array.isArray(allSnaps[tripId]) ? allSnaps[tripId] : [];
    const entry = {
      id: uid('snap'),
      timestamp: Date.now(),
      label: label || 'Trước khi nhập JSON',
      eventsCount: current.events.length,
      pinsCount: current.mapPins.length,
      checklistCount: current.checklist.length,
      data: deepClone(current)
    };
    list.unshift(entry);
    allSnaps[tripId] = list.slice(0, MAX_SNAPSHOTS);
    writeStorage(SNAPSHOT_KEY, allSnaps);
    return entry;
  }

  function restoreSnapshot(tripId, snapshotId) {
    const list = getSnapshots(tripId);
    const snap = snapshotId ? list.find(s => s.id === snapshotId) : list[0];
    if (!snap || !snap.data) return null;
    const restored = ensureTripShape(deepClone(snap.data));
    restored.id = tripId;
    restored.updatedAt = Date.now();
    upsertTrip(restored);
    // Xóa bản snapshot vừa khôi phục để bấm lặp lại đi lùi theo lịch sử
    const allSnaps = readStorage(SNAPSHOT_KEY, {});
    allSnaps[tripId] = list.filter(s => s.id !== snap.id);
    writeStorage(SNAPSHOT_KEY, allSnaps);
    return restored;
  }

  function clearSnapshots(tripId) {
    const allSnaps = readStorage(SNAPSHOT_KEY, {});
    delete allSnaps[tripId];
    writeStorage(SNAPSHOT_KEY, allSnaps);
  }

  window.TripApp.Store = {
    loadAllTrips,
    saveAllTrips,
    getTrip,
    upsertTrip,
    deleteTrip,
    duplicateTrip,
    addSampleTripBack,
    ensureTripShape,
    getSnapshots,
    pushSnapshot,
    restoreSnapshot,
    clearSnapshots
  };
})();
