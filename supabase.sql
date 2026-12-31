create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null default 'Operator',
 level integer not null default 1,
 total_xp bigint not null default 0,
 best_wpm integer not null default 0,
 best_combo integer not null default 0,
 stars integer not null default 0,
 weekly_xp integer not null default 0,
 characters bigint not null default 0,
 updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "Profiles readable" on public.profiles for select using (true);
create policy "Own profile insert" on public.profiles for insert with check (auth.uid()=id);
create policy "Own profile update" on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id);

create table if not exists public.saves (
 id uuid primary key references auth.users(id) on delete cascade,
 progress jsonb not null,
 updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
create policy "Own save read" on public.saves for select using (auth.uid()=id);
create policy "Own save insert" on public.saves for insert with check (auth.uid()=id);
create policy "Own save update" on public.saves for update using (auth.uid()=id) with check (auth.uid()=id);
