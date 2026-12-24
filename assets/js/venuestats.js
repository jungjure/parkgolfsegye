// 구장별 대회 개최 통계 (venuestats.html, 구장 정보 > 개최 통계)
// 2026-12-25 사용자 "작년에 개최한 경기장 통계 구장정보메뉴에 넣어서 정리해줘", "통계내줘":
// 파크골프장마다 대회가 몇 개, 며칠 열렸는지 연도별로 셈. 접수·연습라운딩·교실·설명회·스크린 대회는 넣지 않음.
// 자료: venuestats_data.js(VS_ARCHIVE, 2026-07 ~ VS_CUTOFF 대회일정 캘린더) + 그 뒤로는 홈페이지 대회 일정(events, kind '대회')
// 대회 수 = 이름이 같은 대회(예선 1차·2차·결선 등)를 하나로 묶은 수, 경기일 = 그 구장에서 대회가 열린 날 수
(function(){
  // 2026-12-25 개최 지도(hostmap.js)도 이 파일의 자료·셈 방식을 함께 씀: window.VSTAT (화면 #vstat 이 없으면 표는 그리지 않음)
  var box = document.getElementById('vstat');
  var root = document.body.getAttribute('data-root') || '';
  var WD = ['일','월','화','수','목','금','토'];
  var ORDER = ['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주','해외'];
  var LONG = { '서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','경기도':'경기','강원특별자치도':'강원','강원도':'강원','충청북도':'충북','충청남도':'충남','전북특별자치도':'전북','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주' };
  var ABROAD = /중국|일본|태국|베트남|하이난|웨이하이|오키나와|해외|필리핀|라오스|캄보디아|몽골|대만|타이완|말레이시아|인도네시아|싱가포르|괌|사이판|호주|미국|하와이|후쿠오카|오사카|도쿄|규슈|다낭|나트랑|하노이|파타야|방콕|치앙마이|나콘사완|칭다오|상하이|세부|클락|마닐라/;
  var SKIP = /접수|신청|제출|연습|파크골프교실|시범운영|휴장|구장운영안내|개강|세미나|출범식|교육생|모집|설명회|간담회|총회|스쿨|스크린|운영\s*안내|납부|마감|조\s*편성|명단\s*발표|결과\s*발표/;
  // 대회가 아닌 일정(구장 개장·예약 시작·운영시간 안내·교실 등)은 세지 않음
  var GAME = /대회|배|컵|챔피언십|오픈|페스티벌|축전|최강전|왕중왕전|선수권|마스터즈|리그|투어|체전|경기/;
  function notGame(t){ t = String(t || ''); return SKIP.test(t) || /교실/.test(t) || (/개장|예약\s*시작|운영시간/.test(t) && !/대회/.test(t)) || !GAME.test(t.replace(/월드컵/g, '')); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function norm(s){ return String(s || '').replace(/\s+/g, ''); }
  function kst(){ return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); }
  function ymd(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  function pd(s){ var p = s.split('-'); return new Date(+p[0], +p[1]-1, +p[2]); }
  function md(s){ var d = pd(s); return (d.getMonth()+1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  var TODAY = ymd(kst());
  // 같은 대회 묶기: 예선 1차·결선·N일차·시상식·(날짜) 등을 뗀 이름
  function tKey(t){
    return String(t || '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B50\u2B55]/gu, '').replace(/^\s*20\d\d년?\s*/, '').replace(/\d+부\s*[가-힣]*\s*경기/g, ' ').replace(/\([^)]*\)/g, ' ')
      .replace(/(예선전|결승전|예선|본선|결선|준결선|준결승|결승|와일드카드\s*결정전|남성부|여성부|남자부|여자부|일반부|가족부|관내부|시니어부|본대회|개인전|단체전|일반(?=\s*예선)|3세대\s*경기)/g, ' ')
      .replace(/\d+\s*(일차|회차|차|라운드)(?![가-힣])/g, ' ').replace(/(시상식|개막식|폐막식|개회식|폐회식|대회\s*당일|대회\s*개최)/g, ' ')
      .replace(/[·\s,~\-]+/g, '').replace(/\d+\/\d+/g, '').replace(/대회대회$/, '대회').replace(/\d+$/, '');
  }
  function cleanTitle(t){ return String(t || '').replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B50\u2B55]\s*/u, '').trim(); }
  function dates(s, e){ var out = [s]; if (!e || e <= s) return out; var d = pd(s), end = pd(e), n = 0; while (n++ < 20) { d.setDate(d.getDate() + 1); if (d > end) break; out.push(ymd(d)); } return out; }

  // 구장 표에서 장소 글자로 구장 찾기 (2026-12-26 이후 일정만 씀, 보관 자료는 미리 맞춰 둠)
  var VEN = [], VID = {};
  function venueOf(place){
    var p = norm(place).replace(/[(（][^)）]*[)）]/g, ''), best = null, bl = 0;
    VEN.forEach(function(v){ [v.name].concat(v.aliases || []).forEach(function(nm){ var n = norm(nm).replace(/[(（][^)）]*[)）]/g, '');
      if (n.replace(/(파크골프장|파크골프구장|파크골프|구장)$/, '').length < 2) return;
      if (n.length >= 4 && p.indexOf(n) >= 0 && n.length > bl) { best = v; bl = n.length; } }); });
    return best;
  }
  var SIDO_RE = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청북도|충청남도|전라북도|전라남도|경상북도|경상남도)/;
  function sidoIn(s){ var m = String(s || '').match(SIDO_RE); if (!m) return ''; return ({'충청북도':'충북','충청남도':'충남','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남'})[m[1]] || m[1]; }
  function placeName(p){
    var s = String(p || '').replace(/[(（][^)）]*[)）]/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return '장소 미정';
    var tk = s.split(' '), i = -1; tk.some(function(x, k){ if (/파크골프|구장|리조트/.test(x)) { i = k; return true; } return false; });
    if (i < 0) return s; var st = (/^(파크골프장|파크골프|구장)$/.test(tk[i]) && i > 0) ? i - 1 : i; return tk.slice(st).join(' ');
  }

  var ALL = [];   // { d, e, t, p, v, r, n }
  function fromArchive(){
    (window.VS_ARCHIVE || []).forEach(function(a){ if (notGame(a[2])) return; ALL.push({ d: a[0], e: a[1] || '', t: a[2], p: a[3], v: a[4] || 0, r: a[5] || '', n: a[6] || '' }); });
  }
  function fromEvents(list){
    list.forEach(function(e){
      var t = e.title || '', p = e.place || '';
      if (notGame(t) || /스크린/.test(p)) return;
      var abroad = ABROAD.test(p) || (!p && ABROAD.test(t));
      var v = abroad ? null : ((e.venue_id && VID[e.venue_id]) || venueOf(p));
      var r = abroad ? '해외' : (v ? (LONG[v.sido] || v.sido) : (sidoIn(p) || LONG[e.region] || e.region || ''));
      ALL.push({ d: e.starts_on, e: e.ends_on || '', t: t, p: p, v: v ? v.id : 0, r: r, n: v ? '' : placeName(p) });
    });
  }

  var q0 = new URLSearchParams(location.search);
  // 2026-12-25 사용자 "결선만 뽑아 정리해줘": 결선만 보기(?f=final) = 제목에 결선·본선·결승이 있는 일정만
  var FIN = /결선|본선|결승/;
  var st = { f: q0.get('f') === 'final' ? 'final' : '', y: q0.get('y') || '', r: q0.get('r') || '', q: (q0.get('q') || '').trim().slice(0, 40), s: q0.get('s') || 'n', open: {} };

  function years(){ var m = {}; ALL.forEach(function(a){ var y = a.d.slice(0, 4); m[y] = (m[y] || 0) + 1; }); return m; }

  // 구장별로 묶기
  function group(list){
    var g = {}, order = [];
    list.forEach(function(a){
      var key = a.v ? 'v' + a.v : 'p' + norm(a.n) + '|' + a.r;
      var x = g[key];
      if (!x) {
        var v = a.v ? VID[a.v] : null;
        x = g[key] = { key: key, v: v, name: v ? v.name : (a.n || placeName(a.p)), sg: v ? (v.sigungu || '') : '', r: a.r || '지역 미정', holes: v ? v.holes : null, t: {}, tOrder: [], days: {}, last: '' };
        order.push(key);
      }
      var tk = tKey(a.t) || a.t, tt = x.t[tk];
      if (!tt) { tt = x.t[tk] = { title: cleanTitle(a.t), parts: [] }; x.tOrder.push(tk); }
      tt.parts.push(a);
      dates(a.d, a.e).forEach(function(d){ x.days[d] = 1; });
      var end = a.e && a.e > a.d ? a.e : a.d; if (end > x.last) x.last = end;
    });
    return order.map(function(k){ var x = g[k]; x.nT = x.tOrder.length; x.nD = Object.keys(x.days).length; return x; });
  }

  function render(){
    if (!box) return;
    var ym = years(), ys = Object.keys(ym).sort().reverse();
    if (!ys.length) { box.innerHTML = '<p class="muted">아직 모인 대회 기록이 없습니다.</p>'; return; }
    if (!ym[st.y]) st.y = ys[0];
    var yl = ALL.filter(function(a){ return a.d.slice(0, 4) === st.y && a.d <= TODAY && (!st.f || FIN.test(a.t)); });
    var FL = st.f ? '결선' : '대회';
    var allG = group(yl);
    // 지역별
    var reg = {}; allG.forEach(function(x){ var r = reg[x.r] || (reg[x.r] = { nT: 0, nD: 0, nV: 0 }); r.nT += x.nT; r.nD += x.nD; r.nV++; });
    var regKeys = ORDER.filter(function(r){ return reg[r]; }).concat(Object.keys(reg).filter(function(r){ return ORDER.indexOf(r) < 0; }));
    if (st.r && !reg[st.r]) st.r = '';
    var tot = { tour: {}, days: 0, ven: 0, reg: 0 };
    yl.forEach(function(a){ tot.tour[tKey(a.t)] = 1; });
    allG.forEach(function(x){ tot.days += x.nD; if (x.v) tot.ven++; });
    var nTour = Object.keys(tot.tour).length;
    var top = allG.slice().sort(function(a, b){ return b.nT - a.nT || b.nD - a.nD; })[0];
    var first = yl.reduce(function(m, a){ return !m || a.d < m ? a.d : m; }, ''), last = yl.reduce(function(m, a){ return a.d > m ? a.d : m; }, '');

    var h = '';
    h += '<div class="sch-tabs vs-mode"><button type="button" data-f=""' + (!st.f ? ' class="on"' : '') + '>전체 대회</button><button type="button" data-f="final"' + (st.f ? ' class="on"' : '') + '>결선만</button></div>';
    h += '<div class="chips vs-years">' + ys.map(function(y){ return '<button type="button" data-y="' + y + '"' + (y === st.y ? ' class="on"' : '') + '>' + y + '년</button>'; }).join('') + '</div>';
    h += '<p class="muted small vs-range">' + esc(st.y) + '년 기록: ' + (first ? md(first) + ' ~ ' + md(last) : '-') + (st.y === '2026' ? ' (파크골프세계 대회 일정은 2026년 7월부터 모았습니다. 2025년 이전 기록은 없습니다.)' : '') + '</p>';
    h += '<div class="vs-cards">'
      + '<div class="vs-card"><span>' + (st.f ? '결선을 치른 대회' : '대회') + '</span><b>' + nTour + '<small>개</small></b></div>'
      + '<div class="vs-card"><span>' + (st.f ? '결선 경기일' : '경기일(구장별 합)') + '</span><b>' + tot.days + '<small>일</small></b></div>'
      + '<div class="vs-card"><span>' + (st.f ? '결선을 연 파크골프장' : '대회를 연 파크골프장') + '</span><b>' + allG.length + '<small>곳</small></b></div>'
      + '<div class="vs-card"><span>가장 많이 연 곳</span><b class="vs-top">' + (top ? esc(top.name) : '-') + '</b>' + (top ? '<em>' + FL + ' ' + top.nT + '개 · ' + top.nD + '일</em>' : '') + '</div>'
      + '</div>';
    // 지역 막대
    var maxR = 1; regKeys.forEach(function(r){ if (reg[r].nT > maxR) maxR = reg[r].nT; });
    h += '<h2 class="vs-h2">지역별</h2><div class="vs-bars">' + regKeys.map(function(r){
      var x = reg[r];
      return '<button type="button" class="vs-bar' + (st.r === r ? ' on' : '') + '" data-r="' + esc(r) + '"><span class="vs-bl">' + esc(r) + '</span><span class="vs-bt"><i style="width:' + Math.max(3, Math.round(x.nT / maxR * 100)) + '%"></i></span><span class="vs-bn">' + x.nT + '개 · ' + x.nD + '일 · ' + x.nV + '곳</span></button>';
    }).join('') + '</div>';
    // 구장 순위
    var list = allG.filter(function(x){ return !st.r || x.r === st.r; });
    if (st.q) { var qq = norm(st.q); list = list.filter(function(x){ return norm(x.name + x.sg + x.r).indexOf(qq) >= 0 || x.tOrder.some(function(k){ return norm(x.t[k].title).indexOf(qq) >= 0; }); }); }
    var SORT = { n: function(a, b){ return b.nT - a.nT || b.nD - a.nD || a.name.localeCompare(b.name, 'ko'); }, d: function(a, b){ return b.nD - a.nD || b.nT - a.nT || a.name.localeCompare(b.name, 'ko'); }, l: function(a, b){ return a.last < b.last ? 1 : a.last > b.last ? -1 : 0; } };
    list.sort(SORT[st.s] || SORT.n);
    h += '<h2 class="vs-h2">파크골프장별 ' + (st.r ? '<span class="vs-rtag">' + esc(st.r) + ' <button type="button" data-r="" aria-label="지역 선택 풀기">×</button></span>' : '') + '</h2>';
    h += '<div class="vs-tools"><div class="sch-tabs vs-sort">'
      + [['n', FL + ' 많은 순'],['d','경기일 많은 순'],['l','최근 개최 순']].map(function(s){ return '<button type="button" data-s="' + s[0] + '"' + (st.s === s[0] ? ' class="on"' : '') + '>' + s[1] + '</button>'; }).join('')
      + '</div><input type="search" id="vsQ" placeholder="구장·시군·대회 이름 찾기" aria-label="구장·시군·대회 이름 찾기" maxlength="40" value="' + esc(st.q) + '"></div>';
    if (!list.length) h += '<p class="muted">찾는 구장이 없습니다.</p>';
    else {
      h += '<div class="vs-head" aria-hidden="true"><span>' + (st.s === 'l' ? '' : '순위') + '</span><span>파크골프장 (' + list.length + '곳)</span><span>' + FL + '</span><span>경기일</span><span>최근 개최</span><span></span></div>';
      h += '<ol class="vs-list">';
      var rank = 0, prev = null;
      list.forEach(function(x, i){
        var sc = st.s === 'd' ? x.nD + '|' + x.nT : st.s === 'l' ? x.last : x.nT + '|' + x.nD;
        if (sc !== prev) rank = i + 1; prev = sc;
        var open = !!st.open[x.key];
        h += '<li class="vs-item' + (open ? ' open' : '') + '"><button type="button" class="vs-row" data-k="' + esc(x.key) + '" aria-expanded="' + open + '">'
          + '<span class="vs-rk">' + (st.s === 'l' ? '' : rank) + '</span>'
          + '<span class="vs-nm"><strong>' + esc(x.name) + '</strong><span>' + esc(x.r + (x.sg ? ' ' + x.sg : '')) + (x.holes ? ' · ' + x.holes + '홀' : '') + (x.v ? '' : ' · <em class="vs-unreg">' + (x.r === '해외' ? '해외 구장' : '구장 정보에 없는 곳') + '</em>') + '</span></span>'
          + '<span class="vs-num"><b>' + x.nT + '</b>개</span><span class="vs-num"><b>' + x.nD + '</b>일</span>'
          + '<span class="vs-last">' + md(x.last) + '</span><span class="vs-ar" aria-hidden="true">' + (open ? '▲' : '▼') + '</span></button>';
        if (open) {
          h += '<div class="vs-detail"><ul>';
          x.tOrder.slice().sort(function(a, b){ return x.t[a].parts[0].d < x.t[b].parts[0].d ? -1 : 1; }).forEach(function(k){
            var tt = x.t[k]; tt.parts.sort(function(a, b){ return a.d < b.d ? -1 : 1; });
            var ds = tt.parts.map(function(a){ return '<a href="' + root + 'schedule.html?d=' + a.d + '">' + md(a.d) + (a.e && a.e > a.d ? '~' + md(a.e) : '') + '</a>'; }).join(', ');
            h += '<li><span class="vs-tt">' + esc(tKeyTitle(tt)) + '</span><span class="vs-td">' + ds + '</span></li>';
          });
          h += '</ul>' + (x.v ? '<a class="vs-go" href="' + root + 'venues.html?s=' + encodeURIComponent(x.name) + '">구장 정보 보기 ›</a>' : '') + '</div>';
        }
        h += '</li>';
      });
      h += '</ol>';
    }
    if (st.f) {
      // 결선 일정: 같은 대회(1일차·2일차, 여러 구장)는 한 줄로
      var fm = {}, fo = [];
      yl.filter(function(a){ return !st.r || (a.r || '지역 미정') === st.r; }).forEach(function(a){
        var k = tKey(a.t) || a.t, x = fm[k];
        if (!x) { x = fm[k] = { t: a.t, d: a.d, e: a.d, ven: [], vk: {} }; fo.push(k); }
        var end = a.e && a.e > a.d ? a.e : a.d; if (a.d < x.d) { x.d = a.d; x.t = a.t; } if (end > x.e) x.e = end;
        var v = a.v ? VID[a.v] : null, nm = v ? v.name : (a.n || placeName(a.p));
        if (!x.vk[nm]) { x.vk[nm] = 1; x.ven.push({ nm: nm, sub: (a.r || '') + (v && v.sigungu ? ' ' + v.sigungu : '') }); }
      });
      var fl = fo.map(function(k){ return fm[k]; }).sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
      function finTitle(t){ return cleanTitle(t).replace(/\s*\(?\s*\d+\s*(일차|라운드)[^)]*\)?/g, '').replace(/\s*\([^)]*\d+\/\d+[^)]*\)/g, '').replace(/[·\s]+$/, '').trim(); }
      h += '<h2 class="vs-h2">결선 일정 (날짜순 ' + fl.length + '개 대회)</h2><table class="vs-ftbl"><thead><tr><th>날짜</th><th>대회</th><th>파크골프장</th></tr></thead><tbody>' + fl.map(function(x){
        return '<tr><td><a href="' + root + 'schedule.html?d=' + x.d + '">' + md(x.d) + (x.e > x.d ? '~' + md(x.e) : '') + '</a></td><td>' + esc(finTitle(x.t)) + '</td><td>' + x.ven.map(function(v){ return esc(v.nm) + '<span>' + esc(v.sub) + '</span>'; }).join('') + '</td></tr>';
      }).join('') + '</tbody></table>';
    }
    h += '<p class="muted small vs-note">' + (st.f ? '결선만: 제목에 결선·본선·결승이 들어간 일정만 셉니다(예선이 없는 하루짜리 대회는 빠짐). ' : '') + '기준: 파크골프세계 대회 일정에 올라온 대회(접수·연습라운딩·교실·설명회·스크린 대회 제외). 대회 수는 예선·결선처럼 여러 날 나눠 치른 같은 대회를 하나로 세고, 경기일은 그 구장에서 대회가 열린 날을 셉니다. 여러 구장에서 나눠 치른 대회는 구장마다 셉니다. 오늘 이후 일정은 넣지 않았습니다.</p>';
    box.innerHTML = h;
    var qi = document.getElementById('vsQ');
    if (qi) qi.addEventListener('input', function(){ clearTimeout(qi._t); qi._t = setTimeout(function(){ st.q = qi.value.trim().slice(0, 40); keep(); render(); var n = document.getElementById('vsQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); });
  }
  // 펼친 대회 이름: 예선·결선 등이 여러 개면 묶은 이름, 하나면 원래 제목
  function tKeyTitle(tt){
    if (tt.parts.length < 2) return tt.title;
    return tt.title.replace(/\([^)]*\)/g, ' ').replace(/(예선전|결승전|예선|본선|결선|준결선|결승)\s*\d*\s*(일차|회차|차)?/g, ' ').replace(/\d+\s*(일차|회차|차|라운드)(?![가-힣])/g, ' ').replace(/(·?\s*시상식|·?\s*개회식|·?\s*폐회식|·?\s*(남성부|여성부|남자부|여자부))/g, ' ').replace(/[·\s]+$/, '').replace(/\s+/g, ' ').trim() + ' (' + tt.parts.length + '회)';
  }
  function keep(){
    var p = new URLSearchParams(); if (st.f) p.set('f', st.f);
    if (st.y) p.set('y', st.y); if (st.r) p.set('r', st.r); if (st.s && st.s !== 'n') p.set('s', st.s); if (st.q) p.set('q', st.q);
    var s = p.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  }
  if (box) box.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b || !box.contains(b)) return;
    if (b.hasAttribute('data-f')) { st.f = b.getAttribute('data-f'); st.r = ''; st.open = {}; }
    else if (b.hasAttribute('data-y')) { st.y = b.getAttribute('data-y'); st.r = ''; st.open = {}; }
    else if (b.hasAttribute('data-r')) { var r = b.getAttribute('data-r'); st.r = (st.r === r ? '' : r); }
    else if (b.hasAttribute('data-s')) st.s = b.getAttribute('data-s');
    else if (b.hasAttribute('data-k')) { var k = b.getAttribute('data-k'); if (st.open[k]) delete st.open[k]; else st.open[k] = 1; }
    else return;
    keep(); render();
  });

  if (box) box.innerHTML = '<p class="muted">통계를 불러오는 중입니다…</p>';
  var readyFns = [], isReady = false;
  window.VSTAT = { ALL: ALL, VID: VID, FIN: /결선|본선|결승/, group: group, tKey: tKey, tKeyTitle: function(tt){ return tKeyTitle(tt); }, cleanTitle: cleanTitle, placeName: placeName, md: md, TODAY: TODAY,
    ready: function(fn){ if (isReady) fn(window.VSTAT); else readyFns.push(fn); } };
  function done(){ isReady = true; render(); readyFns.forEach(function(fn){ try { fn(window.VSTAT); } catch (e) {} }); }
  fromArchive();
  var cut = window.VS_CUTOFF || '2026-12-25';
  if (!window.sb) { done(); return; }
  Promise.all([
    sb.from('venues').select('id,name,aliases,sido,sigungu,holes,lat,lng,address').range(0, 1999),
    sb.from('events').select('id,title,kind,starts_on,ends_on,venue_id,place,region').eq('kind', '대회').gt('starts_on', cut).lte('starts_on', TODAY).range(0, 1999)
  ]).then(function(res){
    VEN = (res[0] && res[0].data) || []; VEN.forEach(function(v){ VID[v.id] = v; });
    fromEvents((res[1] && res[1].data) || []);
    done();
  }).catch(function(){ done(); });
})();
