// ===== CẤU HÌNH APP QUÉT CÔNG ĐOẠN =====
// Mỗi "bộ" = 1 app A (Xem bản vẽ QR, nơi đọc/ghi dữ liệu) + 1 app B (link trong mã QR trên tem quy trình).
// App tự nhận ra tem thuộc bộ nào nhờ mã B_ID trong link QR. Mỗi bộ đăng ký máy riêng (tab MAY_THO của bộ đó).
// MAC_DINH = bộ dùng khi mở app lần đầu (đăng ký máy ngay vào bộ này).
var CFG = {
  MAC_DINH: 'chinh',
  BO: {
    banSao: {
      ten: 'Bản sao (thử)',
      A_URL: 'https://script.google.com/macros/s/AKfycbzI7XUj0Gl1YDZzha0wEpnqHZoqRmjFSNxAnkhR7pwCb066tKvbOqaq_EAFWkFaqu64/exec',
      B_ID: 'AKfycbyFhSkKil0DcYVT8tuUFCQ0gPVxW7-rXC1ubF33dR4y3KvZVkuuQk47FuFoCvHHGLJXBg'
    },
    chinh: {
      ten: 'Bản chính',
      A_URL: 'https://script.google.com/macros/s/AKfycbyB6tFwT6Vr2xET8D9uHWkFI8Zg4s3XNcjUxGwfvhcsCntQ9OSHSpYdfU07KewTckQt/exec',
      B_ID: 'AKfycbwpPND5fgWVvjskXISETGiUtdM7320hxSyO0zbiXfeLBJBwNHOlrciTWYR5dAHHbcI5BQ'
    }
  }
};
