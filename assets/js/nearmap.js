// 구장 정보 > 지도로 보기 > 대전 기준 (nearmap.html?r=daejeon)
// 2026-12-23 사용자 "대전광역시를 기준으로 지도 페이지도 만들어줘"
// - 인근지역검색 목록과 같은 자료(Supabase near_regions + near_venues)를 Leaflet 지도에 표시. 지도 그림은 OpenStreetMap (저작권 표시 필수, 지우지 말 것)
// - 가운데 = 기준 위치(대전시청), 30·50·70km 거리 원, 구장 점 안에 거리(km) 숫자
// - 점을 누르면 이름·거리·주소·요금·운영 시간·휴장일 + 네이버/카카오 자동차 길찾기(place.html, 좌표 포함) + 예약
// - 새 기준 도시를 만들면 near_regions에 key를 넣고 아래 CENTER에 기준 위치를 한 줄 추가 (주소 ?r=key)
// 2026-12-23 사용자 "내 현위치를 찾아 근처의 파크골프장 거리표시해줘": [내 위치에서 가까운 구장] 단추
// - 브라우저 위치 → 전국 구장(Supabase venues, 전국 구장 지도와 같은 자료)까지 직선거리 계산 → 50km 안 구장(적어도 가까운 10곳, 많아야 40곳)을 거리순으로 지도·목록에 표시
// - 내 위치 둘레 10·30·50km 원, 점 안에 거리(km). 인근지역검색 목록에 같은 이름 구장이 있으면 그 예약 정보를 씀. 주소 ?me=1 이면 열자마자 위치를 물어봄
(function(){
  if (!window.sb || !window.L) return;
  var CENTER = { daejeon: { name: '대전시청', city: '대전', lat: 36.350412, lng: 127.384548 } };
  var root = document.body.getAttribute('data-root') || '';
  var q = new URLSearchParams(location.search);
  var REGION = CENTER[q.get('r')] ? q.get('r') : 'daejeon', C = CENTER[REGION];
  // 2026-12-23 사용자 "내위치에서 가까운 파크골프장을 구장정보 루트에 게시해줘": mynear.html(body data-me="1")은 내 위치 전용. 열면 바로 위치를 찾고 대전 목록은 그리지 않음
  var ONLYME = document.body.getAttribute('data-me') === '1';
  var $ = function(id){ return document.getElementById(id); };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function plain(s){ return esc(String(s || '').replace(/\*\*/g, '')).replace(/\n/g, '<br>'); }
  var GC = ['#1f7a4d', '#1d5fbf', '#c25e00', '#7b3fa0', '#5f6368'];
  var MODES = {
    region: { rings: [30, 50, 70], gn: ['30km 이내', '30–50km', '50–70km', '70km 넘음'] },
    // 2026-12-23 사용자 "내위치에서 원을 10,20,40,50으로 만들어서 얼마나 가까운지 표시해주고"
    me: { rings: [10, 20, 40, 50], gn: ['10km 이내', '10–20km', '20–40km', '40–50km', '50km 넘음'] }
  };
  var mode = 'region', ME = null;
  function group(km){ var r = MODES[mode].rings; km = +km; for (var i = 0; i < r.length; i++) if (km <= r[i]) return i; return r.length; }
  function kmTxt(km){ km = +km; return km < 10 ? (Math.round(km * 10) / 10).toString() : String(Math.round(km)); }
  function closedToday(v){ var d = new Date().getDay(); return String(v.closed_days || '').split(',').filter(Boolean).map(Number).indexOf(d) >= 0; }
  function dist(a, b, c, d){ var R = 6371, t = Math.PI / 180, x = (c - a) * t, y = (d - b) * t, h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * t) * Math.cos(c * t) * Math.sin(y / 2) * Math.sin(y / 2); return 2 * R * Math.asin(Math.sqrt(h)); }
  function norm(s){ return String(s || '').replace(/\s+/g, '').replace(/파크골프장$/, ''); }
  var V = [], ALL = null, MEV = [], filt = 'all', marks = {};
  var map = L.map('nmap', { minZoom: 7, maxZoom: 18 }).setView([C.lat, C.lng], 9);
  map.setMaxBounds([[33, 124], [39, 132]]);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  var deco = L.layerGroup().addTo(map), layer = L.layerGroup().addTo(map);
  // 기준 위치 표시 + 거리 원
  function decorate(){
    deco.clearLayers();
    var c = mode === 'me' ? { lat: ME[0], lng: ME[1] } : C;
    MODES[mode].rings.forEach(function(r, i){
      L.circle([c.lat, c.lng], { radius: r * 1000, color: GC[i], weight: 1.5, dashArray: '6 6', fill: false, interactive: false }).addTo(deco);
      L.marker([c.lat - r / 111.0, c.lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: '', html: '<span class="nm-ring" style="color:' + GC[i] + '">' + r + 'km</span>', iconSize: [50, 18], iconAnchor: [25, 9] }) }).addTo(deco);
    });
    if (mode === 'me') L.marker(ME, { zIndexOffset: 1000, icon: L.divIcon({ className: '', html: '<div class="nm-c nm-cme"><span></span><b>내 위치</b></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), title: '내 위치' })
      .bindPopup('<div class="vm-pop"><b>내 위치</b><p class="r">브라우저가 알려 준 현재 위치입니다. 구장까지의 거리는 직선거리입니다.</p></div>').addTo(deco);
    else L.marker([C.lat, C.lng], { zIndexOffset: 1000, icon: L.divIcon({ className: '', html: '<div class="nm-c"><span>★</span><b>' + esc(C.name) + '</b></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), title: C.name + ' (기준)' })
      .bindPopup('<div class="vm-pop"><b>' + esc(C.name) + '</b><p class="r">거리를 재는 기준 위치입니다. 구장까지의 거리는 직선거리입니다.</p></div>').addTo(deco);
  }
  function placeUrl(v, go){
    var u = root + 'place.html?n=' + encodeURIComponent(v.place_n || v.name);
    if (v.lat && v.lng) u += '&lat=' + v.lat + '&lng=' + v.lng;
    // 2026-12-23 내 위치 주변: 이미 찾은 내 위치를 출발지로 넘김(slat·slng) -> 컴퓨터에서 네이버·카카오 지도가 내 위치→구장 자동차 경로를 바로 그림
    if (mode === 'me' && ME) u += '&slat=' + (+ME[0]).toFixed(5) + '&slng=' + (+ME[1]).toFixed(5);
    return u + '&go=' + go;
  }
  // 2026-12-23 사용자 "예약하는 것도 표시해주고": 예약 단추(온라인 예약 주소) + 예약 안내(전화 등). 예약 안내가 없으면 상세 항목·구장 전화번호를 '전화 문의'로
  var TEL = /(0\d{1,3}-\d{3,4}-\d{4})/;
  function telLink(s){ return esc(s).replace(/(0\d{1,3}-\d{3,4}-\d{4})/g, '<a class="pgtel" href="tel:$1">$1</a>'); }
  function resHtml(v){
    var items = (v.res_items || []).filter(Boolean).slice();
    if (!items.some(function(s){ return TEL.test(s); })) {
      var ph = ''; (v.details || []).some(function(d){ var m = String(d.value || '').match(TEL); if (m) ph = m[1]; return !!m; });
      if (!ph && v.phone) ph = String(v.phone);
      if (ph) items.push((v.res_url ? '문의 ' : '전화 예약·문의 ') + ph);
    }
    var h = (v.res_url ? '<a class="mapbtn nm-res" href="' + esc(v.res_url) + '" target="_blank" rel="noopener">' + esc(v.res_text || '온라인 예약') + '</a>' : '')
      + items.map(function(s){ return '<span class="nm-ri">' + telLink(s) + '</span>'; }).join('');
    return '<div class="nm-resrow"><span class="nm-lb">예약</span>' + (h || '<span class="nm-ri">예약 정보 없음 · 방문 전 시설에 확인</span>') + '</div>';
  }
  function col(v){ return v.unavailable ? '#9aa0a6' : GC[group(v.km)]; }
  function where(){ return mode === 'me' ? '내 위치에서' : esc(C.city) + '에서'; }
  function pop(v){
    var D = (v.details || []).filter(function(d){ return /요금|운영|휴장|현황|타지역/.test(d.label || ''); });
    var meta = []; if (v.holes) meta.push(v.holes + '홀'); if (v.note) meta.push(esc(v.note));
    // 2026-12-23 사용자 "번호를 찍으면 구장명과 지도를 누를 수 있게 만들어줘": 점(번호)을 누르면 맨 위에 구장 이름과 큰 네이버·카카오 지도 단추
    return '<div class="vm-pop nm-pop"><b class="nm-pn">' + esc(v.name) + '</b>'
      + '<p class="nm-big"><a class="mapbtn nv" href="' + placeUrl(v, 'naver') + '">네이버 지도</a><a class="mapbtn kk" href="' + placeUrl(v, 'kakao') + '">카카오 지도</a></p>'
      + '<p class="r"><span class="nm-km" style="background:' + col(v) + '">' + kmTxt(v.km) + 'km</span>' + where() + ' 직선거리'
      + (v.unavailable ? ' · <em class="nm-no">이용 불가</em>' : (closedToday(v) ? ' · <em class="nm-no">오늘 휴장</em>' : '')) + '</p>'
      + (v.badges && v.badges.length ? '<p class="r">' + v.badges.map(esc).join(' · ') + '</p>' : (meta.length ? '<p class="r">' + meta.join(' · ') + '</p>' : ''))
      + (v.address ? '<p class="r">' + esc(v.address) + '</p>' : '')
      + (D.length ? '<dl>' + D.map(function(d){ return '<dt>' + esc(d.label) + '</dt><dd>' + plain(d.value) + '</dd>'; }).join('') + '</dl>' : '')
      + resHtml(v)
      + '<p class="l"><a class="more" href="' + root + (v._all ? 'venues.html?q=' + encodeURIComponent(v.name) : 'city.html?r=' + REGION) + '">' + (v._all ? '구장 정보 자세히 보기 ›' : '목록에서 자세히 보기 ›') + '</a></p></div>';
  }
  function list(){ return mode === 'me' ? MEV : V.filter(function(v){ return v.lat && v.lng && (filt === 'all' || v[filt]); }); }
  var FL = [['all', '전체'], ['certified', '협회 공인'], ['free', '무료'], ['visitor', '타지역 가능'], ['online', '온라인 예약']];
  function chips(){
    if (mode === 'me') { $('nmChips').innerHTML = ''; return; }
    $('nmChips').innerHTML = FL.map(function(f){ var c = f[0] === 'all' ? V.length : V.filter(function(v){ return v[f[0]]; }).length;
      return '<button type="button" data-f="' + f[0] + '"' + (filt === f[0] ? ' class="on"' : '') + '>' + f[1] + ' ' + c + '</button>'; }).join('');
  }
  // 거리 구간별 색과 구장 수 (얼마나 가까운지 한눈에)
  function legend(l){
    var el = $('nmLeg'); if (!el) { el = document.createElement('div'); el.id = 'nmLeg'; el.className = 'nm-leg'; $('nmap').parentNode.insertBefore(el, $('nmap')); }
    var n = {}; l.forEach(function(v){ var g = group(v.km); n[g] = (n[g] || 0) + 1; });
    el.innerHTML = MODES[mode].gn.map(function(t, i){ return n[i] ? '<span><i style="background:' + GC[i] + '"></i>' + t + ' <b>' + n[i] + '곳</b></span>' : ''; }).join('');
  }
  function draw(fit){
    layer.clearLayers(); marks = {};
    var l = list();
    l.forEach(function(v){
      var mk = L.marker([v.lat, v.lng], { title: v.name, icon: L.divIcon({ className: '', html: '<div class="nm-pin" style="background:' + col(v) + '">' + kmTxt(v.km) + '</div>', iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -12] }) })
        .bindPopup(pop(v), { maxWidth: 290 }).bindTooltip(esc(v.name), { direction: 'top', offset: [0, -14] });
      mk.addTo(layer); marks[v.id] = mk;
    });
    if (mode === 'me') $('nmCnt').textContent = '내 위치에서 가까운 파크골프장 ' + l.length + '곳 (직선거리, 가까운 순) · 숫자 점을 누르면 구장 이름과 지도 단추가 나옵니다';
    else $('nmCnt').textContent = C.city + ' 기준 70km 안 파크골프장 ' + l.length + '곳' + (filt !== 'all' ? ' (' + FL.filter(function(f){ return f[0] === filt; })[0][1] + ')' : '');
    legend(l);
    var c = mode === 'me' ? ME : [C.lat, C.lng];
    map.invalidateSize();
    if (fit && mode === 'me' && l.length && l[l.length - 1].km <= 50) map.fitBounds(L.latLng(ME).toBounds(100000), { padding: [10, 10] });   // 50km 원이 꽉 차게
    else if (fit && l.length) map.fitBounds(L.latLngBounds(l.map(function(v){ return [v.lat, v.lng]; }).concat([c])), { padding: [30, 30], maxZoom: 13 });
    var g = -1, h = '', GN = MODES[mode].gn;
    l.forEach(function(v){
      var gg = group(v.km); if (gg !== g) { g = gg; h += '<li class="nm-g" style="color:' + GC[gg] + '">' + GN[gg] + '</li>'; }
      h += '<li class="nm-it"><button type="button" data-id="' + v.id + '"><span class="nm-km" style="background:' + col(v) + '">' + kmTxt(v.km) + 'km</span>' + esc(v.name)
        + (v.unavailable ? ' <em class="nm-no">이용 불가</em>' : '') + '<small>' + esc(v.address || '') + (v._all && v.holes ? ' · ' + v.holes + '홀' : '') + '</small></button>'
        // 2026-12-23 사용자 "카카오 네이버 지도로 길찾기 표시해줘": 목록 카드마다 네이버·카카오 자동차 길찾기 단추 (place.html, 좌표 포함)
        + '<p class="nm-go"><a class="mapbtn nv" href="' + placeUrl(v, 'naver') + '">네이버 길찾기</a><a class="mapbtn kk" href="' + placeUrl(v, 'kakao') + '">카카오 길찾기</a></p>' + resHtml(v) + '</li>';
    });
    $('nmList').innerHTML = h || '<li class="muted small">조건에 맞는 구장이 없습니다.</li>';
  }
  function openId(id){ var mk = marks[id]; if (!mk) return; map.setView(mk.getLatLng(), Math.max(map.getZoom(), 12), { animate: false }); mk.openPopup(); }
  $('nmChips').addEventListener('click', function(e){ var b = e.target.closest('[data-f]'); if (!b) return; filt = b.getAttribute('data-f'); chips(); draw(true); });
  $('nmList').addEventListener('click', function(e){ var b = e.target.closest('[data-id]'); if (b) { openId(b.getAttribute('data-id')); $('nmap').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  // ── 내 위치에서 가까운 구장 ──
  var regionTitle = '', regionSub = '';
  function setHead(){
    $('nmTitle').textContent = mode === 'me' ? '내 위치에서 가까운 파크골프장' : regionTitle;
    $('nmSub').textContent = mode === 'me' ? '기준: 내 현재 위치 · 직선거리 50km 안 (10·20·40·50km 원) · 50km 안에 10곳이 안 되면 가까운 10곳' : regionSub;
    if ($('nmAll')) $('nmAll').textContent = mode === 'me' ? C.city + ' 기준으로 보기' : '전체 보기';
    document.title = $('nmTitle').textContent + (mode === 'me' ? '' : '') + ' - 파크골프세계';
  }
  function loadAll(){
    if (ALL) return Promise.resolve(ALL);
    return sb.from('venues').select('id,name,aliases,sido,sigungu,address,map_address,lat,lng,phone,holes,note').not('lat', 'is', null).limit(5000)
      .then(function(r){ if (r.error) throw r.error; ALL = (r.data || []).filter(function(v){ return v.lat && v.lng; }); return ALL; });
  }
  function showMe(ll){
    ME = ll;
    try { localStorage.setItem('pgn_pos', JSON.stringify({ lat: +(+ll[0]).toFixed(6), lng: +(+ll[1]).toFixed(6), t: Date.now() })); } catch (e) {}   // place.html 이 출발지로 같이 씀(10분)
    return loadAll().then(function(all){
      var byName = {}; V.forEach(function(n){ byName[norm(n.name)] = n; });
      var l = all.map(function(v){
        var n = byName[norm(v.name)] || null;
        var o = { id: 'a' + v.id, _all: true, name: v.name, address: v.address || v.map_address || ((v.sido || '') + ' ' + (v.sigungu || '')).trim(), lat: +v.lat, lng: +v.lng, phone: v.phone, holes: v.holes, note: v.note, km: dist(ll[0], ll[1], +v.lat, +v.lng) };
        if (n) { o.res_url = n.res_url; o.res_text = n.res_text; o.res_items = n.res_items; o.details = n.details; o.badges = n.badges; o.unavailable = n.unavailable; o.closed_days = n.closed_days; o.place_n = n.place_n; }
        return o;
      }).sort(function(a, b){ return a.km - b.km; });
      var near = l.filter(function(v){ return v.km <= 50; });
      MEV = (near.length >= 10 ? near : l.slice(0, 10)).slice(0, 40);
      mode = 'me'; setHead(); chips(); decorate(); draw(true);
    });
  }
  if ($('nmMe')) $('nmMe').addEventListener('click', function(){
    var bt = this, txt = bt.textContent; if (!navigator.geolocation) { alert('이 기기에서는 위치를 확인할 수 없습니다.'); return; }
    bt.disabled = true; bt.textContent = '위치 찾는 중…';
    navigator.geolocation.getCurrentPosition(function(p){
      showMe([p.coords.latitude, p.coords.longitude]).then(function(){ bt.disabled = false; bt.textContent = '내 위치 다시 찾기'; $('nmap').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
        function(){ bt.disabled = false; bt.textContent = txt; alert('구장 정보를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); });
    }, function(){ bt.disabled = false; bt.textContent = txt; $('nmCnt').textContent = '위치를 확인하지 못했습니다. 휴대폰의 위치(GPS)를 켜고 이 사이트의 위치 권한을 허용한 뒤 [' + txt + '] 단추를 다시 눌러 주세요.'; alert('위치를 확인하지 못했습니다. 휴대폰의 위치(GPS)를 켜고, 브라우저에서 이 사이트의 위치 권한을 허용해 주세요.'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
  if ($('nmAll')) $('nmAll').addEventListener('click', function(){ if (mode === 'me') { mode = 'region'; setHead(); chips(); decorate(); } draw(true); });
  if (ONLYME) { map.setView([36.2, 127.9], 7); $('nmCnt').textContent = '내 위치를 확인하는 중입니다… 위치 사용을 물으면 [허용]을 눌러 주세요.'; } else decorate();
  Promise.all([
    sb.from('near_regions').select('*').eq('key', REGION).maybeSingle(),
    sb.from('near_venues').select('*').eq('region', REGION).order('km', { ascending: true, nullsFirst: false }).order('sort_no')
  ]).then(function(r){
    if (r[1].error) { $('nmCnt').textContent = '구장을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.'; return; }
    var R = r[0].data || {}; V = r[1].data || [];
    regionTitle = R.title ? R.title.replace(/1시간\s*거리의 파크골프장/, '1시간 거리 파크골프장') + ' 지도' : $('nmTitle').textContent;
    regionSub = R.sub ? R.sub.replace(/\{n\}/g, V.length) : $('nmSub').textContent;
    if (mode === 'region' && !ONLYME) { setHead(); chips(); draw(true); }
    if ((q.get('me') === '1' || ONLYME) && $('nmMe')) $('nmMe').click();
  });
})();
