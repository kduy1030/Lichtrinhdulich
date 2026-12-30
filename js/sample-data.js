(function () {
  window.TripApp = window.TripApp || {};

  // Dữ liệu mẫu Ninh Bình 2 ngày 1 đêm trích xuất đúng từ bảng Excel của người dùng.
  // Tổng chi phí nhóm: 3.060.000 đ (765.000 đ/người cho nhóm 4 người).
  // Lưu ý: Tọa độ ghim bản đồ là tọa độ ước lượng gần đúng — hãy chỉnh trực tiếp bằng cách kéo ghim hoặc dán tọa độ Google Maps.
  function createSampleTrip() {
    return {
      id: window.TripApp.Constants.SAMPLE_TRIP_ID,
      name: 'Ninh Bình 2N1Đ',
      destination: 'Ninh Bình',
      startDate: '2027-01-01',
      daysCount: 2,
      membersCount: 4,
      members: ['Cả nhóm', 'Khánh Duy', 'Thành viên 2', 'Thành viên 3', 'Thành viên 4'],
      checklistGroups: [
        'Giấy tờ & Tài chính',
        'Trang phục & Cá nhân',
        'Xe máy & An toàn',
        'Đồ chung & Chụp ảnh'
      ],
      note: 'Đi 2 xe máy từ Hà Nội qua QL1A cũ (~95 km), ở Trang An Heritage Hotel. Không đi thuyền Tràng An.',
      updatedAt: Date.now(),

      mapPins: [
        {
          id: 'pin_1',
          order: 1,
          name: 'Xuất phát Hà Nội (QL1A cũ)',
          area: 'Hà Nội → Ninh Bình (~95 km)',
          lat: 20.9965,
          lng: 105.8415,
          category: 'Xăng xe',
          note: 'Điểm hẹn tập trung & đổ đầy xăng 2 xe máy. (Tọa độ mẫu ước lượng)'
        },
        {
          id: 'pin_2',
          order: 2,
          name: 'Trang An Heritage Hotel',
          area: 'Thôn Trường An, Tây Hoa Lư',
          lat: 20.2564,
          lng: 105.9182,
          category: 'Lưu trú',
          note: 'Check-in 13:00, gửi đồ trước 11:30. (Tọa độ mẫu ước lượng — kiểm tra lại trên Google Maps)'
        },
        {
          id: 'pin_3',
          order: 3,
          name: 'Cố đô Hoa Lư',
          area: 'Tây Hoa Lư, Ninh Bình',
          lat: 20.2812,
          lng: 105.9083,
          category: 'Vé tham quan',
          note: 'Vé 4 người 80.000 đ + gửi 2 xe 20.000 đ. (Tọa độ mẫu ước lượng)'
        },
        {
          id: 'pin_4',
          order: 4,
          name: 'Cơm Mộc Vị Nhà',
          area: 'Khu vực TP. Ninh Bình / Hoa Lư',
          lat: 20.2542,
          lng: 105.9612,
          category: 'Ăn uống',
          note: 'Ăn tối dự kiến ~120k/người; có thể thay bằng Chinh Thư / Dũng Phố Núi. (Tọa độ mẫu ước lượng)'
        },
        {
          id: 'pin_5',
          order: 5,
          name: 'Phố cổ Hoa Lư',
          area: 'Tràng An 2, TP. Ninh Bình',
          lat: 20.2512,
          lng: 105.9733,
          category: 'Ăn uống',
          note: 'Dạo chơi về đêm, miễn phí vé vào cửa. Gửi 2 xe máy ~20.000 đ. (Tọa độ mẫu ước lượng)'
        },
        {
          id: 'pin_6',
          order: 6,
          name: 'Hang Múa (Đỉnh Ngọa Long)',
          area: 'Thôn Khê Đầu Hạ, Nam Hoa Lư',
          lat: 20.2325,
          lng: 105.9367,
          category: 'Vé tham quan',
          note: 'Vé 4 người 400.000 đ + gửi 2 xe 20.000 đ. (Tọa độ mẫu ước lượng)'
        }
      ],

      events: [
        // NGÀY 1 (2027-01-01)
        {
          id: 'ev_1',
          day: 1,
          start: '08:30',
          end: '11:00',
          title: 'Đổ xăng & Xuất phát từ Hà Nội đi Ninh Bình',
          location: 'Hà Nội → QL1A cũ (~95 km)',
          groupCost: 250000,
          category: 'Xăng xe',
          note: 'Đổ đầy bình 2 xe máy (khứ hồi ~200 km + nội tỉnh ~60 km). Ăn sáng tự túc trước khi đi.',
          linkedPinId: 'pin_1'
        },
        {
          id: 'ev_2',
          day: 1,
          start: '11:10',
          end: '11:30',
          title: 'Đến nơi, gửi đồ tạm tại Trang An Heritage Hotel',
          location: 'Thôn Trường An, Tây Hoa Lư',
          groupCost: 0,
          category: 'Lưu trú',
          note: 'Liên hệ trước xác nhận hỗ trợ gửi hành lý miễn phí & hỏi giờ check-in 13:00.',
          linkedPinId: 'pin_2'
        },
        {
          id: 'ev_3',
          day: 1,
          start: '11:45',
          end: '13:00',
          title: 'Ăn trưa gần khu Tràng An / Hoa Lư',
          location: 'Khu vực Trường Yên / Tây Hoa Lư',
          groupCost: 200000,
          category: 'Ăn uống',
          note: 'Cơm bình dân / bún chả (~50.000 đ/người).',
          linkedPinId: 'pin_2'
        },
        {
          id: 'ev_4',
          day: 1,
          start: '13:00',
          end: '14:45',
          title: 'Nhận phòng & nghỉ trưa tại khách sạn',
          location: 'Trang An Heritage Hotel',
          groupCost: 1350000,
          category: 'Lưu trú',
          note: '1 triple. Hằng giang 1 double',
          linkedPinId: 'pin_2'
        },
        {
          id: 'ev_5',
          day: 1,
          start: '15:00',
          end: '16:30',
          title: 'Tham quan Cố đô Hoa Lư',
          location: 'Tây Hoa Lư, Ninh Bình',
          groupCost: 100000,
          category: 'Vé tham quan',
          note: 'Vé 4 người 80.000 đ + gửi 2 xe máy 20.000 đ (đã gộp). Xuất phát khoảng 15:00–15:30.',
          linkedPinId: 'pin_3'
        },
        {
          id: 'ev_6',
          day: 1,
          start: '16:50',
          end: '18:45',
          title: 'Về khách sạn tắm rửa, thay đồ ấm',
          location: 'Trang An Heritage Hotel',
          groupCost: 0,
          category: 'Lưu trú',
          note: 'Mặc áo khoác gió, khăn cổ trước khi chạy xe ra phố cổ buổi tối.',
          linkedPinId: 'pin_2'
        },
        {
          id: 'ev_7',
          day: 1,
          start: '19:10',
          end: '20:30',
          title: 'Ăn tối',
          location: 'Cơm Mộc Vị Nhà',
          groupCost: 400000,
          category: 'Ăn uống',
          note: 'Dự kiến ~120.000 đ/người. Có thể thay bằng Nhà hàng Chinh Thư / Dũng Phố Núi.',
          linkedPinId: 'pin_4'
        },
        {
          id: 'ev_8',
          day: 1,
          start: '20:30',
          end: '22:00',
          title: 'Dạo chơi Phố cổ Hoa Lư về đêm',
          location: 'Tràng An 2, TP. Ninh Bình (~7–8 km)',
          groupCost: 80000,
          category: 'Ăn uống',
          note: 'Miễn phí vé vào cửa; trà/ăn vặt 60.000 đ + gửi 2 xe máy 20.000 đ. Chạy xe tối cẩn thận.',
          linkedPinId: 'pin_5'
        },
        {
          id: 'ev_9',
          day: 1,
          start: '22:00',
          end: '23:59',
          title: 'Về lại Trang An Heritage Hotel nghỉ ngơi',
          location: 'Thôn Trường An, Tây Hoa Lư',
          groupCost: 0,
          category: 'Lưu trú',
          note: 'Nghỉ qua đêm đến 07:30 Ngày 2. Sạc đầy pin điện thoại, chuẩn bị giày thể thao cho Ngày 2.',
          linkedPinId: 'pin_2'
        },

        // NGÀY 2 (2027-01-02)
        {
          id: 'ev_9b',
          day: 2,
          start: '00:00',
          end: '07:30',
          title: 'Nghỉ ngơi qua đêm tại khách sạn',
          location: 'Trang An Heritage Hotel',
          groupCost: 0,
          category: 'Lưu trú',
          note: 'Tiếp nối giấc ngủ từ 22:00 Ngày 1. Dậy lúc 07:30 ăn sáng.',
          linkedPinId: 'pin_2'
        },
        {
          id: 'ev_10',
          day: 2,
          start: '07:30',
          end: '09:00',
          title: 'Ăn sáng tại khách sạn & chuẩn bị đồ',
          location: 'Trang An Heritage Hotel',
          groupCost: 0,
          category: 'Ăn uống',
          note: 'Đã gồm bữa sáng',
          linkedPinId: 'pin_2'
        },
        {
          id: 'ev_12',
          day: 2,
          start: '09:15',
          end: '10:15',
          title: 'Về khách sạn trả phòng (Check-out)',
          location: 'Trang An Heritage Hotel',
          groupCost: 0,
          category: 'Lưu trú',
          note: 'Trả phòng trước 11:30, kiểm tra kỹ đồ đạc',
          linkedPinId: 'pin_2'
        },
        {
          id: 'ev_13',
          day: 2,
          start: '10:30',
          end: '12:00',
          title: 'Ăn trưa & nghỉ ngơi gần khu Tam Cốc / Hang Múa',
          location: 'Tam Cốc – Nam Hoa Lư',
          groupCost: 200000,
          category: 'Ăn uống',
          note: '~60.000 đ/người. Nên ăn gần Hang Múa để 14:00 vào leo không mất công chạy xa.',
          linkedPinId: 'pin_6'
        },
        {
          id: 'ev_14',
          day: 2,
          start: '12:30',
          end: '15:00',
          title: 'Leo núi & ngắm cảnh Hang Múa (Đỉnh Ngọa Long)',
          location: 'Thôn Khê Đầu Hạ, Nam Hoa Lư',
          groupCost: 420000,
          category: 'Vé tham quan',
          note: 'Vé 4 người 400.000 đ + gửi 2 xe máy 20.000 đ (đã gộp). Căn giờ xuống núi đúng 16:30.',
          linkedPinId: 'pin_6'
        },
        {
          id: 'ev_15',
          day: 2,
          start: '15:15',
          end: '15:30',
          title: 'Nghỉ uống nước, mặc đồ ấm & kiểm tra xe',
          location: 'Chân núi Hang Múa / QL1A',
          groupCost: 60000,
          category: 'Ăn uống',
          note: 'Kiểm tra đèn pha/cốt, đèn hậu, phanh, lốp trước khi chạy tối về Hà Nội.',
          linkedPinId: 'pin_6'
        },
        {
          id: 'ev_16',
          day: 2,
          start: '15:30',
          end: '17:45',
          title: 'Chạy xe máy từ Ninh Bình về lại Hà Nội',
          location: 'Ninh Bình → QL1A cũ (~95 km)',
          groupCost: 0,
          category: 'Xăng xe',
          note: 'Chạy tốc độ an toàn 45–55 km/h vì trời tối; nghỉ giữa chặng ở Phủ Lý 15 phút.',
          linkedPinId: 'pin_1'
        }
      ],

      checklist: [
        { id: 'ck_1', group: 'Giấy tờ & Tài chính', text: 'CCCD bản gốc (làm thủ tục nhận phòng khách sạn)', assignee: 'Cả nhóm', note: 'Bắt buộc cả 4 người', done: false },
        { id: 'ck_2', group: 'Giấy tờ & Tài chính', text: 'Bằng lái xe A1 + đăng ký xe + bảo hiểm xe máy còn hạn', assignee: 'Thành viên 2', note: 'Cả 2 xe mang đủ giấy tờ', done: false },
        { id: 'ck_3', group: 'Giấy tờ & Tài chính', text: 'Tiền mặt dự phòng (vé gửi xe, ăn vặt phố cổ)', assignee: 'Khánh Duy', note: 'Khoảng 500k–1tr tiền lẻ', done: false },
        { id: 'ck_4', group: 'Giấy tờ & Tài chính', text: 'Gọi xác nhận gửi hành lý sớm & phòng Trang An Heritage Hotel', assignee: 'Khánh Duy', note: 'Trước ngày đi 1 ngày', done: false },

        { id: 'ck_5', group: 'Trang phục & Cá nhân', text: 'Áo khoác gió chống lạnh + khăn cổ (chạy xe tối)', assignee: 'Cả nhóm', note: 'Tháng 1 gió lạnh', done: false },
        { id: 'ck_6', group: 'Trang phục & Cá nhân', text: 'Giày thể thao đế bám tốt để leo Hang Múa', assignee: 'Cả nhóm', note: 'Tránh dép lê trơn trượt', done: false },
        { id: 'ck_7', group: 'Trang phục & Cá nhân', text: 'Đồ cá nhân, bàn chải dự phòng, thuốc đau đầu/băng cá nhân', assignee: 'Thành viên 3', note: '', done: false },

        { id: 'ck_8', group: 'Xe máy & An toàn', text: 'Bảo dưỡng nhanh 2 xe: phanh, lốp, nhông xích, đèn pha/cốt', assignee: 'Thành viên 2', note: 'Kiểm tra trước khi về tối', done: false },
        { id: 'ck_9', group: 'Xe máy & An toàn', text: 'Áo mưa gọn nhẹ + bọc giày + găng tay ấm', assignee: 'Cả nhóm', note: 'Cất sẵn cốp xe', done: false },
        { id: 'ck_10', group: 'Xe máy & An toàn', text: 'Mũ bảo hiểm có kính chắn gió (đi QL1A cũ)', assignee: 'Cả nhóm', note: '', done: false },
        { id: 'ck_11', group: 'Xe máy & An toàn', text: 'Dây chằng đồ / balo chống nước', assignee: 'Thành viên 4', note: '', done: false },

        { id: 'ck_12', group: 'Đồ chung & Chụp ảnh', text: 'Sạc dự phòng + dây sạc cho 2 xe dẫn đường', assignee: 'Khánh Duy', note: 'Sạc đầy đêm 31/12', done: false },
        { id: 'ck_13', group: 'Đồ chung & Chụp ảnh', text: 'Giá đỡ điện thoại gắn xe máy', assignee: 'Thành viên 4', note: 'Xem đường QL1A cũ', done: false },
        { id: 'ck_14', group: 'Đồ chung & Chụp ảnh', text: 'Nước uống & đồ ăn nhẹ mang theo khi leo Hang Múa', assignee: 'Thành viên 3', note: '', done: false }
      ]
    };
  }

  window.TripApp.SampleData = { createSampleTrip };
})();
