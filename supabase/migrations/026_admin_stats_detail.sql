-- 2026-12-06 사용자 "많이 본 화면을 더 구체적으로 만들어주고 상세게시글도 구체적으로 집계": 관리자 통계 자세히 (화면별·세부 주소·게시글별·시간대별)
create or replace function public.admin_stats_detail(days integer)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $fn$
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
      from public.page_views where created_at >= since),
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
end $fn$;
revoke all on function public.admin_stats_detail(integer) from public, anon;
grant execute on function public.admin_stats_detail(integer) to authenticated;
