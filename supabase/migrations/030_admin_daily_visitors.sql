/* 030 2026-12-31 관리자 통계: 날짜별 실방문자 상세 (첫날부터 오늘까지) */
create or replace function public.admin_daily_visitors()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  /* 2026-12-31 사용자 "날짜별 실방문자 통계를 상세히, 첫날부터 현재까지": 날짜마다 실방문자·처음/다시 온 사람·기기·들어온 곳·누적·가장 많은 시간 */
  if not public.is_admin() then raise exception '관리자만 볼 수 있습니다'; end if;
  return (
    with v as (
      select (created_at at time zone 'Asia/Seoul')::date d, extract(hour from created_at at time zone 'Asia/Seoul')::int hr,
             coalesce(visitor, 'x' || id::text) who, created_at, referrer, device
      from public.page_views
      where not exists (select 1 from public.stats_exclude x where x.visitor = page_views.visitor)),
    firstday as (select who, min(d) fd from v group by who),
    visits as (select distinct on (d, who) d, who, referrer, device from v order by d, who, created_at),
    vs as (
      select visits.d, visits.who, visits.device, (f.fd = visits.d) is_new,
        case when referrer is null or referrer ~ '^https?://(www\.)?parkgolfsegye\.co\.kr' or referrer ~ '^https?://(kauth\.kakao\.com|nid\.naver\.com|accounts\.google\.com)' then 'direct'
             when referrer ~ '^https?://(m\.)?search\.naver\.com' or referrer ~ '^https?://(www\.)?google\.' or referrer ~ 'googlequicksearchbox' or referrer ~ '^https?://[^/]*(bing\.com|search\.yahoo|search\.daum|duckduckgo)' then 'search'
             when referrer ~ '^https?://(www\.)?parkgolfnews\.org' then 'old'
             else 'other' end src
      from visits join firstday f on f.who = visits.who),
    days as (select generate_series((select min(d) from v), (now() at time zone 'Asia/Seoul')::date, interval '1 day')::date d),
    pvd as (select d, count(*) pv, count(distinct who) uv from v group by d),
    hrs as (select distinct on (d) d, hr, n from (select d, hr, count(*) n from v group by d, hr) z order by d, n desc, hr),
    agg as (select d, count(*) filter (where is_new) nw, count(*) filter (where not is_new) rt,
             count(*) filter (where device = '휴대폰') mo, count(*) filter (where device = 'PC') pc, count(*) filter (where device = '태블릿') tb,
             count(*) filter (where src = 'search') se, count(*) filter (where src = 'old') od, count(*) filter (where src = 'other') ot, count(*) filter (where src = 'direct') di
           from vs group by d)
    select jsonb_build_object(
      'first', (select to_char(min(created_at) at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') from v),
      'total_uv', (select count(distinct who) from v),
      'total_pv', (select count(*) from v),
      'rows', (select coalesce(jsonb_agg(x order by x.d), '[]') from (
        select to_char(days.d, 'YYYY-MM-DD') d, coalesce(pvd.uv, 0) uv, coalesce(pvd.pv, 0) pv,
          coalesce(agg.nw, 0) nw, coalesce(agg.rt, 0) rt, coalesce(agg.mo, 0) mo, coalesce(agg.pc, 0) pc, coalesce(agg.tb, 0) tb,
          coalesce(agg.se, 0) se, coalesce(agg.od, 0) od, coalesce(agg.ot, 0) ot, coalesce(agg.di, 0) di,
          sum(coalesce(agg.nw, 0)) over (order by days.d) cum, hrs.hr peak_h, hrs.n peak_n
        from days left join pvd on pvd.d = days.d left join agg on agg.d = days.d left join hrs on hrs.d = days.d) x)
    ));
end $function$;
revoke all on function public.admin_daily_visitors() from public, anon;
grant execute on function public.admin_daily_visitors() to authenticated;
