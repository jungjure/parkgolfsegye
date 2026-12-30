// 카드뉴스 페이지 자동 생성: cardnews/YYYYMMDD/(01.jpg..NN.jpg, info.json) 을 읽어
//   cardnews.html(목록), cardnews/YYYYMMDD.html(날짜별), cardnews/latest.json(뉴스 화면용) 을 만듭니다.
// info.json: { "title": "대표 제목", "cards": ["1장 내용", ...] }  cards 는 그림마다 한 줄(화면 낭독기·검색용)
// 실행: node scripts/build-cardnews.mjs   (html 은 직접 고치지 않음)
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const SITE = 'https://parkgolfsegye.co.kr';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const label = d => { const y = +d.slice(0, 4), m = +d.slice(4, 6), n = +d.slice(6); return `${y}년 ${m}월 ${n}일(${'일월화수목금토'[new Date(Date.UTC(y, m - 1, n)).getUTCDay()]})`; };
const days = readdirSync('cardnews').filter(d => /^\d{8}$/.test(d) && existsSync(`cardnews/${d}/info.json`)).sort().reverse().map(d => {
  const info = JSON.parse(readFileSync(`cardnews/${d}/info.json`, 'utf8'));
  const img = readdirSync(`cardnews/${d}`).filter(f => /^\d\d\.jpg$/.test(f)).sort();
  if (!img.length || img.length !== info.cards.length) throw new Error(`${d}: 그림 ${img.length}장, 설명 ${info.cards.length}줄이 맞지 않습니다`);
  // 카드뉴스에는 출처 문구를 적지 않습니다(CLAUDE.md)
  [info.title, ...info.cards].forEach((t, n) => {
    const m = String(t).match(/자료\s*[:：]|출처\s*[:：]|Open-?\s?Meteo|CC[\s-]?BY|보도\s*종합/i);
    if (m) throw new Error(`${d}/info.json ${n ? n + '장 설명' : '제목'}에 출처 문구("${m[0]}")가 있습니다. 지운 뒤 다시 실행하세요`);
  });
  return { d, info, img, label: label(d) };
});
const page = (root, url, title, desc, image, css, main) => `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} - 파크골프세계</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/${url}">
<meta property="og:site_name" content="파크골프세계">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/${url}">
<meta property="og:image" content="${SITE}/${image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}favicon.ico" sizes="any">
<link rel="stylesheet" href="${root}assets/css/style.css?v=20261209rs">
<style>
${css}
</style>
</head>
<body data-page="news" data-root="${root}">
<div id="site-header"></div>
<main class="wrap">
${main}
</main>
<div id="site-footer"></div>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="${root}assets/js/config.js?v=20261124m"></script>
<script src="${root}assets/js/supabase.js"></script>
<script src="${root}assets/js/auth.js"></script>
<script src="${root}assets/js/app.js?v=20261212sa"></script>
</body>
</html>
`;
days.forEach((x, i) => {
  const next = days[i - 1], prev = days[i + 1];
  writeFileSync(`cardnews/${x.d}.html`, page('../', `cardnews/${x.d}.html`, `[카드뉴스] ${x.label} ${x.info.title}`, x.info.cards[0], `cardnews/${x.d}/01.jpg`,
    '.cn{display:grid;gap:16px;max-width:720px;margin:0 auto}.cn img{display:block;width:100%;height:auto;aspect-ratio:1;border-radius:10px}.cn-nav{display:flex;flex-wrap:wrap;gap:10px;max-width:720px;margin:22px auto}.cn-h{max-width:720px;margin:0 auto 18px}',
    `  <div class="cn-h"><h1>[카드뉴스] ${esc(x.info.title)}</h1><p>${x.label} · 파크골프세계</p></div>
  <div class="cn">
${x.img.map((f, n) => `    <img src="${x.d}/${f}" width="1080" height="1080" alt="${esc(x.info.cards[n])}"${n > 1 ? ' loading="lazy"' : ''}>`).join('\n')}
  </div>
  <nav class="cn-nav" aria-label="다른 카드뉴스">${prev ? `<a class="btn line" href="${prev.d}.html">이전 날짜</a>` : ''}${next ? `<a class="btn line" href="${next.d}.html">다음 날짜</a>` : ''}<a class="btn line" href="../cardnews.html">카드뉴스 목록</a></nav>`));
});
if (days.length) {
  writeFileSync('cardnews.html', page('', 'cardnews.html', '카드뉴스', '매일 아침 파크골프 소식을 카드로 전합니다.', `cardnews/${days[0].d}/01.jpg`,
    '.cl{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:20px}.cl a{color:inherit;text-decoration:none}.cl img{display:block;width:100%;height:auto;aspect-ratio:1;border-radius:10px}.cl b{display:block;font-size:18px;line-height:1.4;margin-top:4px}.cl span{display:block;margin-top:10px;color:var(--sub);font-size:15px}',
    `  <h1>카드뉴스</h1>
  <div class="cl">
${days.map(x => `    <a href="cardnews/${x.d}.html"><img src="cardnews/${x.d}/01.jpg" width="1080" height="1080" alt="" loading="lazy"><span>${x.label}</span><b>${esc(x.info.title)}</b></a>`).join('\n')}
  </div>`));
  writeFileSync('cardnews/latest.json', JSON.stringify({ date: days[0].d, label: days[0].label, title: days[0].info.title, count: days[0].img.length }) + '\n');
}
console.log('cardnews', days.length);
