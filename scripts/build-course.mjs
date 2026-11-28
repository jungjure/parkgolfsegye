// 유튜브 @parkgolfsegye 재생목록 "파크골프입문시리즈" -> assets/course.json
// 유튜브 피드는 15개만 주므로, 지난 영상은 지우지 않고 새 영상만 더한다.
// 재생목록 피드는 앞쪽(오래된) 15편만 주므로 채널 피드(최신 15편)의 "[파크골프 입문 시리즈 N-M]" 영상도 함께 읽는다. (2026-11-29)
import fs from 'node:fs';
const FILE = 'assets/course.json';
const CH = 'UCAFM9tqG9ddSDHU4_Yi2QWA';
const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { videos: [] };
const PL = old.playlist || 'PLAw-2Z2cR2OM';
const dec = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const parse = xml => [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => {
  const e = m[1]; const g = re => (e.match(re) || [])[1] || '';
  return { id: g(/<yt:videoId>([^<]+)/), title: dec(g(/<title>([^<]+)/)), published: g(/<published>([^<]+)/),
    desc: dec(g(/<media:description>([\s\S]*?)<\/media:description>/)).split('\n')[0].slice(0, 140) };
}).filter(v => v.id);
const load = async url => { try { const r = await fetch(url); if (!r.ok) { console.log('feed', r.status, url); return ''; } return await r.text(); } catch (e) { console.log('feed error', url); return ''; } };
const plXml = await load('https://www.youtube.com/feeds/videos.xml?playlist_id=' + PL);
const chXml = await load('https://www.youtube.com/feeds/videos.xml?channel_id=' + CH);
if (!plXml && !chXml) process.exit(0);
const got = [...parse(plXml), ...parse(chXml).filter(v => /입문 시리즈 \d+-\d+\]/.test(v.title))];
const map = new Map((old.videos || []).map(v => [v.id, v]));
let changed = false;
for (const v of got) { const o = map.get(v.id); if (!o || o.title !== v.title || o.desc !== v.desc) { map.set(v.id, { ...o, ...v }); changed = true; } }
if (!changed) { console.log('no change'); process.exit(0); }
const videos = [...map.values()].sort((a, b) => String(a.published).localeCompare(String(b.published)));
fs.writeFileSync(FILE, JSON.stringify({ ...old, playlist: PL, updated: new Date().toISOString(), videos }, null, 1));
console.log('course.json', videos.length);
