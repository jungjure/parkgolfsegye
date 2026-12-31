// 뉴스 목록 (news.html), 기사 보기 (article.html), 첫 화면 최신 뉴스 (index.html)
// 데이터: Supabase articles 표 (parkgolfnews.org 기사에서 매시간 자동으로 가져옴)
(function(){
  if (!window.sb) return;
  var page = document.body.getAttribute('data-page');
  var root = document.body.getAttribute('data-root') || '';
  var FONT = "'Pretendard Variable',Pretendard,'Noto Sans KR',sans-serif";
  var PRET = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
  var CATS = ['뉴스','카드뉴스','오늘일정','맛집'];   // '카드뉴스'는 기사 분류가 아니라 제목이 [카드뉴스 로 시작하는 기사 모음(cardnews.js)
  var WD = ['일','월','화','수','목','금','토'];
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function kdate(iso){
    if (!iso) return '';
    var d = new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
    return d.getFullYear() + '.' + (d.getMonth()+1) + '.' + d.getDate() + ' (' + WD[d.getDay()] + ')';
  }
  function item(a){
    return '<li class="nw"><a href="' + root + 'articles/' + a.id + '.html">'
      + (a.cover_url ? '<img class="nw-img" src="' + esc(a.cover_url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '')
      + '<div class="nw-txt"><span class="nw-cat">' + esc(a.category) + '</span>'
      + '<strong>' + esc(a.title) + '</strong>'
      + (a.summary ? '<p>' + esc(a.summary) + '</p>' : '')
      + '<span class="nw-date">' + (a._t ? ktime(a.created_at || a.published_at) : kdate(a.published_at)) + '</span></div></a></li>';
  }
  // 2026-12-31 사용자 "홈에 전체뉴스 날짜 시간 역순으로 정리해서 항상 보여줘": 홈 목록은 모든 분류를 실제 올린 시각(created_at) 최신 순으로, 날짜와 시:분을 함께 보여 줌
  function ktime(iso){
    if (!iso) return '';
    var d = new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
    return kdate(iso) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  /* ---- 목록 ---- */
  var listBox = document.getElementById('news');
  if (listBox) {
    var compact = listBox.getAttribute('data-compact') === '1';
    var size = compact ? 10 : 20;
    var q = new URLSearchParams(location.search);
    var CARD = '카드뉴스', seq = 0;
    function startCat(){   // news.html?cat=카드뉴스, ?c=카드뉴스, #cardnews 로 바로 열기
      var c = location.hash === '#cardnews' ? CARD : (q.get('cat') || q.get('c') || '');
      return q.has('cat') && CATS.indexOf(c) < 0 ? '' : c;
    }
    function chips(){ return '<div class="chips">' + [''].concat(CATS).map(function(c){
      return '<button data-c="' + c + '"' + (st.c === c ? ' class="on"' : '') + '>' + (c || '전체') + '</button>'; }).join('') + '</div>'; }
    function found(some){ return st.q ? '<p class="muted">\'' + esc(st.q) + '\' 검색 결과' + (some ? '' : '가 없습니다') + ' · <a href="' + root + 'news.html">검색 지우기</a></p>' : ''; }
    function setUrl(){ var qs = []; if (st.c) qs.push((st.c === CARD ? 'cat=' : 'c=') + encodeURIComponent(st.c)); if (st.q) qs.push('q=' + encodeURIComponent(st.q)); history.replaceState(null, '', location.pathname + (qs.length ? '?' + qs.join('&') : '')); }
    var st = { c: compact ? '' : startCat(), q: compact ? '' : (q.get('q') || '').trim().slice(0, 40), n: 0, rows: [] };
    function load(more){
      var my = ++seq;   // 단추를 빨리 바꿔 누르면 늦게 온 앞 결과는 버림
      if (!more) { st.n = 0; st.rows = []; }
      if (!compact && st.c === CARD && window.PGS_CARDNEWS) {
        listBox.innerHTML = chips() + found(true) + '<div id="cn-grid"></div>';
        PGS_CARDNEWS(document.getElementById('cn-grid'), st.q); setUrl(); return;
      }
      var qr = sb.from('articles').select('id,title,summary,category,published_at,created_at,cover_url').eq('is_published', true);
      qr = compact ? qr.order('created_at', { ascending: false }).order('sort_no', { ascending: false })
                   : qr.order('published_at', { ascending: false }).order('sort_no', { ascending: false });
      qr = qr.range(st.n, st.n + size - 1);
      if (st.c) qr = qr.eq('category', st.c);
      if (st.q) qr = qr.ilike('title', '%' + st.q.replace(/[%_\\]/g, function(c){ return '\\' + c; }) + '%');
      qr.then(function(r){
        if (my !== seq) return;
        if (r.error) { listBox.innerHTML = '<p class="muted">뉴스를 불러오지 못했습니다.</p>'; return; }
        st.rows = st.rows.concat((r.data || []).map(function(a){ if (compact) a._t = 1; return a; })); st.n += (r.data || []).length;
        var h = '';
        if (!compact) h += chips();
        h += found(st.rows.length);
        h += st.rows.length ? '<ul class="nws">' + st.rows.map(item).join('') + '</ul>' : '<p class="muted card">아직 글이 없습니다.</p>';
        if (!compact && (r.data || []).length === size) h += '<p class="center"><button class="btn line" data-more="1">더 보기</button></p>';
        if (compact) h += '<p><a class="btn line" href="' + root + 'news.html">뉴스 더 보기</a></p>';
        listBox.innerHTML = h;
        if (!compact) setUrl();
      });
    }
    listBox.addEventListener('click', function(e){
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-c')) { st.c = b.getAttribute('data-c'); direct(false); load(false); }
      if (b.hasAttribute('data-more')) load(true);
    });
    // 카드뉴스로 바로 들어온 경우 맨 위 칸과 영상 칸을 접어 격자가 바로 보이게 함. 다른 단추를 누르면 다시 펼침(누른 자리는 그대로)
    function direct(on){
      var c = document.body.classList; if (c.contains('cn-only') === on) return;
      var y = listBox.getBoundingClientRect().top; c.toggle('cn-only', on);
      if (!on) window.scrollBy(0, listBox.getBoundingClientRect().top - y);
    }
    if (!compact) {
      direct(st.c === CARD);
      window.addEventListener('hashchange', function(){ if (location.hash === '#cardnews') { st.c = CARD; direct(true); load(false); window.scrollTo(0, 0); } });
    }
    load(false);
  }

  /* ---- 기사 보기 ---- */
  var art = document.getElementById('article');
  if (art) {
    // 2026-12-12: 기사별 정적 파일(articles/번호.html)은 body 의 data-article-id 로 번호를 알려 줌.
    // 옛 주소 article.html?id=번호 로 들어오면 정적 파일이 있을 때 그 주소로 옮김 (검색·공유 주소를 하나로 모음).
    // 아직 파일이 안 만들어진 새 기사(최대 1시간)는 옮기지 않고 지금처럼 이 화면에서 보여 줌.
    var qs0 = new URLSearchParams(location.search);
    var id = document.body.getAttribute('data-article-id') || qs0.get('id');
    if (!document.body.getAttribute('data-article-id') && id && /^\d+$/.test(id) && !qs0.has('embed') && window.fetch) {
      var to = root + 'articles/' + id + '.html';
      fetch(to, { method: 'HEAD', cache: 'no-store' }).then(function(r){
        if (!r.ok) return;
        qs0.delete('id'); var rest = qs0.toString();
        location.replace(to + (rest ? '?' + rest : '') + location.hash);
      }).catch(function(){});
    }
    if (window.PGS_COMMENTS) PGS_COMMENTS('article', id);
    if (!id) { art.innerHTML = '<p class="muted">기사를 찾을 수 없습니다.</p>'; return; }
    sb.from('articles').select('*').eq('id', id).maybeSingle().then(function(r){
      var a = r.data;
      if (!a) { art.innerHTML = '<p class="muted">기사를 찾을 수 없습니다.</p>'; return; }
      document.title = a.title + ' - 파크골프세계';
      document.querySelector('h1').textContent = a.title;
      var h = '<div class="art-meta"><span class="nw-cat">' + esc(a.category) + '</span> ' + kdate(a.published_at)
        + (a.author_name ? ' · ' + esc(a.author_name) : '') + '</div>';
      h += '<div class="art-body" id="art-body"></div>';
      var body = a.body_html || '';
      var imgs = (a.images || []).filter(function(u){ return u && body.indexOf(u) < 0; });
      if (imgs.length) h += '<div class="art-imgs">' + imgs.map(function(u){ return '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">'; }).join('') + '</div>';
      if (a.embed_url) h += '<p><a class="btn" href="' + esc(a.embed_url) + '">전체 화면으로 보기</a></p><iframe class="art-embed" src="' + esc(a.embed_url) + '" loading="lazy"></iframe>';
      if (a.source_name) h += '<p class="muted small">출처: ' + (a.source_url ? '<a href="' + esc(a.source_url) + '">' + esc(a.source_name) + '</a>' : esc(a.source_name)) + '</p>';
      h += '<p><a class="btn line" href="' + root + 'news.html">목록으로</a></p>';
      art.innerHTML = h;
      // 2026-11-26 사용자 지시 "이 뉴스레터 기사는 새홈페이지에 있는 기사로 대체해주고 앞으로도 계속 그렇게 해줘":
      // 기사 속 뉴스레터(iframe.art-embed)에서 링크를 누르면 작은 창 안이 아니라 바깥 화면 전체가 그 새 홈페이지 기사·화면으로 바뀜(모든 호에 적용)
      var ef = art.querySelector('iframe.art-embed');
      if (ef) ef.addEventListener('load', function(){
        try {
          var d = ef.contentDocument; if (!d || d.__pgsTop) return; d.__pgsTop = 1;
          d.addEventListener('click', function(ev){
            if (ev.defaultPrevented || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
            var a = ev.target && ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
            var hr = a.getAttribute('href') || '';
            if (!hr || hr.charAt(0) === '#' || /^(javascript|tel|sms|mailto):/i.test(hr)) return;
            ev.preventDefault(); ev.stopPropagation();
            window.location.href = a.href;
          }, true);
        } catch (e) {}
      });
      renderBody(document.getElementById('art-body'), body);
    });
  }

  function renderBody(el, html){
    if (/<html|<!doctype/i.test(html)) {   // 완전한 html 문서(인포그래픽 등)는 따로 떨어진 창(iframe) 안에
      var f = document.createElement('iframe');
      f.className = 'art-frame';
      f.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
      var inject = '<link rel="stylesheet" href="' + PRET + '"><style>*{font-family:' + FONT + ' !important}</style>'
        + '<script>function h(){parent.postMessage({pgsFrame:1,h:document.documentElement.scrollHeight},"*")}addEventListener("load",h);addEventListener("resize",h);setTimeout(h,800);setTimeout(h,2500);<\/script>';
      f.srcdoc = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, inject + '</head>') : inject + html;
      window.addEventListener('message', function(ev){ if (ev.source === f.contentWindow && ev.data && ev.data.pgsFrame) f.style.height = (ev.data.h + 8) + 'px'; });
      el.appendChild(f);
      return;
    }
    var t = document.createElement('template');
    t.innerHTML = html;
    t.content.querySelectorAll('script,style,link,meta,object,embed').forEach(function(n){ n.remove(); });
    t.content.querySelectorAll('*').forEach(function(n){
      [].slice.call(n.attributes).forEach(function(at){
        if (/^on/i.test(at.name) || (/^(href|src)$/i.test(at.name) && /^\s*javascript:/i.test(at.value))) n.removeAttribute(at.name);
      });
      if (n.tagName === 'IFRAME' && !/^https:/.test(n.getAttribute('src') || '')) n.remove();
      if (n.tagName === 'IMG') n.setAttribute('referrerpolicy', 'no-referrer');
    });
    // 밴드 주소만 있는 안내 줄은 숨김
    t.content.querySelectorAll('p,div,li').forEach(function(n){ if (!n.children.length && /band\.us\//.test(n.textContent) && n.textContent.length < 120) n.remove(); });
    el.appendChild(t.content);
    linkify(el);
    if (window.PGS_AUTOLINK) PGS_AUTOLINK(el);   // 인터넷 주소·그 밖의 전화번호 모양도 연결
  }

  // 본문 속 구장 이름 -> 길안내(place.html), 전화번호 -> 전화 걸기
  // 2026-12-02: 해외 구장 이름(파크골프54H, 미션힐스)도 잡음
  var PLC = /(?<![가-힣A-Za-z0-9·])(?:([가-힣A-Za-z0-9·]{1,15})\s)?([가-힣A-Za-z0-9·]*(?:파크골프장|파크골프\s?구장|파크골프리조트|파크골프센터|파크골프\s?\d{2,3}H|미션힐스)(?:\s?제?\d{1,2}구장)?)/g;
  var STOP = /^(오는|지난|이번|이날|올해|내년|인근|주변|근처|전국|지역|해당|국내|모든|새|각|두|세|네|및|등|또는|이|그|저|신설|신규|대형|공공|기존|인접|무료|유료|전용|일반|대표|첫|다른|같은|한|또|총)$|(는|은|을|를|에서|에게|에|의|와|과|로|으로|던|된|한|인|이|가|도|만|서|고|며|면|게|다|요|일|월|시|분|명|개|회|차|부|곳|홀|번째|까지|부터)$|^\d/;
  var TEL = /(?<!\d)(0\d{1,2}-\d{3,4}-\d{4}|1[5-9]\d{2}-\d{4})(?!\d)/g;
  window.PGS_LINKIFY = function(el){ linkify(el); };
  function linkify(el){
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = w.nextNode())) if (!n.parentElement.closest('a,script,style')) nodes.push(n);
    nodes.forEach(function(node){
      var text = node.nodeValue, marks = [], m;
      PLC.lastIndex = 0;
      while ((m = PLC.exec(text))) {
        var pre = m[1] || '', main = m[2], s = m.index;
        // 해외 지명(카오야이 등)은 끝 글자가 조사처럼 보여도 장소 이름으로 둠 (2026-12-02)
        if (pre && STOP.test(pre) && !(window.pgnNavi && pgnNavi.OVR && pgnNavi.OVR.test(pre))) { s += pre.length + 1; pre = ''; }
        if (!pre && /^(파크골프장|파크골프\s?구장|파크골프리조트|파크골프센터)/.test(main)) continue;
        var name = (pre ? pre + ' ' : '') + main, e = s + name.length, q = 'n=' + encodeURIComponent(name);
        var am = /^\s*[(（]\s*([가-힣A-Za-z0-9·\s]{2,30}?)\s*[)）]/.exec(text.slice(e));
        if (am && /파크골프|구장|공원|체육|리조트|센터/.test(am[1]) && am[1].trim() !== name) q += '&a=' + encodeURIComponent(am[1].trim());
        // 해외 장소 (2026-12-02 사용자 "해외에서 열리는 대회 기사의 장소는 구글지도로 연결해줘", "항상그렇게 해줘"): 이름 앞뒤에 해외 지명이 있으면 ov=1 -> navi.js·place.html이 구글 지도로 엶
        var OV = window.pgnNavi && pgnNavi.OVR, ovr = !!(OV && OV.test(text.slice(Math.max(0, s - 40), e + 20)));
        if (ovr) q += '&ov=1';
        marks.push({ s: s, e: e, href: root + 'place.html?' + q, txt: name, cls: 'pgplace', ov: ovr });
      }
      TEL.lastIndex = 0;
      while ((m = TEL.exec(text))) {
        var s2 = m.index, e2 = s2 + m[0].length;
        if (/팩스\s*[:：]?\s*$/.test(text.slice(Math.max(0, s2 - 8), s2))) continue;
        if (!marks.some(function(k){ return s2 < k.e && e2 > k.s; })) marks.push({ s: s2, e: e2, href: 'tel:' + m[0].replace(/\D/g,''), txt: m[0], cls: 'pgtel' });
      }
      if (!marks.length) return;
      marks.sort(function(a,b){ return a.s - b.s; });
      var f = document.createDocumentFragment(), last = 0;
      marks.forEach(function(k){
        if (k.s < last) return;
        if (k.s > last) f.appendChild(document.createTextNode(text.slice(last, k.s)));
        var a = document.createElement('a'); a.href = k.href; a.className = k.cls; a.textContent = k.txt;
        a.title = k.cls === 'pgplace' ? (k.ov ? '눌러서 구글 지도로 보기 (해외 장소)' : '눌러서 자동차 길안내 (네이버 지도·카카오맵)') : '눌러서 전화 걸기';
        f.appendChild(a); last = k.e;
      });
      if (last < text.length) f.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(f, node);
    });
  }
})();
