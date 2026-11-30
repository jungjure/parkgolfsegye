
create or replace function public.page_views_set_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- 2026-11-30 회원별 본 메뉴: 개인정보처리방침 변경(공고 2026-11-30, 시행 2026-12-07) 시행일부터만 회원 계정과 연결
  if now() >= timestamptz '2026-12-07 00:00:00+09' then new.user_id := auth.uid(); else new.user_id := null; end if;
  return new;
end $$;
drop trigger if exists page_views_user on public.page_views;
create trigger page_views_user before insert on public.page_views for each row execute function public.page_views_set_user();
create or replace function public.admin_member_views(p_uid uuid default null, p_days int default 90)
returns table(user_id uuid, path text, title text, device text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있습니다'; end if;
  return query select v.user_id, v.path, v.title, v.device, v.created_at from public.page_views v
    where v.user_id is not null and (p_uid is null or v.user_id = p_uid)
      and v.created_at >= now() - make_interval(days => greatest(1, least(p_days, 366)))
    order by v.created_at desc limit 20000;
end $$;
revoke all on function public.admin_member_views(uuid, int) from public, anon;
grant execute on function public.admin_member_views(uuid, int) to authenticated;
create or replace function public.page_views_unlink_member() returns trigger language plpgsql security definer set search_path = public as $$
begin update public.page_views set user_id = null where user_id = old.id; return old; end $$;
drop trigger if exists profiles_unlink_views on public.profiles;
create trigger profiles_unlink_views after delete on public.profiles for each row execute function public.page_views_unlink_member();