// 해외투어: 여행 요청 목록 / 요청 보기 + 여행사 견적 댓글 (?id=) / 요청 쓰기 (?w=1, ?e=번호)
// 사용자 지시 2026-12-02 "해외투어 메뉴만들어주고, 희망자가 일자 및 기간, 희망여행지, 인원 총무이름 등을 입력하고 여행사가 견적을 낼 수 있게 댓글을 달 수 있도록 만들어줘"
// 같은 날 "여행과 관련하여 파크골프세계는 어떠한 책임도 지지않는다는 것을 명시해줘" -> 목록·보기·쓰기 화면과 견적 댓글 위에 안내, 쓰기는 동의 체크해야 올라감
// 데이터: Supabase tours, tour_contacts(총무 연락처, 로그인 회원만), 견적 = comments(target_type 'tour')
(function(){
  if (!window.sb) return;
  var root = PGS.root, esc = PGS.esc, box = document.getElementById('page-body');
  var q = new URLSearchParams(location.search);
  var WD = ['일','월','화','수','목','금','토'];
  var NOTICE = '파크골프세계는 회원과 여행사가 서로 연결될 수 있도록 게시판만 제공합니다. 여행 요청·견적·상담·계약·결제·환불, 여행 일정과 진행, 안전사고 등 여행과 관련된 모든 사항은 회원과 여행사 사이의 일이며, 파크골프세계는 이에 대해 어떠한 책임도 지지 않습니다. 계약 전에 여행사의 등록 여부(관광사업자 등록·여행자보험 등)와 계약 조건을 꼭 직접 확인하세요.';
  function notice(){ return '<div class="tour-notice"><b>책임 안내</b> ' + esc(NOTICE) + '</div>'; }
  function kst(){ return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); }
  function ymd(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  function dlabel(s){ if (!s) return ''; var p = s.split('-'), d = new Date(+p[0], +p[1]-1, +p[2]); return d.getFullYear() + '년 ' + (d.getMonth()+1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function dshort(s){ if (!s) return ''; var p = s.split('-'), d = new Date(+p[0], +p[1]-1, +p[2]); return (d.getMonth()+1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function span(t){ return dshort(t.start_date) + (t.end_date ? ' ~ ' + dshort(t.end_date) : '') + (t.period ? ' · ' + t.period : ''); }
  function loginUrl(){ return root + 'login.html?next=' + encodeURIComponent('tour.html' + location.search); }
  function msg(t, ok){ return '<p class="form-msg ' + (ok ? 'ok' : 'err') + '">' + esc(t) + '</p>'; }
  var SEL = 'id,title,author_id,start_date,end_date,period,destination,people,leader_name,depart_from,budget,rounds,note,status,created_at';

  /* 목록 */
  function list(){
    var since = new Date(kst()); since.setDate(since.getDate() - 30);
    Promise.all([sb.from('tours').select(SEL).gte('start_date', ymd(since)).order('start_date').limit(300), PGS.me()]).then(function(res){
      var rows = (res[0] && res[0].data) || [], me = res[1] || {};
      sb.rpc('comment_counts', { t: 'tour', ids: rows.map(function(t){ return t.id; }) }).then(function(cr){
        var cnt = {}; ((cr && cr.data) || []).forEach(function(c){ cnt[c.target_id] = c.n; });
        var h = '<div class="board-top"><p class="muted small">해외 파크골프 투어를 원하는 모임이 여행 조건을 올리면, 여행사가 댓글로 견적을 남기는 곳입니다.</p>'
          + '<a class="btn" href="' + (me.user ? root + 'tour.html?w=1' : loginUrl()) + '">여행 요청 쓰기</a></div>' + notice();
        h += rows.length ? '<div class="evs">' + rows.map(function(t){
          var done = t.status === 'closed';
          return '<a class="ev jn' + (done ? ' done' : '') + '" href="' + root + 'tour.html?id=' + t.id + '"><div class="ev-top"><span class="tag">' + (done ? '마감' : '견적 받는 중') + '</span>'
            + '<span class="reg">' + esc(t.destination) + '</span><span class="ev-date">' + esc(span(t)) + '</span></div>'
            + '<strong class="ev-title">' + esc(t.title || (t.destination + ' 파크골프 투어')) + '</strong>'
            + '<div class="ev-place">' + t.people + '명 · 총무 ' + esc(t.leader_name) + (t.depart_from ? ' · ' + esc(t.depart_from) + ' 출발' : '') + '</div>'
            + '<div class="vn-meta">견적 댓글 ' + (cnt[t.id] || 0) + '개</div></a>';
        }).join('') + '</div>' : '<p class="muted card">아직 올라온 여행 요청이 없습니다.</p>';
        box.innerHTML = h;
      });
    });
  }

  /* 요청 보기 + 견적 댓글 */
  function view(id){
    Promise.all([sb.from('tours').select(SEL).eq('id', id).maybeSingle(), PGS.me()]).then(async function(res){
      var t = res[0].data, me = res[1] || {};
      if (!t) { box.innerHTML = '<p class="muted">여행 요청을 찾을 수 없습니다.</p>'; return; }
      var mine = me.user && me.user.id === t.author_id, admin = me.profile && me.profile.role === 'admin';
      var nk = await PGS.nicks([t.author_id]);
      document.querySelector('h1').textContent = t.title || (t.destination + ' 파크골프 투어');
      var phone = '';
      if (me.user) { var c = (await sb.from('tour_contacts').select('phone').eq('tour_id', t.id).maybeSingle()).data; if (c && c.phone) phone = c.phone; }
      var h = '<div class="card jn-info">'
        + '<p><b>일정</b> ' + dlabel(t.start_date) + (t.end_date ? ' ~ ' + dlabel(t.end_date) : '') + (t.period ? ' · ' + esc(t.period) : '') + '</p>'
        + '<p><b>희망 여행지</b> ' + esc(t.destination) + '</p>'
        + '<p><b>인원</b> ' + t.people + '명</p>'
        + '<p><b>총무</b> ' + esc(t.leader_name) + (phone ? ' · <a class="pgtel" href="tel:' + phone.replace(/\D/g,'') + '">' + esc(phone) + '</a>' : (me.user ? '' : ' <span class="muted small">(연락처는 로그인한 회원에게만 보입니다)</span>')) + '</p>'
        + (t.depart_from ? '<p><b>출발지</b> ' + esc(t.depart_from) + '</p>' : '')
        + (t.budget ? '<p><b>1인 예산</b> ' + esc(t.budget) + '</p>' : '')
        + (t.rounds ? '<p><b>라운딩</b> ' + esc(t.rounds) + '</p>' : '')
        + '<p><b>상태</b> ' + (t.status === 'closed' ? '마감' : '견적 받는 중') + ' · <span class="muted small">' + esc(nk[t.author_id] || '회원') + ' · ' + PGS.when(t.created_at) + '</span></p>'
        + (t.note ? '<div class="detail">' + PGS.text(t.note) + '</div>' : '') + '</div>';
      h += '<div class="post-act">' + (mine || admin ? '<a class="btn line" href="' + root + 'tour.html?e=' + t.id + '">고치기</a><button class="btn line" id="tclose">' + (t.status === 'closed' ? '다시 견적 받기' : '마감하기') + '</button><button class="btn line" id="tdel">지우기</button>' : '')
        + '<a class="btn line" href="' + root + 'tour.html">목록으로</a></div><div id="task"></div>';
      h += '<div class="tour-quote-head"><h2 class="sec">여행사 견적</h2><p class="muted small">여행사는 아래 댓글로 견적을 남겨 주세요. 예: 여행사 이름 · 1인 금액 · 포함/불포함 사항 · 항공·숙소·라운딩 일정 · 연락처</p>' + notice() + '</div><section id="comments"></section>';
      box.innerHTML = h;
      if (window.PGS_COMMENTS) {
        PGS_COMMENTS('tour', t.id);
        var cw = document.getElementById('comments');
        var fix = function(){ var s = cw.querySelector('h2.sec'); if (s && s.firstChild && s.firstChild.nodeType === 3) s.firstChild.nodeValue = '견적 댓글 ';
          var ta = cw.querySelector('textarea'); if (ta) ta.placeholder = '여행사 이름 / 1인 견적 금액 / 포함·불포함 사항 / 일정(항공·숙소·라운딩) / 연락처'; };
        fix(); new MutationObserver(fix).observe(cw, { childList: true, subtree: true });
      }
      var ask = document.getElementById('task');
      var bc = document.getElementById('tclose'); if (bc) bc.onclick = function(){ sb.from('tours').update({ status: t.status === 'closed' ? 'open' : 'closed' }).eq('id', t.id).then(function(){ location.reload(); }); };
      var bd = document.getElementById('tdel'); if (bd) bd.onclick = function(){
        ask.innerHTML = '<div class="card">이 여행 요청을 지울까요? 견적 댓글도 함께 보이지 않게 됩니다. <button class="btn" id="tdy">지우기</button> <button class="btn line" id="tdn">취소</button></div>';
        document.getElementById('tdn').onclick = function(){ ask.innerHTML = ''; };
        document.getElementById('tdy').onclick = function(){ sb.from('tours').delete().eq('id', t.id).then(function(r){ if (r.error) { ask.innerHTML = msg('지우지 못했습니다.'); return; } location.href = root + 'tour.html'; }); };
      };
    });
  }

  /* 요청 쓰기·고치기 */
  function dateSel(name, val, allowEmpty){
    var now = kst(), y0 = now.getFullYear();
    var p = val ? val.split('-') : ['', '', ''];
    var ys = [y0, y0 + 1, y0 + 2];
    return '<span class="row dsel" data-n="' + name + '">'
      + '<select name="' + name + '_y"' + (allowEmpty ? '' : ' required') + '><option value="">년</option>' + ys.map(function(y){ return '<option' + (String(y) === p[0] ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>'
      + '<select name="' + name + '_m"' + (allowEmpty ? '' : ' required') + '><option value="">월</option>' + Array.from({ length: 12 }, function(_, i){ var m = String(i + 1).padStart(2, '0'); return '<option value="' + m + '"' + (m === p[1] ? ' selected' : '') + '>' + (i + 1) + '월</option>'; }).join('') + '</select>'
      + '<select name="' + name + '_d"' + (allowEmpty ? '' : ' required') + '><option value="">일</option>' + Array.from({ length: 31 }, function(_, i){ var d = String(i + 1).padStart(2, '0'); return '<option value="' + d + '"' + (d === p[2] ? ' selected' : '') + '>' + (i + 1) + '일</option>'; }).join('') + '</select></span>';
  }
  function readDate(f, name){
    var y = f[name + '_y'].value, m = f[name + '_m'].value, d = f[name + '_d'].value;
    if (!y && !m && !d) return null;
    if (!y || !m || !d) return 'bad';
    var dt = new Date(+y, +m - 1, +d); if (dt.getMonth() !== +m - 1) return 'bad';
    return y + '-' + m + '-' + d;
  }
  function write(eid){
    PGS.me().then(async function(me){
      if (!me || !me.user) { location.href = loginUrl(); return; }
      var t = eid ? (await sb.from('tours').select(SEL).eq('id', eid).maybeSingle()).data : null;
      var ph = t ? ((await sb.from('tour_contacts').select('phone').eq('tour_id', t.id).maybeSingle()).data || {}).phone || '' : '';
      document.querySelector('h1').textContent = t ? '여행 요청 고치기' : '여행 요청 쓰기';
      box.innerHTML = notice() + '<form id="tw" class="card form wide">'
        + '<label>제목 (선택)<input name="title" maxlength="60" placeholder="예: 대구 OO클럽 2월 태국 파크골프 투어"></label>'
        + '<label>출발일<br>' + dateSel('sd', t && t.start_date, false) + '</label>'
        + '<label>돌아오는 날 (선택)<br>' + dateSel('ed', t && t.end_date, true) + '</label>'
        + '<label>기간<input name="period" maxlength="30" placeholder="예: 4박 5일" required></label>'
        + '<label>희망 여행지<input name="destination" maxlength="60" placeholder="예: 태국 파타야, 일본 홋카이도, 중국 하이난" required></label>'
        + '<label>인원<input name="people" type="number" min="1" max="1000" inputmode="numeric" placeholder="예: 20" required></label>'
        + '<label>총무 이름<input name="leader_name" maxlength="20" required></label>'
        + '<label>총무 연락처 (선택, 로그인한 회원에게만 보임)<input name="phone" maxlength="20" inputmode="tel" placeholder="예: 010-0000-0000"></label>'
        + '<label>출발지 (선택)<input name="depart_from" maxlength="40" placeholder="예: 인천공항, 김해공항, 부산항"></label>'
        + '<label>1인 예산 (선택)<input name="budget" maxlength="40" placeholder="예: 120만원 안팎"></label>'
        + '<label>라운딩 (선택)<input name="rounds" maxlength="80" placeholder="예: 하루 36홀씩 3일, 희망 구장"></label>'
        + '<label>그 밖의 요청 (선택)<textarea name="note" rows="4" maxlength="1500" placeholder="숙소 등급, 식사, 관광 일정, 대회 참가 여부 등"></textarea></label>'
        + '<label class="chk"><input type="checkbox" name="agree" required> 위 책임 안내를 읽었으며, 여행 상담·계약·결제·진행은 여행사와 직접 하고 파크골프세계는 책임지지 않는다는 데 동의합니다.</label>'
        + '<button class="btn" type="submit">' + (t ? '저장' : '올리기') + '</button><div id="twm"></div></form>';
      var f = document.getElementById('tw');
      if (t) { f.title.value = t.title || ''; f.period.value = t.period || ''; f.destination.value = t.destination || ''; f.people.value = t.people; f.leader_name.value = t.leader_name || '';
        f.phone.value = ph; f.depart_from.value = t.depart_from || ''; f.budget.value = t.budget || ''; f.rounds.value = t.rounds || ''; f.note.value = t.note || ''; }
      f.onsubmit = async function(e){
        e.preventDefault();
        var out = document.getElementById('twm');
        var sd = readDate(f, 'sd'), ed = readDate(f, 'ed');
        if (!sd || sd === 'bad') { out.innerHTML = msg('출발일을 바르게 골라 주세요.'); return; }
        if (ed === 'bad') { out.innerHTML = msg('돌아오는 날을 바르게 골라 주세요.'); return; }
        if (ed && ed < sd) { out.innerHTML = msg('돌아오는 날이 출발일보다 빠릅니다.'); return; }
        if (!f.agree.checked) { out.innerHTML = msg('책임 안내에 동의해 주세요.'); return; }
        var row = { title: f.title.value.trim() || null, start_date: sd, end_date: ed || null, period: f.period.value.trim() || null, destination: f.destination.value.trim(),
          people: Number(f.people.value), leader_name: f.leader_name.value.trim(), depart_from: f.depart_from.value.trim() || null, budget: f.budget.value.trim() || null,
          rounds: f.rounds.value.trim() || null, note: f.note.value.trim() || null };
        var r = t ? await sb.from('tours').update(row).eq('id', t.id).select('id').single() : await sb.from('tours').insert(row).select('id').single();
        if (r.error) { out.innerHTML = msg('저장하지 못했습니다. (' + r.error.message + ')'); return; }
        var tid = r.data.id, p = f.phone.value.trim();
        if (p) await sb.from('tour_contacts').upsert({ tour_id: tid, phone: p }, { onConflict: 'tour_id' });
        else if (t) await sb.from('tour_contacts').delete().eq('tour_id', tid);
        location.href = root + 'tour.html?id=' + tid;
      };
    });
  }

  if (q.get('id')) view(q.get('id')); else if (q.get('w')) write(null); else if (q.get('e')) write(q.get('e')); else list();
})();
