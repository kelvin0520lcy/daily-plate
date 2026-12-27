-- Only one opaque current value per verified owner. The deletion fence persists.
create table plate_private.diary_sync(
 owner uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0,
 epoch bigint not null default 0,
 payload text check (octet_length(payload) between 72 and 21333404)
);
alter table plate_private.diary_sync enable row level security;
revoke all on plate_private.diary_sync from public,anon,authenticated,service_role;

create function plate_private.exchange(action text, expected bigint, body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := plate_private.live_identity();
 item plate_private.diary_sync%rowtype;
begin
 if actor is null then raise insufficient_privilege; end if;
 if action='read' then
   select revision,epoch,case when revision is distinct from expected then payload end
    into item.revision,item.epoch,item.payload from plate_private.diary_sync where owner=actor;
   return jsonb_build_object('status','ok','revision',coalesce(item.revision,0),
     'epoch',coalesce(item.epoch,0),'payload',item.payload);
 end if;
 if expected is null or expected<0 or action is null or action not in ('erase','write')
    or (action='write' and (body is null or octet_length(body) not between 72 and 21333404
        or left(body,10)<>'RFBMQVRFMD' or body ~ '[^A-Za-z0-9+/=]'))
    or (action='erase' and body is not null) then raise invalid_parameter_value; end if;
 insert into plate_private.diary_sync(owner) values(actor) on conflict do nothing;
 update plate_private.diary_sync set revision=revision+1,
    epoch=epoch+case when action='erase' then 1 else 0 end,payload=body
    where owner=actor and revision=expected returning revision,epoch into item.revision,item.epoch;
 if not found then return jsonb_build_object('status','stale'); end if;
 return jsonb_build_object('status','ok','revision',item.revision,'epoch',item.epoch,'payload',null);
end;
$$;
revoke all on function plate_private.exchange(text,bigint,text) from public,anon,authenticated,service_role;
grant execute on function plate_private.exchange(text,bigint,text) to authenticated;
create function public.plate_sync(action text, expected bigint, body text)
returns jsonb language sql security invoker set search_path = ''
begin atomic
 select plate_private.exchange(action,expected,body);
end;
revoke all on function public.plate_sync(text,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.plate_sync(text,bigint,text) to authenticated;
