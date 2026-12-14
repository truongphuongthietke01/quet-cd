// Bộ nhớ đệm khung app (mở nhanh, mở được cả khi mạng yếu). Dữ liệu luôn lấy trực tiếp từ Google.
// Sửa bất kỳ tệp nào của app -> tăng số PHIEN_BAN để điện thoại tải bản mới.
var PHIEN_BAN = 'qcd-v1';
var TEP = ['./', 'index.html', 'app.js', 'config.js', 'jsQR.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(PHIEN_BAN).then(function (c) { return c.addAll(TEP); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== PHIEN_BAN; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;   // gọi Google: không đụng tới
  // Mạng trước (luôn có bản mới nhất), mất mạng thì dùng bản đã lưu
  e.respondWith(fetch(e.request).then(function (r) {
    if (r && r.ok) { var c2 = r.clone(); caches.open(PHIEN_BAN).then(function (c) { c.put(e.request, c2); }); }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match('index.html'); });
  }));
});
