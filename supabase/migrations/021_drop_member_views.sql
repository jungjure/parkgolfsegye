-- 2026-11-30 사용자 요청으로 020(회원별 본 메뉴)을 되돌림
drop trigger if exists page_views_user on public.page_views;
drop function if exists public.page_views_set_user();
drop function if exists public.admin_member_views(uuid, int);
drop trigger if exists profiles_unlink_views on public.profiles;
drop function if exists public.page_views_unlink_member();