// 대회 현황 (status.html)
// 2026-12-10 사용자 "대회일정메뉴에서 대회현황을 만들고 지역 파크골프장 경기명을 리스팅해줘":
// 대회 일정(events 표)의 '대회'만 모아 지역 -> 파크골프장 -> 경기명(날짜) 표로 보여 줌. 접수·연습라운딩은 넣지 않음.
// 지역: 일정의 지역 값을 쓰고, 비어 있거나 '충청·전라·경상'처럼 넓으면 구장 표(venues)의 시도로 채움. 해외 장소는 '해외'.
(function(){
  if (!window.sb) return;
  var box = document.getElementById('cstat'); if (!box) return;
  var root = document.body.getAttribute('data-root') || '';
  var WD = ['일','월','화','수','목','금','토'];
  var ORDER = ['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주','충청','전라','경상','해외','지역 미정'];
  var LONG = { '세종시':'세종', '서울시':'서울', '서울특별시':'서울', '부산시':'부산', '대구시':'대구', '인천시':'인천', '광주시':'광주', '대전시':'대전', '울산시':'울산', '경기도':'경기', '강원도':'강원', '강원특별자치도':'강원', '충청북도':'충북', '충청남도':'충남', '전라북도':'전북', '전북특별자치도':'전북', '전라남도':'전남', '경상북도':'경북', '경상남도':'경남', '제주도':'제주', '제주특별자치도':'제주' };
  // 해외 판단은 schedule.js 와 같은 낱말 (장소, 장소가 없으면 제목)
  var ABROAD = /중국|일본|태국|베트남|하이난|웨이하이|오키나와|해외|필리핀|라오스|캄보디아|몽골|대만|타이완|말레이시아|인도네시아|싱가포르|괌|사이판|호주|뉴질랜드|미국|캐나다|하와이|홋카이도|후쿠오카|오사카|도쿄|규슈|큐슈|다낭|나트랑|하노이|호치민|푸꾸옥|파타야|방콕|치앙마이|나콘사완|칭다오|청도|상하이|베이징|대련|다롄|하얼빈|연태|옌타이|세부|클락|마닐라|비엔티안|울란바토르/;
  function isAbroad(e){ return ABROAD.test(e.place || '') || (!e.place && ABROAD.test(e.title || '')); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function kst(){ return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); }
  function ymd(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  var TODAY = ymd(kst()), YEAR = TODAY.slice(0, 4);
  function pd(s){ var p = s.split('-'); return new Date(+p[0], +p[1]-1, +p[2]); }
  function md(s, withY){ var d = pd(s); return (withY ? d.getFullYear() + '.' : '') + (d.getMonth()+1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function dateTxt(e){
    var s = e.starts_on, en = e.ends_on && e.ends_on > s ? e.ends_on : null;
    return md(s, s.slice(0,4) !== YEAR) + (en ? ' ~ ' + md(en, en.slice(0,4) !== s.slice(0,4)) : '');
  }

  // 구장 표: 장소 글자에 구장 이름이 들어 있으면 그 구장의 시도 (schedule.js venueOf 와 같은 방식)
  var VEN = [], SG = {};
  function norm(s){ return String(s || '').replace(/\s+/g, ''); }
  function venueOf(place){
    var p = norm(place), best = null, bl = 0;
    VEN.forEach(function(v){ [v.name].concat(v.aliases || []).forEach(function(nm){ var n = norm(nm);
      if (n.replace(/(파크골프장|파크골프구장|파크골프|구장)$/, '').length < 2) return;
      if (n.length >= 4 && p.indexOf(n) >= 0 && n.length > bl) { best = v; bl = n.length; } }); });
    return best;
  }
  // 구장 이름으로 못 찾으면 장소 글자 속 시·군·구 이름으로 시도를 찾음 (두 시도에 같은 이름이 있으면 쓰지 않음)
  function buildSG(){
    VEN.forEach(function(v){
      var sd = LONG[v.sido] || v.sido, st = String(v.sigungu || '').replace(/(특례시|시|군|구)$/, '');
      if (!sd || st.length < 2) return;
      if (SG[st] === undefined) SG[st] = sd; else if (SG[st] !== sd) SG[st] = null;
    });
  }
  function sgOf(place){
    var p = norm(place), best = null, bl = 0;
    Object.keys(SG).forEach(function(k){ if (SG[k] && k.length > bl && p.indexOf(k) >= 0) { best = SG[k]; bl = k.length; } });
    return best;
  }
  // 구장 표·시군 이름으로 못 찾는 곳 (2026-12-10 확인): 지명 -> 시도
  var FIX = [[/대부도/, '경기'], [/삼락/, '부산'], [/상암/, '서울'], [/정왕/, '경기'], [/해나루/, '충남'], [/청풍호/, '충북']];
  function fixOf(s){ for (var i = 0; i < FIX.length; i++) if (FIX[i][0].test(s || '')) return FIX[i][1]; return null; }
  // 장소 글자에 시도 이름이 있으면 그 시도 (예: '(충남 천안시 …)', '경기도 양평군 …')
  var SIDO_RE = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청북도|충청남도|전라북도|전라남도|경상북도|경상남도)(특별시|광역시|특별자치시|특별자치도|도|시)?(?=\s)/;
  function sidoIn(s){ var m = String(s || '').match(SIDO_RE); if (!m) return null; var k = m[1]; return LONG[k] || ({'충청북도':'충북','충청남도':'충남','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남'})[k] || k; }
  // 지역 = 파크골프장이 있는 시도. 장소 글자로 먼저 찾고(시도 이름 -> 시군 이름 -> 구장 표 -> FIX), 못 찾으면 일정의 지역 값, 그래도 없으면 제목의 시군 이름
  // (구장 표는 이름 일부만 같아도 맞는 것으로 보기 때문에, 예: 청풍호 -> 창원 풍호, 맨 앞에 두지 않음)
  function regionOf(e){
    if (isAbroad(e)) return '해외';
    var r = LONG[e.region] || e.region, f = null;
    if (e.place) { var v = venueOf(e.place); f = sidoIn(e.place) || sgOf(e.place) || fixOf(e.place) || (v && (LONG[v.sido] || v.sido)); }
    if (f) return f;
    if (r && !/^(충청|전라|경상)$/.test(r)) return r;
    return sgOf(e.title) || r || '지역 미정';
  }
  // 구장 이름: 끝의 ' (주소)' 는 따로 작게 보여 줌
  function splitPlace(place){
    if (!place) return { name: '장소 미정', sub: '' };
    var m = String(place).match(/^(.*\S)\s+[(（]([^)）]*)[)）]\s*$/);
    return m ? { name: m[1], sub: m[2] } : { name: String(place).trim(), sub: '' };
  }

  var q0 = new URLSearchParams(location.search);
  var st = { y: q0.get('y') || '', p: q0.get('p') || '', r: q0.get('r') || '', q: (q0.get('q') || '').trim().slice(0, 40) };
  var all = [];
  function yearOf(e){ return e.starts_on.slice(0, 4); }

  // 표 하나 (지역 -> 구장 -> 대회)
  function table(list, regs){
    var groups = {}, venCnt = 0;
    list.forEach(function(e){
      var g = groups[e._r] || (groups[e._r] = { order: [], v: {} });
      // 같은 구장을 띄어쓰기·앞의 시도 이름만 다르게 적은 경우 한 줄로 묶음 (예: '전남 화순파크골프장' = '화순 파크골프장')
      var key = norm(e._v.name).replace(/^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(?=.{3,})/, '');
      if (!g.v[key]) { g.v[key] = { name: e._v.name, sub: e._v.sub, evs: [] }; g.order.push(key); venCnt++; }
      if (!g.v[key].sub && e._v.sub) g.v[key].sub = e._v.sub;
      g.v[key].evs.push(e);
    });
    var regKeys = regs.filter(function(r){ return groups[r]; });
    var h = '<table class="cs-tbl"><thead><tr><th class="cs-r">지역</th><th class="cs-v">파크골프장</th><th class="cs-e">경기명</th><th class="cs-d">날짜</th></tr></thead><tbody>';
    regKeys.forEach(function(r){
      var g = groups[r];
      g.order.sort(function(a, b){ return g.v[a].name.localeCompare(g.v[b].name, 'ko'); });
      var rn = g.order.reduce(function(s, k){ return s + g.v[k].evs.length; }, 0), first = true;
      g.order.forEach(function(k){
        var vv = g.v[k], vfirst = true;
        vv.evs.sort(function(a, b){ return a.starts_on < b.starts_on ? -1 : a.starts_on > b.starts_on ? 1 : 0; });
        vv.evs.forEach(function(e){
          var end = e.ends_on && e.ends_on > e.starts_on ? e.ends_on : e.starts_on, done = end < TODAY;
          h += '<tr' + (done ? ' class="done"' : '') + (first ? ' data-first="1"' : '') + '>';
          if (first) h += '<td class="cs-r" rowspan="' + rn + '"><strong>' + esc(r) + '</strong><span>' + rn + '건</span></td>';
          if (vfirst) h += '<td class="cs-v" rowspan="' + vv.evs.length + '"><strong>' + esc(vv.name) + '</strong>' + (vv.sub ? '<span>' + esc(vv.sub) + '</span>' : '') + '</td>';
          h += '<td class="cs-e"><a href="' + root + 'schedule.html?d=' + e.starts_on + '&e=' + e.id + '">' + esc(e.title) + '</a></td>'
            + '<td class="cs-d">' + dateTxt(e) + (done ? ' <em>끝남</em>' : '') + '</td></tr>';
          first = false; vfirst = false;
        });
      });
    });
    h += '</tbody></table>';
    return { html: h, ven: venCnt, reg: regKeys.length };
  }

  function render(){
    var q = st.q.replace(/\s+/g, '').toLowerCase();
    // 2026-12-10 사용자 "년도별로도 정리되게 해줘": 연도 단추(대회 시작일 기준) + '전체 연도'면 연도마다 따로 묶어 보여 줌
    var ycnt = {}; all.forEach(function(e){ var y = yearOf(e); ycnt[y] = (ycnt[y] || 0) + 1; });
    var years = Object.keys(ycnt).sort();
    if (st.y && !ycnt[st.y]) st.y = '';
    var byP = all.filter(function(e){
      if (st.y && yearOf(e) !== st.y) return false;
      var end = e.ends_on && e.ends_on > e.starts_on ? e.ends_on : e.starts_on;
      if (st.p === 'up') return end >= TODAY;
      if (st.p === 'end') return end < TODAY;
      return true;
    });
    var cnt = {}; byP.forEach(function(e){ cnt[e._r] = (cnt[e._r] || 0) + 1; });
    var regs = ORDER.filter(function(r){ return cnt[r]; }).concat(Object.keys(cnt).filter(function(r){ return ORDER.indexOf(r) < 0; }));
    if (st.r && !cnt[st.r]) st.r = '';
    var list = byP.filter(function(e){
      if (st.r && e._r !== st.r) return false;
      if (q && (e.title + ' ' + (e.place || '')).replace(/\s+/g, '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });

    var h = '<div class="chips cs-chips cs-years">' + [''].concat(years).map(function(y){
      return '<button type="button" data-y="' + y + '"' + (st.y === y ? ' class="on"' : '') + '>' + (y ? y + '년 <span>' + ycnt[y] + '</span>' : '전체 연도') + '</button>'; }).join('') + '</div>';
    h += '<div class="chips cs-chips">' + [['','전체'],['up','예정·진행 중'],['end','끝난 대회']].map(function(p){
      return '<button type="button" data-p="' + p[0] + '"' + (st.p === p[0] ? ' class="on"' : '') + '>' + p[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="chips cs-chips">' + [''].concat(regs).map(function(r){
      return '<button type="button" data-r="' + esc(r) + '"' + (st.r === r ? ' class="on"' : '') + '>' + (r ? esc(r) + ' <span>' + cnt[r] + '</span>' : '전 지역') + '</button>'; }).join('') + '</div>';
    h += '<form class="cs-find" role="search"><input type="search" id="cs-q" placeholder="대회 이름·구장 이름으로 찾기" value="' + esc(st.q) + '" aria-label="대회 현황 찾기"><button class="btn" type="submit">찾기</button>'
      + (st.q ? '<button class="btn line" type="button" data-clear="1">전체 보기</button>' : '') + '</form>';

    var allT = table(list, regs);
    h += '<p class="muted small cs-sum">' + (st.y ? st.y + '년 · ' : '') + (st.q ? '\'' + esc(st.q) + '\' 찾은 결과 · ' : '') + '대회 ' + list.length + '건 · 파크골프장 ' + allT.ven + '곳 · 지역 ' + allT.reg + '곳</p>';
    if (!list.length) { h += '<p class="muted card">해당하는 대회가 없습니다.</p>'; box.innerHTML = h; saveUrl(); return; }
    var ys = years.filter(function(y){ return list.some(function(e){ return yearOf(e) === y; }); });
    if (st.y || ys.length < 2) h += allT.html;
    else ys.forEach(function(y){
      var part = list.filter(function(e){ return yearOf(e) === y; }), t = table(part, regs);
      h += '<h2 class="cs-y">' + y + '년 <span>대회 ' + part.length + '건 · 파크골프장 ' + t.ven + '곳 · 지역 ' + t.reg + '곳</span></h2>' + t.html;
    });
    box.innerHTML = h;
    saveUrl();
  }
  function saveUrl(){
    var p = new URLSearchParams();
    if (st.y) p.set('y', st.y);
    if (st.p) p.set('p', st.p);
    if (st.r) p.set('r', st.r);
    if (st.q) p.set('q', st.q);
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }

  box.addEventListener('submit', function(e){ e.preventDefault(); var i = document.getElementById('cs-q'); st.q = (i && i.value || '').trim().slice(0, 40); render(); });
  box.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-y')) { st.y = b.getAttribute('data-y'); render(); }
    else if (b.hasAttribute('data-p')) { st.p = b.getAttribute('data-p'); render(); }
    else if (b.hasAttribute('data-r')) { st.r = b.getAttribute('data-r'); render(); }
    else if (b.hasAttribute('data-clear')) { st.q = ''; render(); }
  });

  // 2026-12-10 사용자 "파크골프교실, 시범운영, 휴장, 구장운영안내 연수는 대회현황에서 항상 빼줘": 경기가 아닌 일정은 제목으로 거름
  // (교실 = 파크골프교실·가족교실 등, 연수 = 지도자 연수 등. 인천 '연수구'는 빼지 않음)
  var SKIP = /교실|시범\s*운영|휴장|운영\s*안내|연수(?!구)/;
  function load(){
    sb.from('events').select('id,kind,title,starts_on,ends_on,region,place')
      .eq('kind', '대회').order('starts_on').limit(5000)
      .then(function(r){
        if (r.error) { box.innerHTML = '<p class="muted">대회 현황을 불러오지 못했습니다.</p>'; return; }
        all = (r.data || []).filter(function(e){ return e.starts_on && !SKIP.test(e.title || ''); });
        all.forEach(function(e){ e._r = regionOf(e); e._v = splitPlace(e.place); });
        render();
      });
  }
  box.innerHTML = '<p class="muted">대회 현황을 불러오는 중입니다.</p>';
  sb.from('venues').select('name,aliases,sido,sigungu').limit(5000).then(function(r){ VEN = r.data || []; buildSG(); load(); }, load);
})();
