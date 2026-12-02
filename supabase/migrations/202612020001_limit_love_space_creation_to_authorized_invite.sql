revoke all on function public.create_love_space(text, text) from public, anon, authenticated;
revoke all on function public.join_love_space(text) from public, anon;
grant execute on function public.join_love_space(text) to authenticated;
