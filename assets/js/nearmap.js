// 구장 정보 > 지도로 보기 > 대전 기준 (nearmap.html?r=daejeon)
// 2026-12-23 사용자 "대전광역시를 기준으로 지도 페이지도 만들어줘"
// - 인근지역검색 목록과 같은 자료(Supabase near_regions + near_venues)를 Leaflet 지도에 표시. 지도 그림은 OpenStreetMap (저작권 표시 필수, 지우지 말 것)
// - 가운데 = 기준 위치(대전시청), 30·50·70km 거리 원, 구장 점 안에 거리(km) 숫자
// - 점을 누르면 이름·거리·주소·요금·운영 시간·휴장일 + 네이버/카카오 자동차 길안내(place.html, 좌표 포함) + 예약 단추
// - 새 기준 도시를 만들면 near_regions에 key를 넣고 아래 CENTER에 기준 위치를 한 줄 추가 (주소 ?r=key)
(function(){
  if (!window.sb || !window.L) return;
  var CENTER = { daejeon: { name: '대전시청', city: '대전', lat: 36.350412, lng: 127.384548 } };
  var root = document.body.getAttribute('data-root') || '';
  var q = new URLSearchParams(location.search);
  var REGION = CENTER[q.get('r')] ? q.get('r') : 'daejeon', C = CENTER[REGION];
  var DAYS = '일월화수목금토';
  var $ = function(id){ return document.getElementById(id); };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function plain(s){ return esc(String(s || '').replace(/\*\*/g, '')).replace(/\n/g, '<br>'); }
  function group(km){ km = +km; return km <= 30 ? 0 : km <= 50 ? 1 : 2; }
  var GN = ['30km 이내', '30–50km', '50–70km'], GC = ['#1f7a4d', '#1d5fbf', '#c25e00'];
  function closedToday(v){ var d = new Date().getDay(); return String(v.closed_days || '').split(',').filter(Boolean).map(Number).indexOf(d) >= 0; }
  var V = [], filt = 'all', marks = {}, me = null;
  var map = L.map('nmap', { minZoom: 7, maxZoom: 18 }).setView([C.lat, C.lng], 9);
  map.setMaxBounds([[33, 124], [39, 132]]);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  // 거리 원 30·50·70km + 원 위 글자
  [30, 50, 70].forEach(function(r, i){
    L.circle([C.lat, C.lng], { radius: r * 1000, color: GC[i], weight: 1.5, dashArray: '6 6', fill: false, interactive: false }).addTo(map);
    L.marker([C.lat - r / 111.0, C.lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: '', html: '<span class="nm-ring" style="color:' + GC[i] + '">' + r + 'km</span>', iconSize: [50, 18], iconAnchor: [25, 9] }) }).addTo(map);
  });
  L.marker([C.lat, C.lng], { zIndexOffset: 1000, icon: L.divIcon({ className: '', html: '<div class="nm-c"><span>★</span><b>' + esc(C.name) + '</b></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), title: C.name + ' (기준)' })
    .bindPopup('<div class="vm-pop"><b>' + esc(C.name) + '</b><p class="r">거리를 재는 기준 위치입니다. 구장까지의 거리는 직선거리입니다.</p></div>').addTo(map);
  var layer = L.layerGroup().addTo(map);
  function placeUrl(v, go){
    var u = root + 'place.html?n=' + encodeURIComponent(v.place_n || v.name);
    if (v.lat && v.lng) u += '&lat=' + v.lat + '&lng=' + v.lng;
    return u + '&go=' + go;
  }
  // 2026-12-23 사용자 "예약하는 것도 표시해주고": 예약 단추(온라인 예약 주소) + 예약 안내(전화 등). 예약 안내가 없으면 상세 항목의 전화번호를 '전화 문의'로
  var TEL = /(0\d{1,3}-\d{3,4}-\d{4})/;
  function telLink(s){ return esc(s).replace(/(0\d{1,3}-\d{3,4}-\d{4})/g, '<a class="pgtel" href="tel:$1">$1</a>'); }
  function resHtml(v){
    var items = (v.res_items || []).filter(Boolean).slice();
    if (!items.some(function(s){ return TEL.test(s); })) {
      var ph = ''; (v.details || []).some(function(d){ var m = String(d.value || '').match(TEL); if (m) ph = m[1]; return !!m; });
      if (ph) items.push((v.res_url ? '문의 ' : '전화 예약·문의 ') + ph);
    }
    var h = (v.res_url ? '<a class="mapbtn nm-res" href="' + esc(v.res_url) + '" target="_blank" rel="noopener">' + esc(v.res_text || '온라인 예약') + '</a>' : '')
      + items.map(function(s){ return '<span class="nm-ri">' + telLink(s) + '</span>'; }).join('');
    return '<div class="nm-resrow"><span class="nm-lb">예약</span>' + (h || '<span class="nm-ri">예약 정보 없음 · 방문 전 시설에 확인</span>') + '</div>';
  }
  function pop(v){    var D = (v.details || []).filter(function(d){ return /요금|운영|휴장|현황|타지역/.test(d.label || ''); });
    return '<div class="vm-pop nm-pop"><b>' + esc(v.name) + '</b>'
      + '<p class="r"><span class="nm-km" style="background:' + GC[group(v.km)] + '">' + (+v.km) + 'km</span>' + esc(C.city) + '에서 직선거리'
      + (v.unavailable ? ' · <em class="nm-no">이용 불가</em>' : (closedToday(v) ? ' · <em class="nm-no">오늘 휴장</em>' : '')) + '</p>'
      + (v.badges && v.badges.length ? '<p class="r">' + v.badges.map(esc).join(' · ') + '</p>' : '')
      + (v.address ? '<p class="r">' + esc(v.address) + '</p>' : '')
      + (D.length ? '<dl>' + D.map(function(d){ return '<dt>' + esc(d.label) + '</dt><dd>' + plain(d.value) + '</dd>'; }).join('') + '</dl>' : '')
      + '<p class="l"><a class="mapbtn nv" href="' + placeUrl(v, 'naver') + '">네이버 길찾기</a><a class="mapbtn kk" href="' + placeUrl(v, 'kakao') + '">카카오 길찾기</a>'
      + '</p>' + resHtml(v)
      + '<p class="l"><a class="more" href="' + root + 'venues.html?t=near">목록에서 자세히 보기 ›</a></p></div>';
  }
  function list(){ return V.filter(function(v){ return v.lat && v.lng && (filt === 'all' || v[filt]); }); }
  var FL = [['all', '전체'], ['certified', '협회 공인'], ['free', '무료'], ['visitor', '타지역 가능'], ['online', '온라인 예약']];
  function chips(){
    $('nmChips').innerHTML = FL.map(function(f){ var c = f[0] === 'all' ? V.length : V.filter(function(v){ return v[f[0]]; }).length;
      return '<button type="button" data-f="' + f[0] + '"' + (filt === f[0] ? ' class="on"' : '') + '>' + f[1] + ' ' + c + '</button>'; }).join('');
  }
  function draw(fit){
    layer.clearLayers(); marks = {};
    var l = list();
    l.forEach(function(v){
      var col = v.unavailable ? '#9aa0a6' : GC[group(v.km)];
      var mk = L.marker([v.lat, v.lng], { title: v.name, icon: L.divIcon({ className: '', html: '<div class="nm-pin" style="background:' + col + '">' + (+v.km) + '</div>', iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -12] }) })
        .bindPopup(pop(v), { maxWidth: 290 }).bindTooltip(esc(v.name), { direction: 'top', offset: [0, -14] });
      mk.addTo(layer); marks[v.id] = mk;
    });
    $('nmCnt').textContent = C.city + ' 기준 70km 안 파크골프장 ' + l.length + '곳' + (filt !== 'all' ? ' (' + FL.filter(function(f){ return f[0] === filt; })[0][1] + ')' : '');
    if (fit && l.length) map.fitBounds(L.latLngBounds(l.map(function(v){ return [v.lat, v.lng]; }).concat([[C.lat, C.lng]])), { padding: [30, 30], maxZoom: 12 });
    var g = -1, h = '';
    l.forEach(function(v){
      var gg = group(v.km); if (gg !== g) { g = gg; h += '<li class="nm-g" style="color:' + GC[gg] + '">' + GN[gg] + '</li>'; }
      h += '<li class="nm-it"><button type="button" data-id="' + v.id + '"><span class="nm-km" style="background:' + (v.unavailable ? '#9aa0a6' : GC[gg]) + '">' + (+v.km) + 'km</span>' + esc(v.name)
        + (v.unavailable ? ' <em class="nm-no">이용 불가</em>' : '') + '<small>' + esc(v.address || '') + '</small></button>'
        // 2026-12-23 사용자 "카카오 네이버 지도로 길찾기 표시해줘": 목록 카드마다 네이버·카카오 자동차 길찾기 단추 (place.html, 좌표 포함)
        + '<p class="nm-go"><a class="mapbtn nv" href="' + placeUrl(v, 'naver') + '">네이버 길찾기</a><a class="mapbtn kk" href="' + placeUrl(v, 'kakao') + '">카카오 길찾기</a></p>' + resHtml(v) + '</li>';
    });
    $('nmList').innerHTML = h || '<li class="muted small">조건에 맞는 구장이 없습니다.</li>';
  }
  function openId(id){ var mk = marks[id]; if (!mk) return; map.setView(mk.getLatLng(), Math.max(map.getZoom(), 12), { animate: false }); mk.openPopup(); }
  $('nmChips').addEventListener('click', function(e){ var b = e.target.closest('[data-f]'); if (!b) return; filt = b.getAttribute('data-f'); chips(); draw(true); });
  $('nmList').addEventListener('click', function(e){ var b = e.target.closest('[data-id]'); if (b) { openId(b.getAttribute('data-id')); $('nmap').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  $('nmMe').addEventListener('click', function(){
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
  $('nmAll').addEventListener('click', function(){ if (me) { map.removeLayer(me); me = null; } draw(true); });
  Promise.all([
    sb.from('near_regions').select('*').eq('key', REGION).maybeSingle(),
    sb.from('near_venues').select('*').eq('region', REGION).order('km', { ascending: true, nullsFirst: false }).order('sort_no')
  ]).then(function(r){
    if (r[1].error) { $('nmCnt').textContent = '구장을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.'; return; }
    var R = r[0].data || {}; V = r[1].data || [];
    if (R.title) { $('nmTitle').textContent = R.title.replace(/1시간\s*거리의 파크골프장/, '1시간 거리 파크골프장') + ' 지도'; document.title = $('nmTitle').textContent + ' - 파크골프세계'; }
    if (R.sub) $('nmSub').textContent = R.sub.replace(/\{n\}/g, V.length);
    chips(); draw(true);
  });
})();
