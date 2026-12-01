-- FF14 Raid Board: Supabase Realtime 共同編集用テーブル定義
-- Supabase ダッシュボードの SQL Editor に貼り付けて実行してください。

create table if not exists public.raid_rooms (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.raid_rooms enable row level security;

drop policy if exists "Public read/write raid_rooms" on public.raid_rooms;
create policy "Public read/write raid_rooms"
  on public.raid_rooms
  for all
  using (true)
  with check (true);
