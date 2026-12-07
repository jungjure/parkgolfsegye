-- 028_stats_exclude_admin.sql (2026-12-07)
-- 사용자 "내가 접속한 기록은 빼고 카운팅해줘": 관리자(주래) 기기의 방문 기록을 통계(admin_stats, admin_stats_detail)에서 뺀다.
-- 기록 자체는 지우지 않고 집계할 때만 제외. 관리자 계정으로 로그인한 상태에서 열린 기기는 자동으로 제외 목록에 들어가고,
-- 그 기기는 로그아웃 상태로 본 기록과 지난 기록도 함께 빠진다.

create table if not exists public.stats_exclude (
  visitor text primary key,
  note text,
  created_at timestamptz not null default now()
);
alter table public.stats_exclude enable row level security;
revoke all on public.stats_exclude from anon, authenticated;

-- 지금까지 관리자 화면 접속 기록(admin_access_log)과 시각이 맞는 기기 3대 (PC 2, 휴대폰 1)
insert into public.stats_exclude(visitor, note) values
  ('fe456b7e-39ea-4c52-8672-7aee7e02e6c9', '관리자 PC (크롬)'),
  ('9e0a7655-e17d-4677-b0c6-879abc8de809', '관리자 휴대폰 (크롬)'),
  ('f3a2ee53-ab9b-4400-84d1-93d38dafc2fb', '관리자 PC 2 (크롬)')
on conflict (visitor) do nothing;

CREATE OR REPLACE FUNCTION public.page_views_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- 관리자 계정으로 로그인한 기기는 통계에서 빼도록 기기 값만 기록 (2026-12-07 사용자 "내가 접속한 기록은 빼고 카운팅해줘")
  if new.visitor is not null and public.is_admin() then
    insert into public.stats_exclude(visitor, note) values (left(new.visitor, 40), '관리자 로그인 기기 자동') on conflict (visitor) do nothing;
  end if;
  new.user_id := null;                                    -- 회원 번호는 남기지 않음
  new.path := left(coalesce(new.path, ''), 300);
  new.referrer := nullif(left(coalesce(new.referrer, ''), 300), '');
  new.user_agent := null;                                 -- 기기 종류만 따로 남기고 원문은 버림
  new.visitor := left(new.visitor, 40); new.device := left(new.device, 10); new.browser := left(new.browser, 20);
  new.title := left(new.title, 200);
  new.created_at := now();
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_stats(days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare since timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' - make_interval(days => greatest(days,1) - 1);
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있습니다'; end if;
  return (
    with v as (
      select (created_at at time zone 'Asia/Seoul')::date d, coalesce(visitor, 'x' || id::text) who, created_at, path, title, referrer, device
      from public.page_views where created_at >= since
         and not exists (select 1 from public.stats_exclude x where x.visitor = page_views.visitor) /* 관리자 기기 제외 2026-12-07 */),
    visits as (   -- 한 사람 하루 1번: 그날 처음 연 화면
      select distinct on (d, who) d, who, referrer, device from v order by d, who, created_at),
    src as (
      select case when referrer is null or referrer ~ '^https?://(www\.)?parkgolfsegye\.co\.kr' then '직접 입력·즐겨찾기'
                  when referrer ~ '^android-app://com\.google\.android\.googlequicksearchbox' then '구글 앱'
                  else coalesce(substring(referrer from '^[a-z-]+://([^/]+)'), referrer) end host from visits)
    select jsonb_build_object(
      'daily', (select coalesce(jsonb_agg(x order by x.d), '[]') from (
          select to_char(d, 'YYYY-MM-DD') d, count(*) pv, count(distinct who) uv from v group by v.d) x),
      'pages', (select coalesce(jsonb_agg(x), '[]') from (
          select path, max(title) title, count(*) pv, count(distinct who) uv from v group by path order by 3 desc limit 20) x),
      'refs', (select coalesce(jsonb_agg(x), '[]') from (select host, count(*) n from src group by 1 order by 2 desc limit 15) x),
      'devices', (select coalesce(jsonb_agg(x), '[]') from (select coalesce(device, '알 수 없음') device, count(*) n from visits group by 1 order by 2 desc) x),
      'total', jsonb_build_object('pv', (select count(*) from v), 'visits', (select count(*) from visits), 'uv', (select count(distinct who) from v))
    ));
end $function$;

CREATE OR REPLACE FUNCTION public.admin_stats_detail(days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare since timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' - make_interval(days => greatest(days,1) - 1);
        today date := (now() at time zone 'Asia/Seoul')::date;
        nd int := greatest(days,1);
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있습니다'; end if;
  return (
    with v as (
      select (created_at at time zone 'Asia/Seoul')::date d, coalesce(visitor, 'x' || id::text) who, created_at, path, title, device,
             case when regexp_replace(path, '[?#].*$', '') in ('/', '/index.html', '') then '/' else regexp_replace(path, '[?#].*$', '') end base,
             substring(path from '[?&]id=([0-9]+)')::bigint rid
      from public.page_views where created_at >= since
         and not exists (select 1 from public.stats_exclude x where x.visitor = page_views.visitor) /* 관리자 기기 제외 2026-12-07 */),
    tot as (select count(*) pv from v)
    select jsonb_build_object(
      'days', nd,
      'sections', (select coalesce(jsonb_agg(x order by x.pv desc), '[]') from (
          select base, count(*) pv, count(distinct who) uv, count(distinct (d, who)) visits,
                 count(*) filter (where d = today) today,
                 round(100.0 * count(*) filter (where device = '휴대폰') / count(*)) mobile,
                 round(100.0 * count(*) / nullif((select pv from tot), 0), 1) share,
                 max(created_at) last
          from v group by base) x),
      'paths', (select coalesce(jsonb_agg(x order by x.pv desc), '[]') from (
          select base, path, count(*) pv, count(distinct who) uv from v
          where base not in ('/article.html', '/post.html') group by base, path order by 3 desc limit 400) x),
      'articles', (select coalesce(jsonb_agg(x order by x.pv desc, x.id desc), '[]') from (
          select v.rid id, coalesce(a.title, regexp_replace(max(v.title), ' - 파크골프세계$', '')) title, coalesce(a.category, '삭제된 글') category,
                 to_char(a.published_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') pub,
                 count(*) pv, count(distinct v.who) uv, count(*) filter (where v.d = today) today,
                 round(100.0 * count(*) filter (where v.device = '휴대폰') / count(*)) mobile,
                 to_char(min(v.created_at) at time zone 'Asia/Seoul', 'MM-DD HH24:MI') first_at,
                 to_char(max(v.created_at) at time zone 'Asia/Seoul', 'MM-DD HH24:MI') last_at
          from v left join public.articles a on a.id = v.rid
          where v.base = '/article.html' and v.rid is not null group by v.rid, a.title, a.category, a.published_at) x),
      'posts', (select coalesce(jsonb_agg(x order by x.pv desc, x.id desc), '[]') from (
          select v.rid id, coalesce(p.title, regexp_replace(max(v.title), ' - 파크골프세계$', '')) title, coalesce(p.board, '삭제된 글') board,
                 p.author_name author, to_char(p.created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') pub,
                 count(*) pv, count(distinct v.who) uv, count(*) filter (where v.d = today) today,
                 round(100.0 * count(*) filter (where v.device = '휴대폰') / count(*)) mobile,
                 to_char(min(v.created_at) at time zone 'Asia/Seoul', 'MM-DD HH24:MI') first_at,
                 to_char(max(v.created_at) at time zone 'Asia/Seoul', 'MM-DD HH24:MI') last_at
          from v left join public.posts p on p.id = v.rid
          where v.base = '/post.html' and v.rid is not null group by v.rid, p.title, p.board, p.author_name, p.created_at) x),
      'hours', (select coalesce(jsonb_agg(x order by x.h), '[]') from (
          select extract(hour from created_at at time zone 'Asia/Seoul')::int h, count(*) pv from v group by 1) x)
    ));
end $function$;
