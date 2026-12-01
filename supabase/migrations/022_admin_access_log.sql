-- 022 관리자 화면 접속 기록 (2026-12-01 사용자 "관리자 화면만 로그인 계정 이름·시각을 기록하게, 관리자가 아닌 사람이 열면 따로 표시" -> "그렇게 고쳐줘")
-- 방문 기록(page_views)과 따로 둔다. 관리자 화면(/admin/)을 연 계정·시각·허용 여부·기기만 남기고 1년 뒤 지운다. IP는 남기지 않는다.
create table if not exists public.admin_access_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,   -- 비로그인이면 비어 있음, 탈퇴하면 비워짐
  role text not null,                                           -- 연 순간의 등급: admin / editor / member / guest(비로그인)
  allowed boolean not null default false,                       -- 관리자 화면 내용을 볼 수 있었는지
  device text,
  path text
);
create index if not exists admin_access_log_time on public.admin_access_log (created_at desc);
alter table public.admin_access_log enable row level security;   -- 정책 없음: 아래 함수로만 쓰고 읽음
revoke all on public.admin_access_log from anon, authenticated;

-- 관리자 화면이 열릴 때 부름 (누구나 부를 수 있지만 계정·등급은 서버가 정함)
create or replace function public.log_admin_open(p_device text default null, p_path text default null) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r text;
begin
  if uid is not null then select role into r from public.profiles where id = uid; r := coalesce(r, 'member'); else r := 'guest'; end if;
  -- 같은 계정이 1분 안에 다시 열면(새로고침·탭 이동) 1번만, 비로그인은 10초에 1번만
  if uid is not null and exists (select 1 from public.admin_access_log where user_id = uid and created_at > now() - interval '1 minute') then return; end if;
  if uid is null and exists (select 1 from public.admin_access_log where user_id is null and created_at > now() - interval '10 seconds') then return; end if;
  insert into public.admin_access_log (user_id, role, allowed, device, path)
  values (uid, r, r = 'admin', left(p_device, 20), left(p_path, 100));
end $$;
revoke all on function public.log_admin_open(text, text) from public;
grant execute on function public.log_admin_open(text, text) to anon, authenticated;

-- 접속 기록 보기 (관리자만)
create or replace function public.admin_access_list(p_days int default 30) returns table(
  created_at timestamptz, user_id uuid, nickname text, email text, role text, now_role text, allowed boolean, device text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있습니다'; end if;
  return query select l.created_at, l.user_id, p.nickname, u.email::text, l.role, p.role, l.allowed, l.device
    from public.admin_access_log l left join public.profiles p on p.id = l.user_id left join auth.users u on u.id = l.user_id
    where l.created_at >= now() - make_interval(days => greatest(1, least(p_days, 366)))
    order by l.created_at desc limit 1000;
end $$;
revoke all on function public.admin_access_list(int) from public, anon;
grant execute on function public.admin_access_list(int) to authenticated;

-- 1년 지난 기록 지우기 (매일 03:40)
select cron.unschedule('pgs_admin_log_cleanup') where exists (select 1 from cron.job where jobname = 'pgs_admin_log_cleanup');
select cron.schedule('pgs_admin_log_cleanup', '40 18 * * *', $$delete from public.admin_access_log where created_at < now() - interval '1 year'$$);
