-- No caller-supplied actor. Only expose the current principal to the API.
create function plate_private.live_identity() returns uuid
language sql stable security definer set search_path = ''
as $$
  select u.id
  from auth.sessions s join auth.users u on u.id = s.user_id
  where s.id = (auth.jwt()->>'session_id')::uuid
    and u.id = auth.uid()
    and u.is_anonymous is false
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
    and (s.not_after is null or s.not_after > now())
$$;
revoke all on function plate_private.live_identity() from public, anon, authenticated, service_role;
grant execute on function plate_private.live_identity() to authenticated;

-- Bind the helper at definition time without granting private schema usage.
create function public.plate_identity() returns uuid
language sql stable security invoker set search_path = ''
begin atomic
  select plate_private.live_identity();
end;
revoke all on function public.plate_identity() from public, anon, authenticated, service_role;
grant execute on function public.plate_identity() to authenticated;
