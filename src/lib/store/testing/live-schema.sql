-- Test fixture: the live tables as they were on 2026-12-25, before hardening,
-- read from the live catalog: same constraints, indexes, policies and sign-up
-- trigger. Roles, auth and storage are stand-ins.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema storage;
create table storage.objects (id serial primary key, bucket_id text, name text);
alter table storage.objects enable row level security;
create policy "project_images_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'project-images');
create policy "project_images_insert" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'project-images');
create policy "project_images_update" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'project-images') with check (bucket_id = 'project-images');
create policy "project_images_delete" on storage.objects
  for delete to anon, authenticated using (bucket_id = 'project-images');
create policy "somebody else's bucket" on storage.objects
  for insert with check (bucket_id = 'other');

create schema auth;
create table auth.users (
  id uuid primary key,
  email text unique,
  raw_user_meta_data jsonb not null default '{}'
);

create type public.user_role as enum
  ('unassigned', 'participant', 'voter', 'judge', 'admin');
create type public.event_phase as enum
  ('draft', 'submission', 'voting', 'judging', 'closed');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  role public.user_role not null default 'unassigned',
  event_id text,
  project_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.events (
  id text primary key,
  name text not null,
  slug text not null unique,
  description text not null default '',
  phase public.event_phase not null default 'draft',
  participant_join_code text not null,
  voter_join_code text not null,
  judge_invite_code text not null,
  organizer_join_code text,
  peer_vote_limit int not null default 3,
  peer_vote_points int not null default 1,
  rubric jsonb not null default '[]',
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.projects (
  id text primary key,
  event_id text not null references public.events (id) on delete cascade,
  name text not null,
  tagline text not null default '',
  description text not null default '',
  inspiration text not null default '',
  how_we_built text not null default '',
  challenges text not null default '',
  accomplishments text not null default '',
  whats_next text not null default '',
  tags text[] not null default '{}',
  built_with text[] not null default '{}',
  github_url text not null default '',
  website_url text,
  video_url text,
  image_url text,
  image_urls text[] not null default '{}',
  booth_number text,
  devpost_url text,
  member_names text[] not null default '{}',
  member_ids text[] not null default '{}',
  join_code text not null,
  checks jsonb not null default '{}',
  vetoed boolean not null default false,
  veto_reason text,
  ai_flagged boolean not null default false,
  ai_flag_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles add foreign key (event_id) references public.events (id) on delete set null;
alter table public.profiles add foreign key (project_id) references public.projects (id) on delete set null;
create table public.peer_ballots (
  voter_id uuid references public.profiles (id) on delete cascade,
  event_id text references public.events (id) on delete cascade,
  project_ids text[] not null default '{}',
  submitted_at timestamptz not null default now(),
  primary key (voter_id, event_id)
);
create table public.judge_assignments (
  judge_id uuid references public.profiles (id) on delete cascade,
  project_id text references public.projects (id) on delete cascade,
  primary key (judge_id, project_id)
);
create table public.judge_scores (
  judge_id uuid references public.profiles (id) on delete cascade,
  project_id text references public.projects (id) on delete cascade,
  scores jsonb not null default '{}',
  notes text,
  submitted_at timestamptz not null default now(),
  primary key (judge_id, project_id)
);
create unique index projects_event_join_code_idx on public.projects (event_id, join_code);
create unique index projects_event_booth_idx on public.projects (event_id, booth_number)
  where booth_number is not null;

-- Every new login gets a profile, before the app has a say.
create function public.handle_new_user() returns trigger
language plpgsql security definer as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    'unassigned'
  )
  on conflict (id) do update
    set email = excluded.email,
        name = coalesce(excluded.name, profiles.name),
        updated_at = now();
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
do $$
declare
  this_table text;
begin
  foreach this_table in array array[
    'events', 'profiles', 'projects',
    'peer_ballots', 'judge_assignments', 'judge_scores'
  ] loop
    execute format('alter table public.%I enable row level security', this_table);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', this_table || '_select', this_table);
    execute format('create policy %I on public.%I for all to anon, authenticated using (true) with check (true)', this_table || '_write', this_table);
  end loop;
end $$;
