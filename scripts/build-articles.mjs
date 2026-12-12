// 기사마다 정적 HTML(articles/번호.html)을 만듭니다 (네이버·구글 검색, 카카오톡 미리보기용)
// 2026-12-12 사용자 "그래 실행해": article.html?id=번호 는 자바스크립트로만 내용이 채워져서
// 검색 로봇·카톡 미리보기가 모든 기사를 "기사 - 파크골프세계"로 읽음 → 기사별 파일에 제목·요약·대표사진·본문을 미리 넣어 둠.
// 화면 모양·댓글·공유 버튼은 article.html 과 같은 자바스크립트(news.js)가 그대로 붙여 줍니다.
// GitHub Actions(.github/workflows/feed.yml)가 매시간, 그리고 발행 신호(repository_dispatch)가 올 때 실행합니다.
// 데이터: Supabase articles 표 (공개용 publishable 키만 사용, 관리자 키 없음)
// 시험용: ARTICLES_JSON=파일.json 을 주면 Supabase 대신 그 파일의 기사 목록으로 만듭니다.
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';

const SITE = 'https://parkgolfsegye.co.kr';
const SB_URL = 'https://rzteighnvqroxuqqwhov.supabase.co';
const SB_KEY = 'sb_publishable_DV2c-2cLZQN3gdBzCKzHpg_VHyTMCtc';
const DIR = 'articles';
const DEFAULT_IMG = SITE + '/assets/img/og_link.jpg?v=1';
const WD = ['일', '월', '화', '수', '목', '금', '토'];

const esc = s => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function getAll() {
  if (process.env.ARTICLES_JSON) return JSON.parse(readFileSync(process.env.ARTICLES_JSON, 'utf8'));
  const out = [];
  for (let from = 0; ; from += 500) {
    const r = await fetch(`${SB_URL}/rest/v1/articles?select=*&is_published=eq.true&order=published_at.desc,sort_no.desc`, {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, Range: `${from}-${from + 499}` }
    });
    if (!r.ok) throw new Error('Supabase ' + r.status + ' ' + await r.text());
    const rows = await r.json();
    out.push(...rows);
    if (rows.length < 500) break;
  }
  return out;
}

// 본문 html → 글자만 (검색 로봇이 읽을 문단). 태그·스크립트는 모두 버리므로 안전합니다.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', bull: '•' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(n); } catch { return ''; } }
    return ENT[e.toLowerCase()] ?? m;
  });
}
function textOf(html) {
  let h = String(html || '');
  const b = h.match(/<body[^>]*>([\s\S]*)<\/body>/i); if (b) h = b[1];
  h = h.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|head|iframe|object)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|li|ul|ol|h[1-6]|tr|table|section|article|header|footer|blockquote|figure|figcaption|dt|dd)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  return decode(h).split('\n').map(l => l.replace(/\s+/g, ' ').trim())
    .filter(l => l && !(/band\.us\//.test(l) && l.length < 120));
}
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

function kdate(iso) {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 9 * 3600e3); // 한국 시간
  return d.getUTCFullYear() + '.' + (d.getUTCMonth() + 1) + '.' + d.getUTCDate() + ' (' + WD[d.getUTCDay()] + ')';
}
const iso = v => { const t = Date.parse(v); return isNaN(t) ? null : new Date(t).toISOString(); };

// article.html 을 틀로 씀 → 머리글·글꼴·스크립트 버전이 바뀌어도 자동으로 따라감
const TPL = readFileSync('article.html', 'utf8');
if (!/<main class="wrap">[\s\S]*?<\/main>/.test(TPL) || !/<title>[^<]*<\/title>/.test(TPL)) throw new Error('article.html 틀 모양이 바뀌었습니다: build-articles.mjs 를 고쳐 주세요');

function page(a) {
  const url = `${SITE}/${DIR}/${a.id}.html`;
  const lines = textOf(a.body_html);
  const plain = lines.join(' ');
  const desc = cut((a.summary || plain || a.title || '').replace(/\s+/g, ' ').trim(), 150);
  const img = /^https?:\/\//.test(a.cover_url || '') ? a.cover_url : DEFAULT_IMG;
  const pub = iso(a.published_at), mod = iso(a.updated_at) || pub;
  const ld = {
    '@context': 'https://schema.org', '@type': 'NewsArticle',
    mainEntityOfPage: url, url, headline: cut(a.title, 110), description: desc,
    image: [img], datePublished: pub, dateModified: mod,
    articleSection: a.category || '뉴스', inLanguage: 'ko',
    author: a.author_name ? { '@type': 'Person', name: a.author_name } : { '@type': 'Organization', name: '파크골프세계', url: SITE + '/' },
    publisher: { '@type': 'Organization', name: '파크골프세계', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/assets/img/logo.png' } }
  };
  const head = [
    `<title>${esc(a.title)} - 파크골프세계</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:site_name" content="파크골프세계">`,
    `<meta property="og:type" content="article">`,
    `<meta property="og:title" content="${esc(a.title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    img === DEFAULT_IMG ? `<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="600">` : '',
    pub ? `<meta property="article:published_time" content="${pub}">` : '',
    mod ? `<meta property="article:modified_time" content="${mod}">` : '',
    a.category ? `<meta property="article:section" content="${esc(a.category)}">` : '',
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`
  ].filter(Boolean).join('\n');

  const body = (lines.length ? lines : [a.summary || '']).filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('\n');
  const main = `<main class="wrap">
  <h1>${esc(a.title)}</h1>
  <div id="article">
<div class="art-meta"><span class="nw-cat">${esc(a.category || '뉴스')}</span> ${kdate(a.published_at)}${a.author_name ? ' · ' + esc(a.author_name) : ''}</div>
<div class="art-body" id="art-body">
${body}
</div>
${a.source_name ? `<p class="muted small">출처: ${/^https?:\/\//.test(a.source_url || '') ? `<a href="${esc(a.source_url)}">${esc(a.source_name)}</a>` : esc(a.source_name)}</p>` : ''}
<p><a class="btn line" href="../news.html">목록으로</a></p>
  </div>
</main>`;

  let h = TPL;
  // 머리 부분: 기존 제목·설명·og 태그를 빼고 기사용으로 바꿔 넣음
  h = h.replace(/<title>[^<]*<\/title>\n?/, '')
    .replace(/<meta (name="description"|name="twitter:card"|property="og:[^"]*")[^>]*>\n?/g, '')
    .replace(/<meta name="viewport"[^>]*>/, m => m + '\n' + head);
  // 한 단계 아래 폴더이므로 상대 주소 앞에 ../
  h = h.replace(/(href|src)="(?!https?:|\/|#|data:|\.\.\/)([^"]+)"/g, '$1="../$2"');
  h = h.replace(/<body data-page="article" data-root="">/, `<body data-page="article" data-root="../" data-article-id="${a.id}">`);
  h = h.replace(/<main class="wrap">[\s\S]*?<\/main>/, () => main);
  return h;
}

const list = await getAll();
if (!list.length) throw new Error('기사 0건: 파일을 바꾸지 않습니다');
if (!existsSync(DIR)) mkdirSync(DIR);
let n = 0;
const keep = new Set();
for (const a of list) {
  if (!/^\d+$/.test(String(a.id)) || !a.title) continue;
  const f = `${DIR}/${a.id}.html`, t = page(a);
  keep.add(`${a.id}.html`);
  if (!existsSync(f) || readFileSync(f, 'utf8') !== t) { writeFileSync(f, t); n++; }
}
// 내려간(비공개로 바뀐) 기사의 파일은 지움 → 옛 주소 article.html?id= 로 돌아가 "찾을 수 없습니다"를 보여 줌
let del = 0;
for (const f of readdirSync(DIR)) if (/^\d+\.html$/.test(f) && !keep.has(f)) { unlinkSync(`${DIR}/${f}`); del++; }
console.log(`articles: ${keep.size}건, 새로 쓴 파일 ${n}, 지운 파일 ${del}`);
