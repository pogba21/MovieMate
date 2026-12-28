-- MovieMate user data schema.
-- Run this script in Supabase SQL Editor after the project is created.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.watchlist_movies (
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id bigint not null check (movie_id > 0),
  title text not null,
  poster_path text,
  release_date text,
  tmdb_rating numeric(4,2) not null default 0 check (tmdb_rating between 0 and 10),
  created_at timestamptz not null default now(),
  primary key (user_id, movie_id)
);

create table if not exists public.watched_movies (
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id bigint not null check (movie_id > 0),
  title text not null,
  poster_path text,
  release_year integer,
  tmdb_rating numeric(4,2) not null default 0 check (tmdb_rating between 0 and 10),
  created_at timestamptz not null default now(),
  primary key (user_id, movie_id)
);

create table if not exists public.movie_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id bigint not null check (movie_id > 0),
  title text not null,
  rating integer not null check (rating between 1 and 10),
  genres jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  directors jsonb not null default '[]'::jsonb,
  actors jsonb not null default '[]'::jsonb,
  release_year integer,
  tmdb_average numeric(4,2) not null default 0 check (tmdb_average between 0 and 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, movie_id)
);

alter table public.profiles enable row level security;
alter table public.watchlist_movies enable row level security;
alter table public.watched_movies enable row level security;
alter table public.movie_ratings enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Users manage their own watchlist" on public.watchlist_movies;
drop policy if exists "Users manage their own watched history" on public.watched_movies;
drop policy if exists "Users manage their own ratings" on public.movie_ratings;

create policy "Users can read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Users manage their own watchlist" on public.watchlist_movies;
create policy "Users manage their own watchlist" on public.watchlist_movies
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own watched history" on public.watched_movies;
create policy "Users manage their own watched history" on public.watched_movies
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own ratings" on public.movie_ratings;
create policy "Users manage their own ratings" on public.movie_ratings
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.watchlist_movies to authenticated;
grant select, insert, update, delete on public.watched_movies to authenticated;
grant select, insert, update, delete on public.movie_ratings to authenticated;


-- Create a profile automatically when a new auth user registers.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
