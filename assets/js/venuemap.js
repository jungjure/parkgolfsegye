// 구장 정보 > 지도로 보기 (venuemap.html)
// 2026-12-13 사용자 "전국구장정보를 지도로 표시해주고 구장정보의 하위메뉴에 지도로 보기 로 넣어줘"
// - Supabase venues 표(구장 정보와 같은 자료)를 Leaflet 지도에 점으로 표시. 지도 그림은 OpenStreetMap (저작권 표시 필수, 지우지 말 것)
// - 점을 누르면 이름·주소·홀 수·전화 + 네이버/카카오 자동차 길안내(place.html, 좌표 포함) + 구장 정보 보기
// - 주소 ?s=시도 &q=검색어 &id=구장번호(그 구장을 열어 줌)
(function(){
  if (!window.sb || !window.L) return;
  var root = document.body.getAttribute('data-root') || '';
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  // 완전한 전화번호만 각각 연결하고 구분자, 담당자명, 생략된 끝자리는 원문대로 둔다.
  function phoneLinks(phone){
    var re = /(^|[^\d])((?:02|050\d|0\d{2})[\s.)-]*\d{3,4}[\s.-]*\d{4}|1[568]\d{2}[\s.-]*\d{4}|14\d{2}[\s.-]*\d{2}|0(?:2|\d{2})[\s.-]*120)(?!\d)/g;
    return esc(phone).replace(re, function(_, prefix, number){
      return prefix + '<a class="pgtel" href="tel:' + number.replace(/\D/g, '') + '">' + number + '</a>';
    });
  }
  function sido(v){ return String(v.sido || '').replace(/시$/, '') === '세종' ? '세종' : (v.sido || '기타'); }
  var q = new URLSearchParams(location.search);
  var st = { s: q.get('s') || '', k: q.get('q') || '', id: q.get('id') || '' };
  var rows = [], marks = {}, me = null;
  var map = L.map('vmap', { preferCanvas: true, minZoom: 6, maxZoom: 18, zoomControl: true }).setView([36.2, 127.9], 7);
  map.setMaxBounds([[31.5, 123], [39.5, 133]]);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  var layer = L.layerGroup().addTo(map);
  var elQ = document.getElementById('vmq'), elC = document.getElementById('vmChips'), elN = document.getElementById('vmCnt'), elL = document.getElementById('vmList'), elLh = document.getElementById('vmLh');
  elQ.value = st.k;
  function hit(v, k){ var t = [v.name].concat(v.aliases || []).concat([v.sido, v.sigungu, v.address, v.map_address, v.note]).join(' '); return t.indexOf(k) >= 0 || t.replace(/\s+/g, '').indexOf(k.replace(/\s+/g, '')) >= 0; }
  function pop(v){
    var base = root + 'place.html?n=' + encodeURIComponent(v.name) + '&lat=' + v.lat + '&lng=' + v.lng;
    var m = []; if (v.holes) m.push(v.holes + '홀'); if (v.note) m.push(esc(v.note));
    return '<div class="vm-pop"><b>' + esc(v.name) + '</b>'
      + '<p class="r">' + esc(v.sido) + ' ' + esc(v.sigungu || '') + (m.length ? ' · ' + m.join(' · ') : '') + '</p>'
      + (v.address || v.map_address ? '<p class="r">' + esc(v.address || v.map_address) + '</p>' : '')
      + '<p class="l"><a class="mapbtn nv" href="' + base + '&go=naver">네이버 길안내</a><a class="mapbtn kk" href="' + base + '&go=kakao">카카오 길안내</a>'
      + phoneLinks(v.phone) + '</p>'
      + '<p class="l"><a class="more" href="' + root + 'venues.html?q=' + encodeURIComponent(v.name) + '">구장 정보 자세히 보기 ›</a></p></div>';
  }
  function list(){ return rows.filter(function(v){ var k = st.k.trim(); return (!st.s || sido(v) === st.s) && (!k || hit(v, k)); }); }
  function saveUrl(){ var p = new URLSearchParams(); if (st.s) p.set('s', st.s); if (st.k.trim()) p.set('q', st.k.trim()); history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '')); }
  function chips(){
    var cnt = {}; rows.forEach(function(v){ var s = sido(v); cnt[s] = (cnt[s] || 0) + 1; });
    var ss = Object.keys(cnt).sort();
    elC.innerHTML = '<button type="button" data-s=""' + (!st.s ? ' class="on"' : '') + '>전국 ' + rows.length + '</button>' + ss.map(function(s){ return '<button type="button" data-s="' + esc(s) + '"' + (st.s === s ? ' class="on"' : '') + '>' + esc(s) + ' ' + cnt[s] + '</button>'; }).join('');
  }
  function draw(fit){
    layer.clearLayers(); marks = {};
    var l = list();
    l.forEach(function(v){
      var mk = L.circleMarker([v.lat, v.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#1f7a4d', fillOpacity: .9 }).bindPopup(pop(v), { maxWidth: 280 }).bindTooltip(esc(v.name), { direction: 'top', offset: [0, -6] });
      mk.addTo(layer); marks[v.id] = mk;
    });
    elN.textContent = (st.s ? st.s : '전국') + (st.k.trim() ? ' · "' + st.k.trim() + '"' : '') + ' 파크골프장 ' + l.length + '곳';
    if (fit && l.length) { if (l.length === 1) map.setView([l[0].lat, l[0].lng], 14); else map.fitBounds(L.latLngBounds(l.map(function(v){ return [v.lat, v.lng]; })), { padding: [30, 30], maxZoom: 13 }); }
    if (!l.length) elN.textContent += ' (찾는 구장이 없습니다)';
    side();
  }
  // 지도에 보이는 구장 목록 (확대했을 때만, 최대 60곳)
  function side(){
    var b = map.getBounds(), l = list().filter(function(v){ return b.contains([v.lat, v.lng]); });
    if (map.getZoom() < 9 && !st.s && !st.k.trim()) { elL.innerHTML = ''; elLh.hidden = true; return; }
    l.sort(function(a, c){ return a.name.localeCompare(c.name, 'ko'); });
    elLh.hidden = !l.length; elLh.innerHTML = '지도에 보이는 구장 <span>' + l.length + '곳</span>';
    elL.innerHTML = l.slice(0, 60).map(function(v){ return '<li><button type="button" data-id="' + v.id + '">' + esc(v.name) + '<small>' + esc(v.sido) + ' ' + esc(v.sigungu || '') + (v.holes ? ' · ' + v.holes + '홀' : '') + '</small></button></li>'; }).join('') + (l.length > 60 ? '<li class="muted small">지도를 더 확대하면 나머지 구장도 보입니다.</li>' : '');
  }
  function openId(id){ var mk = marks[id], v = rows.filter(function(x){ return String(x.id) === String(id); })[0]; if (!v) return; if (!mk) { st.s = ''; st.k = ''; elQ.value = ''; chips(); draw(false); mk = marks[id]; } map.setView([v.lat, v.lng], Math.max(map.getZoom(), 14)); if (mk) mk.openPopup(); }
  map.on('moveend', side);
  elC.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if (!b) return; st.s = b.getAttribute('data-s'); chips(); draw(true); saveUrl(); });
  var tm = 0; elQ.addEventListener('input', function(){ clearTimeout(tm); tm = setTimeout(function(){ st.k = elQ.value; draw(true); saveUrl(); }, 250); });
  elL.addEventListener('click', function(e){ var b = e.target.closest('[data-id]'); if (b) { openId(b.getAttribute('data-id')); document.getElementById('vmap').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  document.getElementById('vmMe').addEventListener('click', function(){
    var bt = this; if (!navigator.geolocation) { alert('이 기기에서는 위치를 확인할 수 없습니다.'); return; }
    bt.disabled = true; bt.textContent = '위치 찾는 중…';
    navigator.geolocation.getCurrentPosition(function(p){
      bt.disabled = false; bt.textContent = '내 위치';
      var ll = [p.coords.latitude, p.coords.longitude];
      if (me) map.removeLayer(me);
      me = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="vm-me"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), title: '내 위치' }).addTo(map);
      map.setView(ll, 11);
    }, function(){ bt.disabled = false; bt.textContent = '내 위치'; alert('위치를 확인하지 못했습니다. 브라우저의 위치 권한을 허용해 주세요.'); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  });
  sb.from('venues').select('id,name,aliases,sido,sigungu,address,map_address,lat,lng,phone,holes,note').not('lat', 'is', null).limit(5000).then(function(r){
    if (r.error) { elN.textContent = '구장을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.'; return; }
    rows = (r.data || []).filter(function(v){ return v.lat && v.lng; });
    chips(); draw(!!(st.s || st.k.trim()));
    if (st.id) openId(st.id);
  });
})();
