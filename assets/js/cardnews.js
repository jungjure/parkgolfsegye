// 카드뉴스: 밴드 카드뉴스를 올린 [카드뉴스26] 기사와 예전 [카드뉴스] 기사(Supabase articles)를 읽어 보여 줍니다.
// 뉴스 화면의 #cnb 에는 가장 최근 기사 한 칸, cardnews.html 의 #cardnews 에는 전체 목록을 채웁니다.
(function(){
  var box = document.getElementById('cnb'), list = document.getElementById('cardnews');
  if (!box && !list) return;
  var SIZE = 24, from = 0;
  // 기사 날짜(한국 시간)
  function kst(iso){ return new Date(new Date(iso).getTime() + 9 * 3600e3); }
  function ymd(iso){ return kst(iso).toISOString().slice(0, 10); }
  function label(iso){ var d = kst(iso); return d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일(' + '일월화수목금토'[d.getUTCDay()] + ')'; }
  // 날짜는 따로 한 번 보여 주므로 제목 앞의 "[카드뉴스26] M월 D일(요일)" 은 화면에서 뺍니다(기사 데이터는 그대로)
  function title(a){ return String(a.title || '').replace(/^\s*\[카드뉴스\d*\]\s*/, '').replace(/^\s*\d{1,2}월\s*\d{1,2}일\s*\([일월화수목금토]\)\s*/, ''); }
  function el(tag, text){ var e = document.createElement(tag); e.textContent = text; return e; }
  function cover(a){
    var u = (a.images || [])[0]; if (!u) return null;
    var im = document.createElement('img');
    im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.onerror = function(){ im.remove(); }; im.src = u;
    return im;
  }
  function query(a, b){
    return window.sb.from('articles').select('id,title,published_at,images').eq('is_published', true).like('title', '[카드뉴스%')
      .order('published_at', { ascending: false }).order('id', { ascending: false }).range(a, b);
  }
  if (box && window.sb) query(0, 0).then(function(r){
    var a = (r.data || [])[0]; if (!a) return;
    var im = cover(a), t = document.createElement('div'), n = (a.images || []).length;
    t.appendChild(el('span', '카드뉴스26 · ' + label(a.published_at)));
    t.appendChild(el('b', title(a)));
    if (n) t.appendChild(el('span', n + '장 모두 보기'));
    if (im) box.appendChild(im);
    box.appendChild(t); box.href = 'article.html?id=' + a.id; box.hidden = false;
  });
  if (!list) return;
  var msg = document.getElementById('cn-msg'), more = document.getElementById('cn-more');
  var old = [].slice.call(list.querySelectorAll('[data-date]'));  // 같은 날 기사가 없는 예전 카드뉴스(날짜 내림차순)
  function fail(){ msg.textContent = '카드뉴스를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.'; msg.hidden = false; }
  function load(){
    more.disabled = true;
    query(from, from + SIZE).then(function(r){  // 한 건 더 읽어 다음이 있는지 확인
      more.disabled = false;
      if (r.error) return fail();
      var rows = r.data || [], has = rows.length > SIZE; rows = rows.slice(0, SIZE); from += rows.length;
      rows.forEach(function(a){
        var d = ymd(a.published_at), k = document.createElement('a'), im = cover(a);
        k.href = 'article.html?id=' + a.id;
        if (im) k.appendChild(im);
        k.appendChild(el('span', label(a.published_at))); k.appendChild(el('b', title(a)));
        list.insertBefore(k, old.filter(function(o){ return o.dataset.date < d; })[0] || null);
      });
      var last = rows.length ? ymd(rows[rows.length - 1].published_at) : '';
      old.forEach(function(o){ o.hidden = has && o.dataset.date < last; });
      msg.hidden = true; more.hidden = !has;
    });
  }
  if (!window.sb) return fail();
  more.addEventListener('click', load); load();
})();
