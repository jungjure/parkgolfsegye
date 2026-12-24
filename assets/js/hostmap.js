// 구장 정보 > 개최 지도 (hostmap.html)
// 2026-12-25 사용자 "개최통계에 근거한 개최 지도 구장정보 하위메뉴에 만들어줘":
// 개최 통계(venuestats.js, window.VSTAT)와 같은 자료·같은 셈으로, 대회를 연 파크골프장을 지도에 원으로 표시. 원 크기·색 = 대회 수.
// 지도 그림은 OpenStreetMap (저작권 표시 필수, 지우지 말 것). 주소 ?f=final(결선만) &y=연도 &r=지역
(function(){
  if (!window.L || !window.VSTAT) return;
  var root = document.body.getAttribute('data-root') || '';
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  var ORDER = ['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주','해외'];
  var q0 = new URLSearchParams(location.search);
  var st = { f: q0.get('f') === 'final' ? 'final' : '', y: q0.get('y') || '', r: q0.get('r') || '' };
  var map = L.map('hmap', { preferCanvas: true, minZoom: 6, maxZoom: 18 }).setView([36.2, 127.9], 7);
  map.setMaxBounds([[31.5, 123], [39.5, 133]]);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  var layer = L.layerGroup().addTo(map), marks = {};
  var elT = document.getElementById('hmTools'), elN = document.getElementById('hmCnt'), elTop = document.getElementById('hmTop'), elX = document.getElementById('hmOut');
  // 대회 수에 따른 색·크기 (범례와 같게)
  function color(n){ return n >= 4 ? '#c0392b' : n === 3 ? '#e67e22' : n === 2 ? '#1f7a4d' : '#6fbf8f'; }
  function radius(n){ return 6 + Math.min(n, 8) * 2.5; }
  var V;
  function years(){ var m = {}; V.ALL.forEach(function(a){ m[a.d.slice(0, 4)] = 1; }); return Object.keys(m).sort().reverse(); }
  function pop(x, FL){
    var v = x.v, ks = x.tOrder.slice().sort(function(a, b){ return x.t[a].parts[0].d < x.t[b].parts[0].d ? -1 : 1; });
    var li = ks.slice(0, 8).map(function(k){ var tt = x.t[k]; var ds = tt.parts.map(function(a){ return a.d; }).sort(); return '<li>' + esc(V.tKeyTitle(tt)) + ' <span>' + V.md(ds[0]) + (ds.length > 1 ? '~' + V.md(ds[ds.length - 1]) : '') + '</span></li>'; }).join('');
    var base = root + 'place.html?n=' + encodeURIComponent(v.name) + '&lat=' + v.lat + '&lng=' + v.lng;
    return '<div class="hm-pop"><b>' + esc(v.name) + '</b><p class="r">' + esc(x.r + (x.sg ? ' ' + x.sg : '')) + (x.holes ? ' · ' + x.holes + '홀' : '') + '</p>'
      + '<p class="n">' + FL + ' <strong>' + x.nT + '</strong>개 · 경기일 <strong>' + x.nD + '</strong>일 · 최근 ' + V.md(x.last) + '</p>'
      + '<ul>' + li + (ks.length > 8 ? '<li class="more">… 외 ' + (ks.length - 8) + '개</li>' : '') + '</ul>'
      + '<p class="l"><a class="mapbtn nv" href="' + base + '&go=naver">네이버 길안내</a><a class="mapbtn kk" href="' + base + '&go=kakao">카카오 길안내</a></p>'
      + '<p class="l"><a href="' + root + 'venuestats.html?' + (st.f ? 'f=final&' : '') + 'y=' + st.y + '&q=' + encodeURIComponent(v.name) + '">개최 통계에서 보기 ›</a> <a href="' + root + 'venues.html?q=' + encodeURIComponent(v.name) + '">구장 정보 ›</a></p></div>';
  }
  function keep(){ var p = new URLSearchParams(); if (st.f) p.set('f', st.f); if (st.y) p.set('y', st.y); if (st.r) p.set('r', st.r); var s = p.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); }
  function draw(fit){
    var ys = years(); if (!ys.length) { elN.textContent = '아직 모인 대회 기록이 없습니다.'; return; }
    if (ys.indexOf(st.y) < 0) st.y = ys[0];
    var FL = st.f ? '결선' : '대회';
    var yl = V.ALL.filter(function(a){ return a.d.slice(0, 4) === st.y && a.d <= V.TODAY && (!st.f || V.FIN.test(a.t)); });
    var g = V.group(yl);
    var reg = {}; g.forEach(function(x){ reg[x.r] = (reg[x.r] || 0) + x.nT; });
    if (st.r && !reg[st.r]) st.r = '';
    var regKeys = ORDER.filter(function(r){ return reg[r]; }).concat(Object.keys(reg).filter(function(r){ return ORDER.indexOf(r) < 0; }));
    elT.innerHTML = '<div class="sch-tabs"><button type="button" data-f=""' + (!st.f ? ' class="on"' : '') + '>전체 대회</button><button type="button" data-f="final"' + (st.f ? ' class="on"' : '') + '>결선만</button></div>'
      + '<div class="chips">' + ys.map(function(y){ return '<button type="button" data-y="' + y + '"' + (y === st.y ? ' class="on"' : '') + '>' + y + '년</button>'; }).join('') + '</div>'
      + '<div class="chips reg-chips"><button type="button" data-r=""' + (!st.r ? ' class="on"' : '') + '>전국</button>' + regKeys.map(function(r){ return '<button type="button" data-r="' + esc(r) + '"' + (st.r === r ? ' class="on"' : '') + '>' + esc(r) + ' ' + reg[r] + '</button>'; }).join('') + '</div>';
    var list = g.filter(function(x){ return !st.r || x.r === st.r; });
    var onMap = list.filter(function(x){ return x.v && x.v.lat && x.v.lng; });
    var off = list.filter(function(x){ return !(x.v && x.v.lat && x.v.lng); });
    layer.clearLayers(); marks = {};
    // 큰 원을 먼저 그려 작은 원이 위에 보이게
    onMap.slice().sort(function(a, b){ return b.nT - a.nT; }).forEach(function(x){
      var mk = L.circleMarker([x.v.lat, x.v.lng], { radius: radius(x.nT), color: '#fff', weight: 2, fillColor: color(x.nT), fillOpacity: .85 })
        .bindPopup(pop(x, FL), { maxWidth: 300 }).bindTooltip(esc(x.v.name) + ' · ' + FL + ' ' + x.nT + '개', { direction: 'top', offset: [0, -6] });
      mk.addTo(layer); marks[x.key] = mk;
    });
    var nT = {}; yl.forEach(function(a){ if (!st.r || (a.r || '지역 미정') === st.r) nT[V.tKey(a.t)] = 1; });
    elN.innerHTML = esc(st.y) + '년 ' + (st.r || '전국') + ' · ' + FL + ' <b>' + Object.keys(nT).length + '</b>개를 연 파크골프장 <b>' + list.length + '</b>곳 (지도에 ' + onMap.length + '곳)';
    if (fit && onMap.length) map.fitBounds(L.latLngBounds(onMap.map(function(x){ return [x.v.lat, x.v.lng]; })), { padding: [30, 30], maxZoom: 12 });
    // 많이 연 곳 (지도에서 열기)
    var top = onMap.slice().sort(function(a, b){ return b.nT - a.nT || b.nD - a.nD || a.v.name.localeCompare(b.v.name, 'ko'); }).slice(0, 12);
    elTop.innerHTML = top.length ? '<h2 class="vs-h2">' + FL + ' 많이 연 곳</h2><ol class="hm-top">' + top.map(function(x){ return '<li><button type="button" data-k="' + esc(x.key) + '"><i style="background:' + color(x.nT) + '"></i><span>' + esc(x.v.name) + '<small>' + esc(x.r + (x.sg ? ' ' + x.sg : '')) + '</small></span><b>' + x.nT + '개 · ' + x.nD + '일</b></button></li>'; }).join('') + '</ol>' : '';
    elX.innerHTML = off.length ? '지도에 없는 곳(구장 정보에 좌표가 없거나 해외): ' + off.map(function(x){ return esc(x.name) + ' ' + x.nT + '개'; }).join(', ') : '';
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest('#hmTools button, #hmTop button'); if (!b) return;
    if (b.hasAttribute('data-f')) { st.f = b.getAttribute('data-f'); st.r = ''; keep(); draw(true); }
    else if (b.hasAttribute('data-y')) { st.y = b.getAttribute('data-y'); st.r = ''; keep(); draw(true); }
    else if (b.hasAttribute('data-r')) { st.r = b.getAttribute('data-r'); keep(); draw(true); }
    else if (b.hasAttribute('data-k')) { var mk = marks[b.getAttribute('data-k')]; if (mk) { map.setView(mk.getLatLng(), Math.max(map.getZoom(), 11)); mk.openPopup(); document.getElementById('hmap').scrollIntoView({ behavior: 'smooth', block: 'center' }); } }
  });
  elN.textContent = '개최 기록을 불러오는 중입니다…';
  window.VSTAT.ready(function(v){ V = v; draw(!!st.r); });
})();
