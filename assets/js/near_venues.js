// 구장 정보 > 인근지역검색 (assets/venue_daejeon.html 안에서 실행)
// 2026-12-06 사용자 "메뉴 구장정보에서 수정 삭제 추가할 수 있도록 만들어줘 내용도 변경할 수 있게 바꿔줘"
// - 내용: Supabase near_regions(머리글·안내) + near_venues(구장 카드). 누구나 읽기, 관리자만 쓰기(RLS is_admin)
// - 관리자로 로그인하면 [+ 구장 추가] [머리글·안내 수정], 카드마다 [수정] [삭제]. 브라우저 기본 확인창 대신 화면 안에서 확인
(function(){
  var REGION = document.body.getAttribute('data-region') || 'daejeon';
  var sb = window.sb;
  var $ = function(id){ return document.getElementById(id); };
  var list = $('courseList');
  if (!sb) { list.innerHTML = '<p class="notice">구장 정보를 불러오지 못했습니다.</p>'; return; }
  var R = {}, V = [], isAdm = false, filt = 'all', editing = null, askDel = null;
  var DAYS = '일월화수목금토';
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  // 내용 글자: 줄바꿈 → <br>, **굵게**, 전화번호는 누르면 전화
  function rich(t){
    return esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\d-])(0\d{1,3}-\d{3,4}-\d{4})(?![\d])/g, function(m, a, p){ return a + '<a href="tel:' + p + '" style="color:inherit;text-decoration:none;">' + p + '</a>'; })
      .replace(/\n/g, '<br>');
  }
  function badgeCls(t){
    if (t === '무료') return 'tag-free'; if (/타지역/.test(t)) return 'tag-visitor'; if (/^협회 공인|^공인/.test(t)) return 'certified-badge';
    if (/^\d+\s*홀$/.test(t)) return 'hole-badge'; if (/전화/.test(t)) return 'tag-phone'; if (/예약/.test(t)) return 'tag-online'; return 'tag-phone';
  }
  function group(km){ km = +km; return km <= 30 ? '30km 이내' : km <= 50 ? '30–50km' : km <= 70 ? '50–70km' : '70km 넘음'; }
  function placeUrl(v){
    var u = 'https://parkgolfsegye.co.kr/place.html?n=' + encodeURIComponent(v.place_n || v.name);
    if (v.lat && v.lng) u += '&lat=' + v.lat + '&lng=' + v.lng;
    return u;
  }
  function closedToday(v){ var d = new Date().getDay(); return String(v.closed_days || '').split(',').filter(Boolean).map(Number).indexOf(d) >= 0; }
  function card(v){
    var km = v.km == null ? '' : String(+v.km);
    var h = '<div class="course-card' + (v.unavailable ? ' unavailable' : '') + '" data-id="' + v.id + '"><div class="card-main"><div class="info-col">'
      + '<div class="info-badges">' + (v.badges || []).map(function(b){ return '<span class="' + badgeCls(b) + '">' + esc(b) + '</span>'; }).join('') + '</div>'
      + '<div class="name-row">' + (km ? '<span class="dist-inline"><span class="dist-num">' + km + '</span><span class="dist-unit">km</span></span>' : '')
      + '<a class="course-name" href="' + esc(placeUrl(v)) + '" target="_top" rel="noopener">' + esc(v.name) + '</a>'
      + (v.unavailable ? '<span class="unavailable-badge">이용 불가</span>' : (closedToday(v) ? '<span class="closed-today-badge">휴장</span>' : '')) + '</div>'
      + (v.address ? '<div class="address">' + esc(v.address) + '</div>' : '') + '</div></div>';
    var D = v.details || [];
    if (D.length) h += '<div class="card-detail">' + D.map(function(d){
      var cls = d.muted ? ' muted' : (d.label === '이용 요금' ? (/^무료/.test(d.value || '') ? ' fee-free' : ' fee-paid') : '');
      return '<div class="detail-item' + (d.full ? ' span-full' : '') + '"><div class="detail-label">' + esc(d.label) + '</div><div class="detail-value' + cls + '">' + rich(d.value) + '</div></div>'; }).join('') + '</div>';
    var items = (v.res_items || []).filter(Boolean);
    if (v.res_url || items.length) h += '<div class="reservation-row"><span class="reservation-label">예약</span>'
      + (v.res_url ? '<a class="res-btn" href="' + esc(v.res_url) + '" target="_top" rel="noopener">' + esc(v.res_text || '온라인 예약') + '</a>' : '')
      + items.map(function(t){ return '<span class="res-phone">' + rich(t) + '</span>'; }).join('') + '</div>';
    if (isAdm) h += '<div class="card-adm">' + (askDel === v.id ? '<span class="q">"' + esc(v.name) + '"을(를) 지울까요? 되돌릴 수 없습니다.</span><button type="button" class="abtn del" data-a="delok">지우기</button><button type="button" class="abtn" data-a="delno">그만두기</button>'
      : '<button type="button" class="abtn" data-a="edit">수정</button><button type="button" class="abtn del" data-a="del">삭제</button>') + '</div>';
    return h + '</div>';
  }
  var FL = [['all', '전체'], ['certified', '협회 공인'], ['free', '무료'], ['visitor', '타지역 가능'], ['online', '온라인 예약']];
  function render(){
    var n = V.length;
    $('rEye').textContent = R.eyebrow || ''; $('rTitle').textContent = R.title || '';
    $('rSub').textContent = (R.sub || '').replace(/\{n\}/g, n);
    $('rNotice').innerHTML = rich(R.notice || '');
    var last = [R.updated_at].concat(V.map(function(v){ return v.updated_at; })).filter(Boolean).sort().pop();
    if (last) { var d = new Date(last); $('update-stamp').textContent = '업데이트 ' + d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + DAYS.charAt(d.getDay()) + ')'; }
    $('filters').innerHTML = FL.map(function(f){ var c = f[0] === 'all' ? n : V.filter(function(v){ return v[f[0]]; }).length;
      return '<button class="filter-btn' + (filt === f[0] ? ' active' : '') + '" data-f="' + f[0] + '">' + f[1] + (f[0] === 'all' || f[0] === 'certified' ? ' ' + c + '곳' : '') + '</button>'; }).join('');
    var L = V.filter(function(v){ return filt === 'all' || v[filt]; }), g = '', h = '';
    L.forEach(function(v){
      if (filt === 'all') { var gg = group(v.km); if (gg !== g) { g = gg; h += '<div class="dist-group-label">' + gg + '</div>'; } }
      h += editing === v.id ? editor(v) : card(v);
    });
    list.innerHTML = h || '<p class="notice">조건에 맞는 구장이 없습니다.</p>';
    $('admBar').classList.toggle('on', isAdm);
    $('newEd').innerHTML = editing === 'new' ? editor({ region: REGION, badges: [], details: [{ label: '이용 요금', value: '', full: false }, { label: '운영 시간', value: '', full: false }, { label: '휴장일', value: '', full: true }, { label: '타지역민 이용', value: '', full: true }], res_items: [] }) : '';
  }
  function load(){
    return Promise.all([
      sb.from('near_regions').select('*').eq('key', REGION).maybeSingle(),
      sb.from('near_venues').select('*').eq('region', REGION).order('km', { ascending: true, nullsFirst: false }).order('sort_no')
    ]).then(function(r){
      if (r[1].error) { list.innerHTML = '<p class="notice">구장 정보를 불러오지 못했습니다.</p>'; return; }
      R = r[0].data || {}; V = r[1].data || []; render();
    });
  }
  // ── 편집 화면 ──
  function drow(d){
    return '<div class="drow"><input type="text" data-k="label" value="' + esc(d.label) + '" placeholder="항목 이름 (예: 운영 시간)"><textarea data-k="value" placeholder="내용 (줄바꿈 그대로 보임)">' + esc(d.value) + '</textarea>'
      + '<div class="opts"><label><input type="checkbox" data-k="full"' + (d.full ? ' checked' : '') + '> 한 줄 전체</label><label><input type="checkbox" data-k="muted"' + (d.muted ? ' checked' : '') + '> 흐린 글씨</label><button type="button" class="abtn del" data-a="drm">빼기</button></div></div>';
  }
  function chk(name, on, label){ return '<label><input type="checkbox" name="' + name + '"' + (on ? ' checked' : '') + '> ' + label + '</label>'; }
  function editor(v){
    var cd = String(v.closed_days || '').split(',').filter(Boolean);
    return '<form class="ved" data-id="' + (v.id || 'new') + '"><h3>' + (v.id ? '구장 수정: ' + esc(v.name) : '새 구장 추가') + '</h3>'
      + '<div class="row"><label class="full">구장 이름<input type="text" name="name" value="' + esc(v.name) + '" required></label>'
      + '<label>거리 (km, 기준 위치에서)<input type="number" name="km" step="0.1" value="' + (v.km == null ? '' : +v.km) + '"></label>'
      + '<label>주소<input type="text" name="address" value="' + esc(v.address) + '"></label>'
      + '<label>위도 (길안내용)<input type="text" name="lat" value="' + (v.lat == null ? '' : v.lat) + '" placeholder="예: 36.416909"></label>'
      + '<label>경도 (길안내용)<input type="text" name="lng" value="' + (v.lng == null ? '' : v.lng) + '" placeholder="예: 127.41564"></label>'
      + '<label class="full">지도에서 찾을 이름 (비우면 구장 이름)<input type="text" name="place_n" value="' + esc(v.place_n) + '"></label></div>'
      + '<label>배지 (쉼표로 나눔)<input type="text" name="badges" value="' + esc((v.badges || []).join(', ')) + '" placeholder="무료, 타지역 가능, 온라인 예약, 밴드 예약, 전화 예약, 협회 공인, 54홀"></label>'
      + '<p class="hint">배지 색은 글자에 맞춰 자동으로 정해집니다.</p>'
      + '<fieldset><legend>거르기 단추에 넣기</legend><div class="checks">' + chk('certified', v.certified, '협회 공인') + chk('free', v.free, '무료') + chk('visitor', v.visitor, '타지역 가능') + chk('online', v.online, '온라인 예약') + chk('unavailable', v.unavailable, '이용 불가 (주황 표시)') + '</div></fieldset>'
      + '<fieldset><legend>정기 휴장 요일 (그날 이름 옆에 "휴장" 표시)</legend><div class="checks">' + DAYS.split('').map(function(d, i){ return '<label><input type="checkbox" name="cd" value="' + i + '"' + (cd.indexOf(String(i)) >= 0 ? ' checked' : '') + '> ' + d + '</label>'; }).join('') + '</div></fieldset>'
      + '<fieldset><legend>상세 항목</legend><p class="hint">**글자** 처럼 쓰면 굵게, 전화번호(042-123-4567)는 누르면 바로 전화가 걸립니다.</p><div class="drows">' + (v.details || []).map(drow).join('') + '</div><button type="button" class="abtn" data-a="dadd">+ 항목 추가</button></fieldset>'
      + '<fieldset><legend>예약</legend><div class="row"><label>예약 단추 글자<input type="text" name="res_text" value="' + esc(v.res_text) + '" placeholder="타지역민 온라인 예약"></label>'
      + '<label>예약 단추 주소 (비우면 단추 없음)<input type="text" name="res_url" value="' + esc(v.res_url) + '" placeholder="https://"></label>'
      + '<label class="full">단추 옆 안내 (한 줄에 하나)<textarea name="res_items">' + esc((v.res_items || []).join('\n')) + '</textarea></label></div></fieldset>'
      + '<div class="acts"><button type="submit" class="abtn pri">저장</button><button type="button" class="abtn" data-a="cancel">취소</button><span class="msg"></span></div></form>';
  }
  function hdrEditor(){
    return '<form class="ved" id="hdrForm"><h3>머리글·안내 수정</h3><div class="row">'
      + '<label class="full">작은 제목<input type="text" name="eyebrow" value="' + esc(R.eyebrow) + '"></label>'
      + '<label class="full">제목<input type="text" name="title" value="' + esc(R.title) + '"></label>'
      + '<label class="full">설명 ({n} 자리에 구장 수가 자동으로 들어감)<input type="text" name="sub" value="' + esc(R.sub) + '"></label>'
      + '<label class="full">안내 글<textarea name="notice">' + esc(R.notice) + '</textarea></label></div>'
      + '<div class="acts"><button type="submit" class="abtn pri">저장</button><button type="button" class="abtn" data-a="hcancel">취소</button><span class="msg"></span></div></form>';
  }
  function num(x){ x = String(x || '').trim(); if (!x) return null; var n = Number(x); return isFinite(n) ? n : NaN; }
  function save(f){
    var msg = f.querySelector('.msg'), id = f.getAttribute('data-id');
    var lat = num(f.lat.value), lng = num(f.lng.value), km = num(f.km.value);
    if (!f.name.value.trim()) { msg.className = 'msg err'; msg.textContent = '구장 이름을 넣어 주세요.'; return; }
    if ([lat, lng, km].some(function(x){ return x !== x; })) { msg.className = 'msg err'; msg.textContent = '거리·위도·경도는 숫자로 넣어 주세요.'; return; }
    if (lat != null && (lat < 33 || lat > 39 || lng == null || lng < 124 || lng > 132)) { msg.className = 'msg err'; msg.textContent = '위도·경도가 대한민국 밖입니다. 다시 확인해 주세요.'; return; }
    var row = {
      region: REGION, name: f.name.value.trim(), km: km, address: f.address.value.trim() || null, lat: lat, lng: lng, place_n: f.place_n.value.trim() || null,
      badges: f.badges.value.split(/[,，]/).map(function(s){ return s.trim(); }).filter(Boolean),
      certified: f.certified.checked, free: f.free.checked, visitor: f.visitor.checked, online: f.online.checked, unavailable: f.unavailable.checked,
      closed_days: Array.prototype.filter.call(f.querySelectorAll('input[name=cd]'), function(c){ return c.checked; }).map(function(c){ return c.value; }).join(','),
      details: Array.prototype.map.call(f.querySelectorAll('.drow'), function(r){ return { label: r.querySelector('[data-k=label]').value.trim(), value: r.querySelector('[data-k=value]').value.replace(/\s+$/, ''), full: r.querySelector('[data-k=full]').checked, muted: r.querySelector('[data-k=muted]').checked }; }).filter(function(d){ return d.label || d.value; }),
      res_text: f.res_text.value.trim() || null, res_url: f.res_url.value.trim() || null,
      res_items: f.res_items.value.split('\n').map(function(s){ return s.trim(); }).filter(Boolean),
      updated_at: new Date().toISOString()
    };
    if (row.res_url && !/^https?:\/\//.test(row.res_url)) { msg.className = 'msg err'; msg.textContent = '예약 주소는 https:// 로 시작해야 합니다.'; return; }
    msg.className = 'msg'; msg.textContent = '저장하는 중…';
    var p = id === 'new' ? sb.from('near_venues').insert(Object.assign({ sort_no: V.length + 1 }, row)) : sb.from('near_venues').update(row).eq('id', +id);
    p.then(function(r){
      if (r.error) { msg.className = 'msg err'; msg.textContent = '저장하지 못했습니다. (' + r.error.message + ')'; return; }
      editing = null; load().then(function(){ var c = id === 'new' ? null : document.querySelector('.course-card[data-id="' + id + '"]'); if (c) c.scrollIntoView({ block: 'center' }); });
    });
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-f')) { filt = b.getAttribute('data-f'); render(); return; }
    var a = b.getAttribute('data-a'), c = b.closest('.course-card'), id = c ? +c.getAttribute('data-id') : null;
    if (b.id === 'addBtn') { editing = 'new'; askDel = null; render(); $('newEd').scrollIntoView({ block: 'start' }); return; }
    if (b.id === 'hdrBtn') { $('hdrEd').innerHTML = hdrEditor(); $('hdrEd').scrollIntoView({ block: 'start' }); return; }
    if (a === 'hcancel') { $('hdrEd').innerHTML = ''; return; }
    if (a === 'edit') { editing = id; askDel = null; render(); var f = document.querySelector('.ved[data-id="' + id + '"]'); if (f) f.scrollIntoView({ block: 'start' }); return; }
    if (a === 'cancel') { editing = null; render(); return; }
    if (a === 'del') { askDel = id; render(); return; }
    if (a === 'delno') { askDel = null; render(); return; }
    if (a === 'delok') { b.disabled = true; sb.from('near_venues').delete().eq('id', id).then(function(r){ askDel = null; if (r.error) { b.closest('.card-adm').querySelector('.q').textContent = '지우지 못했습니다. (' + r.error.message + ')'; return; } load(); }); return; }
    if (a === 'dadd') { b.previousElementSibling.insertAdjacentHTML('beforeend', drow({ label: '', value: '', full: true })); return; }
    if (a === 'drm') { b.closest('.drow').remove(); return; }
  });
  document.addEventListener('submit', function(e){
    var f = e.target; e.preventDefault();
    if (f.id === 'hdrForm') {
      var m = f.querySelector('.msg'); m.className = 'msg'; m.textContent = '저장하는 중…';
      sb.from('near_regions').update({ eyebrow: f.eyebrow.value.trim(), title: f.title.value.trim(), sub: f.sub.value.trim(), notice: f.notice.value.trim(), updated_at: new Date().toISOString() }).eq('key', REGION)
        .then(function(r){ if (r.error) { m.className = 'msg err'; m.textContent = '저장하지 못했습니다. (' + r.error.message + ')'; return; } $('hdrEd').innerHTML = ''; load(); });
      return;
    }
    if (f.classList.contains('ved')) save(f);
  });
  // 관리자인지 확인 (profiles.role = admin)
  sb.auth.getUser().then(function(r){
    var u = r.data && r.data.user; if (!u) return;
    sb.from('profiles').select('role').eq('id', u.id).maybeSingle().then(function(p){ if (p.data && p.data.role === 'admin') { isAdm = true; render(); } });
  });
  load();
})();
