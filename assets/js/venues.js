// 구장 정보 화면 (venues.html) + 일정 장소 좌표 보강에 쓰는 구장 목록
(function(){
  if (!window.sb) return;
  var root = document.body.getAttribute('data-root') || '';
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  // 완전한 전화번호만 각각 연결하고 구분자, 담당자명, 생략된 끝자리는 원문대로 둔다.
  function phoneLinks(phone){
    var re = /(^|[^\d])((?:02|050\d|0\d{2})[\s.)-]*\d{3,4}[\s.-]*\d{4}|1[568]\d{2}[\s.-]*\d{4}|14\d{2}[\s.-]*\d{2}|0(?:2|\d{2})[\s.-]*120)(?!\d)/g;
    return esc(phone).replace(re, function(_, prefix, number){
      return prefix + '<a class="pgtel" href="tel:' + number.replace(/\D/g, '') + '">' + number + '</a>';
    });
  }
  var box = document.getElementById('venues');
  if (!box) return;
  var q = new URLSearchParams(location.search);
  var st = { s: q.get('s') || '', g: q.get('g') || '', k: q.get('q') || '' }, rows = [];
  // 2026-12-06 사용자 "메뉴 구장정보에서 수정 삭제 추가할 수 있도록 만들어줘 내용도 변경할 수 있게": 관리자·편집자는 이 화면에서 바로 추가·수정·삭제 (venues 표 RLS is_editor)
  var isEd = false, editing = null, askDel = null;
  var IK = ['운영 시간','운영 기간','이용 방법','예약·문의','이용료 안내','시설','공인인증','참고'];
  function won(v){ var n = String(v).replace(/[^\d]/g,''); return /^\d+$/.test(String(v).trim()) ? Number(n).toLocaleString('ko-KR') + '원' : esc(v); }
  function card(v){
    var addr = v.address || v.map_address || '';
    var links = '';
    if (v.lat && v.lng) {
      var base = root + 'place.html?n=' + encodeURIComponent(v.name) + '&lat=' + v.lat + '&lng=' + v.lng;
      links = '<a class="mapbtn nv" href="' + base + '&go=naver">네이버</a><a class="mapbtn kk" href="' + base + '&go=kakao">카카오</a>';
    } else {
      var b2 = root + 'place.html?n=' + encodeURIComponent(v.name) + '&a=' + encodeURIComponent(v.sigungu + ' ' + v.name);
      links = '<a class="mapbtn nv" href="' + b2 + '&go=naver">네이버</a><a class="mapbtn kk" href="' + b2 + '&go=kakao">카카오</a>';
    }
    // 이용 안내 (2026-11-30, 명단DB 원데이터의 운영 시간·이용 방법·예약·시설 등)
    var IK = ['운영 시간','운영 기간','이용 방법','예약·문의','이용료 안내','시설','공인인증','참고'];
    var inf = v.info || {}, ik = IK.filter(function(k){ return inf[k]; });
    var info = ik.length ? '<details><summary>이용 안내</summary><ul class="fees">' + ik.map(function(k){
      return '<li><span style="flex:none">' + esc(k) + '</span><b style="font-weight:400">' + esc(inf[k]).replace(/\n/g,'<br>') + '</b></li>'; }).join('') + '</ul><small class="muted">협회·구장 안내 자료 기준이며 바뀔 수 있습니다.</small></details>' : '';
    // 사용료 보기는 2026-11-30 사용자 요청으로 삭제
    return '<div class="ev vn" data-vid="' + v.id + '"><div class="ev-top"><span class="tag">' + esc(v.sido) + '</span><span class="reg">' + esc(v.sigungu) + '</span>'
      + (v.note ? '<span class="ev-date">' + esc(v.note) + '</span>' : '') + '</div>'
      + '<strong class="ev-title">' + esc(v.name) + '</strong>'
      + (v.aliases && v.aliases.length ? '<div class="vn-meta">다른 이름 ' + v.aliases.map(esc).join(', ') + '</div>' : '')
      + (addr ? '<div class="ev-place">' + esc(addr) + '</div>' : '')
      + '<div class="ev-place">' + links + (v.phone ? ' ' + phoneLinks(v.phone) : '') + '</div>'
      + (function(){ var m = []; if (v.holes) m.push(v.holes + '홀'); if (v.operator) m.push('관리 ' + esc(v.operator)); if (v.built) m.push('준공 ' + esc(v.built)); return m.length ? '<div class="vn-meta">' + m.join(' · ') + '</div>' : ''; })()
      + info
      + (isEd ? '<div class="vadm">' + (askDel === v.id ? '<span class="q">"' + esc(v.name) + '"을(를) 지울까요? 되돌릴 수 없습니다.</span><button type="button" class="btn danger sm" data-a="delok" data-id="' + v.id + '">지우기</button><button type="button" class="btn line sm" data-a="delno">그만두기</button>' : '<button type="button" class="btn line sm" data-a="edit" data-id="' + v.id + '">수정</button><button type="button" class="btn danger sm" data-a="del" data-id="' + v.id + '">삭제</button>') + '</div>' : '')
      + '</div>';
  }
  function vform(v){
    function f(n, l, val, ph, full){ return '<label' + (full ? ' class="full"' : '') + '>' + l + '<input type="text" name="' + n + '" value="' + esc(val == null ? '' : val) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></label>'; }
    var inf = v.info || {};
    return '<form class="vform" data-id="' + (v.id || 'new') + '"><h3>' + (v.id ? '구장 수정: ' + esc(v.name) : '새 구장 추가') + '</h3><div class="vrow">'
      + f('name', '구장 이름 (필수)', v.name, '', true) + f('aliases', '다른 이름 (쉼표로 나눔, 찾기에 쓰임)', (v.aliases || []).join(', '), '예: 회천파크골프장', true)
      + f('sido', '시·도 (필수)', v.sido, '예: 대전') + f('sigungu', '시·군·구', v.sigungu, '예: 유성구')
      + f('address', '주소', v.address, '', true) + f('map_address', '지도용 주소 (주소가 지도에서 안 찾아질 때만)', v.map_address, '', true)
      + f('phone', '전화', v.phone, '042-000-0000') + f('holes', '홀 수', v.holes, '36') + f('operator', '관리', v.operator) + f('built', '준공', v.built, '예: 2022년')
      + f('note', '비고 (카드 오른쪽 위 작은 글씨)', v.note, '', true)
      + f('lat', '위도 (길안내용)', v.lat, '예: 36.416909') + f('lng', '경도 (길안내용)', v.lng, '예: 127.41564') + '</div>'
      + '<p class="hint">위도·경도가 없으면 네이버·카카오 단추는 이름과 지역으로 찾습니다.</p>'
      + '<fieldset><legend>이용 안내 (비워 두면 안 보임)</legend><div class="vrow">' + IK.map(function(k){ return '<label class="full">' + k + '<textarea name="info_' + k + '">' + esc(inf[k] || '') + '</textarea></label>'; }).join('') + '</div></fieldset>'
      + '<div class="vacts"><button type="submit" class="btn">저장</button><button type="button" class="btn line" data-a="cancel">취소</button><span class="vmsg"></span></div></form>';
  }
  // 찾기: 이름·다른 이름(aliases)·지역·주소·비고, 띄어쓰기 무시 (2026-11-29, 예: '회천' -> 제주시생활체육공원파크골프장)
  function hit(v, k){ var t = [v.name].concat(v.aliases || []).concat([v.sido, v.sigungu, v.address, v.map_address, v.note]).join(' '); return t.indexOf(k) >= 0 || t.replace(/\s+/g, '').indexOf(k.replace(/\s+/g, '')) >= 0; }
  function render(){
    var sidos = [], gus = [];
    rows.forEach(function(v){ if (sidos.indexOf(v.sido) < 0) sidos.push(v.sido); if (v.sido === st.s && gus.indexOf(v.sigungu) < 0) gus.push(v.sigungu); });
    sidos.sort(); gus.sort();
    var k = st.k.trim();
    var list = rows.filter(function(v){ return (!st.s || v.sido === st.s) && (!st.g || v.sigungu === st.g) && (!k || hit(v, k)); });
    var h = '<div class="vn-search"><input id="vq" type="search" placeholder="구장 이름이나 지역으로 찾기" value="' + esc(st.k) + '"></div>';
    /* 2026-12-13 구장 수 숫자 표시 (사용자 "구장정보에도 몇개인지 숫자로 넣어줘") */
    var cS = {}, cG = {}; rows.forEach(function(v){ cS[v.sido] = (cS[v.sido] || 0) + 1; if (v.sido === st.s) cG[v.sigungu] = (cG[v.sigungu] || 0) + 1; });
    h += '<div class="chips">' + [''].concat(sidos).map(function(s){ return '<button data-s="' + esc(s) + '"' + (st.s === s ? ' class="on"' : '') + '>' + (s ? esc(s) : '전국') + '<span class="vn-cnt">' + (s ? cS[s] : rows.length) + '</span></button>'; }).join('') + '</div>';
    if (gus.length) h += '<div class="chips reg-chips">' + [''].concat(gus).map(function(g){ return '<button data-g="' + esc(g) + '"' + (st.g === g ? ' class="on"' : '') + '>' + (g ? esc(g) : '전체') + '<span class="vn-cnt">' + (g ? cG[g] : cS[st.s]) + '</span></button>'; }).join('') + '</div>';
    if (isEd) h += '<div class="vadm-bar"><b>관리자</b><button type="button" class="btn sm" data-a="add">+ 구장 추가</button><span class="muted small">카드마다 [수정]·[삭제]가 보입니다. 다른 사람에게는 보이지 않습니다.</span></div>' + (editing === 'new' ? vform({ sido: st.s, sigungu: st.g, info: {} }) : '');
    h += '<p class="vn-count"><b>' + (st.s ? esc(st.s) + (st.g ? ' ' + esc(st.g) : '') : '전국') + (k ? ' · "' + esc(k) + '"' : '') + ' 파크골프장 ' + list.length + '곳</b>' + ((st.s || k) ? ' <span class="muted small">(전국 ' + rows.length + '곳)</span>' : '') + '</p>';
    h += list.length ? '<div class="evs">' + list.slice(0, 700).map(function(v){ return editing === v.id ? vform(v) : card(v); }).join('') + '</div>' : '<p class="muted card">찾는 구장이 없습니다.</p>';
    if (list.length > 700) h += '<p class="muted small">700곳까지 보여 드립니다. 지역을 골라 주세요.</p>';
    box.innerHTML = h;
    var p = new URLSearchParams(); if (new URLSearchParams(location.search).get('t') === 'near') p.set('t', 'near'); if (st.s) p.set('s', st.s); if (st.g) p.set('g', st.g); if (k) p.set('q', k);
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }
  box.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    var a = b.getAttribute('data-a'), bid = b.getAttribute('data-id') ? +b.getAttribute('data-id') : null;
    if (a === 'add') { editing = 'new'; askDel = null; render(); var nf = box.querySelector('.vform'); if (nf) nf.scrollIntoView({ block: 'start' }); return; }
    if (a === 'edit') { editing = bid; askDel = null; render(); var ef = box.querySelector('.vform'); if (ef) ef.scrollIntoView({ block: 'start' }); return; }
    if (a === 'cancel') { editing = null; render(); return; }
    if (a === 'del') { askDel = bid; render(); return; }
    if (a === 'delno') { askDel = null; render(); return; }
    if (a === 'delok') { b.disabled = true; sb.from('venues').delete().eq('id', bid).then(function(r){ askDel = null; if (r.error) { var qq = b.parentNode.querySelector('.q'); if (qq) qq.textContent = '지우지 못했습니다. ' + (/foreign|violates/.test(r.error.message) ? '(조인글·일정에 연결된 구장은 지울 수 없습니다)' : '(' + r.error.message + ')'); b.disabled = false; return; } reload(); }); return; }
    if (b.hasAttribute('data-s')) { st.s = b.getAttribute('data-s'); st.g = ''; render(); }
    if (b.hasAttribute('data-g')) { st.g = b.getAttribute('data-g'); render(); }
  });
  var tm = 0;
  box.addEventListener('input', function(e){
    if (e.target.id !== 'vq') return;
    clearTimeout(tm);
    tm = setTimeout(function(){ st.k = e.target.value; var pos = e.target.selectionStart; render(); var i = document.getElementById('vq'); i.focus(); i.setSelectionRange(pos, pos); }, 250);
  });
  box.addEventListener('submit', function(e){
    var f = e.target; if (!f.classList.contains('vform')) return; e.preventDefault();
    var m = f.querySelector('.vmsg'), id = f.getAttribute('data-id');
    function err(t){ m.className = 'vmsg err'; m.textContent = t; }
    var g = function(n){ return (f.elements[n].value || '').trim(); };
    var lat = g('lat') ? Number(g('lat')) : null, lng = g('lng') ? Number(g('lng')) : null, holes = g('holes') ? parseInt(g('holes'), 10) : null;
    if (!g('name')) return err('구장 이름을 넣어 주세요.');
    if (!g('sido')) return err('시·도를 넣어 주세요.');
    if ((lat !== null && !isFinite(lat)) || (lng !== null && !isFinite(lng)) || (holes !== null && !isFinite(holes))) return err('위도·경도·홀 수는 숫자로 넣어 주세요.');
    if (lat !== null && (lat < 33 || lat > 39 || lng === null || lng < 124 || lng > 132)) return err('위도·경도가 대한민국 밖입니다. 다시 확인해 주세요.');
    var info = {}; IK.forEach(function(k){ var t = (f.elements['info_' + k].value || '').trim(); if (t) info[k] = t; });
    var row = { name: g('name'), aliases: g('aliases').split(/[,，]/).map(function(s){ return s.trim(); }).filter(Boolean), sido: g('sido'), sigungu: g('sigungu') || null,
      address: g('address') || null, map_address: g('map_address') || null, phone: g('phone') || null, holes: holes, operator: g('operator') || null, built: g('built') || null,
      note: g('note') || null, lat: lat, lng: lng, info: info, updated_at: new Date().toISOString() };
    m.className = 'vmsg'; m.textContent = '저장하는 중…';
    var p = id === 'new' ? sb.from('venues').insert(Object.assign({ source: 'manual' }, row)).select('id') : sb.from('venues').update(row).eq('id', +id).select('id');
    p.then(function(r){ if (r.error) return err('저장하지 못했습니다. (' + r.error.message + ')'); if (!r.data || !r.data.length) return err('저장하지 못했습니다. 관리자 권한을 확인해 주세요.');
      var nid = r.data[0].id; editing = null; reload().then(function(){ var c = box.querySelector('[data-vid="' + nid + '"]'); if (c) c.scrollIntoView({ block: 'center' }); }); });
  });
  function reload(){ return sb.from('venues').select('id,name,aliases,sido,sigungu,address,map_address,phone,operator,built,note,lat,lng,holes,info').order('sido').order('sigungu').order('name').limit(2000)
    .then(function(r){ if (r.error) { box.innerHTML = '<p class="muted">불러오지 못했습니다.</p>'; return; } rows = r.data || []; render(); }); }
  if (!document.getElementById('vadm-css')) { var cs = document.createElement('style'); cs.id = 'vadm-css';
    cs.textContent = '.evs .vform{grid-column:1/-1}.btn.sm{padding:5px 12px;font-size:13px;min-height:0}.vadm{display:flex;gap:6px;justify-content:flex-end;align-items:center;flex-wrap:wrap;border-top:1px dashed var(--line,#ddd);margin-top:8px;padding-top:8px}.vadm .q{color:#c62828;font-weight:600;margin-right:auto;font-size:14px}'
      + '.vadm-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#fff8e1;border:1px solid #f0d58a;border-radius:10px;padding:8px 12px;margin:8px 0}.vadm-bar b{color:#8a5a00}'
      + '.vform{background:#fff;border:2px solid var(--main,#1a4f1c);border-radius:10px;padding:14px 16px;margin:8px 0 12px}.vform h3{margin:0 0 10px;font-size:17px;color:var(--main,#1a4f1c)}'
      + '.vform .vrow{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}.vform label{display:block;font-size:13px;font-weight:600;color:var(--sub,#555)}.vform .full{grid-column:1/-1}'
      + '.vform input,.vform textarea{display:block;width:100%;box-sizing:border-box;margin-top:3px;font:inherit;font-size:15px;padding:7px 10px;border:1px solid #ccc;border-radius:8px;background:#fff;color:inherit}.vform textarea{min-height:56px;resize:vertical}'
      + '.vform fieldset{border:1px solid var(--line,#ddd);border-radius:8px;padding:8px 12px 10px;margin:10px 0}.vform legend{font-size:13px;font-weight:700;padding:0 4px}.vform .hint{font-size:12px;color:var(--sub,#666);margin:6px 0}'
      + '.vform .vacts{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}.vmsg{font-size:14px;font-weight:600}.vmsg.err{color:#c62828}'
      + '@media(max-width:600px){.vform .vrow{grid-template-columns:1fr}}';
    document.head.appendChild(cs); }
  box.innerHTML = '<p class="muted">구장 정보를 불러오는 중입니다…</p>';
  reload();
  // 관리자·편집자인지 확인 (profiles.role)
  sb.auth.getUser().then(function(r){ var u = r.data && r.data.user; if (!u) return;
    sb.from('profiles').select('role').eq('id', u.id).maybeSingle().then(function(p){ if (p.data && (p.data.role === 'admin' || p.data.role === 'editor')) { isEd = true; if (rows.length) render(); } }); });
})();
