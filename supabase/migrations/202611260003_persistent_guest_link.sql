alter table public.love_spaces
  add column if not exists guest_user_id uuid not null default gen_random_uuid(),
  add column if not exists guest_access_token_hash text;

create unique index if not exists love_spaces_guest_user_id_key
  on public.love_spaces (guest_user_id);

create unique index if not exists love_spaces_guest_access_token_hash_key
  on public.love_spaces (guest_access_token_hash)
  where guest_access_token_hash is not null;
