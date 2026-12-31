// 관리자 화면: 오늘 요약 / 승인 대기 / 댓글 관리 / 회원
(function(){
  if (!window.sb) return;
  var root = PGS.root, esc = PGS.esc, box = document.getElementById('admin');
  var TABS = [['home','오늘 요약'],['uploads','오늘 업로드현황'],['pending','승인 대기'],['comments','댓글 관리'],['members','회원'],['venues','구장'],['stats','통계'],['settings','설정']];
  function todayStart(){ var d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - 9 * 3600 * 1000).toISOString(); }
  function cnt(q){ return q.then(function(r){ return r.count || 0; }); }
  var me = {};

  function shell(tab){
    box.innerHTML = '<div class="sch-tabs adm-tabs">' + TABS.map(function(t){ return '<button data-tab="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '<span class="badge" id="b-' + t[0] + '"></span></button>'; }).join('') + '</div><div id="adm-body"><p class="muted">불러오는 중입니다…</p></div>';
    badges();
  }
  function badges(){
    cnt(sb.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'pending')).then(function(n){ var b = document.getElementById('b-pending'); if (b) b.textContent = n ? n : ''; });
  }
  function go(tab){ location.hash = tab; }
  function body(){ return document.getElementById('adm-body'); }

  /* 오늘 요약 */
  function home(){
    var t0 = todayStart();
    Promise.all([
      cnt(sb.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
      cnt(sb.from('comments').select('id', { count: 'exact', head: true }).gte('created_at', t0)),
      cnt(sb.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', t0)),
      cnt(sb.from('joins').select('id', { count: 'exact', head: true }).gte('created_at', t0)),
      cnt(sb.from('posts').select('id', { count: 'exact', head: true }).gte('created_at', t0)),
      cnt(sb.from('profiles').select('id', { count: 'exact', head: true })),
      cnt(sb.from('articles').select('id', { count: 'exact', head: true })),
      cnt(sb.from('venues').select('id', { count: 'exact', head: true }).is('lat', null)),
      sb.from('sync_log').select('kind,note,rows_upserted,created_at').in('kind', ['apply','news_apply']).order('id', { ascending: false }).limit(2)
    ]).then(function(v){
      var cards = [['승인 대기 칼럼', v[0], 'pending', v[0] > 0], ['오늘 새 댓글', v[1], 'comments'], ['오늘 새 회원', v[2], 'members'], ['오늘 새 조인글', v[3], ''], ['오늘 새 게시글', v[4], '']];
      var sync = (v[8].data || []).map(function(s){ return (s.kind === 'apply' ? '일정' : '기사') + ' ' + PGS.when(s.created_at) + ' (' + esc(s.note) + (s.rows_upserted != null ? ', ' + s.rows_upserted + '건' : '') + ')'; }).join(' / ');
      body().innerHTML = '<div class="adm-cards">' + cards.map(function(c){
        return '<a class="adm-card' + (c[3] ? ' warn' : '') + '" href="' + (c[2] ? '#' + c[2] : (c[0].indexOf('조인') >= 0 ? root + 'join.html' : '#uploads')) + '"' + (c[0] === '오늘 새 게시글' ? ' data-ukgo="게시글"' : '') + '><span>' + c[0] + '</span><b>' + c[1] + '</b></a>'; }).join('') + '</div>'
        + '<div class="card small"><p>전체 회원 <b>' + v[5] + '</b>명 · 기사 <b>' + v[6] + '</b>건 · 좌표 없는 구장 <b>' + v[7] + '</b>곳</p>'
        + '<p class="muted">최근 자동 가져오기: ' + (sync || '기록 없음') + '</p></div>';
    });
  }

  /* 승인 대기 (독자칼럼) */
  function pending(){
    sb.from('posts').select('id,title,body,author_id,created_at,image_url,status,admin_note').eq('board', 'column').in('status', ['pending','rejected']).order('created_at', { ascending: false }).then(function(r){
      var rows = r.data || [];
      PGS.nicks(rows.map(function(p){ return p.author_id; })).then(function(nk){
        var pend = rows.filter(function(p){ return p.status === 'pending'; }), rej = rows.filter(function(p){ return p.status === 'rejected'; });
        var h = pend.length ? pend.map(function(p){
          return '<div class="card adm-post" data-id="' + p.id + '"><div class="ev-top"><span class="tag pend">승인 대기</span><span class="muted small">' + esc(nk[p.author_id]) + ' · ' + PGS.when(p.created_at) + '</span></div>'
            + '<h3>' + esc(p.title) + '</h3><div class="adm-preview">' + (p.image_url ? '<img src="' + esc(p.image_url) + '" alt="">' : '') + PGS.postHtml(p.body) + '</div>'
            + '<div class="post-act"><button class="btn" data-pub="' + p.id + '">싣기</button><button class="btn line" data-rej="' + p.id + '">돌려보내기</button><a class="btn line" href="' + root + 'post.html?id=' + p.id + '">글 화면에서 보기</a></div><div class="rej-box"></div></div>'; }).join('')
          : '<p class="card muted">승인을 기다리는 칼럼이 없습니다.</p>';
        if (rej.length) h += '<h2 class="sec">돌려보낸 칼럼 <span>' + rej.length + '건</span></h2><ul class="posts">' + rej.map(function(p){ return '<li><a href="' + root + 'post.html?id=' + p.id + '"><strong>' + esc(p.title) + '</strong><span class="muted small">' + esc(nk[p.author_id]) + ' · ' + PGS.when(p.created_at) + (p.admin_note ? ' · 사유: ' + esc(p.admin_note) : '') + '</span></a></li>'; }).join('') + '</ul>';
        body().innerHTML = h;
      });
    });
  }

  /* 댓글 관리 */
  function comments(){
    sb.from('comments').select('id,target_type,target_id,body,author_id,author_name,created_at,is_hidden').order('created_at', { ascending: false }).limit(100).then(async function(r){
      var rows = r.data || [];
      var aIds = rows.filter(function(c){ return c.target_type === 'article'; }).map(function(c){ return c.target_id; });
      var pIds = rows.filter(function(c){ return c.target_type === 'post'; }).map(function(c){ return c.target_id; });
      var res = await Promise.all([PGS.nicks(rows.map(function(c){ return c.author_id; })),
        aIds.length ? sb.from('articles').select('id,title').in('id', aIds) : { data: [] },
        pIds.length ? sb.from('posts').select('id,title').in('id', pIds) : { data: [] }]);
      var nk = res[0], T = {};
      (res[1].data || []).forEach(function(a){ T['article' + a.id] = a.title; });
      (res[2].data || []).forEach(function(p){ T['post' + p.id] = p.title; });
      body().innerHTML = '<p class="muted small">최근 댓글 100개까지 보여 드립니다. 숨긴 댓글은 다른 사람에게 보이지 않습니다.</p>' + (rows.length ? '<ul class="cmts">' + rows.map(function(c){
        var href = root + (c.target_type === 'article' ? 'article.html' : 'post.html') + '?id=' + c.target_id;
        return '<li class="cmt' + (c.is_hidden ? ' hidden-c' : '') + '"><div class="cmt-top"><b>' + esc(c.author_name || nk[c.author_id]) + '</b><span class="muted small">' + PGS.when(c.created_at) + (c.is_hidden ? ' · 숨김' : '') + '</span>'
          + '<span class="cmt-act"><button data-hide="' + c.id + '" data-v="' + (c.is_hidden ? '0' : '1') + '">' + (c.is_hidden ? '보이기' : '숨기기') + '</button><button data-cdel="' + c.id + '">지우기</button></span></div>'
          + '<div class="cmt-body">' + PGS.text(c.body) + '</div><a class="small" href="' + href + '">' + (c.target_type === 'article' ? '기사' : '게시글') + ': ' + esc(T[c.target_type + c.target_id] || '(지워진 글)') + '</a></li>'; }).join('') + '</ul>' : '<p class="card muted">아직 댓글이 없습니다.</p>');
    });
  }

  /* 회원 */
  var MEM = [];
  function members(){
    sb.rpc('admin_members').then(function(r){
      if (r.error) { body().innerHTML = '<p class="form-msg err">회원 목록을 불러오지 못했습니다. (' + esc(r.error.message) + ')</p>'; return; }
      MEM = r.data || [];
      body().innerHTML = '<div class="board-top"><input id="mq" type="search" class="adm-search" placeholder="별명·이메일·휴대폰·지역으로 찾기"><span class="row"><button class="btn line" data-csv="email">뉴스레터 이메일 명단</button><button class="btn line" data-csv="kakao">뉴스레터 카카오톡 명단</button></span></div><div id="mlist"></div>';
      drawMembers('');
    });
  }
  function drawMembers(k){
    var L = MEM.filter(function(m){ return !k || [m.nickname, m.email, m.phone, m.region_sido, m.region_sigungu].join(' ').indexOf(k) >= 0; });
    var RN = { member: '일반', editor: '편집자', admin: '관리자' };
    document.getElementById('mlist').innerHTML = '<p class="muted small">' + L.length + '명 (전체 ' + MEM.length + '명)</p><div class="evs">' + L.map(function(m){
      var self = me.user && m.id === me.user.id;
      return '<div class="ev mem"><div class="ev-top"><span class="tag' + (m.role === 'member' ? ' pend' : '') + '">' + RN[m.role] + '</span>' + (m.confirmed ? '' : '<span class="reg">메일 확인 전</span>') + '<span class="ev-date">가입 ' + PGS.when(m.created_at) + '</span></div>'
        + '<strong>' + esc(m.nickname) + '</strong><div class="small">' + esc(m.email) + '</div>'
        + '<div class="small">' + (m.phone ? '<a class="pgtel" href="tel:' + m.phone.replace(/\D/g,'') + '">' + esc(m.phone) + '</a> · ' : '') + esc((m.region_sido || '') + ' ' + (m.region_sigungu || '')) + '</div>'
        + '<div class="small muted">뉴스레터 ' + ([m.newsletter_email ? '이메일' : '', m.newsletter_kakao ? '카카오톡' : ''].filter(Boolean).join('·') || '안 받음') + ' · 최근 로그인 ' + (m.last_sign_in_at ? PGS.when(m.last_sign_in_at) : '없음') + '</div>'
        + (self ? '<div class="small muted">본인 계정 (등급 변경 불가)</div>' : '<div class="row role-row">' + ['member','editor','admin'].map(function(r){ return '<button class="btn small-btn' + (m.role === r ? '' : ' line') + '" data-role="' + r + '" data-uid="' + m.id + '"' + (m.role === r ? ' disabled' : '') + '>' + RN[r] + '</button>'; }).join('') + '</div>')
        + '</div>'; }).join('') + '</div>';
  }
  function csv(kind){
    var L = MEM.filter(function(m){ return kind === 'email' ? m.newsletter_email : m.newsletter_kakao; });
    var head = kind === 'email' ? ['별명','이메일','지역','가입일'] : ['별명','휴대폰','지역','가입일'];
    var lines = [head].concat(L.map(function(m){ return [m.nickname, kind === 'email' ? m.email : (m.phone || ''), (m.region_sido || '') + ' ' + (m.region_sigungu || ''), (m.created_at || '').slice(0,10)]; }))
      .map(function(r){ return r.map(function(x){ return '"' + String(x == null ? '' : x).replace(/"/g,'""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines], { type: 'text/csv;charset=utf-8' }));
    a.download = '파크골프세계_뉴스레터_' + (kind === 'email' ? '이메일' : '카카오톡') + '_' + new Date().toISOString().slice(0,10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  box.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) go(b.dataset.tab);
    if (b.dataset.pub) sb.from('posts').update({ status: 'published', admin_note: null }).eq('id', b.dataset.pub).then(function(){ pending(); badges(); });
    if (b.dataset.rej) {
      var rb = b.closest('.adm-post').querySelector('.rej-box');
      rb.innerHTML = '<div class="form wide"><label>돌려보내는 이유 (글쓴이에게만 보임)<textarea rows="2" maxlength="300" id="rj-' + b.dataset.rej + '"></textarea></label><span class="row"><button class="btn danger" data-rejok="' + b.dataset.rej + '">돌려보내기</button><button class="btn line" data-rejno="1">취소</button></span></div>';
    }
    if (b.dataset.rejno) b.closest('.rej-box').innerHTML = '';
    if (b.dataset.rejok) { var note = document.getElementById('rj-' + b.dataset.rejok).value.trim();
      sb.from('posts').update({ status: 'rejected', admin_note: note || null }).eq('id', b.dataset.rejok).then(function(){ pending(); badges(); }); }
    if (b.dataset.hide) sb.from('comments').update({ is_hidden: b.dataset.v === '1' }).eq('id', b.dataset.hide).then(comments);
    if (b.dataset.cdel) { var li = b.closest('li'); if (!li.querySelector('.cmt-ask')) li.insertAdjacentHTML('beforeend', '<div class="cmt-ask">이 댓글을 지울까요? <button data-cdelok="' + b.dataset.cdel + '">지우기</button><button data-cdelno="1">취소</button></div>'); }
    if (b.dataset.cdelno) b.closest('.cmt-ask').remove();
    if (b.dataset.cdelok) sb.from('comments').delete().eq('id', b.dataset.cdelok).then(comments);
    if (b.dataset.role) sb.rpc('admin_set_role', { uid: b.dataset.uid, r: b.dataset.role }).then(function(r){ if (r.error) { b.closest('.mem').insertAdjacentHTML('beforeend', '<p class="form-msg err">' + esc(r.error.message) + '</p>'); return; } members(); });
    if (b.dataset.csv) csv(b.dataset.csv);
    if (b.dataset.vonly) { vst.only = b.dataset.vonly; venues(); }
    if (b.dataset.vnew) editVenue(null);
    if (b.dataset.vedit) editVenue(VEN.filter(function(v){ return String(v.id) === b.dataset.vedit; })[0]);
    if (b.dataset.days) { sdays = Number(b.dataset.days); stats(); }
  });
  box.addEventListener('input', function(e){ if (e.target.id === 'mq') drawMembers(e.target.value.trim()); if (e.target.id === 'vq2') { vst.k = e.target.value; drawVenues(); } });

  /* ---- 구장 ---- */
  var GEO = 'https://rzteighnvqroxuqqwhov.supabase.co/functions/v1/geo';
  var SIDO = ['강원','경기','경남','경북','광주','대구','대전','부산','서울','세종','울산','인천','전남','전북','제주','충남','충북'];
  function geo(qs){ return fetch(GEO, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'geo', q: qs }) }).then(function(r){ return r.json(); }).catch(function(){ return {}; }); }
  // 지도에서 눌러 위치 고르기 (OpenStreetMap 지도 조각, 직접 그림)
  function pickMap(el, lat, lng, onPick){
    var z = lat ? 16 : 7, c = { lat: lat || 36.3, lng: lng || 127.8 }, pin = lat ? { lat: lat, lng: lng } : null;
    function X(o, zz){ return (o + 180) / 360 * 256 * Math.pow(2, zz); }
    function Y(a, zz){ var s = Math.sin(a * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, zz); }
    function LNG(x, zz){ return x / (256 * Math.pow(2, zz)) * 360 - 180; }
    function LAT(y, zz){ var n = Math.PI - 2 * Math.PI * y / (256 * Math.pow(2, zz)); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); }
    el.innerHTML = '<div class="pm-zoom"><button type="button" data-z="1">+</button><button type="button" data-z="-1">−</button></div><div class="pm-attr">© OpenStreetMap contributors</div><div class="pm-tiles"></div>';
    var tl = el.querySelector('.pm-tiles');
    function draw(){
      var W = el.clientWidth, H = el.clientHeight, cx = X(c.lng, z), cy = Y(c.lat, z), L = cx - W / 2, T = cy - H / 2, n = Math.pow(2, z), h = '';
      for (var tx = Math.floor(L / 256); tx <= Math.floor((L + W) / 256); tx++) for (var ty = Math.floor(T / 256); ty <= Math.floor((T + H) / 256); ty++) {
        if (ty < 0 || ty >= n) continue;
        h += '<img src="https://tile.openstreetmap.org/' + z + '/' + (((tx % n) + n) % n) + '/' + ty + '.png" style="left:' + (tx * 256 - L) + 'px;top:' + (ty * 256 - T) + 'px" alt="">';
      }
      if (pin) h += '<div class="pm-pin" style="left:' + (X(pin.lng, z) - L) + 'px;top:' + (Y(pin.lat, z) - T) + 'px"></div>';
      tl.innerHTML = h;
    }
    var drag = null;
    el.addEventListener('pointerdown', function(e){ if (e.target.closest('.pm-zoom')) return; drag = { x: e.clientX, y: e.clientY, cx: X(c.lng, z), cy: Y(c.lat, z), moved: false }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', function(e){ if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; if (drag.moved) { c = { lng: LNG(drag.cx - dx, z), lat: LAT(drag.cy - dy, z) }; draw(); } });
    el.addEventListener('pointerup', function(e){
      if (!drag) return; var d = drag; drag = null; if (d.moved) return;
      var r = el.getBoundingClientRect(), L = X(c.lng, z) - el.clientWidth / 2, T = Y(c.lat, z) - el.clientHeight / 2;
      pin = { lng: +LNG(L + e.clientX - r.left, z).toFixed(7), lat: +LAT(T + e.clientY - r.top, z).toFixed(7) }; draw(); onPick(pin);
    });
    el.addEventListener('wheel', function(e){ e.preventDefault(); z = Math.max(5, Math.min(19, z + (e.deltaY < 0 ? 1 : -1))); draw(); }, { passive: false });
    el.querySelector('.pm-zoom').addEventListener('click', function(e){ var b = e.target.closest('button'); if (!b) return; z = Math.max(5, Math.min(19, z + Number(b.dataset.z))); draw(); });
    draw();
    return { set: function(a, o, keepZoom){ pin = { lat: a, lng: o }; c = { lat: a, lng: o }; if (!keepZoom) z = 16; draw(); }, center: function(a, o, zz){ c = { lat: a, lng: o }; z = zz || 12; draw(); } };
  }
  var VEN = [], vst = { only: 'nocoord', s: '', k: '' };
  function venues(){
    sb.from('venues').select('id,name,aliases,sido,sigungu,address,map_address,phone,operator,built,note,lat,lng,source').order('sido').order('sigungu').order('name').limit(2000).then(function(r){
      VEN = r.data || [];
      body().innerHTML = '<div class="board-top"><span class="row"><button class="btn small-btn' + (vst.only === 'nocoord' ? '' : ' line') + '" data-vonly="nocoord">좌표 없음 ' + VEN.filter(function(v){ return !v.lat; }).length + '</button><button class="btn small-btn' + (vst.only === 'all' ? '' : ' line') + '" data-vonly="all">전체 ' + VEN.length + '</button></span>'
        + '<input id="vq2" type="search" class="adm-search" placeholder="구장 이름·지역 찾기" value="' + esc(vst.k) + '"><button class="btn" data-vnew="1">새 구장 추가</button></div><div id="vedit"></div><div id="vlist" class="card"></div>';
      drawVenues();
    });
  }
  function drawVenues(){
    var k = vst.k.trim();
    var L = VEN.filter(function(v){ return (vst.only === 'all' || !v.lat) && (!k || ([v.name].concat(v.aliases || []).concat([v.sido, v.sigungu, v.address, v.map_address]).join(' ')).indexOf(k) >= 0); });
    document.getElementById('vlist').innerHTML = '<p class="muted small">' + L.length + '곳</p>' + L.slice(0, 200).map(function(v){
      return '<div class="vrow"><span><b>' + esc(v.name) + '</b> <span class="muted small">' + esc(v.sido + ' ' + v.sigungu) + (v.lat ? ' · 좌표 있음' : ' · <span style="color:#c0392b">좌표 없음</span>') + '</span></span><button class="btn line small-btn" data-vedit="' + v.id + '">고치기</button></div>'; }).join('')
      + (L.length > 200 ? '<p class="muted small">200곳까지 보여 드립니다. 검색으로 좁혀 주세요.</p>' : '');
  }
  function editVenue(v){
    v = v || { id: null, name: '', sido: '', sigungu: '', address: '', phone: '', operator: '', built: '', note: '', lat: null, lng: null };
    var ed = document.getElementById('vedit');
    ed.innerHTML = '<form class="card form wide" id="vf"><b>' + (v.id ? '구장 고치기' : '새 구장 추가') + '</b>'
      + '<label>구장 이름<input name="name" required maxlength="80"></label>'
      + '<div class="grid2"><label>시·도<select name="sido" required><option value="">선택</option>' + SIDO.map(function(s){ return '<option>' + s + '</option>'; }).join('') + '</select></label><label>시·군·구<input name="sigungu" required maxlength="30"></label></div>'
      + '<label>주소<input name="address" maxlength="150"></label>'
      + '<div class="grid2"><label>전화<input name="phone" maxlength="20"></label><label>관리주체<input name="operator" maxlength="60"></label></div>'
      + '<div class="grid2"><label>준공<input name="built" maxlength="20"></label><label>비고<input name="note" maxlength="60"></label></div>'
      + '<b>위치</b><div class="row"><input name="gq" placeholder="찾을 이름이나 주소"><button type="button" class="btn line" id="vfind">위치 찾기</button></div><p class="muted small" id="vfmsg">지도를 끌어 옮기고, 구장 자리를 한 번 누르면 빨간 표시가 찍힙니다. 바퀴나 +, − 로 확대합니다.</p>'
      + '<div class="pick-map" id="pm"></div>'
      + '<div class="grid2"><label>위도<input name="lat" inputmode="decimal"></label><label>경도<input name="lng" inputmode="decimal"></label></div>'
      + '<div class="row"><button class="btn" type="submit">저장</button><a class="btn line" id="vnaver" href="#">네이버 지도에서 확인</a><button type="button" class="btn line" id="vclose">닫기</button>' + (v.id ? '<button type="button" class="btn danger" id="vdel">지우기</button>' : '') + '</div><div id="vmsg"></div></form>';
    var f = document.getElementById('vf');
    ['name','sido','sigungu','address','phone','operator','built','note','lat','lng'].forEach(function(k){ if (v[k] != null) f[k].value = v[k]; });
    f.gq.value = (v.sigungu ? v.sigungu + ' ' : '') + v.name;
    function naverHref(){ document.getElementById('vnaver').href = f.lat.value && f.lng.value ? 'https://map.naver.com/p/search/' + encodeURIComponent(f.name.value) + '?c=' + f.lng.value + ',' + f.lat.value + ',17,0,0,0,dh' : 'https://map.naver.com/p/search/' + encodeURIComponent((f.sigungu.value + ' ' + f.name.value).trim()); }
    naverHref(); f.name.oninput = naverHref;
    var map = pickMap(document.getElementById('pm'), v.lat, v.lng, function(p){ f.lat.value = p.lat; f.lng.value = p.lng; naverHref(); });
    if (!v.lat && v.sigungu) geo(v.sido + ' ' + v.sigungu).then(function(j){ if (j && j.lat) map.center(j.lat, j.lng, 12); });
    function setLL(){ var a = parseFloat(f.lat.value), o = parseFloat(f.lng.value); if (isFinite(a) && isFinite(o)) { map.set(a, o, true); naverHref(); } }
    f.lat.onchange = setLL; f.lng.onchange = setLL;
    // 주소를 바꾸면 지도와 좌표도 그 주소로 옮김 (2026-11-29)
    var aT = null, aSeq = 0, lastA = f.address.value.trim();
    function addrGo(){
      var q = f.address.value.trim(); if (!q || q === lastA) return; lastA = q;
      var my = ++aSeq, m = document.getElementById('vfmsg'); m.textContent = '주소 위치를 찾는 중입니다…';
      geo(q).then(function(j){
        if (my !== aSeq) return;
        if (j && j.ok && !j.none && j.lat) { f.lat.value = j.lat; f.lng.value = j.lng; map.set(j.lat, j.lng); naverHref(); f.gq.value = q; m.textContent = '주소 위치로 지도를 옮겼습니다: ' + (j.addr || q) + ' (자리가 맞는지 지도로 확인해 주세요)'; }
        else m.textContent = '이 주소의 위치를 찾지 못했습니다. 주소를 다시 확인하거나 지도에서 직접 눌러 주세요.';
      });
    }
    f.address.oninput = function(){ clearTimeout(aT); aT = setTimeout(addrGo, 1200); };
    f.address.onchange = function(){ clearTimeout(aT); addrGo(); };
    f.address.onkeydown = function(e){ if (e.key === 'Enter') { e.preventDefault(); clearTimeout(aT); addrGo(); } };
    document.getElementById('vfind').onclick = function(){
      var m = document.getElementById('vfmsg'); m.textContent = '찾는 중입니다…';
      geo(f.gq.value.trim()).then(function(j){
        if (j && j.ok && !j.none && j.lat) { f.lat.value = j.lat; f.lng.value = j.lng; map.set(j.lat, j.lng); naverHref(); if (!f.address.value && j.addr) { f.address.value = j.addr; lastA = j.addr; } m.textContent = '찾았습니다: ' + (j.n || '') + ' ' + (j.addr || '') + ' (자리가 맞는지 지도로 확인해 주세요)'; }
        else m.textContent = '찾지 못했습니다. 다른 이름이나 주소로 찾거나, 지도에서 직접 눌러 주세요.';
      });
    };
    document.getElementById('vclose').onclick = function(){ ed.innerHTML = ''; };
    var del = document.getElementById('vdel');
    if (del) del.onclick = function(){ document.getElementById('vmsg').innerHTML = '<p class="form-msg err">이 구장을 지울까요? (조인글에 연결된 구장은 지울 수 없습니다)</p><button type="button" class="btn danger" id="vdelok">지우기</button>';
      document.getElementById('vdelok').onclick = function(){ sb.from('venues').delete().eq('id', v.id).then(function(r){ if (r.error) document.getElementById('vmsg').innerHTML = '<p class="form-msg err">지우지 못했습니다. (' + esc(r.error.message) + ')</p>'; else venues(); }); }; };
    f.onsubmit = function(e){
      e.preventDefault();
      var a = parseFloat(f.lat.value), o = parseFloat(f.lng.value);
      var row = { name: f.name.value.trim(), sido: f.sido.value, sigungu: f.sigungu.value.trim(), address: f.address.value.trim() || null, phone: f.phone.value.trim() || null,
        operator: f.operator.value.trim() || null, built: f.built.value.trim() || null, note: f.note.value.trim() || null,
        lat: isFinite(a) ? a : null, lng: isFinite(o) ? o : null, updated_at: new Date().toISOString() };
      if (row.lat !== null && (row.lat < 33 || row.lat > 39 || row.lng < 124 || row.lng > 132)) { document.getElementById('vmsg').innerHTML = '<p class="form-msg err">좌표가 대한민국 밖입니다. 다시 확인해 주세요.</p>'; return; }
      var p = v.id ? sb.from('venues').update(row).eq('id', v.id) : sb.from('venues').insert(Object.assign({ source: 'manual' }, row));
      p.then(function(r){ if (r.error) { document.getElementById('vmsg').innerHTML = '<p class="form-msg err">저장하지 못했습니다. (' + esc(r.error.message) + ')</p>'; return; } document.getElementById('vmsg').innerHTML = '<p class="form-msg ok">저장했습니다.</p>';
        sb.from('venues').select('id,name,aliases,sido,sigungu,address,map_address,phone,operator,built,note,lat,lng,source').order('sido').order('sigungu').order('name').limit(2000).then(function(x){ VEN = x.data || VEN; drawVenues(); }); });
    };
    ed.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---- 통계 ---- */
  var sdays = 7;
  function stats(){
    sb.rpc('admin_stats', { days: sdays }).then(async function(r){
      if (r.error) { body().innerHTML = '<p class="form-msg err">통계를 불러오지 못했습니다.</p>'; return; }
      var s = r.data, daily = s.daily || [], max = Math.max.apply(null, daily.map(function(d){ return d.uv; }).concat([1]));
      var h = '<div class="chips">' + [[7,'7일'],[30,'30일'],[90,'90일']].map(function(d){ return '<button data-days="' + d[0] + '"' + (sdays === d[0] ? ' class="on"' : '') + '>' + d[1] + '</button>'; }).join('') + '</div>';
      // 2026-11-27 사용자 "날짜별 방문은 한사람이 두번들어와도 한번으로": 날짜별·들어온 곳·기기를 모두 '한 사람 하루 1번' 방문으로 셈 (admin_stats 014)
      var visits = s.total.visits != null ? s.total.visits : s.total.pv;
      h += '<div class="adm-cards"><div class="adm-card"><span>방문</span><b>' + visits + '</b></div><div class="adm-card"><span>방문자 (기기)</span><b>' + s.total.uv + '</b></div><div class="adm-card"><span>화면 열람</span><b>' + s.total.pv + '</b></div></div>';
      // 2026-11-27 사용자 "날짜별 방문은 페이지뷰옆에 실방문자챠트를 추가로": 날짜별 페이지뷰 차트와 실방문자(한 사람 하루 1번) 차트를 나란히 (휴대폰은 위아래)
      function vchart(id, key, title, note, unit, cls){
        var mx = Math.max.apply(null, daily.map(function(d){ return d[key]; }).concat([1]));
        var bw = Math.max(26, String(mx).length * 9 + 10); // 칸 너비를 숫자 자릿수에 맞춰 겹치지 않게
        return '<div class="card"><b>' + title + '</b> <span class="muted small">' + note + '</span>' + (daily.length ? '<div class="vbars' + (cls ? ' ' + cls : '') + '" id="' + id + '">' + daily.map(function(d, i){ var dd = d.d.slice(8), lab = (i === 0 || dd === '01') ? (+d.d.slice(5, 7)) + '/' + (+dd) : String(+dd);
          // 2026-12-06 사용자 "날짜별 페이지뷰와 날짜별 실방문자의 날짜에 요일도 나오게": 날짜 아래 요일 (토 파랑, 일 빨강)
          var wn = new Date(Date.UTC(+d.d.slice(0, 4), +d.d.slice(5, 7) - 1, +dd)).getUTCDay(), wk = '일월화수목금토'.charAt(wn);
          return '<div class="vcol" style="min-width:' + bw + 'px" title="' + d.d + '(' + wk + ') ' + title.replace('날짜별 ', '') + ' ' + d[key] + unit + '"><em>' + d[key] + '</em><i style="height:' + Math.max(2, Math.round(d[key] / mx * 150)) + 'px"></i><span>' + lab + '<small class="wd' + wn + '">(' + wk + ')</small></span></div>'; }).join('') + '</div>' : '<p class="muted small">아직 기록이 없습니다.</p>') + '</div>';
      }
      h += '<div class="grid2 vgrid">' + vchart('vbars-pv', 'pv', '날짜별 페이지뷰', '누른 화면 수', '번', 'pv') + vchart('vbars', 'uv', '날짜별 실방문자', '한 사람이 그날 여러 번 들어와도 1명', '명', '') + '</div>';
      h += '<div class="card" id="sx-daily"><b>날짜별 실방문자 상세</b> <span class="muted small">불러오는 중...</span></div>'; // 2026-12-31 첫날부터 오늘까지 상세 (dailyDetail)
      // 2026-12-06 사용자 "많이 본 화면을 더 구체적으로 만들어주고 상세게시글도 구체적으로 집계": admin_stats_detail(서버 함수)로 화면별·세부 주소별·게시글별·시간대별 집계
      var DX = await sb.rpc('admin_stats_detail', { days: sdays }), D = DX.data || {};
      var PNAME = { '/': '홈', '/venues.html': '구장 정보', '/article.html': '기사 (뉴스·일정·맛집)', '/schedule.html': '대회 일정', '/news.html': '뉴스 목록', '/admin/index.html': '관리자', '/signup.html': '회원가입', '/course.html': '입문강좌', '/column.html': '독자칼럼 목록', '/login.html': '로그인', '/post.html': '독자칼럼·게시판 글', '/talk.html': '파크톡', '/join.html': '조인게시판', '/mypage.html': '마이페이지', '/search.html': '전체 검색', '/board.html': '자유게시판', '/oauth.html': '간편 로그인 처리', '/privacy.html': '개인정보처리방침', '/write.html': '글쓰기', '/tour.html': '투어', '/find.html': '아이디·비밀번호 찾기' };
      var CATN = { '뉴스': '뉴스', '뉴스레터': '뉴스레터', '경기일정': '경기일정', '오늘일정': '오늘일정', '맛집': '맛집', column: '독자칼럼', free: '자유게시판', '삭제된 글': '삭제된 글' };
      function pname(b){ return PNAME[b] || b; }
      function dq(x){ try { return decodeURIComponent(String(x).replace(/\+/g, ' ')); } catch (e) { return x; } }
      function vlabel(base, path){   // 세부 주소를 읽기 쉬운 이름으로
        var q = {}, qs = (path.split('?')[1] || '').split('#')[0];
        qs.split('&').forEach(function(kv){ if (!kv) return; var i = kv.indexOf('='); q[i < 0 ? kv : kv.slice(0, i)] = i < 0 ? '' : dq(kv.slice(i + 1)); });
        ['t', 'x', 'z', 'v'].forEach(function(k){ if (/^\d{9,}$/.test(q[k] || '')) delete q[k]; });   // 새로고침용 숫자는 무시
        if (base === '/') { if (q.app) return '바탕화면 앱으로 열기'; if ('install' in q) return '설치 안내로 열기'; return path.indexOf('/index.html') === 0 ? '홈 (메뉴 "홈"으로)' : '홈 (주소로 바로)'; }
        if (base === '/venues.html') { if (q.t === 'near') return '내 주변 구장'; if (q.q) return '구장 검색: ' + q.q; if (q.s) return '지역: ' + q.s + (q.g ? ' ' + q.g : ''); }
        if (base === '/schedule.html') { if (q.d) return '날짜: ' + (+q.d.slice(5, 7)) + '/' + (+q.d.slice(8, 10)); if (q.k) return '분류: ' + q.k; }
        if (base === '/search.html' || base === '/news.html') { if ('q' in q) return q.q ? '검색어: ' + q.q : '빈 검색'; }
        if (base === '/talk.html' && q.embed) return '홈 화면 안 파크톡';
        if (base === '/join.html') { if (q.id) return '조인글 ' + q.id + '번'; if (q.e) return '조인글 수정'; }
        if (base === '/tour.html') { if (q.id) return '투어 ' + q.id + '번'; if (q.w) return '투어 쓰기'; if (q.e) return '투어 수정'; }
        var rest = Object.keys(q).map(function(k){ return k + '=' + q[k]; }).join(' ');
        return rest ? '기타: ' + rest : '기본 화면';
      }
      var SUBS = {};
      (D.paths || []).forEach(function(p){ var l = vlabel(p.base, p.path), g = SUBS[p.base] = SUBS[p.base] || {}; g[l] = g[l] || { pv: 0, path: p.path }; g[l].pv += p.pv; });
      var SEC = D.sections || [], secMax = Math.max.apply(null, SEC.map(function(x){ return x.pv; }).concat([1]));
      h += '<div class="card"><b>많이 본 화면</b> <span class="muted small">최근 ' + sdays + '일 · 화면을 누르면 세부 내용이 열립니다</span>';
      if (DX.error) h += '<p class="form-msg err">자세한 통계를 불러오지 못했습니다.</p>';
      h += '<div class="sx-wrap"><table class="stat-tbl sx-tbl"><tr><th>화면</th><th class="n">열람</th><th class="sx-barh">비율</th><th class="n">방문자</th><th class="n">오늘</th><th class="n">휴대폰</th><th>마지막</th></tr>'
        + SEC.map(function(x, i){ var subs = SUBS[x.base] ? Object.keys(SUBS[x.base]).map(function(l){ return [l, SUBS[x.base][l]]; }).sort(function(a, b){ return b[1].pv - a[1].pv; }) : [];
            var more = subs.length > 1, link = x.base === '/article.html' ? '#sx-art' : x.base === '/post.html' ? '#sx-art' : root.replace(/\/$/, '') + x.base;
            return '<tr class="sx-row' + (more ? ' sx-more' : '') + '" data-i="' + i + '"><td>' + (more ? '<span class="sx-arr">▸</span> ' : '<span class="sx-arr"></span> ') + '<a href="' + link + '">' + esc(pname(x.base)) + '</a></td><td class="n"><b>' + x.pv + '</b></td><td class="sx-barh"><span class="sx-bar"><i style="width:' + Math.max(1, Math.round(x.pv / secMax * 100)) + '%"></i></span> <small>' + x.share + '%</small></td><td class="n">' + x.uv + '</td><td class="n">' + x.today + '</td><td class="n">' + x.mobile + '%</td><td class="small muted">' + PGS.when(x.last) + '</td></tr>'
              + (more ? subs.map(function(sv){ return '<tr class="sx-sub" data-p="' + i + '" hidden><td>└ <a href="' + root.replace(/\/$/, '') + esc(sv[1].path) + '">' + esc(sv[0]) + '</a></td><td class="n">' + sv[1].pv + '</td><td colspan="5"></td></tr>'; }).join('') : ''); }).join('')
        + '</table></div><p class="muted small">열람 = 화면을 연 횟수, 방문자 = 기간 중 같은 사람(기기)은 1명, 오늘 = 오늘 열람, 휴대폰 = 열람 중 휴대폰 비율. 기사·칼럼 글은 아래 "게시글별 집계"에서 글마다 볼 수 있습니다.</p></div>';
      // 게시글별 집계
      var ART = (D.articles || []).map(function(a){ var c = a.category; if (c === '뉴스' && /^파크골프 뉴스레터/.test(a.title || '')) c = '뉴스레터'; else if (c === '뉴스' && /파크골프 경기 일정$/.test(a.title || '')) c = '경기일정'; return Object.assign({ kind: 'a', cat: c }, a); }).concat((D.posts || []).map(function(p){ return Object.assign({ kind: 'p', cat: p.board, category: p.board }, p); }));
      ART.sort(function(a, b){ return b.pv - a.pv || b.uv - a.uv; });
      var CATS = {}; ART.forEach(function(a){ var c = CATS[a.cat] = CATS[a.cat] || { n: 0, pv: 0, today: 0 }; c.n++; c.pv += a.pv; c.today += a.today; });
      var allPv = ART.reduce(function(t, a){ return t + a.pv; }, 0);
      h += '<div class="card" id="sx-art"><b>게시글별 집계</b> <span class="muted small">최근 ' + sdays + '일 동안 한 번이라도 열린 글 ' + ART.length + '개 · 열람 ' + allPv + '번</span>'
        + '<div class="chips sx-chips"><button data-c="" class="on">전체 ' + ART.length + '</button>' + Object.keys(CATS).sort(function(a, b){ return CATS[b].pv - CATS[a].pv; }).map(function(c){ return '<button data-c="' + esc(c) + '">' + esc(CATN[c] || c) + ' ' + CATS[c].n + '</button>'; }).join('') + '</div>'
        + '<table class="stat-tbl sx-cat"><tr><th>분류</th><th class="n">글 수</th><th class="n">열람</th><th class="n">글당 평균</th><th class="n">오늘</th></tr>' + Object.keys(CATS).sort(function(a, b){ return CATS[b].pv - CATS[a].pv; }).map(function(c){ var o = CATS[c]; return '<tr><td>' + esc(CATN[c] || c) + '</td><td class="n">' + o.n + '</td><td class="n">' + o.pv + '</td><td class="n">' + (o.pv / o.n).toFixed(1) + '</td><td class="n">' + o.today + '</td></tr>'; }).join('') + '</table>'
        + '<div class="sx-wrap"><table class="stat-tbl sx-art"><thead><tr><th class="n">#</th><th>제목</th><th>분류</th><th>게시일</th><th class="n">열람</th><th class="n">방문자</th><th class="n">오늘</th><th class="n">휴대폰</th><th>처음 열림</th><th>마지막 열림</th></tr></thead><tbody id="sx-art-body"></tbody></table></div>'
        + '<p class="sx-morep" hidden><button type="button" class="btn" id="sx-art-more">더 보기</button></p>'
        + '<p class="muted small">글을 누르면 그 글이 열립니다. 처음 열림·마지막 열림은 이 기간 안에서의 시각입니다. 오늘일정 글은 하루 전 새벽에 미리 올라가므로 게시일 전날부터 열릴 수 있습니다.</p></div>';
      // 시간대별
      var HR = {}; (D.hours || []).forEach(function(x){ HR[x.h] = x.pv; }); var hMax = Math.max.apply(null, Object.keys(HR).map(function(k){ return HR[k]; }).concat([1]));
      h += '<div class="grid2"><div class="card"><b>시간대별 화면 열람</b> <span class="muted small">최근 ' + sdays + '일 합계</span><div class="vbars pv sx-hours">' + Array.apply(null, Array(24)).map(function(_, i){ var n = HR[i] || 0; return '<div class="vcol" style="min-width:22px" title="' + i + '시 ' + n + '번"><em>' + n + '</em><i style="height:' + Math.max(2, Math.round(n / hMax * 120)) + 'px"></i><span>' + i + '</span></div>'; }).join('') + '</div>'
        // 2026-12-08 사용자 "오늘의 화면열람시간을 저녁 23:59:59초에 저장을 매일하는거야 그래서 데이타를 볼 수 있도록": 7일 합계 아래 오늘(실시간) 시간대별 + 매일 23:59:59 저장값 보기 (admin_stats_hours, 029)
        + '<div id="sx-day" class="sx-day"><p class="muted small">오늘 시간대별 화면 열람을 불러오는 중…</p></div></div>'
        + '<div class="card"><b>들어온 곳</b> <span class="muted small">방문 기준 (그날 처음 들어온 곳)</span><table class="stat-tbl">' + (s.refs || []).map(function(x){ return '<tr><td>' + esc(x.host) + '</td><td class="n">' + x.n + '</td></tr>'; }).join('') + '</table><b>기기</b> <span class="muted small">방문 기준</span><table class="stat-tbl">' + (s.devices || []).map(function(x){ return '<tr><td>' + esc(x.device) + '</td><td class="n">' + x.n + '</td></tr>'; }).join('') + '</table></div></div>';
      h += '<p class="muted small">방문 = 한 사람(기기)이 하루에 여러 번 들어와도 1번. 방문자 = 기간 중 같은 사람은 1명. 화면 열람 = 누른 화면 수.</p>';
      h += '<p class="muted small">IP 주소와 회원 정보는 남기지 않습니다. 방문 기록은 1년 뒤 자동으로 지워집니다.</p>';
      // 2026-12-01 관리자 화면 접속 기록: 누가(계정) 언제 열었는지, 관리자가 아니면 '차단'으로 따로 표시
      var ax = await sb.rpc('admin_access_list', { p_days: sdays });
      var AL = ax.data || [], RNL = { admin: '관리자', editor: '편집자', member: '일반', guest: '비로그인' };
      var blocked = AL.filter(function(a){ return !a.allowed; }).length;
      h += '<div class="card" id="adm-access"><b>관리자 화면 접속 기록</b> <span class="muted small">최근 ' + sdays + '일 · ' + AL.length + '번' + (blocked ? ' · <span class="acc-no">관리자 아님 ' + blocked + '번</span>' : '') + '</span>';
      if (ax.error) h += '<p class="form-msg err">접속 기록을 불러오지 못했습니다.</p>';
      else if (!AL.length) h += '<p class="muted small">아직 기록이 없습니다.</p>';
      else h += '<table class="stat-tbl acc-tbl"><tr><th>시각</th><th>계정</th><th>등급</th><th>결과</th><th>기기</th></tr>' + AL.map(function(a){
          var who = a.user_id ? (a.nickname ? esc(a.nickname) : '(탈퇴한 회원)') + (a.email && !/@social\./.test(a.email) ? ' <span class="muted small">' + esc(a.email) + '</span>' : '') : '<span class="muted">로그인 안 함</span>';
          return '<tr' + (a.allowed ? '' : ' class="acc-row-no"') + '><td>' + PGS.when(a.created_at) + '</td><td>' + who + '</td><td>' + (RNL[a.role] || esc(a.role)) + '</td><td>' + (a.allowed ? '허용' : '<span class="acc-no">차단</span>') + '</td><td>' + esc(a.device || '') + '</td></tr>'; }).join('') + '</table>';
      h += '<p class="muted small">관리자 화면(/admin/)을 열 때마다 연 계정·시각·기기를 남깁니다(같은 계정이 1분 안에 다시 열면 1번). 관리자가 아닌 계정이나 로그인하지 않은 사람이 열면 빨간색 <b>차단</b>으로 표시되며, 화면 내용은 보이지 않습니다. IP는 남기지 않고 1년 뒤 자동으로 지워집니다.</p></div>';
      body().innerHTML = h;
      // 2026-12-06 많이 본 화면 펼치기 · 게시글별 집계 분류 고르기
      (function(){
        var S2 = document.getElementById('sx-css');
        if (!S2) { S2 = document.createElement('style'); S2.id = 'sx-css'; S2.textContent = '.sx-wrap{overflow-x:auto}.sx-tbl,.sx-art{min-width:640px}.sx-tbl th,.sx-art th{font-size:12px;color:var(--sub);font-weight:600;text-align:left;white-space:nowrap}.sx-tbl th.n,.sx-art th.n{text-align:right}'
          + '.sx-row.sx-more{cursor:pointer}.sx-arr{display:inline-block;width:12px;color:var(--sub)}.sx-row.open .sx-arr{transform:rotate(90deg)}.sx-sub td{font-size:13px;color:var(--sub);padding-left:22px}.sx-sub td a{color:inherit}'
          + '.sx-barh{min-width:130px;white-space:nowrap}.sx-bar{display:inline-block;width:90px;height:8px;background:var(--line,#eee);border-radius:4px;vertical-align:middle;overflow:hidden}.sx-bar i{display:block;height:100%;background:var(--main)}.sx-barh small{color:var(--sub)}'
          + '.sx-chips{margin:8px 0}.sx-cat{width:auto;min-width:420px;margin-bottom:10px}.sx-cat th{font-size:12px;color:var(--sub);font-weight:600;text-align:left;padding-right:18px}.sx-cat th.n{text-align:right}.sx-cat td{padding-right:18px}.sx-art td{font-size:13px;vertical-align:top}.sx-art td.t{min-width:220px}.sx-art td.d{white-space:nowrap;color:var(--sub)}.sx-art .cat{display:inline-block;font-size:11px;padding:1px 6px;border-radius:9px;background:var(--line,#eee);white-space:nowrap}.sx-hours .vcol span{font-size:10px}';
          document.head.appendChild(S2); }
        Array.prototype.forEach.call(document.querySelectorAll('.sx-row.sx-more'), function(tr){ tr.onclick = function(e){ if (e.target.closest('a')) return; var open = !tr.classList.contains('open'); tr.classList.toggle('open', open);
          Array.prototype.forEach.call(document.querySelectorAll('.sx-sub[data-p="' + tr.getAttribute('data-i') + '"]'), function(r){ r.hidden = !open; }); }; });
        var cur = '', shown = 30, tb = document.getElementById('sx-art-body');
        function draw(){ if (!tb) return; var L = ART.filter(function(a){ return !cur || a.cat === cur; });
          tb.innerHTML = L.slice(0, shown).map(function(a, i){ var href = root.replace(/\/$/, '') + (a.kind === 'a' ? '/article.html?id=' : '/post.html?id=') + a.id;
            return '<tr><td class="n">' + (i + 1) + '</td><td class="t"><a href="' + href + '">' + esc(a.title || ('(' + a.id + '번)')) + '</a>' + (a.author ? ' <span class="muted small">' + esc(a.author) + '</span>' : '') + '</td><td><span class="cat">' + esc(CATN[a.cat] || a.cat) + '</span></td><td class="d">' + (a.pub || '') + '</td><td class="n"><b>' + a.pv + '</b></td><td class="n">' + a.uv + '</td><td class="n">' + a.today + '</td><td class="n">' + a.mobile + '%</td><td class="d">' + (a.first_at || '') + '</td><td class="d">' + (a.last_at || '') + '</td></tr>'; }).join('') || '<tr><td colspan="10" class="muted">이 기간에 열린 글이 없습니다.</td></tr>';
          var mp = document.querySelector('.sx-morep'); if (mp) mp.hidden = L.length <= shown; }
        draw();
        Array.prototype.forEach.call(document.querySelectorAll('.sx-chips button'), function(b){ b.onclick = function(){ cur = b.getAttribute('data-c'); shown = 30;
          Array.prototype.forEach.call(document.querySelectorAll('.sx-chips button'), function(x){ x.classList.toggle('on', x === b); }); draw(); }; });
        var mb = document.getElementById('sx-art-more'); if (mb) mb.onclick = function(){ shown += 50; draw(); };
      })();
      hourDay();
      dailyDetail();
      if (!document.getElementById('vbars-css2')) { var st = document.createElement('style'); st.id = 'vbars-css2';
        st.textContent = '.vbars{display:flex;align-items:flex-end;gap:4px;overflow-x:auto;padding:24px 2px 2px;margin-top:8px}'
          + '.vbars .vcol{flex:1 0 auto;display:flex;flex-direction:column;align-items:stretch;text-align:center}'
          + '.vbars .vcol em{font-style:normal;font-size:12px;line-height:16px;color:var(--text,#222);font-weight:600;white-space:nowrap;margin-bottom:3px}'
          + '.vbars .vcol i{display:block;background:var(--main);border-radius:3px 3px 0 0}.vbars.pv .vcol i{opacity:.45}.vgrid{align-items:start}.vgrid>.card{margin:0}'
          + '.vbars .vcol span{font-size:11px;line-height:20px;color:var(--sub);border-top:1px solid var(--line);white-space:nowrap}'
          + '.vbars .vcol span small{display:block;font-size:10px;line-height:13px;padding-bottom:2px}.vbars .vcol span small.wd0{color:#d33}.vbars .vcol span small.wd6{color:#2463d1}'
          + '#adm-access{margin-top:16px}.acc-tbl th{text-align:left;font-size:13px;color:var(--sub);font-weight:600;padding:6px 8px 6px 0}.acc-tbl td{padding:6px 8px 6px 0}.acc-no{color:#d32f2f;font-weight:700}.acc-row-no td{background:#fdecec}';
        document.head.appendChild(st); }
      ['vbars', 'vbars-pv'].forEach(function(id){ var vb = document.getElementById(id); if (vb) vb.scrollLeft = vb.scrollWidth; }); // 가장 최근 날짜가 보이게
    });
  }

  /* 오늘 시간대별 화면 열람 (2026-12-08 사용자 "오늘의 화면열람시간을 저녁 23:59:59초에 저장을 매일하는거야 그래서 데이타를 볼 수 있도록 만드는거지")
     오늘 = 0시부터 지금까지 실시간, 지난 날 = 매일 23:59:59에 서버(pg_cron pgs_hourly_snap)가 저장한 값 (stats_hourly_snap). 관리자 기기는 빠짐. */
  var hDay = null;
  function hourDay(){
    var box = document.getElementById('sx-day'); if (!box) return;
    if (!document.getElementById('sx-day-css')) { var st2 = document.createElement('style'); st2.id = 'sx-day-css';
      st2.textContent = '.sx-day{margin-top:18px;padding-top:14px;border-top:1px dashed var(--line)}.sx-day .sx-dnav{margin:8px 0 6px}.sx-day .sx-dnav button[disabled]{opacity:.35;cursor:default}'
        + '.sx-day .sx-sum{font-size:14px;margin:4px 0 0}.sx-day .vcol.fut i{opacity:.15}.sx-day .vcol.fut em{color:var(--sub);font-weight:400}.sx-day .vcol.now span{color:var(--main);font-weight:700}.sx-day .vcol.now i{box-shadow:0 0 0 2px #f5b400}'
        + '.sx-day details{margin-top:10px}.sx-day summary{cursor:pointer;font-size:14px;color:var(--sub)}.sx-day .sx-saved button{text-decoration:none;color:var(--main);font-weight:600;padding:0}.sx-day .sx-saved tr.on td{background:#eef6f0}';
      document.head.appendChild(st2); }
    sb.rpc('admin_stats_hours', { p_day: hDay }).then(function(r){
      if (r.error || !r.data) { box.innerHTML = '<p class="form-msg err">시간대별 기록을 불러오지 못했습니다.</p>'; return; }
      var X = r.data, H = X.hours || [], live = X.mode === 'live', nowH = +String(X.now || '').slice(11, 13);
      function wk(ds){ var n = new Date(Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10))).getUTCDay(); return '<small class="wd' + n + '">(' + '일월화수목금토'.charAt(n) + ')</small>'; }
      function md(ds){ return (+ds.slice(5, 7)) + '/' + (+ds.slice(8, 10)); }
      var SD = X.saved_days || [], list = [X.today].concat(SD.map(function(x){ return x.d; }).filter(function(d){ return d !== X.today; }));
      list.sort().reverse(); var ix = list.indexOf(X.day), prev = list[ix + 1], next = ix > 0 ? list[ix - 1] : null;
      var tot = H.reduce(function(t, x){ return t + x.pv; }, 0), mx = Math.max.apply(null, H.map(function(x){ return x.pv; }).concat([1]));
      var top = H.slice().sort(function(a, b){ return b.pv - a.pv; })[0];
      var note = live ? '오늘 0시 ~ 지금 ' + String(X.now).slice(11, 16) + ' 실시간 · 매일 23:59:59에 자동 저장'
        : X.mode === 'saved' ? (X.src === 'auto' ? X.saved_at + ' 자동 저장' : '지난 방문 기록에서 계산해 저장 (23:59:59 자동 저장은 12/8부터)')
        : '저장값이 없어 방문 기록에서 계산';
      var hh = '<b>' + (live ? '오늘' : md(X.day)) + ' 시간대별 화면 열람</b> ' + (live ? '' : wk(X.day) + ' ') + '<span class="muted small">' + note + '</span>'
        + '<div class="chips sx-dnav"><button type="button" data-hday="' + (prev || '') + '"' + (prev ? '' : ' disabled') + '>◀ 전날</button>'
        + '<button type="button" data-hday="today"' + (live ? ' class="on"' : '') + '>오늘 (실시간)</button>'
        + '<button type="button" data-hday="' + (next && next !== X.today ? next : 'today') + '"' + (next ? '' : ' disabled') + '>다음 날 ▶</button></div>'
        + '<p class="sx-sum">화면 열람 <b>' + tot + '</b>번 · 방문자 <b>' + (X.day_uv || 0) + '</b>명' + (top && top.pv ? ' · 가장 많은 시간 <b>' + top.h + '시</b> (' + top.pv + '번)' : '') + '</p>'
        + '<div class="vbars sx-hours sx-dbars">' + H.map(function(x){ var fut = live && x.h > nowH, cur = live && x.h === nowH;
            return '<div class="vcol' + (fut ? ' fut' : '') + (cur ? ' now' : '') + '" style="min-width:22px" title="' + x.h + '시 화면 열람 ' + x.pv + '번 · 방문자 ' + x.uv + '명' + (cur ? ' (지금)' : '') + '"><em>' + (fut ? '' : x.pv) + '</em><i style="height:' + Math.max(2, Math.round(x.pv / mx * 120)) + 'px"></i><span>' + x.h + '</span></div>'; }).join('') + '</div>'
        + '<details' + (hDay ? ' open' : '') + '><summary>저장된 날 ' + SD.length + '일 보기</summary><table class="stat-tbl sx-saved"><tr><th>날짜</th><th class="n">화면 열람</th><th>저장</th></tr>'
        + SD.map(function(x){ return '<tr' + (x.d === X.day ? ' class="on"' : '') + '><td><button type="button" data-hday="' + x.d + '">' + x.d + '</button> ' + wk(x.d) + '</td><td class="n">' + x.pv + '</td><td class="small muted">' + (x.src === 'auto' ? '23:59:59 자동' : '지난 기록 계산') + '</td></tr>'; }).join('')
        + '</table></details>';
      box.innerHTML = hh;
      box.onclick = function(e){ var b = e.target.closest('button[data-hday]'); if (!b || b.disabled || !b.dataset.hday) return; hDay = b.dataset.hday === 'today' ? null : b.dataset.hday; hourDay(); };
    });
  }

  /* 날짜별 실방문자 상세 (2026-12-31 사용자 "통계중 날짜별 실방문자 통계를 상세히 만들어줘 첫날부터 현재까지")
     서버 함수 admin_daily_visitors(): 첫 기록일부터 오늘까지 날짜마다 실방문자(한 사람 하루 1명)·처음/다시 온 사람·기기·들어온 곳·누적 고유 방문자·가장 많은 시간. 관리자 기기는 빠짐. */
  var dvOrder = 'asc';
  function dailyDetail(){
    var box = document.getElementById('sx-daily'); if (!box) return;
    if (!document.getElementById('sx-daily-css')) { var st3 = document.createElement('style'); st3.id = 'sx-daily-css';
      st3.textContent = '#sx-daily{margin-top:16px}#sx-daily .dv-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:10px 0}'
        + '#sx-daily .dv-card{border:1px solid var(--line);border-radius:10px;padding:10px 12px}#sx-daily .dv-card span{display:block;font-size:13px;color:var(--sub)}#sx-daily .dv-card b{font-size:20px}#sx-daily .dv-card small{display:block;font-size:12px;color:var(--sub)}'
        + '#sx-daily .dv-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;max-height:640px;overflow-y:auto;border:1px solid var(--line);border-radius:8px}'
        + '#sx-daily table.dv-tbl{border-collapse:collapse;min-width:1100px;width:100%;font-size:14px}#sx-daily .dv-tbl th,#sx-daily .dv-tbl td{padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}'
        + '#sx-daily .dv-tbl thead th{position:sticky;top:0;background:#f5f7f6;z-index:2;font-size:13px;color:var(--sub);font-weight:600;text-align:right}#sx-daily .dv-tbl thead th:first-child{text-align:left;left:0;z-index:3}'
        + '#sx-daily .dv-tbl td{text-align:right}#sx-daily .dv-tbl td:first-child{text-align:left;position:sticky;left:0;background:#fff;z-index:1}#sx-daily .dv-tbl tr.mon td{background:#eef6f0;font-weight:700}#sx-daily .dv-tbl tr.mon td:first-child{background:#eef6f0}'
        + '#sx-daily .dv-tbl tr.tot td{background:#fff7dc;font-weight:700}#sx-daily .dv-tbl tr.tot td:first-child{background:#fff7dc}#sx-daily .dv-tbl tr.best td:first-child{box-shadow:inset 3px 0 0 #f5b400}#sx-daily .dv-tbl tr.today td{color:var(--main)}'
        + '#sx-daily .dv-bar{display:inline-block;height:8px;border-radius:4px;background:var(--main);vertical-align:middle;margin-right:6px;opacity:.75}#sx-daily .up{color:#d33}#sx-daily .dn{color:#2463d1}#sx-daily .pct{color:var(--sub);font-size:12px;margin-left:2px}'
        + '#sx-daily .dv-grp th{text-align:center!important;border-bottom:0}#sx-daily .wd0{color:#d33}#sx-daily .wd6{color:#2463d1}#sx-daily .dv-wk td,#sx-daily .dv-wk th{text-align:center;padding:5px 8px}#sx-daily .dv-tools{margin:8px 0}';
      document.head.appendChild(st3); }
    sb.rpc('admin_daily_visitors').then(function(r){
      if (r.error || !r.data) { box.innerHTML = '<p class="form-msg err">날짜별 실방문자 상세를 불러오지 못했습니다.</p>'; return; }
      var X = r.data, R = X.rows || [];
      if (!R.length) { box.innerHTML = '<b>날짜별 실방문자 상세</b><p class="muted small">아직 기록이 없습니다.</p>'; return; }
      var WK = '일월화수목금토';
      function wn(ds){ return new Date(Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10))).getUTCDay(); }
      function md(ds){ return (+ds.slice(5, 7)) + '/' + (+ds.slice(8, 10)); }
      function wkl(ds){ var n = wn(ds); return '<small class="wd' + n + '">(' + WK.charAt(n) + ')</small>'; }
      function pc(a, b){ return b ? Math.round(a / b * 100) : 0; }
      function nf(n){ return Number(n).toLocaleString('ko-KR'); }
      var today = R[R.length - 1].d, full = R.filter(function(x){ return x.d !== today; });
      var mx = Math.max.apply(null, R.map(function(x){ return x.uv; }).concat([1]));
      var best = R.slice().sort(function(a, b){ return b.uv - a.uv || (a.d < b.d ? -1 : 1); })[0];
      var sumUv = R.reduce(function(t, x){ return t + x.uv; }, 0), sumF = full.reduce(function(t, x){ return t + x.uv; }, 0);
      var avg = full.length ? Math.round(sumF / full.length * 10) / 10 : 0;
      var l7 = full.slice(-7), p7 = full.slice(-14, -7);
      function av(a){ return a.length ? a.reduce(function(t, x){ return t + x.uv; }, 0) / a.length : 0; }
      var a7 = av(l7), b7 = av(p7), ch = b7 ? Math.round((a7 - b7) / b7 * 100) : null;
      var h = '<b>날짜별 실방문자 상세</b> <span class="muted small">첫 기록 ' + esc(X.first || R[0].d) + '부터 오늘까지 ' + R.length + '일 · 한 사람(기기)이 그날 여러 번 들어와도 1명 · 관리자 기기는 빠짐</span>'
        + '<div class="dv-cards">'
        + '<div class="dv-card"><span>전체 기간 방문자</span><b>' + nf(X.total_uv) + '</b>명<small>같은 사람은 1명 (누적 고유)</small></div>'
        + '<div class="dv-card"><span>날짜별 실방문자 합계</span><b>' + nf(sumUv) + '</b>명<small>날마다 센 수를 더한 값</small></div>'
        + '<div class="dv-card"><span>하루 평균</span><b>' + avg + '</b>명<small>오늘을 뺀 ' + full.length + '일 평균</small></div>'
        + '<div class="dv-card"><span>가장 많은 날</span><b>' + best.uv + '</b>명<small>' + best.d + '(' + WK.charAt(wn(best.d)) + ')</small></div>'
        + '<div class="dv-card"><span>최근 7일 평균</span><b>' + (Math.round(a7 * 10) / 10) + '</b>명<small>' + (ch === null ? '' : '그 전 7일 ' + (Math.round(b7 * 10) / 10) + '명 대비 <span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '+' : '') + ch + '%</span>') + '</small></div>'
        + '<div class="dv-card"><span>전체 화면 열람</span><b>' + nf(X.total_pv) + '</b>번<small>1인 하루 평균 ' + (sumUv ? Math.round(X.total_pv / sumUv * 10) / 10 : 0) + '화면</small></div>'
        + '</div>';
      /* 요일별 평균 (오늘 제외) */
      var wk = [0,1,2,3,4,5,6].map(function(n){ var a = full.filter(function(x){ return wn(x.d) === n; }); return { n: n, c: a.length, v: a.length ? Math.round(av(a) * 10) / 10 : 0 }; });
      var order = [1,2,3,4,5,6,0];
      h += '<div class="dv-wrap" style="max-height:none;margin-bottom:10px"><table class="dv-tbl dv-wk" style="min-width:520px"><tr><th>요일별 평균</th>' + order.map(function(n){ return '<th class="wd' + n + '">' + WK.charAt(n) + '</th>'; }).join('') + '</tr>'
        + '<tr><td>실방문자</td>' + order.map(function(n){ return '<td>' + wk[n].v + '<span class="pct">(' + wk[n].c + '일)</span></td>'; }).join('') + '</tr></table></div>';
      h += '<div class="chips dv-tools"><button type="button" data-dvo="asc"' + (dvOrder === 'asc' ? ' class="on"' : '') + '>첫날부터</button><button type="button" data-dvo="desc"' + (dvOrder === 'desc' ? ' class="on"' : '') + '>최근 날짜부터</button><button type="button" data-dvcsv="1">엑셀(CSV) 내려받기</button></div>';
      var head = '<thead><tr class="dv-grp"><th></th><th colspan="3">실방문자</th><th colspan="2">처음·다시</th><th colspan="3">기기</th><th colspan="2">화면 열람</th><th colspan="4">들어온 곳 (그날 처음 들어온 곳)</th><th colspan="2"></th></tr>'
        + '<tr><th>날짜</th><th>실방문자</th><th>전날 대비</th><th>최고 대비</th><th>처음 온 사람</th><th>다시 온 사람</th><th>휴대폰</th><th>PC</th><th>태블릿</th><th>화면 열람</th><th>1인당</th><th>직접·즐겨찾기</th><th>검색 (네이버·구글)</th><th>옛 홈페이지</th><th>다른 곳 (밴드 등)</th><th>누적 방문자</th><th>가장 많은 시간</th></tr></thead>';
      function row(x, prev, cls){
        var dif = prev ? x.uv - prev.uv : null;
        return '<tr class="' + cls + '"><td>' + x.d + ' ' + wkl(x.d) + (x.d === today ? ' <small>(오늘, 진행 중)</small>' : '') + (x.d === best.d ? ' <small>최고</small>' : '') + '</td>'
          + '<td><span class="dv-bar" style="width:' + Math.max(2, Math.round(x.uv / mx * 80)) + 'px"></span><b>' + x.uv + '</b></td>'
          + '<td>' + (dif === null ? '-' : '<span class="' + (dif > 0 ? 'up' : dif < 0 ? 'dn' : '') + '">' + (dif > 0 ? '▲' + dif : dif < 0 ? '▼' + (-dif) : '0') + '</span>') + '</td>'
          + '<td>' + pc(x.uv, best.uv) + '%</td>'
          + '<td>' + x.nw + '<span class="pct">' + pc(x.nw, x.uv) + '%</span></td><td>' + x.rt + '<span class="pct">' + pc(x.rt, x.uv) + '%</span></td>'
          + '<td>' + x.mo + '<span class="pct">' + pc(x.mo, x.uv) + '%</span></td><td>' + x.pc + '<span class="pct">' + pc(x.pc, x.uv) + '%</span></td><td>' + x.tb + '</td>'
          + '<td>' + x.pv + '</td><td>' + (x.uv ? Math.round(x.pv / x.uv * 10) / 10 : 0) + '</td>'
          + '<td>' + x.di + '</td><td>' + x.se + '</td><td>' + x.od + '</td><td>' + x.ot + '</td>'
          + '<td>' + nf(x.cum) + '</td><td>' + (x.peak_h == null ? '-' : x.peak_h + '시 <span class="pct">(' + x.peak_n + '번)</span>') + '</td></tr>';
      }
      function sumRow(lab, a, cls){
        var s = { uv: 0, pv: 0, nw: 0, rt: 0, mo: 0, pc: 0, tb: 0, se: 0, od: 0, ot: 0, di: 0 };
        a.forEach(function(x){ for (var k in s) s[k] += x[k]; });
        return '<tr class="' + cls + '"><td>' + lab + ' <small>' + a.length + '일</small></td><td><b>' + nf(s.uv) + '</b> <span class="pct">하루 ' + (a.length ? Math.round(s.uv / a.length * 10) / 10 : 0) + '</span></td><td>-</td><td>-</td>'
          + '<td>' + nf(s.nw) + '<span class="pct">' + pc(s.nw, s.uv) + '%</span></td><td>' + nf(s.rt) + '<span class="pct">' + pc(s.rt, s.uv) + '%</span></td>'
          + '<td>' + nf(s.mo) + '<span class="pct">' + pc(s.mo, s.uv) + '%</span></td><td>' + nf(s.pc) + '<span class="pct">' + pc(s.pc, s.uv) + '%</span></td><td>' + s.tb + '</td>'
          + '<td>' + nf(s.pv) + '</td><td>' + (s.uv ? Math.round(s.pv / s.uv * 10) / 10 : 0) + '</td><td>' + nf(s.di) + '</td><td>' + nf(s.se) + '</td><td>' + nf(s.od) + '</td><td>' + nf(s.ot) + '</td>'
          + '<td>' + nf(a[a.length - 1].cum) + '</td><td></td></tr>';
      }
      /* 달마다 소계 줄 */
      var months = []; R.forEach(function(x, i){ var m = x.d.slice(0, 7); if (!months.length || months[months.length - 1].m !== m) months.push({ m: m, a: [] }); months[months.length - 1].a.push({ x: x, prev: i ? R[i - 1] : null }); });
      if (dvOrder === 'desc') months.reverse();
      var bodyH = months.map(function(M){
        var rows = M.a.map(function(o){ return row(o.x, o.prev, (o.x.d === best.d ? 'best ' : '') + (o.x.d === today ? 'today' : '')); });
        if (dvOrder === 'desc') rows.reverse();
        var sr = sumRow((+M.m.slice(0, 4)) + '년 ' + (+M.m.slice(5)) + '월 소계', M.a.map(function(o){ return o.x; }), 'mon');
        return dvOrder === 'desc' ? sr + rows.join('') : rows.join('') + sr;
      }).join('');
      h += '<div class="dv-wrap"><table class="dv-tbl">' + head + '<tbody>' + bodyH + sumRow('전체 합계', R, 'tot') + '</tbody></table></div>'
        + '<p class="muted small">실방문자 = 그날 한 번이라도 들어온 사람(기기) 수. 처음 온 사람 = 그날 처음으로 홈페이지에 온 기기, 다시 온 사람 = 그 전에도 왔던 기기. 기기·들어온 곳은 그날 처음 연 화면 기준. 직접·즐겨찾기에는 주소 입력·즐겨찾기·카톡/밴드 앱 안 링크처럼 출처가 안 남는 경우와 간편 로그인 뒤 돌아온 경우가 들어갑니다. 옛 홈페이지 = parkgolfnews.org에서 넘어온 방문. 누적 방문자 = 첫날부터 그날까지 한 번이라도 온 사람 수. 가장 많은 시간 = 그날 화면 열람이 가장 많았던 시각. 소계·합계의 실방문자는 날마다 센 수를 더한 값입니다(같은 사람이 이틀 오면 2). 같은 기기라도 브라우저를 바꾸거나 기록을 지우면 새 사람으로 셉니다.</p>';
      box.innerHTML = h;
      box.onclick = function(e){
        var b = e.target.closest('button[data-dvo]'); if (b) { dvOrder = b.dataset.dvo; dailyDetail(); return; }
        if (e.target.closest('button[data-dvcsv]')) {
          var lines = [['날짜','요일','실방문자','전날대비','처음 온 사람','다시 온 사람','휴대폰','PC','태블릿','화면 열람','1인당 열람','직접·즐겨찾기','검색','옛 홈페이지','다른 곳','누적 방문자','가장 많은 시간','그 시간 열람']];
          R.forEach(function(x, i){ lines.push([x.d, WK.charAt(wn(x.d)), x.uv, i ? x.uv - R[i - 1].uv : '', x.nw, x.rt, x.mo, x.pc, x.tb, x.pv, x.uv ? Math.round(x.pv / x.uv * 10) / 10 : 0, x.di, x.se, x.od, x.ot, x.cum, x.peak_h == null ? '' : x.peak_h + '시', x.peak_n == null ? '' : x.peak_n]); });
          var csv = '\ufeff' + lines.map(function(l){ return l.join(','); }).join('\r\n');
          var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = '날짜별_실방문자_' + R[0].d + '_' + today + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
        }
      };
    });
  }

  /* ---- 설정 ---- */
  function settings(){
    sb.from('site_settings').select('key,value').then(function(r){
      var s = {}; (r.data || []).forEach(function(x){ s[x.key] = x.value || ''; });
      body().innerHTML = '<form class="card form wide" id="sf"><b>맨 위 공지 띠</b><p class="muted small">적으면 모든 화면 맨 위에 노란 띠로 보입니다. 비우면 사라집니다.</p>'
        + '<label>공지 문구<input name="notice" maxlength="120"></label><label>누르면 갈 주소 (선택)<input name="notice_link" maxlength="300" placeholder="예: https://parkgolfsegye.co.kr/news.html"></label>'
        + '<button class="btn" type="submit">저장</button><div id="sfm"></div></form>';
      var f = document.getElementById('sf'); f.notice.value = s.notice || ''; f.notice_link.value = s.notice_link || '';
      f.onsubmit = function(e){ e.preventDefault();
        sb.from('site_settings').upsert([{ key: 'notice', value: f.notice.value.trim(), updated_at: new Date().toISOString() }, { key: 'notice_link', value: f.notice_link.value.trim(), updated_at: new Date().toISOString() }]).then(function(x){
          document.getElementById('sfm').innerHTML = x.error ? '<p class="form-msg err">저장하지 못했습니다.</p>' : '<p class="form-msg ok">저장했습니다. 다른 화면을 새로 열면 보입니다.</p>'; }); };
    });
  }

  /* 오늘 업로드현황 (2026-11-27 사용자 "관리자 메뉴에서 오늘 업로드된것 순서대로 볼수 있게 해줘. 내가 쓴거든 회원들이 쓴거든 … 오늘 업로드현황"):
     그날 새로 올라온 뉴스 기사, 독자칼럼·자유게시판 글, 조인글, 댓글, 파크톡, 일정, 유튜브 영상을 올라온 시각 순서(이른 것부터)로 한 줄씩 보여 줌.
     유튜브 영상은 홈페이지에 파일을 올리지 않고 assets/course.json·newsvideo.json(유튜브 재생목록에서 가져온 목록)의 링크만 보여 줌. */
  var upDay = null, upKind = '';
  function kday(d){ var k = new Date(new Date(d).toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); return k.getFullYear() + '-' + String(k.getMonth()+1).padStart(2,'0') + '-' + String(k.getDate()).padStart(2,'0'); }
  function hm(iso){ var k = new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); return String(k.getHours()).padStart(2,'0') + ':' + String(k.getMinutes()).padStart(2,'0'); }
  function uploads(){
    if (!upDay) upDay = kday(new Date());
    var p = upDay.split('-'), y = +p[0], mo = +p[1], d = +p[2];
    var t0 = new Date(Date.UTC(y, mo-1, d) - 9 * 3600 * 1000).toISOString(), t1 = new Date(Date.UTC(y, mo-1, d+1) - 9 * 3600 * 1000).toISOString();
    var WD = ['일','월','화','수','목','금','토'], wd = WD[new Date(Date.UTC(y, mo-1, d)).getUTCDay()];
    body().innerHTML = '<div class="sch-nav" style="display:flex;align-items:center;gap:8px;margin:0 0 10px"><button data-up="-1">◀</button><b>' + mo + '월 ' + d + '일 (' + wd + ')' + (upDay === kday(new Date()) ? ' 오늘' : '') + '</b><button data-up="1">▶</button>' + (upDay !== kday(new Date()) ? '<button data-up="0">오늘</button>' : '') + '</div><div id="up-list"><p class="muted">불러오는 중입니다…</p></div>';
    function rng(q){ return q.gte('created_at', t0).lt('created_at', t1).order('created_at', { ascending: true }).limit(1000); }
    function js(u){ return fetch(root + u + '?t=' + Date.now()).then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }); }
    Promise.all([
      rng(sb.from('articles').select('id,title,category,author_id,author_name,source,created_at,is_published')),
      rng(sb.from('posts').select('id,board,title,author_id,author_name,status,created_at')),
      rng(sb.from('joins').select('id,title,place,author_id,created_at')),
      rng(sb.from('comments').select('id,target_type,target_id,body,author_id,author_name,is_hidden,created_at')),
      rng(sb.from('talk_messages').select('id,room,user_id,body,created_at')),
      rng(sb.from('events').select('id,title,kind,source,starts_on,created_at')),
      js('assets/course.json'), js('assets/newsvideo.json'),
      sb.from('profiles').select('id').eq('role', 'admin')
    ]).then(function(v){
      var admins = {}; ((v[8] && v[8].data) || []).forEach(function(a){ admins[a.id] = 1; });
      var items = [], ids = [];
      function who(id, name){ if (id) ids.push(id); return { id: id, name: name }; }
      (v[0].data || []).forEach(function(a){ items.push({ t: a.created_at, k: '뉴스', tag: a.category || '기사', title: a.title, href: root + 'article.html?id=' + a.id, w: who(a.author_id, a.author_name || (a.source ? '자동 가져오기' : '')), note: a.is_published === false ? '비공개' : '' }); });
      (v[1].data || []).forEach(function(p){ items.push({ t: p.created_at, k: p.board === 'column' ? '독자칼럼' : '자유게시판', tag: p.board === 'column' ? '칼럼' : '자유', title: p.title, href: root + 'post.html?id=' + p.id, w: who(p.author_id, p.author_name), note: p.status === 'pending' ? '승인 대기' : p.status === 'rejected' ? '돌려보냄' : '' }); });
      (v[2].data || []).forEach(function(j){ items.push({ t: j.created_at, k: '조인', tag: '조인', title: j.title || j.place || '조인글', href: root + 'join.html', w: who(j.author_id) }); });
      (v[3].data || []).forEach(function(c){ items.push({ t: c.created_at, k: '댓글', tag: '댓글', title: String(c.body || '').slice(0, 80), href: c.target_type === 'article' ? root + 'article.html?id=' + c.target_id : c.target_type === 'post' ? root + 'post.html?id=' + c.target_id : '#comments', w: who(c.author_id, c.author_name), note: c.is_hidden ? '숨김' : '' }); });
      (v[4].data || []).forEach(function(m){ items.push({ t: m.created_at, k: '파크톡', tag: '파크톡', title: String(m.body || '').slice(0, 80), href: root + 'talk.html', w: who(m.user_id) }); });
      // 2026-12-13 사용자 "오늘 업로드현황에서 대회일정을 클릭하면 그대회가 띄워지게 항상": 일정 줄은 schedule.html?d=시작일&e=일정번호 로 걸어 그 일정 자세히 보기 창을 바로 엶
      (v[5].data || []).forEach(function(e){ items.push({ t: e.created_at, k: '일정', tag: e.kind || '일정', title: e.title, href: root + 'schedule.html' + (e.starts_on ? '?d=' + e.starts_on + '&e=' + e.id : '?e=' + e.id), w: who(null, e.source ? '자동 가져오기' : '') }); });
      [[v[6], '입문강좌'], [v[7], '오늘일정 뉴스']].forEach(function(x){ ((x[0] && x[0].videos) || []).forEach(function(y){ if (y.published && kday(y.published) === upDay) items.push({ t: y.published, k: '유튜브', tag: '유튜브', title: y.title, href: 'https://youtu.be/' + y.id, w: who(null, '유튜브 ' + x[1]), note: '링크' }); }); });
      items.sort(function(a, b){ return new Date(a.t) - new Date(b.t); });
      PGS.nicks(ids).then(function(nk){
        var kinds = ['뉴스','독자칼럼','자유게시판','조인','댓글','파크톡','일정','유튜브'];
        var count = {}; items.forEach(function(i){ count[i.k] = (count[i.k] || 0) + 1; });
        var isPost = function(i){ return i.k === '독자칼럼' || i.k === '자유게시판'; };
        var list = upKind === '게시글' ? items.filter(isPost) : upKind ? items.filter(function(i){ return i.k === upKind; }) : items;
        var nPost = items.filter(isPost).length;
        var h = '<div class="chips"><button data-uk=""' + (!upKind ? ' class="on"' : '') + '>전체 ' + items.length + '</button>'
          + (nPost ? '<button data-uk="게시글"' + (upKind === '게시글' ? ' class="on"' : '') + '>게시글(칼럼·자유) ' + nPost + '</button>' : '')
          + kinds.filter(function(k){ return count[k]; }).map(function(k){ return '<button data-uk="' + k + '"' + (upKind === k ? ' class="on"' : '') + '>' + k + ' ' + count[k] + '</button>'; }).join('') + '</div>';
        if (!list.length) h += '<p class="card muted">이 날 올라온 것이 없습니다.</p>';
        else h += '<ul class="posts">' + list.map(function(i, n){
          var nm = i.w.id ? (nk[i.w.id] || '회원') : (i.w.name || '');
          var role = i.w.id ? (admins[i.w.id] ? '관리자' : '회원') : '';
          return '<li><a href="' + esc(i.href) + '"><span class="muted small" style="min-width:46px">' + (n + 1) + '. ' + hm(i.t) + '</span><span class="tag">' + esc(i.tag) + '</span><span style="flex:1;min-width:0"><strong>' + esc(i.title || '(제목 없음)') + '</strong>'
            + '<span class="muted small" style="display:block">' + esc(i.k) + (nm ? ' · ' + esc(nm) : '') + (role ? ' (' + role + ')' : '') + (i.note ? ' · ' + esc(i.note) : '') + '</span></span></a></li>'; }).join('') + '</ul>';
        h += '<p class="muted small">올라온 시각이 이른 것부터 보여 줍니다. 유튜브 영상은 홈페이지에 파일을 올리지 않고 유튜브 링크만 가져옵니다(재생목록 목록은 매시간 갱신).</p>';
        var el = document.getElementById('up-list'); if (el) el.innerHTML = h;
      });
    });
  }
  box.addEventListener('click', function(ev){
    var b = ev.target.closest('[data-up],[data-uk]'); if (!b || !document.getElementById('up-list')) return;
    if (b.hasAttribute('data-uk')) { upKind = b.getAttribute('data-uk'); uploads(); return; }
    var n = +b.getAttribute('data-up');
    if (n === 0) upDay = kday(new Date());
    else { var q = upDay.split('-'); upDay = kday(new Date(Date.UTC(+q[0], +q[1]-1, +q[2] + n, 3))); }
    uploads();
  });

  // 2026-12-10 사용자 "오늘 새 게시글이 클릭을 해도 무엇인지 나오지 않아": 오늘 요약의 '오늘 새 게시글' 카드를 누르면 자유게시판 목록 대신 오늘 업로드현황에서 오늘 올라온 독자칼럼·자유게시판 글만 보여 줌
  box.addEventListener('click', function(ev){
    var a = ev.target.closest('[data-ukgo]'); if (!a) return;
    upKind = a.getAttribute('data-ukgo'); upDay = kday(new Date());
    if (location.hash === '#uploads') { ev.preventDefault(); route(); }
  });

  function route(){
    var tab = (location.hash || '#home').slice(1);
    if (!TABS.some(function(t){ return t[0] === tab; })) tab = 'home';
    shell(tab);
    ({ home: home, uploads: uploads, pending: pending, comments: comments, members: members, venues: venues, stats: stats, settings: settings })[tab]();
  }
  // 2026-12-01 사용자 "관리자 화면만 로그인 계정 이름·시각을 기록하게, 관리자가 아닌 사람이 열면 따로 표시": 열 때마다 서버에 접속 기록 (022 log_admin_open, 계정·등급은 서버가 정함)
  function logOpen(){
    var ua = navigator.userAgent, dev = /iPad|Tablet/i.test(ua) ? '태블릿' : /Mobi|Android|iPhone/i.test(ua) ? '휴대폰' : 'PC';
    return Promise.race([sb.rpc('log_admin_open', { p_device: dev, p_path: location.pathname }).then(function(){}, function(){}), new Promise(function(ok){ setTimeout(ok, 1500); })]);
  }
  PGS.me().then(function(m){
    me = m || {};
    var logged = logOpen();
    if (!me.user) { logged.then(function(){ location.href = root + 'login.html?next=' + encodeURIComponent('admin/index.html'); }); return; }
    if (!me.profile || me.profile.role !== 'admin') { box.innerHTML = '<p class="card muted">관리자만 볼 수 있는 화면입니다.</p>'; return; }
    window.addEventListener('hashchange', route);
    route();
  });
})();
