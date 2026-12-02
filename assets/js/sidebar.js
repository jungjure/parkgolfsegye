// 첫 화면 오른쪽 '오늘의 뉴스' 칸 (언론사 누리집 오른쪽 기사 목록처럼)
// 사용자 지시 2026-12-02 "오른쪽에 오늘뉴스 언론매체처럼 띄워줘". 넓은 화면(961px 이상)에서만 보임.
// 데이터: Supabase articles (is_published). 오늘(한국 시각) 올라온 기사를 위에, 모자라면 최근 기사로 채움.
// 글꼴은 따로 정하지 않고 사이트 글꼴(Pretendard)을 그대로 따름.
(function(){
  var box = document.getElementById('today-news');
  if (!box || !window.sb) return;
  var root = document.body.getAttribute('data-root') || '';
  var WD = ['일','월','화','수','목','금','토'];
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function kst(iso){ return new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); }
  var now = kst(new Date().toISOString());
  var ymd = now.getFullYear() + '-' + ('0' + (now.getMonth()+1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
  var startIso = new Date(ymd + 'T00:00:00+09:00').toISOString();
  function hm(iso){ var d = kst(iso); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function when(a){ if (a.created_at && a.created_at >= startIso) return a.created_at; if (a.updated_at && a.updated_at >= startIso) return a.updated_at; return a.published_at; }
  function md(iso){ var d = kst(iso); return (d.getMonth()+1) + '.' + d.getDate(); }
  function title(a){ return a.category === '오늘일정' ? a.title.replace(/^(\d{4})-(\d{2})-(\d{2}) 파크골프일정$/, function(m, y, mo, dd){ return (+mo) + '월 ' + (+dd) + '일 전국 파크골프 일정'; }) : a.title; }
  function row(a, i, today){
    return '<li><a href="' + root + 'article.html?id=' + a.id + '">'
      + '<span class="tn-no">' + (i + 1) + '</span>'
      + '<span class="tn-t">' + esc(title(a)) + '</span>'
      + '<span class="tn-m">' + esc(a.category) + ' · ' + (today ? hm(when(a)) : md(a.published_at)) + '</span>'
      + '</a></li>';
  }
  box.innerHTML = '<div class="tn-head"><b>오늘의 뉴스</b><span>' + (now.getMonth()+1) + '월 ' + now.getDate() + '일 (' + WD[now.getDay()] + ')</span></div><p class="muted tn-load">불러오는 중…</p>';
  sb.from('articles').select('id,title,category,published_at,cover_url,created_at,updated_at')
    .eq('is_published', true).order('published_at', { ascending: false }).order('sort_no', { ascending: false }).limit(30)
    .then(function(r){
      var rows = (r && r.data) || [];
      if (r && r.error) { box.querySelector('.tn-load').textContent = '뉴스를 불러오지 못했습니다.'; return; }
      // 오늘 = 오늘 날짜로 게시됐거나 오늘 새로 올라온 기사
      var today = rows.filter(function(a){ return a.published_at >= startIso || (a.created_at && a.created_at >= startIso) || (a.updated_at && a.updated_at >= startIso); });
      today.sort(function(x, y){ return when(y) < when(x) ? -1 : 1; });
      var ids = {}; today.forEach(function(a){ ids[a.id] = 1; });
      var older = rows.filter(function(a){ return !ids[a.id]; }).slice(0, Math.max(0, 10 - today.length));
      var h = '<div class="tn-head"><b>오늘의 뉴스</b><span>' + (now.getMonth()+1) + '월 ' + now.getDate() + '일 (' + WD[now.getDay()] + ')</span></div>';
      var top = today[0] || older[0];
      if (top && top.cover_url) h += '<a class="tn-top" href="' + root + 'article.html?id=' + top.id + '"><img src="' + esc(top.cover_url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></a>';
      if (today.length) h += '<ol class="tn-list">' + today.slice(0, 12).map(function(a, i){ return row(a, i, true); }).join('') + '</ol>';
      else h += '<p class="muted tn-none">오늘 올라온 기사가 아직 없습니다.</p>';
      if (older.length) h += '<div class="tn-sub">최근 뉴스</div><ol class="tn-list tn-old">' + older.map(function(a, i){ return row(a, i, false); }).join('') + '</ol>';
      h += '<a class="tn-more" href="' + root + 'news.html">뉴스 전체 보기 ›</a>';
      box.innerHTML = h;
    });
})();
