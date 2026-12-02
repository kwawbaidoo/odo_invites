-- Odo Invites — database setup
-- Supabase → your project → SQL Editor → New query → paste all of this → Run.
-- Safe to run again after updates: it replaces the functions and security rules.

-- 1. Invitations: anyone with the link can open one (through get_invite below); only its host
--    can list, change or delete them. The table itself is never readable by anonymous visitors,
--    so the public anon key cannot be used to download every invitation.
create table if not exists public.invites (
  id          text primary key,
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.invites enable row level security;
drop policy if exists "Anyone can open an invitation" on public.invites;
drop policy if exists "Hosts read their invitations" on public.invites;
drop policy if exists "Hosts create invitations" on public.invites;
drop policy if exists "Hosts edit invitations" on public.invites;
drop policy if exists "Hosts delete invitations" on public.invites;
create policy "Hosts read their invitations" on public.invites for select to authenticated using (owner = auth.uid());
create policy "Hosts create invitations" on public.invites for insert to authenticated with check (owner = auth.uid());
create policy "Hosts edit invitations"   on public.invites for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "Hosts delete invitations" on public.invites for delete to authenticated using (owner = auth.uid());

-- Guests open one invitation by its exact id; there is no way to list them.
create or replace function public.get_invite(p_id text)
returns table (id text, data jsonb, owner uuid)
language sql stable security definer set search_path = public as $$
  select i.id, i.data, i.owner from public.invites i where i.id = p_id;
$$;
revoke all on function public.get_invite(text) from public;
grant execute on function public.get_invite(text) to anon, authenticated;

-- 2. RSVPs: guests (no account) reply through upsert_rsvp(); only the host reads them.
create table if not exists public.rsvps (
  id          text primary key,
  invite_id   text not null references public.invites(id) on delete cascade,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.rsvps enable row level security;
create index if not exists rsvps_invite_created on public.rsvps (invite_id, created_at);
drop policy if exists "Hosts read replies" on public.rsvps;
drop policy if exists "Hosts remove replies" on public.rsvps;
create policy "Hosts read replies" on public.rsvps for select to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = auth.uid()));
create policy "Hosts remove replies" on public.rsvps for delete to authenticated
  using (exists (select 1 from public.invites i where i.id = invite_id and i.owner = auth.uid()));

create or replace function public.upsert_rsvp(p_id text, p_invite text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_id is null or p_id !~ '^[a-z0-9]{8,40}$' then raise exception 'invalid reply id'; end if;
  if not exists (select 1 from public.invites where id = p_invite) then raise exception 'invitation not found'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 4000 then raise exception 'invalid reply'; end if;
  -- Spam limits for new replies (changing an existing reply is not limited):
  -- at most 30 new replies per invitation per minute, and 2,000 in total.
  if not exists (select 1 from public.rsvps where id = p_id) then
    if (select count(*) from public.rsvps where invite_id = p_invite and created_at > now() - interval '1 minute') >= 30 then
      raise exception 'too many replies, please try again in a minute';
    end if;
    if (select count(*) from public.rsvps where invite_id = p_invite) >= 2000 then
      raise exception 'this invitation has reached its reply limit';
    end if;
  end if;
  insert into public.rsvps (id, invite_id, data) values (p_id, p_invite, p_data)
  on conflict (id) do update set data = excluded.data, updated_at = now()
  where public.rsvps.invite_id = excluded.invite_id;
end $$;
revoke all on function public.upsert_rsvp(text, text, jsonb) from public;
grant execute on function public.upsert_rsvp(text, text, jsonb) to anon, authenticated;

-- 3. The host's send list (who you sent the invitation to).
create table if not exists public.sends (
  id          text primary key,
  invite_id   text not null references public.invites(id) on delete cascade,
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null,
  created_at  timestamptz not null default now()
);
alter table public.sends enable row level security;
drop policy if exists "Hosts manage their send list" on public.sends;
create policy "Hosts manage their send list" on public.sends for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- 4. Photos, videos and songs (public bucket, 50 MB per file; hosts upload into their own folder).
--    Files are served by their public URL, which needs no read policy. The read policy below only
--    lets hosts list their own folder, so nobody can list every uploaded file.
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;
drop policy if exists "Anyone can view media" on storage.objects;
drop policy if exists "Hosts list their media" on storage.objects;
drop policy if exists "Hosts upload media" on storage.objects;
drop policy if exists "Hosts delete their media" on storage.objects;
create policy "Hosts list their media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Hosts upload media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Hosts delete their media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
