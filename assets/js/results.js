// 대회 결과 (results.html)
// 2026-12-09 사용자 "대회결과 메뉴를 대회일정 옆에 만들어줘": 뉴스 기사 중 대회가 끝난 뒤 나온 결과 기사(우승·성료·정상·1위 등)를 자동으로 모아 보여 줌.
// 2026-12-31 사용자 "경기결과에 넣어줄것"(7554 공식 순위): 제목에 '순위'만 있어도 결과 기사로 넣음 (예전엔 '최종 순위'만).
// 데이터: Supabase articles 표 (뉴스 분류). 제목에 결과 낱말이 있고, 개최 안내·상금·접수 같은 예고 기사 낱말이 없는 글만.
(function(){
  if (!window.sb) return;
  var box = document.getElementById('results'); if (!box) return;
  var root = document.body.getAttribute('data-root') || '';
  var WD = ['일','월','화','수','목','금','토'];
  var KW = ['결과','우승','성료','정상','등극','1위','입상','MVP','폐막','순위'];
  var RES = /결과|우승|성료|정상(?!화)|등극|1위|입상|MVP|폐막|순위/;
  var EX = /상금|만\s?원|개최한다|열린다|연다|공모|접수|모집|예정|앞두고|일정|시상식|장학|최대|개막|D-\d/;
  var SIZE = 20;
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function kd(iso){ return new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); }
  function kdate(iso){ if (!iso) return ''; var d = kd(iso); return d.getFullYear() + '.' + (d.getMonth()+1) + '.' + d.getDate() + ' (' + WD[d.getDay()] + ')'; }
  function ym(iso){ var d = kd(iso); return d.getFullYear() + '년 ' + (d.getMonth()+1) + '월'; }
  function item(a){
    return '<li class="nw"><a href="' + root + 'articles/' + a.id + '.html">'
      + (a.cover_url ? '<img class="nw-img" src="' + esc(a.cover_url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '')
      + '<div class="nw-txt"><span class="nw-cat">대회 결과</span>'
      + '<strong>' + esc(a.title) + '</strong>'
      + (a.summary ? '<p>' + esc(a.summary) + '</p>' : '')
      + '<span class="nw-date">' + kdate(a.published_at) + '</span></div></a></li>';
  }
  var q0 = (new URLSearchParams(location.search).get('q') || '').trim().slice(0, 40);
  var st = { all: [], q: q0, n: SIZE };
  function render(){
    var q = st.q.toLowerCase();
    var rows = q ? st.all.filter(function(a){ return (a.title + ' ' + (a.summary || '')).toLowerCase().indexOf(q) >= 0; }) : st.all;
    var shown = rows.slice(0, st.n);
    var h = '<form class="rs-find" role="search"><input type="search" id="rs-q" placeholder="대회 이름·선수 이름으로 찾기" value="' + esc(st.q) + '" aria-label="대회 결과 찾기"><button class="btn" type="submit">찾기</button>'
      + (st.q ? '<button class="btn line" type="button" data-clear="1">전체 보기</button>' : '') + '</form>';
    h += '<p class="muted small">' + (st.q ? '\'' + esc(st.q) + '\' 찾은 결과 ' : '대회 결과 기사 ') + rows.length + '건 · 최신 순</p>';
    if (!rows.length) h += '<p class="muted card">' + (st.q ? '찾는 대회 결과가 없습니다.' : '아직 대회 결과 기사가 없습니다.') + '</p>';
    var cur = '', open = false;
    shown.forEach(function(a){
      var m = ym(a.published_at);
      if (m !== cur) { if (open) h += '</ul>'; h += '<h2 class="rs-m">' + m + '</h2><ul class="nws">'; cur = m; open = true; }
      h += item(a);
    });
    if (open) h += '</ul>';
    if (rows.length > st.n) h += '<p class="center"><button class="btn line" data-more="1">더 보기</button></p>';
    box.innerHTML = h;
    history.replaceState(null, '', location.pathname + (st.q ? '?q=' + encodeURIComponent(st.q) : ''));
  }
  box.addEventListener('submit', function(e){ e.preventDefault(); var i = document.getElementById('rs-q'); st.q = (i && i.value || '').trim().slice(0, 40); st.n = SIZE; render(); });
  box.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-more')) { st.n += SIZE; render(); }
    if (b.hasAttribute('data-clear')) { st.q = ''; st.n = SIZE; render(); }
  });
  box.innerHTML = '<p class="muted">대회 결과를 불러오는 중입니다.</p>';
  sb.from('articles').select('id,title,summary,published_at,cover_url')
    .eq('is_published', true).eq('category', '뉴스')
    .or(KW.map(function(k){ return 'title.ilike.%' + k + '%'; }).join(','))
    .order('published_at', { ascending: false }).limit(1000)
    .then(function(r){
      if (r.error) { box.innerHTML = '<p class="muted">대회 결과를 불러오지 못했습니다.</p>'; return; }
      st.all = (r.data || []).filter(function(a){ return RES.test(a.title) && !EX.test(a.title); });
      render();
    });
})();
