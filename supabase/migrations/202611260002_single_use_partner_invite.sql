alter table public.love_spaces
  add column if not exists invite_expires_at timestamptz not null default (now() + interval '7 days');

create or replace function public.create_love_space(p_name text, p_invite_code text)
returns table(space_id uuid, space_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare new_space_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if char_length(trim(p_name)) not between 1 and 60 or char_length(p_invite_code) < 32 then raise exception 'invalid space details'; end if;
  insert into public.love_spaces(name, invite_code, invite_expires_at, created_by)
  values (trim(p_name), p_invite_code, now() + interval '7 days', auth.uid())
  returning id into new_space_id;
  insert into public.love_space_members(space_id, user_id, role)
  values (new_space_id, auth.uid(), 'owner');
  return query select new_space_id, trim(p_name);
end;
$$;

create or replace function public.create_love_invite(p_space_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_code text;
  member_count integer;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if not exists (
    select 1 from public.love_spaces s
    where s.id = p_space_id and s.created_by = auth.uid()
  ) then
    raise exception 'not authorized';
  end if;

  select count(*)::integer into member_count
  from public.love_space_members m
  where m.space_id = p_space_id;
  if member_count >= 2 then raise exception 'space is full'; end if;

  new_code := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  update public.love_spaces
  set invite_code = new_code,
      invite_expires_at = now() + interval '7 days'
  where id = p_space_id;
  return new_code;
end;
$$;

create or replace function public.join_love_space(p_invite_code text)
returns table(space_id uuid, space_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_space_id uuid;
  target_space_name text;
  current_member_count integer;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  select s.id, s.name
  into target_space_id, target_space_name
  from public.love_spaces s
  where s.invite_code = p_invite_code
    and s.invite_expires_at > now()
  for update;
  if target_space_id is null then raise exception 'invalid invitation'; end if;

  if exists (
    select 1 from public.love_space_members m
    where m.space_id = target_space_id and m.user_id = auth.uid()
  ) then
    return query select target_space_id, target_space_name;
    return;
  end if;

  select count(*)::integer into current_member_count
  from public.love_space_members m
  where m.space_id = target_space_id;
  if current_member_count >= 2 then raise exception 'space is full'; end if;

  insert into public.love_space_members(space_id, user_id, role)
  values (target_space_id, auth.uid(), 'member');
  update public.love_spaces
  set invite_expires_at = now()
  where id = target_space_id;
  return query select target_space_id, target_space_name;
end;
$$;

revoke all on function public.create_love_invite(uuid) from public, anon;
grant execute on function public.create_love_invite(uuid) to authenticated;
