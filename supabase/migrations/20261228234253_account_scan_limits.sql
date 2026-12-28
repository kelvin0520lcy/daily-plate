-- The operator controls the override. New and existing memberships start at 30.
alter table plate_private.scan_access
  add column daily_limit integer not null default 30 check (daily_limit between 1 and 60);

-- Derive the subject from a live session. Never expose another user's ledger
-- or make private tables accessible to the API roles.
create function plate_private.current_scan_quota() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('limit', a.daily_limit, 'used', (
    select count(*) from plate_private.scan_requests r
    where r.owner_id = a.user_id and not r.evaluation
      and r.local_day = (now() at time zone 'Asia/Singapore')::date
  ))
  from plate_private.scan_access a
  where a.user_id = (select plate_private.live_identity())
$$;
revoke all on function plate_private.current_scan_quota() from public, anon, authenticated, service_role;
grant execute on function plate_private.current_scan_quota() to authenticated;

create function public.plate_scan_quota() returns jsonb
language sql stable security invoker set search_path = ''
begin atomic
  select plate_private.current_scan_quota();
end;
revoke all on function public.plate_scan_quota() from public, anon, authenticated, service_role;
grant execute on function public.plate_scan_quota() to authenticated;

-- Retain the existing ACL, per-user lock discipline and shared monthly ceiling.
create or replace function public.reserve_scan(actor uuid, ticket uuid, snapshot text, ceiling integer, campaign uuid default null)
returns text language plpgsql security invoker set search_path='' as $$
declare
  policy plate_private.scan_policy;
  today date := (now() at time zone 'Asia/Singapore')::date;
  month_start date := date_trunc('month',today)::date;
  spent integer;
  allowance integer;
begin
  select * into strict policy from plate_private.scan_policy for update;
  if not policy.enabled or policy.bound is null or policy.model is null
     or snapshot is distinct from policy.model or ceiling is distinct from policy.bound then return 'disabled'; end if;
  select daily_limit into allowance from plate_private.scan_access where user_id=actor;
  if not found then return 'denied'; end if;
  if exists(select from plate_private.scan_requests where owner_id=actor and request_id=ticket) then return 'duplicate'; end if;
  if campaign is null and (select count(*) from plate_private.scan_requests
    where owner_id=actor and local_day=today and not evaluation)>=allowance then return 'daily'; end if;
  insert into plate_private.scan_months(period) values(month_start) on conflict do nothing;
  select committed into strict spent from plate_private.scan_months where period=month_start for update;
  if spent+ceiling>5000000 then return 'budget'; end if;
  if campaign is not null then
    update plate_private.campaigns set used=used+1 where id=campaign and used<200;
    if not found then return 'campaign'; end if;
  end if;
  insert into plate_private.scan_requests(owner_id,request_id,local_day,period,evaluation,model,reserved)
    values(actor,ticket,today,month_start,campaign is not null,snapshot,ceiling);
  update plate_private.scan_months set committed=committed+ceiling where period=month_start;
  if spent<4000000 and spent+ceiling>=4000000 then raise warning 'Scan budget at 80 percent'; end if;
  return 'reserved';
end $$;
