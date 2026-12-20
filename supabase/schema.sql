-- Chạy toàn bộ script này trong Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'teacher' check (role in ('teacher','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id),
  booking_date date not null,
  period smallint not null check (period between 1 and 5),
  lesson_title text not null check (char_length(trim(lesson_title)) between 1 and 250),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_weekday_check check (extract(isodow from booking_date) between 1 and 6),
  -- Ràng buộc ở CSDL: hai người không thể chiếm cùng một tiết, kể cả đăng ký đồng thời.
  constraint unique_room_slot unique (booking_date, period)
);

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "profiles visible to authenticated" on public.profiles;
create policy "profiles visible to authenticated" on public.profiles
for select to authenticated using (true);

drop policy if exists "bookings visible to authenticated" on public.bookings;
create policy "bookings visible to authenticated" on public.bookings
for select to authenticated using (true);

drop policy if exists "teacher creates own booking" on public.bookings;
create policy "teacher creates own booking" on public.bookings
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "owner or admin updates booking" on public.bookings;
create policy "owner or admin updates booking" on public.bookings
for update to authenticated
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "owner or admin deletes booking" on public.bookings;
create policy "owner or admin deletes booking" on public.bookings
for delete to authenticated
using (user_id = auth.uid() or public.is_admin());

-- Chỉ quản trị viên được tạo/sửa hồ sơ qua chính sách dưới đây.
drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles" on public.profiles
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Không cho giáo viên chuyển quyền sở hữu bản ghi khi cập nhật.
create or replace function public.guard_booking_owner()
returns trigger language plpgsql as $$
begin
  if not public.is_admin() and new.user_id <> old.user_id then
    raise exception 'Không được thay đổi chủ sở hữu lịch đăng ký';
  end if;
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists booking_owner_guard on public.bookings;
create trigger booking_owner_guard before update on public.bookings
for each row execute function public.guard_booking_owner();

-- Tạo hồ sơ quản trị đầu tiên:
-- 1) Tạo user trong Authentication > Users.
-- 2) Thay UUID và tên ở dưới bằng thông tin thực tế, rồi chạy:
-- insert into public.profiles(id, full_name, role)
-- values ('UUID-USER', 'Tổ trưởng chuyên môn', 'admin');
--
-- Tạo giáo viên: tạo Auth user trước, sau đó insert profile với role='teacher'.
