-- Таблица лидеров «Инженер-конструктор 3000». Выполнить один раз: Supabase → SQL Editor → New query → Run.
create table if not exists public.scores (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (char_length(nick) between 1 and 20),
  done boolean not null default false,
  t integer not null default 0 check (t >= 0),
  total double precision not null default 0 check (total >= 0 and total < 1e18),
  day integer not null default 1 check (day >= 1),
  sets bigint not null default 0 check (sets >= 0),
  updated_at timestamptz not null default now()
);
-- «делегировать себя» быстрее 3 минут невозможно — такие записи не принимаются
alter table public.scores drop constraint if exists scores_done_time;
alter table public.scores add constraint scores_done_time check (not done or t >= 180);

alter table public.scores enable row level security;
drop policy if exists "все читают" on public.scores;
drop policy if exists "каждый пишет свою строку" on public.scores;
drop policy if exists "каждый обновляет свою строку" on public.scores;
create policy "все читают" on public.scores for select using (true);
create policy "каждый пишет свою строку" on public.scores for insert with check (auth.uid() = id);
create policy "каждый обновляет свою строку" on public.scores for update using (auth.uid() = id) with check (auth.uid() = id);

-- права ролям (в новых проектах Supabase их не выдаёт сам); анонимные игроки — роль authenticated
grant usage on schema public to anon, authenticated;
grant select on public.scores to anon, authenticated;
grant insert, update on public.scores to authenticated;

-- ===== Мини-игры «Корпоративный досуг»: лучший результат игрока в каждой игре =====
create table if not exists public.mini_scores (
  id uuid not null references auth.users on delete cascade,
  game text not null check (game in ('fly','match','run','tower','catch')),
  nick text not null check (char_length(nick) between 1 and 20),
  score integer not null check (score >= 0),
  updated_at timestamptz not null default now(),
  primary key (id, game)
);
-- потолки, выше которых честно не набрать
alter table public.mini_scores drop constraint if exists mini_scores_cap;
alter table public.mini_scores add constraint mini_scores_cap check (score <= case game
  when 'fly' then 3000 when 'match' then 60000 when 'run' then 200000 when 'tower' then 3000 when 'catch' then 5000 end);
create index if not exists mini_scores_top on public.mini_scores (game, score desc);

alter table public.mini_scores enable row level security;
drop policy if exists "все читают" on public.mini_scores;
drop policy if exists "каждый пишет свою строку" on public.mini_scores;
drop policy if exists "каждый обновляет свою строку" on public.mini_scores;
create policy "все читают" on public.mini_scores for select using (true);
create policy "каждый пишет свою строку" on public.mini_scores for insert with check (auth.uid() = id);
create policy "каждый обновляет свою строку" on public.mini_scores for update using (auth.uid() = id) with check (auth.uid() = id);
grant select on public.mini_scores to anon, authenticated;
grant insert, update on public.mini_scores to authenticated;
