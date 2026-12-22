/* Vỏ của app: ghép máy, ký từng yêu cầu, tải giao diện về máy đã ghép.
   Kho công khai này không chứa giao diện, số liệu, mã bí mật hay địa chỉ máy chủ.
   Khóa của máy nằm trong IndexedDB ở dạng không đọc ra được, kể cả bằng mã của trang. */
(function () {
  'use strict';
  if (window.top !== window.self) { document.documentElement.textContent = ''; return; }
  const $ = id => document.getElementById(id), ua = navigator.userAgent, goc = document.documentElement;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const daCai = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const MAU_MA = /(?:^|#g=)([\w-]{40,140})\.([0-9a-f]{32})\s*$/;
  let may = null, giaoMoi = false, dung = false, daCham = false, luc = 0;

  /* ---------- Bộ nhớ của máy ---------- */
  const moKho = () => new Promise((ok, loi) => { const r = indexedDB.open('theo-doi-kenh', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => loi(new Error('Trình duyệt đang chặn bộ nhớ của trang.')); });
  const kho = async (kieu, viec) => { const db = await moKho(); return new Promise((ok, loi) => { const t = db.transaction('k', kieu), r = viec(t.objectStore('k')); t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = t.onabort = () => { db.close(); loi(t.error || new Error('Máy không còn chỗ để lưu.')); }; }); };
  const doc = k => kho('readonly', s => s.get(k)), ghi = (k, v) => kho('readwrite', s => s.put(v, k));
  async function xoaHet() {
    await kho('readwrite', s => s.clear());
    try { Object.keys(localStorage).filter(k => k.startsWith('tdk-')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* Trình duyệt chặn thì cũng không có gì để xóa. */ }
  }

  /* ---------- Gọi máy chủ ---------- */
  const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
  const matMang = () => new Error('Máy đang không có mạng, app hiện số của lần xem trước');
  async function gui(cong, o) {
    let r, chu;
    try { r = await fetch('https://script.google.com/macros/s/' + cong + '/exec', { method: 'POST', body: JSON.stringify(o), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); chu = await r.text(); }
    catch (e) { throw navigator.onLine === false ? matMang() : new Error('Chưa nối được tới máy chủ Google, thử lại sau ít giây'); }
    try { return JSON.parse(chu); } catch (e) { throw new Error('Máy chủ Google đang bận, thử lại sau ít giây'); }
  }
  async function goi(ham, a, lan) {
    if (!may) throw new Error('Máy này chưa được ghép');
    if (navigator.onLine === false) throw matMang();
    const nd = JSON.stringify({ ham, a }), t = Date.now(), n = hex(16);
    const ky = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', may.khoa, new TextEncoder().encode(t + '|' + n + '|' + nd)))));
    let r;
    try { r = await gui(may.cong, { may: may.may, t, n, nd, ky }); }
    catch (e) { if (!lan && navigator.onLine !== false && /^lay/.test(ham)) { await new Promise(x => setTimeout(x, 1500)); return goi(ham, a, 1); } throw e; }
    if (r.ok) return r.kq;
    if (r.loi === 'MAY_LA') { await xoaHet(); try { sessionStorage.setItem('tdk-ngat', '1'); } catch (e) { /* Chỉ mất câu báo lý do. */ } location.replace(location.pathname); throw new Error('Máy này đã bị ngắt'); }
    throw new Error(r.loi || 'Máy chủ chưa trả lời được');
  }
  /* Đóng vai google.script để dùng nguyên giao diện của trang web riêng. */
  const chay = (ok, loi) => new Proxy({}, { get: (_, k) => k === 'withSuccessHandler' ? f => chay(f, loi) : k === 'withFailureHandler' ? f => chay(ok, f) : (...a) => { goi(k, a).then(ok, loi); } });
  window.google = { script: {
    run: chay(() => {}, () => {}),
    history: { push: (s, p, h) => history.pushState(s, '', '#' + h), setChangeHandler: f => addEventListener('popstate', e => f({ state: e.state, location: { hash: location.hash.slice(1) } })) },
    url: { getLocation: f => f({ hash: location.hash.slice(1) }) }
  } };

  /* ---------- Giao diện tải từ máy chủ ---------- */
  const nap = chu => new Promise((ok, loi) => {
    const u = URL.createObjectURL(new Blob([chu], { type: 'text/javascript' })), s = document.createElement('script');
    s.onload = () => { URL.revokeObjectURL(u); ok(); }; s.onerror = () => { URL.revokeObjectURL(u); loi(new Error('Không chạy được giao diện')); }; s.src = u; document.head.appendChild(s);
  });
  async function dungLen(g) {
    const st = document.createElement('style'); st.textContent = g.css; document.head.appendChild(st);
    document.body.innerHTML = g.than; if (ios && daCai) goc.classList.add('ios');
    let hong = null; const bat = e => { hong = hong || e; }; addEventListener('error', bat);
    window.LA_APP = { daCai, cai: LA.cai, caiVao, quen, congCu: xong => { LA.cc = LA.cc || nap(g.cc); LA.cc.then(() => { if (xong) xong(); }, () => { LA.cc = null; }); } };
    try { await nap(g.js); } catch (e) {
      // Bản giao diện hỏng: bỏ bản đang giữ rồi tải lại đúng một lần.
      await kho('readwrite', s => s.delete('giao')); let lan = '1'; try { lan = sessionStorage.getItem('tdk-hong'); sessionStorage.setItem('tdk-hong', '1'); } catch (x) { /* Không nhớ được thì thôi, khỏi tải lại mãi. */ }
      if (!lan) { location.reload(); return new Promise(() => {}); }
      document.body.textContent = 'Giao diện đang lỗi. Hãy đóng app rồi mở lại sau ít phút.'; return true;
    }
    try { sessionStorage.removeItem('tdk-hong'); } catch (e) { /* Chỉ là dấu nhớ. */ }
    removeEventListener('error', bat); dung = true; return !hong;
  }
  async function kiemBanMoi(ma) {
    luc = Date.now();
    const c = await goi('layGiao', [ma]).catch(() => ''); if (!c) return;
    const g = JSON.parse(c); await ghi('giao', g); giaoMoi = true;
    if (!daCham && Date.now() - bd < 15000) location.reload(); else if (window.bao) window.bao('App có bản mới, lần mở sau sẽ dùng');
  }

  /* ---------- Cài vào máy ---------- */
  const LA = { cai: null, cc: null }, bd = Date.now();
  const veLai = () => { if (window.LA_APP) { window.LA_APP.cai = LA.cai; if (window.R && window.R.t === 'app' && window.ve) window.ve(); } };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); LA.cai = e; veLai(); });
  addEventListener('appinstalled', () => { LA.cai = null; if (window.LA_APP) window.LA_APP.daCai = true; veLai(); if (window.bao) window.bao('Đã cài, tìm biểu tượng Huy Đụt trên máy'); });
  async function caiVao() { if (!LA.cai) return; LA.cai.prompt(); const c = await LA.cai.userChoice; if (c.outcome === 'accepted') LA.cai = null; veLai(); }
  async function quen() { await goi('roiMay', []).catch(() => {}); await xoaHet(); location.replace(location.pathname); }

  /* ---------- Ghép máy ---------- */
  async function ghep(cong, ma) {
    const ten = (/iPhone/.test(ua) ? 'iPhone' : ios ? 'iPad' : /Android/.test(ua) ? 'Điện thoại Android' : /Windows/.test(ua) ? 'Máy tính Windows' : /Macintosh/.test(ua) ? 'Máy Mac' : 'Máy khác') + (daCai || ios ? '' : /Edg\//.test(ua) ? ', Edge' : /Chrome\//.test(ua) ? ', Chrome' : '');
    const r = await gui(cong, { ghep: ma, ten });
    if (!r.ok) throw new Error(r.loi || 'Máy chủ chưa trả lời được');
    const khoa = await crypto.subtle.importKey('raw', new TextEncoder().encode(r.khoa), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    may = { may: r.may, cong, khoa }; await ghi('may', may);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  function hien(k) { ['cho', 'ghep', 'ios'].forEach(x => { $(x).hidden = x !== k; }); }
  function bieuGhep(loi) {
    hien('ghep'); $('loi').textContent = loi || '';
    $('dan').onclick = async () => { try { $('ma').value = (await navigator.clipboard.readText()).trim(); $('loi').textContent = ''; } catch (e) { $('loi').textContent = 'Hãy giữ vào ô bên trên rồi chọn Dán.'; $('ma').focus(); } };
    $('ghep').onsubmit = async e => {
      e.preventDefault(); const m = $('ma').value.trim().match(MAU_MA), n = $('noi');
      if (!m) { $('loi').textContent = 'Mã ghép chưa đúng. Hãy chép lại từ trang web.'; return; }
      n.disabled = true; n.textContent = 'Đang nối…'; $('loi').textContent = '';
      try { await ghep(m[1], m[2]); $('ma').value = ''; await batDau(); } catch (x) { hien('ghep'); $('loi').textContent = x.message; } finally { if ($('noi')) { n.disabled = false; n.textContent = 'Kết nối'; } }
    };
  }

  async function batDau() {
    hien('cho'); $('choChu').textContent = 'Đang tải giao diện…';
    const g = JSON.parse(await goi('layGiao', [''])); await ghi('giao', g);
    if (!daCai) history.replaceState(null, '', '#app');
    await dungLen(g); luc = Date.now();
  }
  async function mo() {
    const mh = location.hash.match(MAU_MA), trongTrinhDuyet = ios && !daCai;
    // iPhone giữ nguyên địa chỉ kèm mã để biểu tượng trên màn hình chính tự nối; nơi khác thì xóa mã khỏi thanh địa chỉ ngay.
    if (mh && trongTrinhDuyet) {
      hien('ios');
      $('chep').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(mh[1] + '.' + mh[2]); ok = true; } catch (e) { /* báo bên dưới */ } $('chep').textContent = ok ? 'Đã chép mã' : 'Trình duyệt chặn chép'; };
      return;
    }
    if (mh) history.replaceState(null, '', location.pathname);
    const mf = document.createElement('link'); mf.rel = 'manifest'; mf.href = 'manifest.webmanifest'; document.head.appendChild(mf);
    may = await doc('may');
    if (!may) {
      let loi = ''; try { if (sessionStorage.getItem('tdk-ngat')) { loi = 'Máy này đã bị ngắt. Muốn dùng tiếp thì lấy mã mới để ghép lại.'; sessionStorage.removeItem('tdk-ngat'); } } catch (e) { /* Không có câu báo cũng được. */ }
      if (!mh) return bieuGhep(loi);
      hien('cho'); $('choChu').textContent = 'Đang nối máy này…';
      try { await ghep(mh[1], mh[2]); } catch (e) { return bieuGhep(e.message); }
      return batDau();
    }
    const g = await doc('giao');
    if (!g) return batDau();
    const tot = await dungLen(g);
    kiemBanMoi(tot ? g.ma : '').catch(() => {});
  }

  addEventListener('pointerdown', () => { daCham = true; }, { passive: true }); addEventListener('keydown', () => { daCham = true; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !dung) return;
    if (giaoMoi && !(window.R && window.R.t === 'cc')) location.reload();
    else if (Date.now() - luc > 1800000) doc('giao').then(g => g && kiemBanMoi(g.ma)).catch(() => {});
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  mo().catch(e => { if (!$('cho')) return; hien('cho'); $('choChu').textContent = e.message; $('lai').hidden = false; $('lai').onclick = () => location.reload(); });
})();
