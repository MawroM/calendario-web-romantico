alter table public.love_day_progress
  add column if not exists owner_seen_at timestamptz;

alter table public.love_travel_postcards
  add column if not exists owner_seen_at timestamptz;

create or replace function public.mark_love_space_viewed(p_space_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
begin
  select s.created_by
  into owner_id
  from public.love_spaces s
  where s.id = p_space_id;

  if owner_id is null or owner_id <> auth.uid() then
    raise exception 'not authorized';
  end if;

  update public.love_day_progress
  set owner_seen_at = coalesce(owner_seen_at, now())
  where space_id = p_space_id
    and user_id <> owner_id
    and (answer is not null or photo_path is not null);

  update public.love_travel_postcards
  set owner_seen_at = coalesce(owner_seen_at, now())
  where space_id = p_space_id
    and user_id <> owner_id;
end;
$$;

revoke all on function public.mark_love_space_viewed(uuid) from public, anon;
grant execute on function public.mark_love_space_viewed(uuid) to authenticated;
