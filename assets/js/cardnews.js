// 카드뉴스: 밴드 카드뉴스를 올린 [카드뉴스26] 기사와 예전 [카드뉴스] 기사(Supabase articles)를 읽어 보여 줍니다.
// 뉴스 화면(news.html) 전용: 맨 위 칸(#cnb)과 '카드뉴스' 단추의 표지 격자(PGS_CARDNEWS, news.js 가 부름).
(function(){
  if (!window.sb) return;
  var SIZE = 24;
  // 기사가 없는 옛 카드뉴스 묶음. 격자 맨 뒤에 붙입니다.
  var OLD = [{ href: 'cardnews/20261227.html', img: 'cardnews/20261227/01.jpg', date: '2026년 12월 27일(일)', title: '파크골프장 예약 경쟁 13대 1', n: 12 }];
  function label(iso){ var d = new Date(new Date(iso).getTime() + 9 * 3600e3); return d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일(' + '일월화수목금토'[d.getUTCDay()] + ')'; }  // 한국 시간
  // 날짜는 따로 한 번 보여 주므로 제목 앞의 "[카드뉴스26] M월 D일(요일)" 은 화면에서 뺍니다(기사 데이터는 그대로)
  function title(a){ return String(a.title || '').replace(/^\s*\[카드뉴스\d*\]\s*/, '').replace(/^\s*\d{1,2}월\s*\d{1,2}일\s*\([일월화수목금토]\)\s*/, ''); }
  function conv(a){ var im = a.images || []; return { href: 'article.html?id=' + a.id, img: im[0], date: label(a.published_at), title: title(a), n: im.length }; }
  function el(tag, text, cls){ var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function cover(u){
    var im = document.createElement('img');
    im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.onerror = function(){ im.remove(); }; im.src = u;
    return im;
  }
  function query(a, b, q){
    var r = sb.from('articles').select('id,title,published_at,images').eq('is_published', true).like('title', '[카드뉴스%');
    if (q) r = r.ilike('title', '%' + q.replace(/[%_\\]/g, function(c){ return '\\' + c; }) + '%');
    return r.order('published_at', { ascending: false }).order('id', { ascending: false }).range(a, b);
  }
  function tile(c){
    var k = el('a'), p = el('div', '', 'cg-img');
    k.href = c.href; if (c.img) p.appendChild(cover(c.img));
    k.appendChild(p); k.appendChild(el('span', c.date)); k.appendChild(el('b', c.title));
    if (c.n) k.appendChild(el('span', c.n + '장'));
    return k;
  }

  // 표지 격자를 box 안에 그립니다. q 는 검색어(없으면 전체)
  window.PGS_CARDNEWS = function(box, q){
    var from = 0, msg = el('p', '카드뉴스를 불러오는 중입니다…', 'muted'), grid = el('div', '', 'cg'), wrap = el('p', '', 'center'), more = el('button', '더 보기', 'btn line');
    more.type = 'button'; wrap.hidden = true; wrap.appendChild(more);
    [msg, grid, wrap].forEach(function(e){ box.appendChild(e); });
    function load(){
      more.disabled = true;
      query(from, from + SIZE, q).then(function(r){  // 한 건 더 읽어 다음이 있는지 확인
        more.disabled = false;
        if (r.error) { msg.textContent = '카드뉴스를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.'; msg.hidden = false; return; }
        var rows = r.data || [], has = rows.length > SIZE; rows = rows.slice(0, SIZE); from += rows.length;
        var cards = rows.map(conv);
        if (!has) cards = cards.concat(OLD.filter(function(o){ return !q || o.title.indexOf(q) >= 0; }));
        cards.forEach(function(c){ grid.appendChild(tile(c)); });
        wrap.hidden = !has; msg.hidden = grid.children.length > 0; msg.textContent = '아직 글이 없습니다.';
      });
    }
    more.addEventListener('click', load); load();
  };

  // 뉴스 화면 맨 위 칸: 가장 최근 카드뉴스
  var top = document.getElementById('cnb'), link = document.getElementById('cnb-a');
  if (top && link) query(0, 0).then(function(r){
    var a = (r.data || [])[0]; if (!a) return;
    var c = conv(a), t = el('div');
    t.appendChild(el('span', '카드뉴스26 · ' + c.date)); t.appendChild(el('b', c.title));
    if (c.n) t.appendChild(el('span', c.n + '장 모두 보기'));
    if (c.img) link.appendChild(cover(c.img));
    link.appendChild(t); link.href = c.href; top.hidden = false;
  });
})();
