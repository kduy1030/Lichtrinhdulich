(function () {
  window.TripApp = window.TripApp || {};

  function uid(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + rand;
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function formatVND(amount) {
    const num = Number(amount) || 0;
    return num.toLocaleString('vi-VN') + ' đ';
  }

  function formatVNDShort(amount) {
    const num = Number(amount) || 0;
    if (num === 0) return '';
    if (num >= 1000000) {
      const tr = num / 1000000;
      return (Number.isInteger(tr) ? tr : tr.toFixed(2).replace(/\.?0+$/, '')) + 'tr';
    }
    if (num >= 1000) {
      return Math.round(num / 1000) + 'k';
    }
    return num + 'đ';
  }

  // "HH:MM" -> số phút từ 00:00 (0..1439)
  function timeToMinutes(hhmm) {
    if (typeof hhmm !== 'string') return 0;
    const m = hhmm.trim().match(/^(\d{1,2}):(\d{1,2})$/);
    if (!m) return 0;
    const h = Math.max(0, Math.min(23, parseInt(m[1], 10)));
    const min = Math.max(0, Math.min(59, parseInt(m[2], 10)));
    return h * 60 + min;
  }

  function minutesToTime(totalMinutes) {
    const clamped = Math.max(0, Math.min(1439, Math.round(totalMinutes)));
    const h = String(Math.floor(clamped / 60)).padStart(2, '0');
    const m = String(clamped % 60).padStart(2, '0');
    return h + ':' + m;
  }

  function isValidTime(hhmm) {
    if (typeof hhmm !== 'string') return false;
    const m = hhmm.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    return !!m;
  }

  function normalizeTime(hhmm) {
    if (!isValidTime(hhmm)) return '08:00';
    return minutesToTime(timeToMinutes(hhmm));
  }

  // Ngày YYYY-MM-DD cộng offset ngày
  function addDays(isoDate, offset) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
    const parts = isoDate.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2] + offset);
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + mo + '-' + day;
  }

  function getDateInfo(startDate, dayNumber) {
    const iso = startDate ? addDays(startDate, dayNumber - 1) : '';
    const dows = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    if (!iso) {
      return { iso: '', dow: 'Ngày ' + dayNumber, dayNum: String(dayNumber), full: 'Ngày ' + dayNumber, isToday: false };
    }
    const p = iso.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2]);
    const now = new Date();
    const isToday = d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    return {
      iso,
      dow: dows[d.getDay()],
      dayNum: String(d.getDate()),
      full: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
      isToday
    };
  }

  function formatTimestamp(ms) {
    const d = new Date(ms);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    return hh + ':' + mm + ' - ' + dd + '/' + mo;
  }

  // Hỗ trợ dán "20.2564, 105.9182" hoặc link Google Maps
  function parseCoordinates(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const text = raw.trim();

    // 1. Dạng "!3dLAT!4dLNG" trong link Google Maps chia sẻ
    let m = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (m) return validateLatLng(parseFloat(m[1]), parseFloat(m[2]));

    // 2. Dạng "@LAT,LNG" trong URL Google Maps
    m = text.match(/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (m) return validateLatLng(parseFloat(m[1]), parseFloat(m[2]));

    // 3. Dạng "?q=LAT,LNG" hoặc "ll=LAT,LNG"
    m = text.match(/[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (m) return validateLatLng(parseFloat(m[1]), parseFloat(m[2]));

    // 4. Dạng cặp số "LAT, LNG" hoặc "LAT LNG"
    m = text.match(/(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)/);
    if (m) return validateLatLng(parseFloat(m[1]), parseFloat(m[2]));

    return null;
  }

  function validateLatLng(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return {
      lat: Math.round(lat * 1000000) / 1000000,
      lng: Math.round(lng * 1000000) / 1000000
    };
  }

  function getCategoryInfo(categoryName) {
    const { CATEGORY_MAP } = window.TripApp.Constants;
    if (CATEGORY_MAP[categoryName]) return CATEGORY_MAP[categoryName];
    return CATEGORY_MAP['Khác'];
  }

  function normalizeCategory(raw) {
    if (!raw) return 'Khác';
    const s = String(raw).trim().toLowerCase();
    if (s.includes('xăng') || s.includes('xe') || s.includes('di chuyển')) return 'Xăng xe';
    if (s.includes('lưu trú') || s.includes('khách sạn') || s.includes('homestay') || s.includes('nghỉ')) return 'Lưu trú';
    if (s.includes('ăn') || s.includes('uống') || s.includes('cafe') || s.includes('cơm')) return 'Ăn uống';
    if (s.includes('vé') || s.includes('tham quan') || s.includes('leo') || s.includes('chùa')) return 'Vé tham quan';
    return 'Khác';
  }

  function safeNumber(val) {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
    if (typeof val === 'string') {
      const cleaned = val.replace(/[^\d-]/g, '');
      const n = parseInt(cleaned, 10);
      return Number.isFinite(n) ? Math.max(0, n) : 0;
    }
    return 0;
  }

  function getTripTotalCost(trip) {
    if (!trip || !Array.isArray(trip.events)) return 0;
    return trip.events.reduce((sum, ev) => sum + (Number(ev.groupCost) || 0), 0);
  }

  function getGoogleMapsUrl(lat, lng) {
    const valid = validateLatLng(Number(lat), Number(lng));
    if (!valid) return '#';
    return 'https://www.google.com/maps?q=' + encodeURIComponent(valid.lat + ',' + valid.lng);
  }

  window.TripApp.Utils = {
    uid,
    escapeHtml,
    deepClone,
    formatVND,
    formatVNDShort,
    timeToMinutes,
    minutesToTime,
    isValidTime,
    normalizeTime,
    addDays,
    getDateInfo,
    formatTimestamp,
    parseCoordinates,
    validateLatLng,
    getCategoryInfo,
    normalizeCategory,
    safeNumber,
    getTripTotalCost,
    getGoogleMapsUrl
  };
})();
