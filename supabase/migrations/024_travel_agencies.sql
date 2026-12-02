-- 024 해외투어 여행사 등록·승인 (2026-12-02 사용자 "여행사는 등록하게 하고 내가 승인하게 해줘")
-- 여행사 회원이 등록을 신청하면 관리자가 승인한다. 승인된 여행사만 해외투어 요청에 견적 댓글을 남길 수 있다(요청 글쓴이·관리자는 답글 가능).
create table if not exists public.travel_agencies (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  company_name text not null,          -- 여행사 이름
  biz_no text,                         -- 사업자등록번호
  tour_license text,                   -- 관광사업(여행업) 등록번호
  manager_name text not null,          -- 담당자
  phone text not null,                 -- 대표·담당 전화
  email text,
  homepage text,
  intro text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz
);
alter table public.travel_agencies enable row level security;
drop policy if exists "ta_read" on public.travel_agencies;
create policy "ta_read" on public.travel_agencies for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "ta_insert" on public.travel_agencies;
create policy "ta_insert" on public.travel_agencies for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "ta_update" on public.travel_agencies;
create policy "ta_update" on public.travel_agencies for update using (user_id = auth.uid() or public.is_admin());
drop policy if exists "ta_delete" on public.travel_agencies;
create policy "ta_delete" on public.travel_agencies for delete using (user_id = auth.uid() or public.is_admin());
revoke all on public.travel_agencies from anon;
grant select, insert, update, delete on public.travel_agencies to authenticated;

-- 상태·승인 시각은 관리자만 바꿈. 여행사가 정보를 고치면 다시 승인 대기
create or replace function public.ta_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid(); new.status := 'pending'; new.approved_at := null; new.admin_memo := null;
  else
    new.user_id := old.user_id; new.updated_at := now();
    if public.is_admin() then
      if new.status = 'approved' and old.status <> 'approved' then new.approved_at := now(); end if;
    else
      new.admin_memo := old.admin_memo; new.approved_at := null;
      new.status := case when (new.company_name, new.biz_no, new.tour_license, new.manager_name, new.phone) is distinct from (old.company_name, old.biz_no, old.tour_license, old.manager_name, old.phone) then 'pending' else old.status end;
      if new.status <> 'approved' then new.approved_at := null; else new.approved_at := old.approved_at; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists ta_guard_trg on public.travel_agencies;
create trigger ta_guard_trg before insert or update on public.travel_agencies for each row execute function public.ta_guard();

-- 승인된 여행사 이름 (누구나 볼 수 있는 공개 정보: 이름만)
create or replace function public.approved_agency_names(ids uuid[]) returns table(user_id uuid, company_name text)
language sql stable security definer set search_path = public as $$
  select user_id, company_name from public.travel_agencies where status = 'approved' and user_id = any(ids);
$$;
grant execute on function public.approved_agency_names(uuid[]) to anon, authenticated;

-- 견적 댓글 허용 여부: 승인된 여행사, 그 요청의 글쓴이, 관리자
create or replace function public.can_quote(tid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (select 1 from public.tours t where t.id = tid and t.author_id = auth.uid())
    or exists (select 1 from public.travel_agencies a where a.user_id = auth.uid() and a.status = 'approved'));
$$;
grant execute on function public.can_quote(bigint) to authenticated;

create or replace function public.tour_comment_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare cn text;
begin
  if new.target_type = 'tour' then
    if not public.can_quote(new.target_id) then raise exception '승인된 여행사만 견적 댓글을 남길 수 있습니다'; end if;
    select company_name into cn from public.travel_agencies where user_id = auth.uid() and status = 'approved';
    if cn is not null then new.author_name := cn || ' (여행사)'; end if;
  end if;
  return new;
end $$;
drop trigger if exists tour_comment_guard_trg on public.comments;
create trigger tour_comment_guard_trg before insert on public.comments for each row execute function public.tour_comment_guard();

-- 관리자 승인 대기 수 (관리자만 의미 있음)
create or replace function public.agency_pending_count() returns int language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then (select count(*)::int from public.travel_agencies where status = 'pending') else 0 end;
$$;
grant execute on function public.agency_pending_count() to authenticated;
