# 파크골프세계 홈페이지

파크골프세계 주식회사의 인터넷신문 홈페이지입니다. 화면은 GitHub Pages, 데이터(회원·글·댓글·사진)는 Supabase에 둡니다.

## 폴더 구성

```
index.html            첫 화면
schedule.html         대회 일정
news.html             뉴스 목록
article.html          기사 보기 (?id=번호, 정적 파일이 있으면 articles/번호.html 로 옮김)
articles/             기사별 정적 페이지 (scripts/build-articles.mjs 가 매시간 자동 생성, 직접 고치지 않음)
column.html           독자칼럼
board.html            자유게시판
join.html             조인게시판
talk.html             파크톡
place.html            장소 길찾기
login.html            로그인·회원가입
mypage.html           마이페이지
404.html              없는 주소 안내
admin/                관리자 화면 (index, stats)
assets/css/style.css  공통 디자인 (글꼴: Pretendard, SIL OFL 1.1)
assets/js/config.js   사이트 이름, Supabase 주소와 공개키 (이 파일 한 곳에서만 설정)
assets/js/supabase.js Supabase 연결
assets/js/auth.js     로그인 공통
assets/js/app.js      메뉴, 머리글, 바닥글, 목록 불러오기
assets/js/navi.js     길찾기 공통 (네이버·카카오 자동차 길안내)
assets/img/           로고·아이콘
newsletter/           뉴스레터 호별 html
supabase/             데이터베이스 설계도 (표, 권한 규칙, 파일 보관함)
```

## 지켜야 할 것

- 저장소는 공개입니다. Supabase service_role 키(관리자 키)와 비밀번호는 절대 올리지 않습니다. config.js에는 anon(공개) 키만 넣습니다.
- 글꼴은 상업적으로 무료인 글꼴만 씁니다: 'Pretendard Variable',Pretendard,'Noto Sans KR',sans-serif
- 기사 사진처럼 계속 늘어나는 파일은 Supabase Storage에 올립니다.

## 기사 정적 페이지 (검색·카톡 미리보기용)

- `scripts/build-articles.mjs`가 Supabase 기사로 `articles/번호.html`을 만듭니다. 제목·요약·대표사진(og)·NewsArticle 구조화 데이터·본문 글자가 미리 들어 있어 네이버·구글 로봇과 카카오톡 미리보기가 읽습니다.
- `.github/workflows/feed.yml`이 매시간 실행합니다. 파일이 아직 없는 새 기사는 `404.html`이 `article.html?id=번호`로 넘겨 주므로 링크가 깨지지 않습니다.
- 발행 즉시 반영하려면 Supabase 데이터베이스 웹훅(articles 표 insert·update)에서 아래 요청을 보내게 합니다. 토큰은 이 저장소에만 Contents 쓰기 권한을 준 GitHub fine-grained 토큰을 Supabase 쪽에만 보관합니다(저장소에 올리지 않음).
  `POST https://api.github.com/repos/jungjure/parkgolfsegye/dispatches` 본문 `{"event_type":"articles"}`
- 시험: `ARTICLES_JSON=시험.json node scripts/build-articles.mjs`
