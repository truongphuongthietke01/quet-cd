// ===== APP QUÉT CÔNG ĐOẠN (PWA) =====
// Đăng ký máy: mỗi điện thoại tạo 1 mã máy + khóa bí mật (lưu trên máy), gửi tên thợ lên app A -> tab MAY_THO.
// Văn phòng tick "Duyệt" -> máy dùng được. Mọi lần đọc/ghi gửi kèm mã máy + khóa, app A kiểm rồi xử lý như trang quét cũ.
'use strict';
var REG = {};          // bo -> { may, bm, ten, tt }
var BO = null;         // bộ đang dùng (key trong CFG.BO)
var P = null, D = null;
function $(s) { return document.querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function hai(n) { return (n < 10 ? '0' : '') + n; }
function tg(ms, nam) {
  if (!ms) return '';
  var d = new Date(ms);
  return hai(d.getDate()) + '/' + hai(d.getMonth() + 1) + (nam ? '/' + d.getFullYear() : '') + ' <small class="gio">' + hai(d.getHours()) + ':' + hai(d.getMinutes()) + '</small>';
}
function loiChu(e) { return esc((e && e.message) || e); }
function ve$(h) { $('#app').innerHTML = h; window.scrollTo(0, 0); }

// ---------- Lưu đăng ký (localStorage + IndexedDB dự phòng) ----------
var KHOA_LS = 'qcd_reg_v1';
function idb() {
  return new Promise(function (ok, loi) {
    if (!window.indexedDB) return loi(new Error('no idb'));
    var r = indexedDB.open('qcd', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
    r.onsuccess = function () { ok(r.result); }; r.onerror = function () { loi(r.error); };
  });
}
function idbGet(k) {
  return idb().then(function (db) { return new Promise(function (ok) { var q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(null); }; }); }).catch(function () { return null; });
}
function idbSet(k, v) {
  return idb().then(function (db) { return new Promise(function (ok) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = ok; }); }).catch(function () {});
}
function luuReg() { var s = JSON.stringify(REG); try { localStorage.setItem(KHOA_LS, s); } catch (e) {} idbSet(KHOA_LS, s); }
function napReg() {
  var s = null; try { s = localStorage.getItem(KHOA_LS); } catch (e) {}
  var p = s ? Promise.resolve(s) : idbGet(KHOA_LS);
  return p.then(function (v) { try { REG = v ? JSON.parse(v) : {}; } catch (e) { REG = {}; } if (v && !s) luuReg(); });
}
function ngauNhien(n) {
  var b = new Uint8Array(n); crypto.getRandomValues(b);
  return Array.prototype.map.call(b, function (x) { return 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]; }).join('');
}
function maNgan(may) { return String(may || '').slice(0, 4) + '-' + String(may || '').slice(4, 8); }

// ---------- Gọi app A ----------
function goiTho(bo, fn, p, reg) {
  reg = reg || REG[bo] || {};
  return fetch(CFG.BO[bo].A_URL, { method: 'POST', body: JSON.stringify({ may: reg.may, bm: reg.bm, fn: fn, p: p || {} }) })
    .then(function (r) {
      return r.text().then(function (t) {
        var o; try { o = JSON.parse(t); } catch (e) { throw new Error('Máy chủ trả lỗi (' + r.status + '). Thử lại.'); }
        if (!o.ok) { var er = new Error(o.loi || 'Lỗi'); er.maMay = o.ma || ''; throw er; }
        return o.d;
      });
    }, function () { throw new Error('Không kết nối được. Kiểm tra mạng rồi thử lại.'); });
}
function goi(fn, p) {
  return goiTho(BO, fn, p).catch(function (e) {
    if (e.maMay) { REG[BO].tt = e.maMay === 'KHOA' ? 'khoa' : e.maMay === 'MAT' ? 'mat' : 'cho'; luuReg(); }
    throw e;
  });
}
function goiBeacon(fn, p) {   // dùng khi đóng app (trình duyệt không chờ kết quả)
  var r = REG[BO] || {}, body = JSON.stringify({ may: r.may, bm: r.bm, fn: fn, p: p || {} });
  try { if (navigator.sendBeacon && navigator.sendBeacon(CFG.BO[BO].A_URL, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
  try { fetch(CFG.BO[BO].A_URL, { method: 'POST', body: body, keepalive: true }); } catch (e) {}
}

// ---------- Đăng ký máy ----------
function thanhTen() {
  var r = REG[BO];
  $('#ai').innerHTML = r && r.tt === 'duyet' ? esc(r.ten) + '<br>' + esc(CFG.BO[BO].ten) : esc(CFG.BO[BO].ten);
}
function manDangKy(bo, sauDo) {
  BO = bo; thanhTen();
  ve$('<div class="c"><h2>Đăng ký máy</h2><div class="dau">Làm 1 lần cho điện thoại này. Văn phòng duyệt xong là dùng được. Mỗi máy gắn với 1 người, muốn đổi tên phải nhờ văn phòng.</div>' +
    '<div class="lb">Họ tên thợ</div><input class="chu" id="ten" autocomplete="name" placeholder="VD: Nguyễn Văn Tuấn">' +
    '<div class="lb">Ghi chú máy (không bắt buộc)</div><input class="chu" id="tbGhi" style="font-size:16px" placeholder="VD: Samsung A15 của Tuấn">' +
    '<div class="loi" id="tbDk"></div><button class="btn c" id="gui">Gửi đăng ký</button>' +
    '<div class="dau" style="margin-top:10px">Bộ dữ liệu: ' + esc(CFG.BO[bo].ten) + '</div></div>');
  $('#gui').onclick = function () {
    var ten = $('#ten').value.trim().replace(/\s+/g, ' ');
    if (ten.length < 2) { $('#tbDk').textContent = 'Nhập họ tên.'; return; }
    var b = this; b.disabled = true; b.innerHTML = '<span class="xoay"></span>Đang gửi…';
    var r = REG[bo] && REG[bo].tt !== 'mat' && REG[bo].tt !== 'khoa' ? REG[bo] : { may: ngauNhien(10), bm: ngauNhien(32) };
    var tb = [$('#tbGhi').value.trim(), moTaMay()].filter(Boolean).join(' | ').slice(0, 120);
    goiTho(bo, 'dkMay', { ten: ten, tb: tb }, r).then(function (d) {
      REG[bo] = { may: r.may, bm: r.bm, ten: d.ten || ten, tt: d.tt }; luuReg();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      if (d.tt === 'duyet') { if (sauDo) sauDo(); else trangChu(); } else manCho(bo, sauDo);
    }).catch(function (e) { b.disabled = false; b.textContent = 'Gửi đăng ký'; $('#tbDk').innerHTML = loiChu(e); });
  };
}
function moTaMay() {
  var u = navigator.userAgent, m = u.match(/\(([^)]+)\)/), s = m ? m[1] : u;
  return s.replace(/Linux; |; wv|Mozilla\/5\.0 /g, '').slice(0, 70);
}
var HEN_CHO = null;
function manCho(bo, sauDo) {
  BO = bo; thanhTen(); clearInterval(HEN_CHO);
  var r = REG[bo];
  if (r.tt === 'khoa' || r.tt === 'mat') {
    ve$('<div class="c" style="text-align:center"><div style="font-size:34px">⛔</div><h2>' + (r.tt === 'khoa' ? 'Máy đã bị khóa' : 'Máy chưa đăng ký') + '</h2>' +
      '<div>' + (r.tt === 'khoa' ? 'Văn phòng đã khóa máy này. Liên hệ văn phòng.' : 'Đăng ký của máy này không còn (văn phòng đã xóa). Đăng ký lại.') + '</div>' +
      '<div class="maMay">' + maNgan(r.may) + '</div><button class="btn c" id="dkLai">Đăng ký lại</button><button class="btn" id="kt">Kiểm tra lại</button></div>');
    $('#dkLai').onclick = function () { manDangKy(bo, sauDo); };
    $('#kt').onclick = function () { kiemTra(bo, sauDo, this); };
    return;
  }
  ve$('<div class="c" style="text-align:center"><div style="font-size:34px">⏳</div><h2>Chờ văn phòng duyệt</h2>' +
    '<div>Đã gửi đăng ký của <b>' + esc(r.ten) + '</b>. Báo văn phòng mã máy:</div><div class="maMay">' + maNgan(r.may) + '</div>' +
    '<div class="dau">Văn phòng mở tab <b>MAY_THO</b>, tìm đúng mã máy này, tick cột <b>Duyệt</b>. App tự kiểm tra mỗi 15 giây.</div>' +
    '<div class="loi" id="tbKt"></div><button class="btn c" id="kt">Kiểm tra ngay</button></div>');
  $('#kt').onclick = function () { kiemTra(bo, sauDo, this); };
  HEN_CHO = setInterval(function () { if (document.visibilityState === 'visible') kiemTra(bo, sauDo); }, 15000);
}
function kiemTra(bo, sauDo, nut) {
  if (nut) { nut.disabled = true; nut.innerHTML = '<span class="xoay"></span>Đang kiểm tra…'; }
  return goiTho(bo, 'ttMay', {}).then(function (d) {
    var r = REG[bo], cu = r.tt; r.tt = d.tt; if (d.ten) r.ten = d.ten; luuReg();
    if (d.tt === 'duyet') { clearInterval(HEN_CHO); if (sauDo) sauDo(); else trangChu(); }
    else if (d.tt !== cu || nut) manCho(bo, sauDo);
  }).catch(function (e) {
    if (nut) { nut.disabled = false; nut.textContent = 'Kiểm tra ngay'; }
    var t = $('#tbKt'); if (t) t.innerHTML = loiChu(e);
  });
}
// Đảm bảo máy đã duyệt ở bộ bo rồi mới chạy viec()
function canDuyet(bo, viec) {
  BO = bo; var r = REG[bo];
  if (!r) return manDangKy(bo, viec);
  if (r.tt !== 'duyet') return manCho(bo, viec);
  thanhTen(); viec();
}

// ---------- Trang chính ----------
var KHOA_GAN = 'qcd_gan_v1';
function dsGan() { try { return JSON.parse(localStorage.getItem(KHOA_GAN) || '[]'); } catch (e) { return []; } }
function themGan(x) {
  var a = dsGan().filter(function (y) { return !(y.bo === x.bo && JSON.stringify(y.p) === JSON.stringify(x.p)); });
  a.unshift(x); try { localStorage.setItem(KHOA_GAN, JSON.stringify(a.slice(0, 15))); } catch (e) {}
}
function trangChu() {
  thaNhap(); BO = CFG.MAC_DINH in REG && REG[CFG.MAC_DINH].tt === 'duyet' ? CFG.MAC_DINH : (Object.keys(REG).filter(function (k) { return REG[k].tt === 'duyet' && CFG.BO[k]; })[0] || CFG.MAC_DINH);
  if (!REG[BO] || REG[BO].tt !== 'duyet') return canDuyet(BO, trangChu);
  thanhTen();
  var g = dsGan();
  ve$('<button class="btn c to" id="moQuet">📷 Quét QR</button>' +
    (g.length ? '<div class="c" style="margin-top:12px"><b>Mở gần đây</b><div style="margin-top:6px">' + g.map(function (x, i) {
      return '<div class="gan" data-i="' + i + '"><div><div class="t">' + esc(x.ma) + (x.buTen ? ' · ' + esc(x.buTen) : '') + '</div><div class="dau">' + esc(x.po || '') + '</div></div><div class="p">' + tg(x.luc) + (x.bo !== CFG.MAC_DINH ? '<br>' + esc(CFG.BO[x.bo] ? CFG.BO[x.bo].ten : '') : '') + '</div></div>';
    }).join('') + '</div></div>' : '<div class="c dau" style="margin-top:12px">Bấm "Quét QR" rồi đưa camera vào mã QR trên tem quy trình.</div>') +
    '<div class="dau" style="text-align:center;margin-top:14px">' + esc(REG[BO].ten) + ' · máy ' + maNgan(REG[BO].may) + '</div>');
  $('#moQuet').onclick = moQuet;
  Array.prototype.forEach.call(document.querySelectorAll('.gan'), function (el) {
    el.onclick = function () { var x = g[+el.getAttribute('data-i')]; if (CFG.BO[x.bo]) moCD(x.bo, x.p); };
  });
  // kiểm tra nền: văn phòng có khóa máy / đổi tên không
  goiTho(BO, 'ttMay', {}).then(function (d) {
    var r = REG[BO]; if (!r) return;
    if (d.tt !== r.tt || (d.ten && d.ten !== r.ten)) { r.tt = d.tt; if (d.ten) r.ten = d.ten; luuReg(); if (d.tt !== 'duyet') manCho(BO); else thanhTen(); }
  }).catch(function () {});
}

// ---------- Máy quét QR ----------
var Q = { luong: null, chay: false, den: false };
function moQuet() {
  var g = $('#quet'), v = g.querySelector('video'); g.hidden = false; $('#quetTb').textContent = 'Đang mở camera…';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('#quetTb').textContent = 'Trình duyệt này không mở được camera.'; return; }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (s) {
    Q.luong = s; v.srcObject = s; v.setAttribute('playsinline', ''); return v.play();
  }).then(function () {
    $('#quetTb').textContent = '';
    var tr = Q.luong.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {};
    $('#den').hidden = !cap.torch; Q.den = false;
    Q.chay = true; vongQuet(v);
  }).catch(function (e) {
    $('#quetTb').innerHTML = (e && e.name === 'NotAllowedError') ? 'Chưa cho phép dùng camera. Vào cài đặt trình duyệt cho phép Camera rồi mở lại.' : 'Không mở được camera: ' + loiChu(e);
  });
}
function dongQuet() {
  Q.chay = false; $('#quet').hidden = true;
  if (Q.luong) Q.luong.getTracks().forEach(function (t) { t.stop(); }); Q.luong = null;
}
var BD = null;
try { if ('BarcodeDetector' in window) BD = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { BD = null; }
function vongQuet(v) {
  var cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true }), lan = 0;
  function buoc() {
    if (!Q.chay) return;
    if (v.readyState < 2 || !v.videoWidth) return setTimeout(buoc, 120);
    var p = BD ? BD.detect(v).then(function (r) { return r && r[0] ? r[0].rawValue : null; }).catch(function () { BD = null; return null; }) : Promise.resolve(null);
    p.then(function (t) {
      if (t == null && !BD) {
        // jsQR: cắt vùng giữa (khung ngắm), thu về ≤ 640 px cho nhanh
        var vw = v.videoWidth, vh = v.videoHeight, ca = lan++ % 3 === 2;   // thỉnh thoảng quét cả khung hình
        var sw = ca ? vw : Math.min(vw, vh), sh = ca ? vh : Math.min(vw, vh), sx = (vw - sw) / 2, sy = (vh - sh) / 2;
        var kk = Math.min(1, 640 / Math.max(sw, sh)), cw = Math.round(sw * kk), ch = Math.round(sh * kk);
        cv.width = cw; cv.height = ch; ctx.drawImage(v, sx, sy, sw, sh, 0, 0, cw, ch);
        var im = ctx.getImageData(0, 0, cw, ch), r = jsQR(im.data, cw, ch, { inversionAttempts: 'dontInvert' });
        t = r ? r.data : null;
      }
      if (t) { if (navigator.vibrate) navigator.vibrate(80); dongQuet(); xuLyQR(t); return; }
      setTimeout(buoc, BD ? 150 : 90);
    });
  }
  buoc();
}
$('#huyQuet').onclick = dongQuet;
$('#den').onclick = function () {
  if (!Q.luong) return; Q.den = !Q.den;
  Q.luong.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: Q.den }] }).catch(function () {});
};

// Đọc nội dung mã QR
function xuLyQR(t) {
  var u = null; try { u = new URL(String(t).trim()); } catch (e) {}
  if (!u) return baoQR('Mã QR không phải đường link:', t);
  var m = u.pathname.match(/\/macros\/s\/([^/]+)\//), id = m ? m[1] : '', bo = null;
  Object.keys(CFG.BO).forEach(function (k) { if (CFG.BO[k].B_ID === id) bo = k; });
  var q = u.searchParams;
  if (bo && (q.get('q') || (q.get('po') && q.get('ma')))) {
    var p = q.get('q') ? { q: q.get('q') } : { po: q.get('po'), ma: q.get('ma'), bu: q.get('bu') || '', quet: '1' };
    return moCD(bo, p);
  }
  if (/script\.google\.com$/.test(u.hostname) && q.get('q')) return baoQR('Tem này thuộc bộ app chưa khai báo trong app quét (config.js).', t);
  baoQR('Đây không phải tem quy trình (có thể là QR bản vẽ / thư mục).', t, u.href);
}
function baoQR(chu, t, link) {
  ve$('<div class="c"><b>' + esc(chu) + '</b><div class="dau" style="word-break:break-all;margin-top:6px">' + esc(t) + '</div>' +
    (link ? '<a class="btn c" style="text-align:center;text-decoration:none" href="' + esc(link) + '" target="_blank" rel="noopener">Mở link</a>' : '') +
    '<button class="btn" id="quetLai">📷 Quét lại</button><button class="btn" id="veChu">Trang chính</button></div>');
  $('#quetLai').onclick = moQuet; $('#veChu').onclick = trangChu;
}

// ---------- Màn hình công đoạn (giống trang quét cũ B) ----------
function moCD(bo, p) {
  thaNhap();
  canDuyet(bo, function () {
    P = Object.assign({}, p); D = null;
    ve$('<div class="c"><span class="xoay"></span>Đang mở công đoạn…</div>');
    tai();
  });
}
function tai() {
  var bo = BO;
  goi('trang', P).then(function (d) {
    if (bo !== BO) return;
    D = d;
    if (!P.q && P.quet && D.id && !D.xong) {   // QR tạm (chưa có ID) -> chuyển sang chế độ quét theo ID
      P = { q: D.id };
      return goi('giu', { id: D.id }).then(function (r) { if (r && r.ban) D.ban = r.ban; }).catch(function () {});
    }
  }).then(function () {
    if (!D) return;
    ghiGan(); ve(); giuNhip();
  }).catch(function (e) {
    if (e.maMay) return manCho(BO, function () { moCD(BO, P); });
    ve$('<div class="c loi">' + loiChu(e) + '</div><button class="btn c" id="thuLai">Thử lại</button><button class="btn" id="veChu">Trang chính</button>');
    $('#thuLai').onclick = function () { moCD(BO, P); }; $('#veChu').onclick = trangChu;
  });
}
function ghiGan() {
  var i = D.info || {};
  themGan({ bo: BO, p: D.id ? { q: D.id } : P, ma: i.ma || '', po: [i.po, i.khach].filter(Boolean).join(' · '), buTen: i.buTen || '', luc: Date.now() });
}
function cacHang() {
  var S = [{ ten: 'Phôi', nd: D.phoi.t, phoi: 1 }].concat(D.ds.map(function (c) { return { ten: c.ten, nd: c.nd }; })).concat([{ ten: 'QC', nd: '', qc: 1 }]);
  var q = D.quet;
  S.forEach(function (s, i) {
    if (i === 0) { var a = q[0]; if (a) { s.kt = a.luc; s.sl = a.sl; s.hong = a.hong; s.aiKt = a.ai; s.boKt = !a.luc; } return; }
    var b = q[2 * i - 1], c = q[2 * i];
    if (b) { s.bd = b.luc; s.sl = b.sl; s.aiBd = b.ai; s.boBd = !b.luc; }
    if (c) { s.kt = c.luc; s.hong = c.hong; s.aiKt = c.ai; s.boKt = !c.luc; }
  });
  return S;
}
function ai(e) { return e ? '<div style="font-size:8px;color:#9ca3af;line-height:1.1">' + esc(String(e).split('@')[0]) + '</div>' : ''; }
var NHIP = null, HD = Date.now();
['click', 'keydown', 'input', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { HD = Date.now(); }, true); });
function giuNhip() {
  if (NHIP) { clearInterval(NHIP); NHIP = null; }
  if (!P || !P.q || !D || !D.id || D.xong || D.ban) return;
  HD = Date.now();
  NHIP = setInterval(function () {
    if (document.visibilityState === 'hidden') return;
    if (Date.now() - HD > 180000) { tamNghi(); return; }
    goi('giu', { id: D.id }).then(function (r) { if (r && r.ban) { D.ban = r.ban; clearInterval(NHIP); NHIP = null; ve(); } }).catch(function () {});
  }, 20000);
}
function tamNghi() {
  thaNhap();
  var phu = document.createElement('div'); phu.className = 'phu';
  phu.innerHTML = '<div class="c" style="text-align:center"><div style="font-size:30px">⏸</div><h2>Đã tạm dừng</h2><div>3 phút không thao tác nên app đã nhả lượt nhập cho người khác.</div>' +
    '<div class="loi" id="tnTb"></div><button class="btn c" id="tnTiep">Tiếp tục nhập</button></div>';
  document.body.appendChild(phu);
  phu.querySelector('#tnTiep').onclick = function () {
    var b = this; b.disabled = true; b.textContent = 'Đang mở lại…'; HD = Date.now();
    goi('giu', { id: D.id }).then(function (r) {
      phu.remove();
      if (r && r.ban) { D.ban = r.ban; ve(); } else giuNhip();
    }).catch(function (e) { b.disabled = false; b.textContent = 'Tiếp tục nhập'; phu.querySelector('#tnTb').innerHTML = loiChu(e); });
  };
}
function thaNhap(beacon) {
  if (NHIP) { clearInterval(NHIP); NHIP = null; }
  if (P && P.q && D && D.id && !D.ban && !D.xong) { if (beacon) goiBeacon('tha', { id: D.id }); else goi('tha', { id: D.id }).catch(function () {}); }
}
function hopBan() {
  var phu = document.createElement('div'); phu.className = 'phu';
  phu.innerHTML = '<div class="c" style="text-align:center"><div style="font-size:30px">⏳</div><h2>Đang có người nhập</h2><div>Người dùng <b>' + esc(String(D.ban.ten || '').split('@')[0]) + '</b> đang nhập công đoạn này' + (D.ban.tu ? ' (từ ' + tg(D.ban.tu) + ')' : '') + ', vui lòng chờ.</div><div style="margin-top:8px;font-weight:700">Vui lòng thử lại sau 1 phút.</div><div class="dau" style="margin-top:4px">Người kia xong trước thì app tự vào.</div>' +
    '<div class="hang"><button class="btn" id="banDong">Đóng</button><button class="btn c" id="banThu">Thử lại</button></div></div>';
  document.body.appendChild(phu);
  function vao() { clearInterval(cho); phu.remove(); ve$('<div class="c"><span class="xoay"></span>Đang tải…</div>'); tai(); }
  var cho = setInterval(function () {
    if (document.visibilityState === 'hidden' || !document.body.contains(phu)) return;
    goi('giu', { id: D.id }).then(function (r) { if (r && !r.ban) vao(); }).catch(function () {});
  }, 10000);
  phu.querySelector('#banDong').onclick = function () { clearInterval(cho); phu.remove(); };
  phu.querySelector('#banThu').onclick = vao;
}
window.addEventListener('pagehide', function () { thaNhap(true); });
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState !== 'visible' || !NHIP || !D || !D.id) return;
  goi('giu', { id: D.id }).then(function (r) { if (r && r.ban) { D.ban = r.ban; clearInterval(NHIP); NHIP = null; ve(); } }).catch(function () {});
});
function slCon(s) { return s && s.sl != null ? s.sl - (s.hong || 0) : null; }
function dau() {
  var i = D.info;
  return '<div class="c"><div class="dau">' + esc([i.po, i.khach].filter(Boolean).join(' · ')) + (i.tab ? ' · <span style="font-size:11px">' + esc(i.tab) + '</span>' : '') + '</div>' +
    '<div class="ma">' + esc(i.ma) + (i.buTen ? ' <span style="background:#fef3c7;color:#92400e;border-radius:6px;padding:1px 8px;font-size:14px;vertical-align:middle">' + esc(i.buTen) + '</span>' : '') + '</div><div class="dau">' + esc([i.vl, i.sl !== '' ? i.sl + ' pcs' : '', i.ngay ? 'Hạn ' + i.ngay : ''].filter(Boolean).join(' · ')) + '</div></div>';
}
var BO_QUET = '<small style="color:#b45309">bỏ quét</small>';
function bangTienDo() {
  var S = cacHang(), n = D.quet.length, h = '<div class="c"><b>Bảng công đoạn</b>' + (D.xong ? ' <span class="tt" style="background:#dcfce7;color:#166534">Hoàn thành</span>' : '') +
    '<div style="overflow-x:auto"><table style="margin-top:8px"><tr><th style="width:22px">#</th><th>Công đoạn</th><th>Nội dung</th><th>Bắt đầu</th><th>Xong</th><th>SL</th><th>Hỏng</th></tr>';
  S.forEach(function (s, i) {
    var dang = D.id && !D.xong && ((i === 0 && n === 0) || (i > 0 && (n === 2 * i - 1 || n === 2 * i)));
    h += '<tr class="' + (dang ? 'dang' : '') + '"><td>' + (s.phoi ? '' : s.qc ? '✓' : i) + '</td><td>' + esc(s.ten) + '</td><td>' + esc(s.nd) + '</td>' +
      '<td>' + (s.boBd ? BO_QUET : tg(s.bd) + ai(s.aiBd)) + '</td><td>' + (s.boKt ? BO_QUET : tg(s.kt) + ai(s.aiKt)) + '</td><td class="so">' + (s.sl == null ? '' : s.sl) + '</td><td class="so">' + (s.hong == null ? '' : s.hong) + '</td></tr>';
  });
  return h + '</table></div></div>';
}
function ve() {
  var h = dau();
  if (P.q && !D.ban) h += theBuoc();
  if (!D.id) h += '<div class="c">Mã này chưa có bảng công đoạn. Báo văn phòng / kỹ thuật lập bảng trước khi quét.</div>';
  else h += bangTienDo();
  h += '<div class="hang"><button class="btn" id="veChu">🏠 Trang chính</button><button class="btn c" id="quetTiep">📷 Quét tem khác</button></div>';
  ve$(h);
  var l = $('#luu'); if (l) l.onclick = bamLuu;
  var db = $('#doiBuoc'); if (db) db.onclick = moChonBuoc;
  var vm = $('#veMacDinh'); if (vm) vm.onclick = function (e) { e.preventDefault(); D.chon = null; ve(); };
  $('#veChu').onclick = trangChu;
  $('#quetTiep').onclick = function () { thaNhap(); P = null; D = null; moQuet(); };
  if (P.q && D.ban) hopBan();
}
// Bước của lần quét thứ "lan" (giống buocThu_ bên A). null = quá bước cuối
function buocThu(lan) {
  var S = (D.ds || []).concat([{ ten: 'QC', nd: '' }]);
  if (lan === 1) return { loai: 'phoi', i: 0, ten: 'Phôi', nd: '' };
  var i = Math.floor(lan / 2);
  if (i < 1 || i > S.length) return null;
  return { loai: lan % 2 === 0 ? 'bd' : 'kt', i: i, ten: S[i - 1].ten, nd: S[i - 1].nd || '', qc: i === S.length };
}
function tenBuoc(k) {
  if (k.loai === 'phoi') { var hc = /^(sualai|trave)/.test(D.info.bu || ''); return hc ? 'Nhận hàng ' + (D.info.buTen || '').toLowerCase() : /^lambu/.test(D.info.bu || '') ? 'Phôi bù về' : 'Phôi về'; }
  return (k.loai === 'bd' ? 'Bắt đầu ' : 'Kết thúc ') + (k.qc ? 'QC' : 'CĐ' + k.i + ' · ' + k.ten);
}
function tongLan() { return 1 + 2 * ((D.ds || []).length + 1); }
// Bước đang nhập: mặc định = lần kế tiếp; thợ có thể chọn bước sau (người trước quên quét)
function lanChon() { var tu = D.quet.length + 1; return D.chon && D.chon > tu && D.chon <= tongLan() ? D.chon : tu; }
// SL còn lại của bước gần nhất có số (gợi ý SL vào)
function slGanNhat(truocLan) {
  var S = cacHang(), i = Math.floor(truocLan / 2);
  for (var j = Math.min(i, S.length - 1); j >= 0; j--) { var c = slCon(S[j]); if (c != null && (j < i || truocLan % 2 === 1)) return c; }
  return D.info.sl === '' ? null : D.info.sl;
}
function theBuoc() {
  if (D.xong) {
    var S0 = cacHang(), qc = S0[S0.length - 1];
    return '<div class="c" style="text-align:center"><div style="font-size:34px" class="ok">✔</div><h2 class="ok">Hoàn thành</h2>' +
      '<div>QC xong ' + tg(qc.kt, true) + '</div><div class="dau">Đạt ' + (slCon(qc) == null ? '?' : slCon(qc)) + (qc.sl != null ? '/' + qc.sl : '') + '</div></div>';
  }
  var tu = D.quet.length + 1, lan = lanChon(), k = buocThu(lan), S = cacHang(), chon = lan !== tu;
  var hc = /^(sualai|trave)/.test(D.info.bu || ''), tieu = tenBuoc(k);
  var nd = k.loai === 'phoi' ? D.phoi.t : k.nd;
  var h = '<div class="c"><div class="dau">Lần quét ' + lan + ' · ' + tg(D.bayGio, true) + '</div><h2 id="tieu">' + esc(tieu) + '</h2><div class="nd">' + esc(nd) + '</div>' +
    (tu < tongLan() ? '<button class="nho" id="doiBuoc" style="margin-top:8px;padding:7px 12px;font-size:14px">⇄ ' + (chon ? 'Đổi bước khác' : 'Chọn công đoạn khác (người trước quên quét)') + '</button>' : '');
  if (chon) {
    var bo = []; for (var x = tu; x < lan; x++) bo.push(tenBuoc(buocThu(x)));
    h += '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fef3c7;color:#92400e;font-size:13px">Bỏ qua ' + bo.length + ' bước chưa quét: <b>' + bo.map(esc).join(', ') + '</b>. Các bước này ghi "bỏ quét" (không có giờ).' +
      ' <a href="#" id="veMacDinh" style="color:#1d4ed8">Quay về ' + esc(tenBuoc(buocThu(tu))) + '</a></div>';
  }
  if (k.loai === 'phoi' && !D.phoi.co && !hc) return h + '<div class="loi">Chưa có thông tin phôi (chưa đặt phôi) — chưa lưu được. Lần quét sau vẫn tính là lần 1. Nếu phôi đã về và đang làm công đoạn sau, bấm "Chọn công đoạn khác".</div></div>';
  if (k.loai === 'phoi') {
    h += '<div class="lb">' + (hc ? 'Số hàng nhận' : 'Số phôi nhận') + '</div><input class="so" id="sl" type="number" inputmode="numeric" min="0" value="' + esc(D.info.sl) + '">' +
      '<div class="lb">' + (hc ? 'Số hàng hỏng' : 'Số phôi hỏng') + '</div><input class="so" id="hong" type="number" inputmode="numeric" min="0" value="0">';
  } else if (k.loai === 'bd') {
    var goiY = chon ? slGanNhat(lan) : slCon(S[k.i - 1]);
    h += '<div class="lb">Số lượng vào công đoạn</div><input class="so" id="sl" type="number" inputmode="numeric" min="0" value="' + (goiY == null ? '' : goiY) + '">';
  } else {
    var s = S[k.i];
    if (chon && lan - 1 >= tu) {   // bước bắt đầu của CĐ này cũng chưa quét -> hỏi SL vào
      var gy = slGanNhat(lan - 1);
      h += '<div class="lb">Số lượng vào công đoạn (bắt đầu chưa quét)</div><input class="so" id="slVao" type="number" inputmode="numeric" min="0" value="' + (gy == null ? '' : gy) + '">';
    }
    h += '<div class="lb">Số lượng hỏng' + (s.sl != null ? ' (vào ' + s.sl + ')' : '') + '</div><input class="so" id="hong" type="number" inputmode="numeric" min="0" value="0">';
  }
  return h + '<div id="tbQuet" class="loi"></div><button class="btn c" id="luu">Lưu</button></div>';
}
// Danh sách bước để chọn (từ bước kế tiếp tới QC)
function moChonBuoc() {
  var tu = D.quet.length + 1, hien = lanChon(), phu = document.createElement('div'); phu.className = 'phu';
  var ds = ''; for (var x = tu; x <= tongLan(); x++) {
    var k = buocThu(x);
    ds += '<button class="btn" data-lan="' + x + '" style="text-align:left;margin-top:6px;padding:11px 12px;font-weight:600' + (x === hien ? ';background:#eff6ff;border-color:#2563eb' : '') + '">' + esc(tenBuoc(k)) +
      (x === tu ? ' <span class="tt">kế tiếp</span>' : '') + (k.nd && k.loai !== 'phoi' ? '<div class="dau" style="font-weight:400">' + esc(k.nd) + '</div>' : '') + '</button>';
  }
  phu.innerHTML = '<div class="c" style="max-height:85vh;overflow:auto"><h2>Chọn bước đang làm</h2><div class="dau">Chọn bước bạn đang làm. Các bước trước đó chưa quét sẽ ghi "bỏ quét".</div>' + ds +
    '<button class="btn" id="chonHuy" style="margin-top:12px">Đóng</button></div>';
  document.body.appendChild(phu);
  phu.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'chonHuy') return phu.remove();
    var l = +b.getAttribute('data-lan'); if (!l) return;
    D.chon = l === tu ? null : l; phu.remove(); ve();
  });
}
function docSo(id) {
  var o = $('#' + id); if (!o) return '';
  var v = o.value.trim(); if (v === '') return '';
  var n = Number(v); return isNaN(n) || n < 0 || Math.floor(n) !== n ? NaN : n;
}
function bamLuu() {
  var tu = D.quet.length + 1, lan = lanChon(), k = buocThu(lan), chon = lan !== tu;
  var sl = docSo('sl'), hong = docSo('hong'), slVao = docSo('slVao'), tb = $('#tbQuet');
  tb.textContent = '';
  if (k.loai !== 'kt' && (sl === '' || isNaN(sl))) { tb.textContent = 'Nhập số lượng (số nguyên ≥ 0).'; return; }
  if (k.loai !== 'bd' && isNaN(hong)) { tb.textContent = 'Số hỏng không hợp lệ.'; return; }
  if (isNaN(slVao)) { tb.textContent = 'Số lượng vào không hợp lệ.'; return; }
  var vao = k.loai === 'kt' ? (slVao !== '' ? slVao : cacHang()[k.i].sl) : sl;
  if (k.loai !== 'bd' && vao != null && hong !== '' && hong > vao) { tb.textContent = 'Số hỏng lớn hơn số lượng (' + vao + ').'; return; }
  var tieu = $('#tieu').textContent, ct = [];
  if (k.loai === 'kt' && slVao !== '') ct.push('Số lượng vào: ' + slVao);
  if (k.loai !== 'kt') ct.push((k.loai === 'phoi' ? (/^(sualai|trave)/.test(D.info.bu || '') ? 'Số hàng nhận: ' : 'Số phôi nhận: ') : 'Số lượng vào: ') + sl);
  if (k.loai !== 'bd') ct.push('Số hỏng: ' + (hong === '' ? 0 : hong));
  var bo = []; for (var x = tu; x < lan; x++) bo.push(tenBuoc(buocThu(x)));
  var phu = document.createElement('div'); phu.className = 'phu';
  phu.innerHTML = '<div class="c"><div class="dau">Xác nhận lưu</div><h2>' + esc(tieu) + '</h2><div>' + ct.map(esc).join('<br>') + '</div>' +
    (bo.length ? '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fef3c7;color:#92400e;font-size:13px">Bỏ quét: ' + bo.map(esc).join(', ') + '</div>' : '') +
    '<div class="dau" style="margin-top:6px">Giờ quét ' + tg(D.bayGio, true) + '</div><div class="loi" id="tbXn"></div>' +
    '<div class="hang"><button class="btn" id="xnHuy">Quay lại</button><button class="btn c" id="xnOk">Lưu</button></div></div>';
  document.body.appendChild(phu);
  phu.querySelector('#xnHuy').onclick = function () { phu.remove(); };
  phu.querySelector('#xnOk').onclick = function () {
    var b = this; b.disabled = true; b.textContent = 'Đang lưu…';
    var p = chon ? goi('quetChon', { id: D.id, tu: tu, lan: lan, sl: k.loai === 'kt' ? '' : sl, hong: k.loai === 'bd' ? '' : hong, slVao: slVao, luc: D.bayGio })
      : goi('quet', { id: D.id, lan: tu, sl: k.loai === 'kt' ? '' : sl, hong: k.loai === 'bd' ? '' : hong, luc: D.bayGio });
    p.then(function (r) { daLuu(phu, r); }).catch(function (e) { b.disabled = false; b.textContent = 'Lưu'; phu.querySelector('#tbXn').innerHTML = loiChu(e); });
  };
}
function daLuu(phu, r) {
  D = r.trang;
  var het = Date.now() + D.phut * 60000, hen = null;
  phu.innerHTML = '<div class="c" style="text-align:center"><div style="font-size:30px" class="ok">✔</div><h2>Đã lưu</h2><div>' + esc(r.buoc) + '</div>' +
    '<div class="dau">' + tg(r.luc, true) + '</div><div class="loi" id="tbHt"></div>' +
    '<button class="btn" id="hoanTac">Hoàn tác</button><button class="btn c" id="dong">Đóng</button>' +
    '<div class="dau" style="margin-top:6px">Đóng bảng này thì không hoàn tác được nữa.</div></div>';
  var nut = phu.querySelector('#hoanTac');
  function dem() {
    var con = Math.max(0, Math.round((het - Date.now()) / 1000));
    if (!con) { nut.remove(); clearInterval(hen); return; }
    nut.textContent = 'Hoàn tác (' + Math.floor(con / 60) + ':' + hai(con % 60) + ')';
  }
  dem(); hen = setInterval(dem, 1000);
  nut.onclick = function () {
    nut.disabled = true; nut.textContent = 'Đang hoàn tác…';
    goi('hoanTac', { ma: r.ma }).then(function (d) {
      clearInterval(hen); D = d; phu.remove(); ve();
      var tb = document.createElement('div'); tb.className = 'c ok'; tb.textContent = 'Đã hoàn tác lần lưu vừa rồi.';
      $('#app').insertBefore(tb, $('#app').firstChild);
    }).catch(function (e) { nut.disabled = false; dem(); phu.querySelector('#tbHt').innerHTML = loiChu(e); });
  };
  phu.querySelector('#dong').onclick = function () { clearInterval(hen); phu.remove(); thaNhap(); ve(); };
}

// ---------- Khởi động ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
napReg().then(function () {
  // Mở bằng link có sẵn tham số (vd ?q=ID&bo=chinh) -> vào thẳng công đoạn
  var q = new URLSearchParams(location.search), bo = q.get('bo') && CFG.BO[q.get('bo')] ? q.get('bo') : CFG.MAC_DINH;
  if (q.get('q')) return moCD(bo, { q: q.get('q') });
  trangChu();
});
