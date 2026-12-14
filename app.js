// ===== APP QUÉT CÔNG ĐOẠN (PWA) =====
// Đăng nhập tài khoản do văn phòng tạo (tab TAI_KHOAN, mật khẩu ban đầu 000000 -> lần đầu bắt buộc đổi).
// Đăng nhập xong app nhớ mãi "vé" trên máy; mọi lần đọc/ghi gửi kèm tên đăng nhập + vé, app A kiểm rồi xử lý như trang quét cũ.
'use strict';
var REG = {};          // bo -> { tk, tok, ten }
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

// ---------- Lưu đăng nhập (localStorage + IndexedDB dự phòng) ----------
var KHOA_LS = 'qcd_tk_v1';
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
function daDN(bo) { var r = REG[bo]; return !!(r && r.tk && r.tok); }

// ---------- Gọi app A ----------
function goiTho(bo, fn, p, reg) {
  reg = reg || REG[bo] || {};
  return fetch(CFG.BO[bo].A_URL, { method: 'POST', body: JSON.stringify({ tk: reg.tk, tok: reg.tok, fn: fn, p: p || {} }) })
    .then(function (r) {
      return r.text().then(function (t) {
        var o; try { o = JSON.parse(t); } catch (e) { throw new Error('Máy chủ trả lỗi (' + r.status + '). Thử lại.'); }
        if (!o.ok) { var er = new Error(o.loi || 'Lỗi'); er.maMay = o.ma || ''; throw er; }
        return o.d;
      });
    }, function () { throw new Error('Không kết nối được. Kiểm tra mạng rồi thử lại.'); });
}
// Phiên hết hiệu lực (đổi / đặt lại mật khẩu) hoặc bị khóa -> xóa vé, về màn hình đăng nhập
function hetPhien(e) {
  if (e && (e.maMay === 'DN' || e.maMay === 'KHOA') && REG[BO]) { REG[BO].tok = ''; luuReg(); return true; }
  return false;
}
function goi(fn, p) {
  return goiTho(BO, fn, p).catch(function (e) {
    if (hetPhien(e)) { var p0 = P, bo = BO; setTimeout(function () { manDangNhap(bo, p0 ? function () { moCD(bo, p0); } : trangChu, e.message); }, 0); }
    throw e;
  });
}
function goiBeacon(fn, p) {   // dùng khi đóng app (trình duyệt không chờ kết quả)
  var r = REG[BO] || {}, body = JSON.stringify({ tk: r.tk, tok: r.tok, fn: fn, p: p || {} });
  try { if (navigator.sendBeacon && navigator.sendBeacon(CFG.BO[BO].A_URL, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
  try { fetch(CFG.BO[BO].A_URL, { method: 'POST', body: body, keepalive: true }); } catch (e) {}
}

// ---------- Đăng nhập / đổi mật khẩu ----------
function thanhTen() {
  var r = REG[BO];
  $('#ai').innerHTML = daDN(BO) ? esc(r.ten) + '<br>' + esc(CFG.BO[BO].ten) : esc(CFG.BO[BO].ten);
}
function oMk(id, nhan, ghi) {
  return '<div class="lb">' + nhan + '</div><div style="position:relative"><input class="chu" id="' + id + '" type="password" autocomplete="' + (ghi || 'current-password') + '" autocapitalize="off" autocorrect="off" spellcheck="false" style="padding-right:64px">' +
    '<button type="button" class="nho" data-hien="' + id + '" style="position:absolute;right:6px;top:50%;transform:translateY(-50%)">Hiện</button></div>';
}
function ganHien() {
  Array.prototype.forEach.call(document.querySelectorAll('[data-hien]'), function (b) {
    b.onclick = function () { var o = $('#' + b.getAttribute('data-hien')); o.type = o.type === 'password' ? 'text' : 'password'; b.textContent = o.type === 'password' ? 'Hiện' : 'Ẩn'; };
  });
}
function manDangNhap(bo, sauDo, tb) {
  BO = bo; thanhTen();
  var cu = REG[bo] || {};
  ve$('<div class="c"><h2>Đăng nhập</h2><div class="dau">Tài khoản do văn phòng cấp. Lần đầu mật khẩu là <b>000000</b>, đăng nhập xong phải đổi mật khẩu mới.</div>' +
    (tb ? '<div class="loi">' + esc(tb) + '</div>' : '') +
    '<div class="lb">Tên đăng nhập</div><input class="chu" id="tk" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(cu.tk || '') + '">' +
    oMk('mk', 'Mật khẩu') + '<div class="loi" id="tbDn"></div><button class="btn c" id="dn">Đăng nhập</button>' +
    '<div class="dau" style="margin-top:10px">Bộ dữ liệu: ' + esc(CFG.BO[bo].ten) + '</div></div>');
  ganHien();
  function lam() {
    var tk = $('#tk').value.trim().toLowerCase(), mk = $('#mk').value.trim(), b = $('#dn');
    if (!tk || !mk) { $('#tbDn').textContent = 'Nhập tên đăng nhập và mật khẩu.'; return; }
    b.disabled = true; b.innerHTML = '<span class="xoay"></span>Đang đăng nhập…';
    goiTho(bo, 'dangNhap', { mk: mk }, { tk: tk }).then(function (d) {
      if (d.doiMk) return manDoiMk(bo, sauDo, tk, mk, d.ten, true);
      xongDN(bo, sauDo, d);
    }).catch(function (e) { b.disabled = false; b.textContent = 'Đăng nhập'; $('#tbDn').innerHTML = loiChu(e); });
  }
  $('#dn').onclick = lam;
  $('#mk').onkeydown = function (e) { if (e.key === 'Enter') lam(); };
}
function xongDN(bo, sauDo, d) {
  REG[bo] = { tk: d.tk, tok: d.tok, ten: d.ten }; luuReg();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  BO = bo; thanhTen();
  if (sauDo) sauDo(); else trangChu();
}
// batBuoc = lần đầu (mật khẩu 000000); ngược lại = tự đổi từ trang chính
function manDoiMk(bo, sauDo, tk, mkCu, ten, batBuoc) {
  BO = bo;
  ve$('<div class="c"><h2>' + (batBuoc ? 'Đổi mật khẩu lần đầu' : 'Đổi mật khẩu') + '</h2>' +
    '<div class="dau">' + esc(ten || tk) + ' · ' + esc(tk) + '</div>' +
    (batBuoc ? '<div class="dau" style="margin-top:6px">Bạn đang dùng mật khẩu mặc định. Đặt mật khẩu mới để tiếp tục.</div>' : oMk('mkCu', 'Mật khẩu hiện tại')) +
    oMk('mk1', 'Mật khẩu mới', 'new-password') + oMk('mk2', 'Nhập lại mật khẩu mới', 'new-password') +
    '<div class="dau" style="margin-top:6px">Tối thiểu 6 ký tự, chỉ gồm chữ và/hoặc số (không dấu, không khoảng trắng).</div>' +
    '<div class="loi" id="tbMk"></div><button class="btn c" id="luuMk">Lưu mật khẩu</button>' +
    (batBuoc ? '' : '<button class="btn" id="huyMk">Hủy</button>') + '</div>');
  ganHien();
  if (!batBuoc) $('#huyMk').onclick = trangChu;
  $('#luuMk').onclick = function () {
    var cu = batBuoc ? mkCu : $('#mkCu').value.trim(), m1 = $('#mk1').value.trim(), m2 = $('#mk2').value.trim(), tb = $('#tbMk'), b = this;
    tb.textContent = '';
    if (!/^[A-Za-z0-9]{6,30}$/.test(m1)) { tb.textContent = 'Mật khẩu mới phải từ 6 ký tự, chỉ gồm chữ và/hoặc số.'; return; }
    if (m1 === '000000') { tb.textContent = 'Không dùng 000000.'; return; }
    if (m1 !== m2) { tb.textContent = 'Hai lần nhập không giống nhau.'; return; }
    if (!batBuoc && !cu) { tb.textContent = 'Nhập mật khẩu hiện tại.'; return; }
    b.disabled = true; b.innerHTML = '<span class="xoay"></span>Đang lưu…';
    goiTho(bo, 'doiMk', { mk: cu, mkMoi: m1 }, { tk: tk }).then(function (d) {
      xongDN(bo, sauDo, d);
    }).catch(function (e) { b.disabled = false; b.textContent = 'Lưu mật khẩu'; tb.innerHTML = loiChu(e); });
  };
}
// Đảm bảo đã đăng nhập ở bộ bo rồi mới chạy viec()
function canDN(bo, viec) {
  BO = bo;
  if (!daDN(bo)) return manDangNhap(bo, viec);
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
  thaNhap(); BO = daDN(CFG.MAC_DINH) ? CFG.MAC_DINH : (Object.keys(REG).filter(function (k) { return daDN(k) && CFG.BO[k]; })[0] || CFG.MAC_DINH);
  if (!daDN(BO)) return manDangNhap(BO, trangChu);
  thanhTen();
  var g = dsGan(), r = REG[BO];
  ve$('<button class="btn c to" id="moQuet">📷 Quét QR</button>' +
    (g.length ? '<div class="c" style="margin-top:12px"><b>Mở gần đây</b><div style="margin-top:6px">' + g.map(function (x, i) {
      return '<div class="gan" data-i="' + i + '"><div><div class="t">' + esc(x.ma) + (x.buTen ? ' · ' + esc(x.buTen) : '') + '</div><div class="dau">' + esc(x.po || '') + '</div></div><div class="p">' + tg(x.luc) + (x.bo !== CFG.MAC_DINH ? '<br>' + esc(CFG.BO[x.bo] ? CFG.BO[x.bo].ten : '') : '') + '</div></div>';
    }).join('') + '</div></div>' : '<div class="c dau" style="margin-top:12px">Bấm "Quét QR" rồi đưa camera vào mã QR trên tem quy trình.</div>') +
    '<div class="dau" style="text-align:center;margin-top:14px">' + esc(r.ten) + ' · ' + esc(r.tk) + '</div>' +
    '<div style="text-align:center;margin-top:6px"><button class="nho" id="doiMk">🔑 Đổi mật khẩu</button> <button class="nho" id="dangXuat">Đăng xuất</button></div>');
  $('#moQuet').onclick = moQuet;
  $('#doiMk').onclick = function () { manDoiMk(BO, null, r.tk, '', r.ten, false); };
  $('#dangXuat').onclick = function () {
    var phu = document.createElement('div'); phu.className = 'phu';
    phu.innerHTML = '<div class="c"><h2>Đăng xuất?</h2><div>Lần sau phải nhập lại mật khẩu.</div><div class="hang"><button class="btn" id="dxHuy">Không</button><button class="btn c" id="dxOk">Đăng xuất</button></div></div>';
    document.body.appendChild(phu);
    phu.querySelector('#dxHuy').onclick = function () { phu.remove(); };
    phu.querySelector('#dxOk').onclick = function () { phu.remove(); REG[BO].tok = ''; luuReg(); manDangNhap(BO, trangChu); };
  };
  Array.prototype.forEach.call(document.querySelectorAll('.gan'), function (el) {
    el.onclick = function () { var x = g[+el.getAttribute('data-i')]; if (CFG.BO[x.bo]) moCD(x.bo, x.p); };
  });
  // kiểm tra nền: tài khoản có bị khóa / đổi mật khẩu / đổi họ tên không
  goiTho(BO, 'ttTk', {}).then(function (d) {
    if (REG[BO] && d.ten && d.ten !== REG[BO].ten) { REG[BO].ten = d.ten; luuReg(); thanhTen(); }
  }).catch(function (e) { if (hetPhien(e)) manDangNhap(BO, trangChu, e.message); });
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
  canDN(bo, function () {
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
    if (hetPhien(e)) { var p0 = P; return manDangNhap(BO, function () { moCD(BO, p0); }, e.message); }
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
