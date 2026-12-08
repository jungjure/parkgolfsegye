/* 029_stats_hourly_snapshot.sql (2026-12-08)
   사용자 "시간대별 화면 열람을 최근7일도 있지만 오늘의 화면열람시간을 저녁 23:59:59초에 저장을 해주고 현재의 화면열람을 오늘기준으로 만들어준걸 합계아래에 만들어줘"
   - stats_hourly_snap: 날짜별 0~23시 화면 열람(pv)·방문자(uv) 저장 (관리자 기기 제외, stats_exclude 기준)
   - stats_hourly_save(day): 그날 시간대별 값을 계산해 저장 (같은 날을 다시 저장하면 덮어씀)
   - pg_cron pgs_hourly_snap: 매일 23:59(한국) 시작해 23:59:59까지 기다렸다가 그날 값을 저장 (cron 시간대는 GMT라 14:59)
   - admin_stats_hours(day): 오늘이면 지금까지 실시간 계산, 지난 날이면 저장값(없으면 방문 기록에서 계산) + 저장된 날짜 목록 */

create table if not exists public.stats_hourly_snap (
  d date not null,
  h smallint not null check (h between 0 and 23),
  pv int not null default 0,
  uv int not null default 0,
  saved_at timestamptz not null default now(),
  src text not null default 'auto',
  primary key (d, h)
);
alter table public.stats_hourly_snap enable row level security;
revoke all on public.stats_hourly_snap from anon, authenticated;

create or replace function public.stats_hourly_save(p_day date default (now() at time zone 'Asia/Seoul')::date, p_src text default 'auto')
returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int;
begin
  with v as (
    select extract(hour from created_at at time zone 'Asia/Seoul')::int h, coalesce(visitor, 'x' || id::text) who
    from public.page_views
    where created_at >= (p_day::timestamp at time zone 'Asia/Seoul') and created_at < ((p_day + 1)::timestamp at time zone 'Asia/Seoul')
      and not exists (select 1 from public.stats_exclude x where x.visitor = page_views.visitor)),
  g as (select gs h from generate_series(0, 23) gs),
  agg as (select g.h, count(v.h) pv, count(distinct v.who) uv from g left join v on v.h = g.h group by g.h)
  insert into public.stats_hourly_snap(d, h, pv, uv, saved_at, src)
  select p_day, h, pv, uv, clock_timestamp(), p_src from agg
  on conflict (d, h) do update set pv = excluded.pv, uv = excluded.uv, saved_at = excluded.saved_at, src = excluded.src;
  get diagnostics n = row_count;
  return n;
end $f$;
revoke all on function public.stats_hourly_save(date, text) from public, anon, authenticated;

create or replace function public.stats_hourly_save_at_2359()
returns int language plpgsql security definer set search_path to 'public' as $f$
declare w double precision;
begin
  /* 23:59:59(한국)까지 기다린 뒤 저장 */
  w := extract(epoch from (date_trunc('minute', clock_timestamp()) + interval '59 seconds') - clock_timestamp());
  if w > 0 and w < 60 then perform pg_sleep(w); end if;
  return public.stats_hourly_save((now() at time zone 'Asia/Seoul')::date, 'auto');
end $f$;
revoke all on function public.stats_hourly_save_at_2359() from public, anon, authenticated;

create or replace function public.admin_stats_hours(p_day date default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare today date := (now() at time zone 'Asia/Seoul')::date;
        dd date := coalesce(p_day, (now() at time zone 'Asia/Seoul')::date);
        has_snap boolean;
        res jsonb;
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있습니다'; end if;
  select exists(select 1 from public.stats_hourly_snap where d = dd) into has_snap;
  if dd < today and has_snap then
    select jsonb_build_object('hours', coalesce(jsonb_agg(jsonb_build_object('h', h, 'pv', pv, 'uv', uv) order by h), '[]'),
           'saved_at', to_char(max(saved_at) at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS'), 'src', max(src), 'mode', 'saved')
      into res from public.stats_hourly_snap where d = dd;
  else
    with v as (
      select extract(hour from created_at at time zone 'Asia/Seoul')::int h, coalesce(visitor, 'x' || id::text) who
      from public.page_views
      where created_at >= (dd::timestamp at time zone 'Asia/Seoul') and created_at < ((dd + 1)::timestamp at time zone 'Asia/Seoul')
        and not exists (select 1 from public.stats_exclude x where x.visitor = page_views.visitor)),
    g as (select gs h from generate_series(0, 23) gs),
    agg as (select g.h, count(v.h) pv, count(distinct v.who) uv from g left join v on v.h = g.h group by g.h)
    select jsonb_build_object('hours', jsonb_agg(jsonb_build_object('h', h, 'pv', pv, 'uv', uv) order by h),
           'mode', case when dd = today then 'live' else 'calc' end) into res from agg;
  end if;
  return res || jsonb_build_object(
    'day', to_char(dd, 'YYYY-MM-DD'), 'today', to_char(today, 'YYYY-MM-DD'),
    'now', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS'),
    'day_uv', (select count(distinct coalesce(visitor, 'x' || id::text)) from public.page_views
               where created_at >= (dd::timestamp at time zone 'Asia/Seoul') and created_at < ((dd + 1)::timestamp at time zone 'Asia/Seoul')
                 and not exists (select 1 from public.stats_exclude x where x.visitor = page_views.visitor)),
    'saved_days', (select coalesce(jsonb_agg(jsonb_build_object('d', x.d, 'pv', x.pv, 'src', x.src) order by x.d desc), '[]') from (select to_char(d, 'YYYY-MM-DD') d, sum(pv)::int pv, max(src) src from public.stats_hourly_snap group by d) x));
end $f$;
revoke all on function public.admin_stats_hours(date) from public, anon;
grant execute on function public.admin_stats_hours(date) to authenticated;

/* 매일 23:59(한국) = 14:59 GMT 에 시작, 23:59:59 에 저장 */
select cron.unschedule('pgs_hourly_snap') where exists (select 1 from cron.job where jobname = 'pgs_hourly_snap');
select cron.schedule('pgs_hourly_snap', '59 14 * * *', 'select public.stats_hourly_save_at_2359()');

/* 지난 날(방문 기록이 있는 11/24 ~ 어제)도 방문 기록에서 계산해 저장 (src = 'backfill') */
select public.stats_hourly_save(d::date, 'backfill')
from generate_series('2026-11-24'::date, (now() at time zone 'Asia/Seoul')::date - 1, interval '1 day') d
where not exists (select 1 from public.stats_hourly_snap s where s.d = d::date);
