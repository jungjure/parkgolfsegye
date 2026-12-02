-- 023 해외투어 견적 게시판 (2026-12-02 사용자 "해외투어 메뉴만들어주고, 희망자가 일자 및 기간, 희망여행지, 인원 총무이름 등을 입력하고 여행사가 견적을 낼 수 있게 댓글을 달 수 있도록 만들어줘")
-- 희망자(로그인 회원)가 여행 요청을 쓰고, 여행사(로그인 회원)는 댓글로 견적을 남긴다. 댓글은 comments(target_type 'tour')를 그대로 쓴다.
create table if not exists public.tours (
  id bigint generated always as identity primary key,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text,
  start_date date not null,                 -- 출발일
  end_date date,                            -- 돌아오는 날
  period text,                              -- 기간 (예: 4박 5일)
  destination text not null,                -- 희망 여행지
  people int not null check (people between 1 and 1000),
  leader_name text not null,                -- 총무 이름
  depart_from text,                         -- 출발 공항·항구
  budget text,                              -- 1인 예산
  rounds text,                              -- 라운딩 횟수·희망 구장
  note text,                                -- 그 밖의 요청
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tours_start on public.tours (start_date);

-- 총무 연락처는 따로 둬서 로그인한 회원(여행사 포함)에게만 보이게 함
create table if not exists public.tour_contacts (
  tour_id bigint primary key references public.tours(id) on delete cascade,
  phone text
);

alter table public.tours enable row level security;
alter table public.tour_contacts enable row level security;
drop policy if exists "tours_read" on public.tours;
create policy "tours_read" on public.tours for select using (true);
drop policy if exists "tours_insert" on public.tours;
create policy "tours_insert" on public.tours for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "tours_update" on public.tours;
create policy "tours_update" on public.tours for update using (author_id = auth.uid() or public.is_admin());
drop policy if exists "tours_delete" on public.tours;
create policy "tours_delete" on public.tours for delete using (author_id = auth.uid() or public.is_admin());

drop policy if exists "tour_contacts_read" on public.tour_contacts;
create policy "tour_contacts_read" on public.tour_contacts for select to authenticated using (true);
drop policy if exists "tour_contacts_write" on public.tour_contacts;
create policy "tour_contacts_write" on public.tour_contacts for all to authenticated
  using (public.is_admin() or exists (select 1 from public.tours t where t.id = tour_id and t.author_id = auth.uid()))
  with check (public.is_admin() or exists (select 1 from public.tours t where t.id = tour_id and t.author_id = auth.uid()));

create or replace function public.tours_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.author_id := auth.uid(); new.status := 'open';
  else new.author_id := old.author_id; new.updated_at := now(); end if;
  return new;
end $$;
drop trigger if exists tours_guard_trg on public.tours;
create trigger tours_guard_trg before insert or update on public.tours for each row execute function public.tours_guard();

grant select on public.tours to anon, authenticated;
grant insert, update, delete on public.tours to authenticated;
revoke all on public.tour_contacts from anon;
grant select, insert, update, delete on public.tour_contacts to authenticated;

-- 댓글(견적)·반응에 'tour' 허용
alter table public.comments drop constraint if exists comments_target_type_check;
alter table public.comments add constraint comments_target_type_check check (target_type in ('article','post','event','tour'));
alter table public.reactions drop constraint if exists reactions_target_type_check;
alter table public.reactions add constraint reactions_target_type_check check (target_type in ('article','post','event','tour'));
