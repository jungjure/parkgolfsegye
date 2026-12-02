// 해외투어: 여행 요청 목록 / 요청 보기 + 여행사 견적 댓글 (?id=) / 요청 쓰기 (?w=1, ?e=번호)
// 사용자 지시 2026-12-02 "해외투어 메뉴만들어주고, 희망자가 일자 및 기간, 희망여행지, 인원 총무이름 등을 입력하고 여행사가 견적을 낼 수 있게 댓글을 달 수 있도록 만들어줘"
// 같은 날 "여행과 관련하여 파크골프세계는 어떠한 책임도 지지않는다는 것을 명시해줘" -> 목록·보기·쓰기 화면과 견적 댓글 위에 안내, 쓰기는 동의 체크해야 올라감
// 같은 날 "여행사는 등록하게 하고 내가 승인하게 해줘" -> 여행사 등록(?agency=1), 관리자 승인(?admin=1), 승인된 여행사만 견적 댓글(DB 트리거 tour_comment_guard)
// 데이터: Supabase tours, travel_agencies, tour_contacts(총무 연락처, 로그인 회원만), 견적 = comments(target_type 'tour')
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
  var AGST = { pending: '승인 대기', approved: '승인됨', rejected: '반려' };
  var SEL = 'id,title,author_id,start_date,end_date,period,destination,people,leader_name,depart_from,budget,rounds,note,status,created_at';

  /* 목록 */
  function list(){
    var since = new Date(kst()); since.setDate(since.getDate() - 30);
    Promise.all([sb.from('tours').select(SEL).gte('start_date', ymd(since)).order('start_date').limit(300), PGS.me()]).then(async function(res){
      var rows = (res[0] && res[0].data) || [], me = res[1] || {};
      var ag = me.user ? (await sb.from('travel_agencies').select('status').eq('user_id', me.user.id).maybeSingle()).data : null;
      var admin = me.profile && me.profile.role === 'admin';
      var pend = admin ? ((await sb.rpc('agency_pending_count')).data || 0) : 0;
      sb.rpc('comment_counts', { t: 'tour', ids: rows.map(function(t){ return t.id; }) }).then(function(cr){
        var cnt = {}; ((cr && cr.data) || []).forEach(function(c){ cnt[c.target_id] = c.n; });
        var h = '<div class="board-top"><p class="muted small">해외 파크골프 투어를 원하는 모임이 여행 조건을 올리면, 여행사가 댓글로 견적을 남기는 곳입니다.</p>'
          + '<span class="tour-btns"><a class="btn" href="' + (me.user ? root + 'tour.html?w=1' : loginUrl()) + '">여행 요청 쓰기</a> '
          + '<a class="btn line" href="' + (me.user ? root + 'tour.html?agency=1' : root + 'login.html?next=' + encodeURIComponent('tour.html?agency=1')) + '">' + (ag ? '여행사 등록 (' + AGST[ag.status] + ')' : '여행사 등록') + '</a>'
          + (admin ? ' <a class="btn line" href="' + root + 'tour.html?admin=1">여행사 승인 관리' + (pend ? ' (' + pend + '건 대기)' : '') + '</a>' : '') + '</span></div>' + notice()
          + '<p class="muted small">견적 댓글은 파크골프세계가 승인한 여행사만 남길 수 있습니다.</p>';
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
      h += '<div class="tour-quote-head"><h2 class="sec">여행사 견적</h2><p class="muted small">승인된 여행사는 아래 댓글로 견적을 남겨 주세요. 예: 여행사 이름 · 1인 금액 · 포함/불포함 사항 · 항공·숙소·라운딩 일정 · 연락처</p>' + notice() + '</div><section id="comments"></section>';
      box.innerHTML = h;
      var canQ = me.user ? !!((await sb.rpc('can_quote', { tid: t.id })).data) : false;
      var agv = me.user && !canQ ? (await sb.from('travel_agencies').select('status').eq('user_id', me.user.id).maybeSingle()).data : null;
      var blockMsg = '<p class="muted small card">견적 댓글은 파크골프세계가 승인한 여행사만 남길 수 있습니다. ' + (agv ? '여행사 등록 상태: ' + AGST[agv.status] + '. <a href="' + root + 'tour.html?agency=1">등록 정보 보기</a>' : '<a href="' + root + 'tour.html?agency=1">여행사 등록 신청하기</a>') + '</p>';
      if (window.PGS_COMMENTS) {
        PGS_COMMENTS('tour', t.id);
        var cw = document.getElementById('comments');
        var fix = function(){ var s = cw.querySelector('h2.sec'); if (s && s.firstChild && s.firstChild.nodeType === 3) s.firstChild.nodeValue = '견적 댓글 ';
          var ta = cw.querySelector('textarea'); if (ta) ta.placeholder = '여행사 이름 / 1인 견적 금액 / 포함·불포함 사항 / 일정(항공·숙소·라운딩) / 연락처';
          var cf = cw.querySelector('#cmt-form'); if (cf && me.user && !canQ && cf.querySelector('form')) cf.innerHTML = blockMsg; };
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
      var savedId = null;   // 이 화면에서 이미 올라간 글 번호 (다시 눌러도 새 글을 만들지 않음)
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
        // 2026-12-02 총무 연락처 저장·삭제가 실패하면 글 화면으로 넘어가지 않고 오류를 보여 줌.
        // 다시 누르면 이미 올라간 글은 새로 만들지 않고(savedId) 고친 뒤 연락처만 다시 처리 -> 글이 두 번 올라가지 않음
        var btn = f.querySelector('button[type=submit]'); btn.disabled = true; out.innerHTML = '';
        var sid = t ? t.id : savedId;
        var r = sid ? await sb.from('tours').update(row).eq('id', sid).select('id').single() : await sb.from('tours').insert(row).select('id').single();
        if (r.error) { btn.disabled = false; out.innerHTML = msg('저장하지 못했습니다. (' + r.error.message + ')'); return; }
        var tid = r.data.id; savedId = tid;
        var p = f.phone.value.trim();
        var cr = p ? await sb.from('tour_contacts').upsert({ tour_id: tid, phone: p }, { onConflict: 'tour_id' })
                   : await sb.from('tour_contacts').delete().eq('tour_id', tid);
        // 권한 문제 등으로 0건만 지워져도 오류가 나지 않을 수 있어, 다시 읽어서 실제로 반영됐는지 확인
        var chk = cr.error ? null : await sb.from('tour_contacts').select('phone').eq('tour_id', tid).maybeSingle();
        var okC = !cr.error && chk && !chk.error && (p ? !!(chk.data && chk.data.phone === p) : !chk.data);
        if (!okC) {
          btn.disabled = false; btn.textContent = '연락처 다시 처리';
          out.innerHTML = msg(p ? '여행 요청은 저장됐지만 총무 연락처를 저장하지 못했습니다.' : '여행 요청은 저장됐지만 예전 총무 연락처를 지우지 못했습니다. 지금은 로그인한 회원에게 예전 번호가 계속 보일 수 있습니다.')
            + '<p class="muted small">아래 단추를 다시 누르면 글을 새로 올리지 않고 연락처만 다시 처리합니다. 계속 안 되면 관리자에게 알려 주세요.' + (cr.error ? ' (' + esc(cr.error.message) + ')' : '') + '</p>';
          return;
        }
        location.href = root + 'tour.html?id=' + tid;
      };
    });
  }

  /* 여행사 등록 신청 */
  function agency(){
    PGS.me().then(async function(me){
      if (!me || !me.user) { location.href = root + 'login.html?next=' + encodeURIComponent('tour.html?agency=1'); return; }
      document.querySelector('h1').textContent = '여행사 등록';
      var a = (await sb.from('travel_agencies').select('*').eq('user_id', me.user.id).maybeSingle()).data;
      var st = a ? '<div class="card"><b>등록 상태</b> ' + AGST[a.status] + (a.status === 'approved' ? ' · 해외투어 요청에 견적 댓글을 남길 수 있습니다.' : a.status === 'pending' ? ' · 파크골프세계가 확인한 뒤 승인합니다.' : ' · 내용을 고쳐 다시 신청할 수 있습니다.') + (a.admin_memo ? '<p class="muted small">관리자 메모: ' + esc(a.admin_memo) + '</p>' : '') + '</div>' : '';
      box.innerHTML = '<p class="muted small">해외투어 요청에 견적 댓글을 남기려면 여행사 등록을 신청하세요. 파크골프세계 관리자가 확인한 뒤 승인합니다. 사업자·여행업 등록 내용과 담당자 연락처는 관리자만 봅니다(견적 댓글에는 여행사 이름이 표시됩니다).</p>' + st + notice()
        + '<form id="af" class="card form wide">'
        + '<label>여행사 이름<input name="company_name" maxlength="60" required></label>'
        + '<label>사업자등록번호<input name="biz_no" maxlength="20" placeholder="000-00-00000" required></label>'
        + '<label>관광사업(여행업) 등록번호 (선택)<input name="tour_license" maxlength="40"></label>'
        + '<label>담당자 이름<input name="manager_name" maxlength="20" required></label>'
        + '<label>전화<input name="phone" maxlength="20" inputmode="tel" required></label>'
        + '<label>이메일 (선택)<input name="email" type="email" maxlength="80"></label>'
        + '<label>홈페이지 (선택)<input name="homepage" maxlength="120" placeholder="https://"></label>'
        + '<label>소개 (선택)<textarea name="intro" rows="3" maxlength="800" placeholder="주요 여행지, 파크골프 투어 경험 등"></textarea></label>'
        + '<label class="chk"><input type="checkbox" name="agree" required> 위 책임 안내를 읽었으며, 견적·상담·계약·결제·여행 진행에 대한 책임은 여행사와 회원에게 있고 파크골프세계는 책임지지 않는다는 데 동의합니다.</label>'
        + '<button class="btn" type="submit">' + (a ? '고쳐서 다시 신청' : '등록 신청') + '</button><div id="afm"></div></form>'
        + '<p><a class="btn line" href="' + root + 'tour.html">해외투어 목록으로</a></p>';
      var f = document.getElementById('af');
      if (a) ['company_name','biz_no','tour_license','manager_name','phone','email','homepage','intro'].forEach(function(k){ f[k].value = a[k] || ''; });
      f.onsubmit = async function(e){
        e.preventDefault();
        if (!f.agree.checked) { document.getElementById('afm').innerHTML = msg('책임 안내에 동의해 주세요.'); return; }
        var row = {}; ['company_name','biz_no','tour_license','manager_name','phone','email','homepage','intro'].forEach(function(k){ row[k] = f[k].value.trim() || null; });
        var r = a ? await sb.from('travel_agencies').update(row).eq('user_id', me.user.id) : await sb.from('travel_agencies').insert(row);
        if (r.error) { document.getElementById('afm').innerHTML = msg('신청하지 못했습니다. (' + r.error.message + ')'); return; }
        location.reload();
      };
    });
  }

  /* 관리자: 여행사 승인 */
  function adminAg(){
    PGS.me().then(async function(me){
      if (!me || !me.profile || me.profile.role !== 'admin') { box.innerHTML = '<p class="muted">관리자만 볼 수 있습니다.</p>'; return; }
      document.querySelector('h1').textContent = '여행사 승인 관리';
      var st = q.get('s') || 'pending';
      var r = await sb.from('travel_agencies').select('*').order('created_at', { ascending: false });
      var rows = r.data || [];
      var nk = await PGS.nicks(rows.map(function(a){ return a.user_id; }));
      var L = rows.filter(function(a){ return st === 'all' || a.status === st; });
      var h = '<div class="chips">' + [['pending','승인 대기'],['approved','승인됨'],['rejected','반려'],['all','전체']].map(function(x){ var n = x[0] === 'all' ? rows.length : rows.filter(function(a){ return a.status === x[0]; }).length; return '<a class="' + (st === x[0] ? 'on' : '') + '" href="' + root + 'tour.html?admin=1&s=' + x[0] + '">' + x[1] + ' ' + n + '</a>'; }).join('') + '</div>';
      h += L.length ? L.map(function(a){
        return '<div class="card ag-row" data-u="' + a.user_id + '"><p><b>' + esc(a.company_name) + '</b> <span class="tag">' + AGST[a.status] + '</span> <span class="muted small">회원 ' + esc(nk[a.user_id] || '') + ' · 신청 ' + PGS.when(a.created_at) + (a.approved_at ? ' · 승인 ' + PGS.when(a.approved_at) : '') + '</span></p>'
          + '<p>사업자등록번호 ' + esc(a.biz_no || '-') + ' · 여행업 등록번호 ' + esc(a.tour_license || '-') + '</p>'
          + '<p>담당 ' + esc(a.manager_name) + ' · <a class="pgtel" href="tel:' + String(a.phone || '').replace(/\D/g,'') + '">' + esc(a.phone) + '</a>' + (a.email ? ' · ' + esc(a.email) : '') + (a.homepage ? ' · ' + esc(a.homepage) : '') + '</p>'
          + (a.intro ? '<div class="detail">' + PGS.text(a.intro) + '</div>' : '')
          + '<p><input class="ag-memo" maxlength="200" placeholder="관리자 메모 (여행사에게 보임, 선택)" value="' + esc(a.admin_memo || '') + '"></p>'
          + '<p><button class="btn" data-st="approved">승인</button> <button class="btn line" data-st="rejected">반려</button> <button class="btn line" data-st="pending">대기로</button></p></div>';
      }).join('') : '<p class="muted card">해당하는 여행사가 없습니다.</p>';
      h += '<p><a class="btn line" href="' + root + 'tour.html">해외투어 목록으로</a></p>';
      box.innerHTML = h;
      box.onclick = async function(e){
        var b = e.target.closest('button[data-st]'); if (!b) return;
        var card = b.closest('.ag-row'); b.disabled = true;
        var r2 = await sb.from('travel_agencies').update({ status: b.getAttribute('data-st'), admin_memo: card.querySelector('.ag-memo').value.trim() || null }).eq('user_id', card.getAttribute('data-u'));
        if (r2.error) { card.insertAdjacentHTML('beforeend', msg('바꾸지 못했습니다. (' + r2.error.message + ')')); b.disabled = false; return; }
        location.reload();
      };
    });
  }

  // 2026-12-02 사용자 "해외투어는 사용자들에게 안보이게 해줘. 법적검토 더하고 게시할거야": 관리자만 열 수 있음. 공개할 때 HIDDEN 을 false 로 바꾸고 app.js 메뉴를 되살림
  var HIDDEN = true;
  function route(){ if (q.get('agency')) agency(); else if (q.get('admin')) adminAg(); else if (q.get('id')) view(q.get('id')); else if (q.get('w')) write(null); else if (q.get('e')) write(q.get('e')); else list(); }
  if (!HIDDEN) route();
  else PGS.me().then(function(me){
    var admin = me && me.profile && me.profile.role === 'admin';
    if (!admin) { document.title = '준비 중 - 파크골프세계'; document.querySelector('h1').textContent = '준비 중'; box.innerHTML = '<p class="muted card">준비 중인 메뉴입니다.</p>'; return; }
    box.insertAdjacentHTML('beforebegin', '<p class="tour-notice"><b>비공개</b> 해외투어는 법적 검토 중이라 관리자에게만 보입니다. 메뉴에도 나오지 않습니다.</p>');
    route();
  });
})();
