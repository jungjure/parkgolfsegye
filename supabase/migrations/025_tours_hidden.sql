-- 025 해외투어 비공개 (2026-12-02 사용자 "해외투어는 사용자들에게 안보이게 해줘. 법적검토 더하고 게시할거야")
-- 공개 전까지 여행 요청·여행사 등록은 관리자만 읽고 쓸 수 있게 막아 둔다. 공개할 때 026에서 023·024의 정책으로 되돌린다.
drop policy if exists "tours_read" on public.tours;
create policy "tours_read" on public.tours for select using (public.is_admin());
drop policy if exists "tours_insert" on public.tours;
create policy "tours_insert" on public.tours for insert to authenticated with check (author_id = auth.uid() and public.is_admin());
drop policy if exists "ta_insert" on public.travel_agencies;
create policy "ta_insert" on public.travel_agencies for insert to authenticated with check (user_id = auth.uid() and public.is_admin());
