// 대회 일정 화면 (schedule.html) + 첫 화면 오늘 일정 요약 (index.html)
// 데이터: Supabase events 표 (parkgolfnews.org 일정에서 매시간 자동으로 가져옴)
(function(){
  var box = document.getElementById('sched');
  if (!box || !window.sb) { if (box) box.innerHTML = '<p class="muted">일정을 불러올 수 없습니다.</p>'; return; }
  var compact = box.getAttribute('data-compact') === '1';
  var root = document.body.getAttribute('data-root') || '';
  var KINDS = ['대회','연습라운딩','접수'];
  var WD = ['일','월','화','수','목','금','토'];

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function kst(){ return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); }
  function ymd(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  function parse(s){ var p = s.split('-'); return new Date(+p[0], +p[1]-1, +p[2]); }
  function add(d, n){ var x = new Date(d); x.setDate(x.getDate()+n); return x; }
  function label(s){ var d = parse(s); return (d.getMonth()+1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function short(s){ var d = parse(s); return (d.getMonth()+1) + '/' + d.getDate(); }

  var q = new URLSearchParams(location.search);
  var st = { v: compact ? 'today' : (q.get('v') || 'today'), d: q.get('d') || ymd(kst()), k: q.get('k') || '', r: q.get('r') || '' };

  function range(){
    var d = parse(st.d);
    if (st.v === 'week') { var mon = add(d, -((d.getDay()+6)%7)); return [ymd(mon), ymd(add(mon,6))]; }
    if (st.v === 'month') { return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), ymd(new Date(d.getFullYear(), d.getMonth()+1, 0))]; }
    return [st.d, st.d];
  }
  function title(){
    var r = range(), d = parse(st.d);
    if (st.v === 'week') return label(r[0]) + ' ~ ' + label(r[1]);
    if (st.v === 'month') return d.getFullYear() + '년 ' + (d.getMonth()+1) + '월';
    return label(st.d) + (st.d === ymd(kst()) ? ' 오늘' : '');
  }
  function move(n){
    var d = parse(st.d);
    if (st.v === 'week') d = add(d, 7*n);
    else if (st.v === 'month') d = new Date(d.getFullYear(), d.getMonth()+n, 1);
    else d = add(d, n);
    st.d = ymd(d); load();
  }
  function saveUrl(){
    if (compact) return;
    var p = new URLSearchParams();
    if (st.v !== 'today') p.set('v', st.v);
    if (st.d !== ymd(kst())) p.set('d', st.d);
    if (st.k) p.set('k', st.k);
    if (st.r) p.set('r', st.r);
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }

  // 해외 장소는 구글 지도로 보여 줌 (2026-11-27 사용자 "해외는 구글지도를 연결해서 보여줘")
  var ABROAD = /중국|일본|태국|베트남|하이난|웨이하이|오키나와|해외|필리핀|라오스|캄보디아|몽골|대만|타이완|말레이시아|인도네시아|싱가포르|괌|사이판|호주|뉴질랜드|미국|캐나다|하와이|홋카이도|후쿠오카|오사카|도쿄|규슈|큐슈|다낭|나트랑|하노이|호치민|푸꾸옥|파타야|방콕|치앙마이|나콘사완|칭다오|청도|상하이|베이징|대련|다롄|하얼빈|연태|옌타이|세부|클락|마닐라|비엔티안|울란바토르/;
  // 해외 구분 (2026-12-09 사용자 "해외도 구분해서 볼수 있게", "지역단추에도 만들어주고 전체에서도 만들어줘"): 장소(없으면 제목)가 해외면 '해외'
  function isAbroad(e){ return ABROAD.test(e.place || '') || (!e.place && ABROAD.test(e.title || '')); }
  var ABTAG = '<span class="reg ab">해외</span>';
  function googleMap(place){
    // 구글에 한국어 이름이 없는 해외 구장 (2026-12-02 사용자 "중국 산둥성 위해 유공도파크골프장을 구글지도로 바꿔줘"): 이름 바꾸는 목록은 navi.js GFIX 한 곳
    var fx = (window.pgnNavi && pgnNavi.gfix && pgnNavi.gfix(place)) || (/유공도/.test(place) ? '刘公岛' : null);
    if (fx) return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(fx);
    var parts = place.split(/\s*\/\s*/), q = parts.filter(function(s){ return ABROAD.test(s); })[0] || place;
    q = q.replace(/\s*[(（][^)）]*(출발|집결|공항|터미널|이용|훼리|카운터)[^)）]*[)）]/g, '').replace(/\s*(출발|도착|일원|일대)\s*$/, '').trim();
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }
  function placeLinks(e){
    if (!e.place) return '';
    if (/온라인|전화 ?접수|홈페이지/.test(e.place)) return '<div class="ev-place">' + esc(e.place) + '</div>';
    if (ABROAD.test(e.place)) return '<div class="ev-place">' + esc(e.place)
      + ' <a class="mapbtn gg" href="' + esc(googleMap(e.place)) + '">구글 지도</a></div>';
    var m = e.place.match(/^(.+?)\s*\((.+)\)\s*$/);
    var vv = venueOf(e.place);
    var base = vv ? root + 'place.html?n=' + encodeURIComponent(vv.name) + '&lat=' + vv.lat + '&lng=' + vv.lng
      : root + 'place.html?n=' + encodeURIComponent(m ? m[1] : e.place) + (m ? '&a=' + encodeURIComponent(m[2]) : '');
    return '<div class="ev-place">' + esc(e.place)
      + ' <a class="mapbtn nv" href="' + base + '&go=naver">네이버</a>'
      + '<a class="mapbtn kk" href="' + base + '&go=kakao">카카오</a></div>';
  }
  function dateText(e){
    if (e.ends_on && e.ends_on !== e.starts_on) return short(e.starts_on) + ' ~ ' + short(e.ends_on);
    return short(e.starts_on);
  }
  function card(e){
    var tag = e.kind === '연습라운딩' ? '연습' : e.kind;
    var right = e.kind === '접수' ? ('마감 ' + short(e.ends_on || e.starts_on)) : dateText(e);
    return '<div class="ev k-' + esc(e.kind) + '">'
      + '<div class="ev-top"><span class="tag">' + esc(tag) + '</span>'
      + (e.region ? '<span class="reg">' + esc(e.region) + '</span>' : '') + (isAbroad(e) ? ABTAG : '')
      + '<span class="ev-date">' + right + '</span></div>'
      + '<a href="#" class="ev-title" data-id="' + e.id + '">' + esc(e.title) + '</a>'
      + placeLinks(e)
      + '</div>';
  }

  var rows = [], VEN = [];
  var OPEN = compact ? null : q.get('e');
  var OPEN_T = compact ? null : q.get('t');   // 뉴스레터에서 일정 제목을 누르면 schedule.html?d=날짜&t=제목 으로 와서 그 일정 본문(자세히 보기 창)을 바로 엶 (2026-11-29 사용자 "뉴스레터의 기사를 누르면 해당기사 본문을 열게 해줘 항상")   // search.html 등에서 schedule.html?d=날짜&e=일정번호 로 오면 그 일정 자세히 보기 창을 바로 엶 (2026-11-27)
  // 구장 표의 좌표: 장소 글자에 구장 이름이 들어 있으면 그 좌표로 길안내
  function norm(s){ return String(s || '').replace(/\s+/g, ''); }
  function venueOf(place){
    var p = norm(place), best = null;
    var bl = 0;
    VEN.forEach(function(v){ [v.name].concat(v.aliases || []).forEach(function(nm){ var n = norm(nm); if (n.replace(/(파크골프장|파크골프구장|파크골프|구장)$/, '').length < 2) return;   // '파크골프장'처럼 이름만 흔한 구장은 엉뚱한 곳으로 가므로 제외 (2026-11-27)
      if (n.length >= 4 && p.indexOf(n) >= 0 && n.length > bl) { best = v; bl = n.length; } }); });   // 구장 표의 다른 이름(aliases)도 같은 구장으로 봄 (2026-11-29, 예: 회천파크골프장)
    return best;
  }
  function render(){
    var list = rows.filter(function(e){
      var okK = !st.k || (st.k === '해외' ? isAbroad(e) : e.kind === st.k);
      var okR = !st.r || (st.r === '해외' ? isAbroad(e) : e.region === st.r);
      return okK && okR; });
    var regions = [];
    rows.forEach(function(e){ if (e.region && regions.indexOf(e.region) < 0) regions.push(e.region); });
    regions.sort();
    if (rows.some(isAbroad)) regions.push('해외');
    var h = '';
    if (!compact) {
      h += '<div class="sch-tabs">' + [['today','하루'],['week','주간'],['month','월간']].map(function(t){
        return '<button data-v="' + t[0] + '"' + (st.v === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>';
      h += '<div class="sch-nav"><button data-m="-1">◀</button><strong>' + title() + '</strong><button data-m="1">▶</button>'
        + (st.d !== ymd(kst()) ? '<button data-today="1" class="small">오늘로</button>' : '')
        + '<button data-pick="1" class="small pk-open">날짜·월 찾기</button></div>';
      h += '<div class="chips">' + [''].concat(KINDS, ['해외']).map(function(k){
        return '<button data-k="' + k + '"' + (st.k === k ? ' class="on"' : '') + '>' + (k || '전체') + '</button>'; }).join('') + '</div>';
      if (regions.length) h += '<div class="chips reg-chips">' + [''].concat(regions).map(function(r){
        return '<button data-r="' + esc(r) + '"' + (st.r === r ? ' class="on"' : '') + '>' + (r ? esc(r) : '전 지역') + '</button>'; }).join('') + '</div>';
    }
    var games = list.filter(function(e){ return e.kind !== '접수'; });
    var regs = list.filter(function(e){ return e.kind === '접수'; })
      .sort(function(a,b){ return (a.ends_on || a.starts_on) < (b.ends_on || b.starts_on) ? -1 : 1; });
    if (!list.length) h += '<p class="muted card">이 기간에 등록된 일정이 없습니다.</p>';
    if (games.length) {
      if (st.v === 'today' || compact) {
        h += '<h2 class="sec">대회·연습 <span>' + games.length + '건</span></h2><div class="evs">' + games.map(card).join('') + '</div>';
      } else {
        var byDay = {};
        games.forEach(function(e){
          var s = e.starts_on < range()[0] ? range()[0] : e.starts_on;
          (byDay[s] = byDay[s] || []).push(e);
        });
        Object.keys(byDay).sort().forEach(function(d){
          h += '<h2 class="sec">' + label(d) + ' <span>' + byDay[d].length + '건</span></h2><div class="evs">' + byDay[d].map(card).join('') + '</div>';
        });
      }
    }
    if (regs.length && !compact) h += '<h2 class="sec">접수 중 <span>' + regs.length + '건, 마감 빠른 순</span></h2><div class="evs">' + regs.map(card).join('') + '</div>';
    if (compact) {
      if (regs.length) h += '<p class="muted">접수 중인 대회 ' + regs.length + '건</p>';
      h += '<p><a class="btn line" href="' + root + 'schedule.html">전체 일정 보기</a></p>';
    }
    box.innerHTML = h;
    saveUrl();
    if (OPEN || OPEN_T) {
      var oe = OPEN ? rows.filter(function(x){ return String(x.id) === String(OPEN); })[0] : null;
      if (!oe && OPEN_T) { var tt = norm(OPEN_T).replace(/[()（）·,.]/g, ''), nt = function(x){ return norm(x.title).replace(/[()（）·,.]/g, ''); };
        var bare = function(s){ return norm(String(s || '').replace(/[(（][^)）]*[)）]/g, '')).replace(/[·,.]/g, ''); }, tb = bare(OPEN_T);
        oe = rows.filter(function(x){ return nt(x) === tt; })[0] || rows.filter(function(x){ var a = nt(x); return a && (a.indexOf(tt) >= 0 || tt.indexOf(a) >= 0); })[0]
          || rows.filter(function(x){ var b = bare(x.title); return b && tb && (b.indexOf(tb) >= 0 || tb.indexOf(b) >= 0); })[0]; }
      OPEN = OPEN_T = null; if (oe) popup(oe);
    }
  }

  function load(){
    var r = range();
    box.innerHTML = '<p class="muted">일정을 불러오는 중입니다…</p>';
    sb.from('events').select('id,kind,title,starts_on,ends_on,region,place,link,detail')
      .lte('starts_on', r[1])
      .or('ends_on.gte.' + r[0] + ',and(ends_on.is.null,starts_on.gte.' + r[0] + ')')
      .order('starts_on').limit(1000)
      .then(function(res){
        if (res.error) { box.innerHTML = '<p class="muted">일정을 불러오지 못했습니다.</p>'; return; }
        rows = res.data || [];
        render();
      });
  }

  // 자세히 보기 창
  function popup(e){
    var m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = '<div class="modal-box"><button class="modal-x" aria-label="닫기">×</button>'
      + '<div class="ev-top"><span class="tag">' + esc(e.kind) + '</span>' + (e.region ? '<span class="reg">' + esc(e.region) + '</span>' : '') + (isAbroad(e) ? ABTAG : '') + '</div>'
      + '<h3>' + esc(e.title) + '</h3>'
      + '<p><b>날짜</b> ' + label(e.starts_on) + (e.ends_on && e.ends_on !== e.starts_on ? ' ~ ' + label(e.ends_on) : '') + '</p>'
      + (e.place ? '<p><b>장소</b></p>' + placeLinks(e) : '')
      + (e.detail ? '<p class="detail">' + esc(e.detail).replace(/\n/g,'<br>') + '</p>' : '')
      + (e.link ? '<p><a class="btn" href="' + esc(e.link) + '">접수·안내 페이지</a></p>' : '')
      // 공유 (2026-12-02 사용자 "대회 연습 접수 세부페이지에서 공유를 할수있게 해줘 밴드카카오에"): 이 일정 자세히 보기 창을 바로 여는 주소로 공유
      + (window.PGS_SHARE ? '<div class="ev-share"><button type="button" class="btn line" data-esh="kakao"><span class="si kk">K</span>카카오톡 공유</button><button type="button" class="btn line" data-esh="band"><span class="si bd">b</span>밴드 공유</button><button type="button" class="btn line" data-esh="copy">주소 복사</button></div>' : '')
      + '</div>';
    m.addEventListener('click', function(ev){ if (ev.target === m || ev.target.classList.contains('modal-x')) m.remove(); });
    if (window.PGS_SHARE) {
      if (PGS_SHARE.load) PGS_SHARE.load();
      var shUrl = location.origin + location.pathname + '?d=' + e.starts_on + '&e=' + e.id;
      var when = short(e.starts_on) + (e.ends_on && e.ends_on !== e.starts_on ? ' ~ ' + short(e.ends_on) : '');
      var line = (e.kind === '접수' ? '접수 ' : e.kind + ' ') + when + (e.place ? ' · ' + e.place : '');
      var info = { title: e.title, desc: line.length > 60 ? line.slice(0, 59) + '…' : line, img: PGS_SHARE.img ? PGS_SHARE.img() : location.origin + '/assets/img/share.jpg?v=6', og: true, url: shUrl,
        bandText: '[파크골프세계] ' + e.title + '\n' + line };
      m.addEventListener('click', function(ev){
        var b = ev.target.closest('button[data-esh]'); if (!b) return;
        var k = b.getAttribute('data-esh');
        if (k === 'kakao') PGS_SHARE.kakao(info); else if (k === 'band') PGS_SHARE.band(info); else PGS_SHARE.copy(shUrl);
      });
    }
    document.body.appendChild(m);
    if (window.PGS_AUTOLINK) PGS_AUTOLINK(m.querySelector('.modal-box'));
  }

  // 특정일·특정월 찾기 (2026-12-08 사용자 "특정일 검색을 할 수 있게 만들어줘", "특정월도")
  // 브라우저 기본 달력(OS 글꼴로 그려짐) 대신 사이트가 직접 그리는 달력 (글꼴은 페이지 글꼴 Pretendard 그대로)
  var pk = null;
  function pkOpen(){
    var d = parse(st.d);
    pk = { y: d.getFullYear(), m: d.getMonth(), cnt: {}, key: '' };
    var m = document.createElement('div');
    m.className = 'modal'; m.id = 'sch-pk';
    m.innerHTML = '<div class="modal-box pk-box"></div>';
    m.addEventListener('click', function(ev){
      if (ev.target === m || ev.target.classList.contains('modal-x')) { pkClose(); return; }
      var b = ev.target.closest('button'); if (!b || !pk) return;
      if (b.hasAttribute('data-py')) { pk.y += +b.getAttribute('data-py'); pkDraw(); pkCount(); }
      else if (b.hasAttribute('data-pm')) { pk.m = +b.getAttribute('data-pm'); pkDraw(); pkCount(); }
      else if (b.hasAttribute('data-pd')) { st.v = 'today'; st.d = b.getAttribute('data-pd'); pkClose(); load(); }
      else if (b.hasAttribute('data-pmonth')) { st.v = 'month'; st.d = ymd(new Date(pk.y, pk.m, 1)); pkClose(); load(); }
    });
    document.body.appendChild(m);
    document.addEventListener('keydown', pkKey);
    pkDraw(); pkCount();
  }
  function pkKey(ev){ if (ev.key === 'Escape') pkClose(); }
  function pkClose(){ var el = document.getElementById('sch-pk'); if (el) el.remove(); pk = null; document.removeEventListener('keydown', pkKey); }
  function pkDraw(){
    var box2 = document.querySelector('#sch-pk .pk-box'); if (!box2 || !pk) return;
    var y = pk.y, mo = pk.m, today = ymd(kst());
    var h = '<button class="modal-x" aria-label="닫기">×</button><h3>날짜·월 찾기</h3>'
      + '<div class="pk-year"><button data-py="-1" aria-label="이전 해">◀</button><strong>' + y + '년</strong><button data-py="1" aria-label="다음 해">▶</button></div>'
      + '<div class="pk-months">';
    for (var i = 0; i < 12; i++) h += '<button data-pm="' + i + '"' + (i === mo ? ' class="on"' : '') + '>' + (i+1) + '월</button>';
    h += '</div><div class="pk-mhead"><strong>' + y + '년 ' + (mo+1) + '월</strong><button data-pmonth="1">이 달 전체 일정 보기</button></div>'
      + '<div class="pk-cal">' + WD.map(function(w, i){ return '<span class="wd' + (i === 0 ? ' sun' : i === 6 ? ' sat' : '') + '">' + w + '</span>'; }).join('');
    var first = new Date(y, mo, 1), last = new Date(y, mo+1, 0).getDate();
    for (var k = 0; k < first.getDay(); k++) h += '<span></span>';
    for (var dd = 1; dd <= last; dd++) {
      var ds = ymd(new Date(y, mo, dd)), wd = new Date(y, mo, dd).getDay(), c = pk.cnt[ds] || 0;
      var cls = [wd === 0 ? 'sun' : wd === 6 ? 'sat' : '', ds === today ? 'td' : '', (ds === st.d && st.v === 'today') ? 'sel' : ''].filter(Boolean).join(' ');
      h += '<button data-pd="' + ds + '"' + (cls ? ' class="' + cls + '"' : '') + ' aria-label="' + label(ds) + (c ? ' 대회·연습 ' + c + '건' : '') + '">' + dd + (c ? '<i>' + c + '건</i>' : '') + '</button>';
    }
    h += '</div><p class="muted pk-help">날짜를 누르면 그날 일정, "이 달 전체 일정 보기"를 누르면 그 달 일정을 봅니다. 숫자 아래는 그날 대회·연습 건수입니다.</p>';
    box2.innerHTML = h;
  }
  function pkCount(){
    if (!pk) return;
    var y = pk.y, mo = pk.m, a = ymd(new Date(y, mo, 1)), b = ymd(new Date(y, mo+1, 0)), key = a;
    pk.key = key;
    sb.from('events').select('kind,starts_on,ends_on').neq('kind', '접수')
      .lte('starts_on', b)
      .or('ends_on.gte.' + a + ',and(ends_on.is.null,starts_on.gte.' + a + ')')
      .limit(1000)
      .then(function(res){
        if (!pk || pk.key !== key || res.error) return;
        var cnt = {};
        (res.data || []).forEach(function(e){
          var s = e.starts_on < a ? a : e.starts_on, en = e.ends_on && e.ends_on > e.starts_on ? e.ends_on : e.starts_on;
          if (en > b) en = b;
          for (var d = parse(s); ymd(d) <= en; d = add(d, 1)) { var k = ymd(d); cnt[k] = (cnt[k] || 0) + 1; }
        });
        pk.cnt = cnt; pkDraw();
      });
  }

  box.addEventListener('click', function(ev){
    var t = ev.target.closest('button,a.ev-title');
    if (!t) return;
    if (t.classList.contains('ev-title')) {
      ev.preventDefault();
      var e = rows.filter(function(x){ return String(x.id) === t.getAttribute('data-id'); })[0];
      if (e) popup(e);
      return;
    }
    if (t.hasAttribute('data-v')) { st.v = t.getAttribute('data-v'); load(); }
    else if (t.hasAttribute('data-m')) move(+t.getAttribute('data-m'));
    else if (t.hasAttribute('data-today')) { st.d = ymd(kst()); load(); }
    else if (t.hasAttribute('data-pick')) pkOpen();
    else if (t.hasAttribute('data-k')) { st.k = t.getAttribute('data-k'); render(); }
    else if (t.hasAttribute('data-r')) { st.r = t.getAttribute('data-r'); render(); }
  });

  sb.from('venues').select('name,lat,lng,aliases').not('lat', 'is', null).limit(2000).then(function(r){ VEN = r.data || []; load(); }, load);
})();
