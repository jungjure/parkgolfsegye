/* 장소 길안내 공용 코드 (2026-11-16, 사용자 지시 "장소를 누르면 ... 이걸 항상 네이버지도앱으로 바로 나오게 해줘")
   휴대폰에서 장소 링크(place.html?n=이름&lat=위도&lng=경도&id=번호)를 누르면, 누른 그 순간에 네이버 지도 앱을 바로 열어
   자동차 길안내(출발 = 내 위치, 도착 = 장소)를 띄움. 중간 화면(홈페이지)·웹 빠른길찾기를 거치지 않음.
   - 앱 주소: 네이버 nmap://route/car?dlat&dlng&dname&appname (안드로이드는 intent://…;package=com.nhn.android.nmap, 앱이 없으면 플레이스토어)
              카카오 kakaomap://route?ep=위도,경도&by=CAR (장소 화면의 카카오 버튼을 누를 때만)
   - 좌표가 없는 장소는 회원 서버(geo)로 좌표를 찾은 뒤 엶(최대 3초)
   - 카톡 안 브라우저에서는 앱을 바로 열지 않고, 누른 순간 기본 인터넷 앱으로 장소 화면을 열어 거기서 앱을 엶(카톡이 도착지를 빼먹기 때문)
   - 2.5초 안에 앱이 안 열리면 장소 화면(place.html, 앱 버튼·설치 안내)으로 감. 웹 길찾기로 자동으로 가지 않음
   - 컴퓨터는 지도 앱이 없으므로 그대로 장소 화면(현재 위치 -> 웹 자동차 길찾기)으로 감
   - (2026-11-16 사용자 "일정에 있는 장소도 네이버지도앱과 카카오앱에 장소를 자동차이동으로 표시하게") 장소 주소에 go=kakao 가 있으면 카카오맵 앱,
     go=naver(또는 없음)이면 네이버 지도 앱으로 자동차 길안내. 일정 카드의 [네이버] [카카오] 단추가 이 주소를 씀
   - (2026-11-21 사용자 "기사나 뉴스레터 뉴스에서 장소를 네이버지도로 띄우면 현재위치만 나오는데 ... 항상 그 위치를 찾아갈수있도록")
     좌표 찾기: 이 기기에 저장된 좌표(pgn_geo5:, app.js가 기사를 열 때 미리 받아 둠) -> 없으면 회원 서버 geo(최대 4.5초).
     주소의 a=(괄호 속 다른 이름)도 함께 넘겨 찾음. 좌표를 끝내 못 찾으면 다른 이름(a)으로 앱 검색
   쓰는 곳: place.html, 뉴스레터(nlwin.js가 불러옴), 홈페이지(app.js가 불러옴). 길안내 코드는 이 파일과 place.html에만 둠. */
(function () {
  if (window.pgnNavi) return;
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var android = /Android/i.test(ua), phone = ios || android || /Mobile/i.test(ua);
  var inKakao = phone && /KAKAOTALK/i.test(ua);   // 카톡 안 브라우저: 여기서 앱을 열면 카톡이 장소(도착지)를 빼고 넘겨 앱에 현재 위치만 나옴
  var GEO = 'https://rzteighnvqroxuqqwhov.supabase.co/functions/v1/geo';   // 파크골프세계 전용 좌표 서버 (2026-11-25, 옛 회원 서버 대신)
  var APPNAME = 'parkgolfsegye.co.kr';
  /* ---- 같은 구장 다른 이름 (2026-11-29 사용자 "제주시생활체육공원파크골프장=회천파크골프장 기사나 뉴스레터에 나오면 같은걸로 인식해서 위치안내하도록 해줘")
     기사·뉴스레터·일정의 장소 이름(n)이나 괄호 속 다른 이름(a)이 아래 구장의 다른 이름이면 서버에 묻지 않고 그 구장 좌표로 바로 길안내.
     띄어쓰기·괄호·가운뎃점과 앞의 '제주특별자치도/제주도/제주/제주시'는 무시. 구장 표(venues)와 같은 좌표를 씀.
     같은 구장 이름이 또 생기면 이 목록에 한 줄 추가 ---- */
  var SAME = [
    // 회천파크골프장 = 제주시생활체육공원파크골프장 (venues id 389, 제주시 와흘전1길 32, 36홀. 2026-11-29 사용자가 구장 이름을 회천파크골프장으로 바꾸고 좌표를 정함)
    { n: '회천파크골프장', lat: 33.47074433, lng: 126.63637082,
      any: /^회천(동)?(생활체육공원|운동장)?(내)?(파크골프)?(장|구장)$/,          // 회천파크골프장, 회천구장, 제주시 회천파크골프장 …
      jeju: /^(회천)?생활체육공원(내)?(파크골프)?(장|구장)$/,                   // 앞에 '제주/제주시'가 붙은 생활체육공원 파크골프장만
      find: /(?:제주특별자치도\s?)?(?:제주시?\s?)?(?:회천\s?파크골프\s?구?장|생활체육공원\s?파크골프장)/g }   // 뉴스레터 글자 속에서 찾기 (생활체육공원은 아래에서 '제주'가 붙은 것만)
  ];
  function same1(s) {
    s = String(s || '').replace(/[\s()（）·.,]/g, ''); if (!s) return null;
    var m = /^(제주특별자치도|제주도|제주)?(제주시|시)?/.exec(s), pre = m[0], core = s.slice(pre.length);
    if (pre === '시') { pre = ''; core = s; }
    for (var i = 0; i < SAME.length; i++) { var v = SAME[i]; if (v.any.test(core) || (pre && v.jeju.test(core))) return v; }
    return null;
  }
  function same(n, a) { return same1(n) || same1(a); }
  function parse(href) {
    try {
      var u = new URL(href, location.href);
      if (!/(^|\.)parkgolfsegye\.co\.kr$/.test(u.hostname) && u.hostname !== location.hostname) return null;
      if (!/\/place\.html$/.test(u.pathname)) return null;
      var s = u.searchParams;
      var o = { u: u, n: (s.get('n') || '').trim() || '장소', a: (s.get('a') || '').trim(), lat: parseFloat(s.get('lat')), lng: parseFloat(s.get('lng')), id: s.get('id') || '', go: s.get('go') === 'kakao' ? 'kakao' : 'naver', ov: s.get('ov') === '1' };
      var sv = same(o.n, o.a); if (sv) { o.lat = sv.lat; o.lng = sv.lng; }   // 같은 구장 다른 이름 (2026-11-29)
      return o;
    } catch (e) { return null; }
  }
  function has(p) { return isFinite(p.lat) && isFinite(p.lng); }
  /* ---- 해외 장소 -> 구글 지도 (2026-12-02 사용자 "해외에서 열리는 대회 기사의 장소는 구글지도로 연결해줘", "항상그렇게 해줘")
     네이버·카카오 지도는 해외 장소를 못 찾으므로, 해외 장소 링크는 구글 지도(이름 또는 좌표 검색)로 엶. 휴대폰은 구글 지도 앱이 있으면 앱으로 열림.
     해외 판단: 주소에 ov=1(기사 본문에서 장소 이름 앞뒤에 해외 지명이 있으면 news.js가 붙임) / 장소 이름에 해외 지명 / 좌표가 한국 밖.
     해외 장소는 국내 좌표 서버(geo)에 묻지 않음(엉뚱한 국내 장소를 잡지 않게). 해외 지명이 새로 나오면 OVR 에 추가 ---- */
  var OVR = /(태국|타이시암|파타야|방콕|치앙마이|카오야이|나콘사완|후아힌|일본|홋카이도|훗카이도|오키나와|규슈|큐슈|후쿠오카|오사카|도쿄|중국|하이난|미션힐스|산둥|산동|웨이하이|위해시|유공도|옌타이|연태|칭다오|상하이|베이징|베트남|다낭|하노이|호치민|나트랑|필리핀|세부|클락|말레이시아|코타키나발루|라오스|캄보디아|몽골|대만|타이베이|미국|하와이|괌|사이판|호주|뉴질랜드|해외)/;
  function inKorea(p) { return p.lat >= 33 && p.lat <= 38.7 && p.lng >= 124.5 && p.lng <= 131.9; }
  function overseas(p) { return !!(p && (p.ov || OVR.test((p.n || '') + ' ' + (p.a || '')) || (has(p) && !inKorea(p)))); }
  /* 구글 지도에 한국어 이름이 없는 해외 구장은 구글이 아는 이름으로 찾음 (해외 구장이 새로 나오면 한 줄 추가)
     2026-12-02 사용자 "중국 산둥성 위해 유공도파크골프장을 구글지도로 바꿔줘": 구글에 '유공도파크골프장'이 없어 웨이하이 유공도(刘公岛) 섬으로 엶 */
  var GFIX = [
    { re: /유공도/, q: '刘公岛' },   // 중국 산둥성 위해(웨이하이) 유공도파크골프장 = 刘公岛(Liugong Island)
    { re: /카오야이\s?(기가\s?)?파크골프|파크골프\s?54\s?H/i, q: 'Park Golf Khaoyai 54H' }   // 태국 카오야이 파크골프54H (2026-12-02 사용자 "태국 카오야이 파크골프54H 이 기사가 나면 구글지도로 안내해줘")
  ];
  function gfix(s) { s = String(s || ''); for (var i = 0; i < GFIX.length; i++) if (GFIX[i].re.test(s)) return GFIX[i].q; return null; }
  function gmapUrl(p) { var fx = gfix((p.n || '') + ' ' + (p.a || '')); return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(fx || (has(p) && !inKorea(p) ? (p.lat + ',' + p.lng) : (p.a ? p.n + ' ' + p.a : p.n))); }
  function appUrl(kind, p) {
    var en = encodeURIComponent(String(has(p) ? p.n : (p.a || p.n)).replace(/[,\/;^|]/g, ' ')), scheme, pkg, path;
    if (kind === 'kakao') { scheme = 'kakaomap'; pkg = 'net.daum.android.map'; path = has(p) ? ('route?ep=' + p.lat + ',' + p.lng + '&by=CAR') : ('search?q=' + en); }
    else { scheme = 'nmap'; pkg = 'com.nhn.android.nmap'; path = has(p) ? ('route/car?dlat=' + p.lat + '&dlng=' + p.lng + '&dname=' + en + '&appname=' + APPNAME) : ('search?query=' + en + '&appname=' + APPNAME); }
    if (android) return 'intent://' + path + '#Intent;scheme=' + scheme + ';action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=' + pkg + ';end';
    return scheme + '://' + path;
  }
  function geoQ(p) { return p.a ? p.n + ' (' + p.a + ')' : p.n; }
  function geo(p) {
    if (has(p)) return Promise.resolve(p);
    var q = geoQ(p), c = null;
    try { c = JSON.parse(localStorage.getItem('pgn_geo5:' + q) || 'null'); } catch (e) {}
    if (c && !c.none && isFinite(c.lat) && isFinite(c.lng)) { p.lat = +c.lat; p.lng = +c.lng; return Promise.resolve(p); }
    var t = new Promise(function (r) { setTimeout(function () { r(p); }, 4500); });
    var f = geoAsk(q).then(function (v) { if (v && !v.none) { p.lat = v.lat; p.lng = v.lng; } return p; });
    return Promise.race([f, t]);
  }
  /* ---- 좌표 미리 채우기 (2026-11-21 사용자 "기사나 뉴스레터 뉴스에서 장소를 네이버지도로 띄우면 현재위치만 나오는데 ... 항상 그 위치를 찾아갈수있도록", "이 코드를 올릴수 있는 가장 상위에 놔줘")
     이 파일(navi.js)이 모든 화면(홈페이지 app.js·기사 iframe·뉴스레터 nlwin.js·place.html)에 들어가므로 여기 한 곳에만 둠.
     화면이 열리면 좌표가 없는 장소 링크(place.html?n=이름[&a=괄호 속 다른 이름])의 좌표를 회원 서버 geo로 미리 받아 링크에 lat·lng 를 넣음
     -> 누르는 순간 좌표가 있으므로 지도 앱·웹이 이름 검색(못 찾으면 현재 위치만 보임) 대신 그 장소로 바로 감.
     결과는 이 기기에 7일 보관(pgn_geo5:이름), 못 찾은 이름은 1일. 서버에는 한 번에 3개까지만 물어봄 ---- */
  var geoMem = {}, geoWait = [], geoRun = 0;
  function geoAsk(q) {
    if (geoMem[q]) return geoMem[q];
    return (geoMem[q] = new Promise(function (res) { geoWait.push({ q: q, res: res }); geoNext(); }));
  }
  function geoNext() {
    while (geoRun < 3 && geoWait.length) {
      (function (it) {
        geoRun++;
        fetch(GEO, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'geo', q: it.q }) })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            var v = (j && j.ok && !j.none && isFinite(j.lat) && isFinite(j.lng)) ? { lat: +j.lat, lng: +j.lng, t: Date.now() } : (j && j.ok ? { none: 1, t: Date.now() } : null);
            if (v) { try { localStorage.setItem('pgn_geo5:' + it.q, JSON.stringify(v)); } catch (e) {} }
            it.res(v);
          }, function () { delete geoMem[it.q]; it.res(null); })
          .then(function () { geoRun--; geoNext(); });
      })(geoWait.shift());
    }
  }
  function warm(root) {
    var list; try { list = (root || document).querySelectorAll('a[href*="place.html?"]'); } catch (e) { return; }
    Array.prototype.forEach.call(list, function (a) {
      var u; try { u = new URL(a.href); } catch (e) { return; }
      if (!/\/place\.html$/.test(u.pathname) || a.getAttribute('data-pg-geo')) return;
      var n = (u.searchParams.get('n') || '').trim(), al = (u.searchParams.get('a') || '').trim(); if (!n) return;
      var sv = same(n, al);   // 같은 구장 다른 이름이면 그 구장 좌표로 (2026-11-29)
      if (sv) { a.setAttribute('data-pg-geo', '1'); u.searchParams.set('lat', sv.lat); u.searchParams.set('lng', sv.lng); a.href = u.toString(); return; }
      if (u.searchParams.get('lat')) return;
      if (u.searchParams.get('ov') === '1' || OVR.test(n + ' ' + al)) return;   // 해외 장소는 국내 좌표 서버에 묻지 않음 (2026-12-02)
      var q = al ? n + ' (' + al + ')' : n, c = null;
      a.setAttribute('data-pg-geo', '1');
      function put(v) { if (v && !v.none && isFinite(v.lat) && isFinite(v.lng)) { u.searchParams.set('lat', v.lat); u.searchParams.set('lng', v.lng); a.href = u.toString(); } }
      try { c = JSON.parse(localStorage.getItem('pgn_geo5:' + q) || 'null'); } catch (e) {}
      if (c && Date.now() - c.t < (c.none ? 864e5 : 7 * 864e5)) { put(c); return; }
      geoAsk(q).then(function (v) { if (v) put(v); else a.removeAttribute('data-pg-geo'); });
    });
  }
  /* 뉴스레터 화면: 글자로만 적힌 같은 구장 이름(예: "제주시 회천파크골프장")도 길안내 링크로 바꿈 (2026-11-29).
     기사 본문은 news.js가 구장 이름을 링크로 만들므로 여기서는 뉴스레터(newsletter_volNN) 화면만 */
  function linkSame() {
    if (!/newsletter_vol\d+/.test(location.pathname) || !document.body) return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), nodes = [], t;
    while ((t = w.nextNode())) if (t.parentElement && !t.parentElement.closest('a,script,style,title')) nodes.push(t);
    nodes.forEach(function (node) {
      var text = node.nodeValue, marks = [];
      SAME.forEach(function (v) { if (!v.find) return; v.find.lastIndex = 0; var m;
        while ((m = v.find.exec(text))) { var nm = m[0].trim(); if (/생활체육공원/.test(nm) && !/^제주/.test(nm)) continue; if (/(양주|경기|고령)\s?$/.test(text.slice(Math.max(0, m.index - 4), m.index))) continue; /* 다른 지역 회천은 제외 */ if (same1(nm) === v) marks.push({ s: m.index, e: m.index + m[0].length, nm: nm, v: v }); } });
      if (!marks.length) return;
      marks.sort(function (a, b) { return a.s - b.s; });
      var f = document.createDocumentFragment(), last = 0;
      marks.forEach(function (k) {
        if (k.s < last) return;
        if (k.s > last) f.appendChild(document.createTextNode(text.slice(last, k.s)));
        var a = document.createElement('a'); a.className = 'vn'; a.target = '_blank'; a.rel = 'noopener';
        a.href = 'https://parkgolfsegye.co.kr/place.html?n=' + encodeURIComponent(k.nm) + '&lat=' + k.v.lat + '&lng=' + k.v.lng;
        a.textContent = text.slice(k.s, k.e); f.appendChild(a); last = k.e;
      });
      if (last < text.length) f.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(f, node);
    });
  }
  function warmStart() {
    if (/\/place\.html$/.test(location.pathname) || !document.body) return;
    try { linkSame(); } catch (e) {}
    warm(document);
    var tm = 0;
    try { new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; warm(document); }, 300); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.body) warmStart(); else document.addEventListener('DOMContentLoaded', warmStart);
  /* 앱 열기. 2.5초 안에 이 화면이 가려지지 않으면(앱이 안 열림) onFail */
  function launch(kind, p, onFail) {
    var left = false;
    function gone() { left = true; }
    document.addEventListener('visibilitychange', function () { if (document.hidden) gone(); });
    window.addEventListener('pagehide', gone); window.addEventListener('blur', gone);
    location.href = appUrl(kind, p);
    setTimeout(function () { if (!left && !document.hidden && onFail) onFail(); }, 2500);
  }
  function placePage(p, extra) {
    var s = new URLSearchParams(p.u.search);
    s.set('n', p.n); if (p.a) s.set('a', p.a); if (has(p)) { s.set('lat', p.lat); s.set('lng', p.lng); }
    for (var k in extra) s.set(k, extra[k]);
    return location.origin + '/place.html?' + s.toString();
  }
  /* 장소 링크를 눌렀을 때: 휴대폰이면 네이버 지도 앱을 바로 엶. 처리했으면 true */
  /* 카톡 안: 누른 그 순간(사용자 터치가 있어야 카톡이 허락함) 장소 화면을 휴대폰 기본 인터넷 앱(크롬·삼성 인터넷·사파리)으로 열고(go=naver),
     거기서 네이버 지도 앱을 엶 -> 도착지가 그대로 앱에 들어감 (2026-11-16 사용자 "네비게이션이 바로 떠. 그런데 장소값을 못 불러와") */
  function outOfKakao(p, kind) {
    var left = false;
    document.addEventListener('visibilitychange', function () { if (document.hidden) left = true; });
    location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(placePage(p, { go: kind || 'naver' }));
    setTimeout(function () { if (!left && !document.hidden) location.href = placePage(p, { kk: '1' }); }, 1500);
  }
  function open(href) {
    var p = parse(href); if (!p || !phone) return false;
    if (overseas(p)) { location.href = gmapUrl(p); return true; }   // 해외 장소 -> 구글 지도 (2026-12-02)
    if (inKakao) { outOfKakao(p, p.go); return true; }
    geo(p).then(function () { launch(p.go, p, function () { location.href = placePage(p, { noapp: '1' }); }); });
    return true;
  }
  if (phone && !/\/place\.html$/.test(location.pathname)) {
    try { if (window.top !== window.self) { window.pgnNavi = { same: same, overseas: overseas, gmapUrl: gmapUrl, gfix: gfix, OVR: OVR, open: open, appUrl: appUrl, parse: parse, launch: launch, geo: geo, outOfKakao: outOfKakao, phone: phone, inKakao: inKakao, ios: ios, android: android }; return; } } catch (e) {}
    /* window 단계(가장 먼저)에서 장소 링크 클릭을 잡아, 다른 클릭 처리(뉴스레터 창 열기 등)보다 먼저 앱을 엶 */
    window.addEventListener('click', function (ev) {
      if (ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
      var a = ev.target && ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
      if (!parse(a.href)) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      open(a.href);
    }, true);
  }
  window.pgnNavi = { same: same, overseas: overseas, gmapUrl: gmapUrl, gfix: gfix, OVR: OVR, open: open, appUrl: appUrl, parse: parse, launch: launch, geo: geo, outOfKakao: outOfKakao, phone: phone, inKakao: inKakao, ios: ios, android: android };
})();
