(function () {
  window.TripApp = window.TripApp || {};

  const CATEGORIES = [
    { key: 'Xăng xe', label: 'Xăng xe', dot: '#9E9BE8', pinClass: 'cat-fuel' },
    { key: 'Lưu trú', label: 'Lưu trú', dot: '#5AC9B0', pinClass: 'cat-stay' },
    { key: 'Ăn uống', label: 'Ăn uống', dot: '#EC8EAA', pinClass: 'cat-food' },
    { key: 'Vé tham quan', label: 'Vé tham quan', dot: '#F0C673', pinClass: 'cat-ticket' },
    { key: 'Khác', label: 'Khác', dot: '#76ABC0', pinClass: 'cat-other' }
  ];

  const CATEGORY_MAP = {};
  CATEGORIES.forEach(c => { CATEGORY_MAP[c.key] = c; });

  const TILE_LAYERS = {
    satellite: {
      name: 'Vệ tinh thuần',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      maxZoom: 19
    },
    labels: {
      url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      attribution: '',
      maxZoom: 19,
      pane: 'overlayPane'
    },
    street: {
      name: 'Bản đồ đường',
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }
  };

  const DEFAULT_CHECK_GROUPS = [
    'Giấy tờ & Tài chính',
    'Trang phục & Cá nhân',
    'Xe máy & An toàn',
    'Đồ chung & Chụp ảnh'
  ];

  window.TripApp.Constants = {
    STORAGE_KEY: 'tripboard_trips_v1',
    SNAPSHOT_KEY: 'tripboard_snapshots_v1',
    MAX_SNAPSHOTS: 5,
    DAY_MIN_START: 0,      // 00:00
    DAY_MIN_END: 1439,     // 23:59
    MAX_VISIBLE_DAYS: 2,   // Hiển thị tối đa 2 ngày cạnh nhau
    DEFAULT_HOUR_PX: 60,
    CATEGORIES,
    CATEGORY_MAP,
    TILE_LAYERS,
    DEFAULT_CHECK_GROUPS,
    SAMPLE_TRIP_ID: 'sample-ninh-binh-2027'
  };
})();
