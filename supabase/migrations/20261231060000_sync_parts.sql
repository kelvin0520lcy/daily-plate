-- Photo bundles beside the encrypted records, so a diary can outgrow one message.
create table plate_private.diary_parts(
 owner uuid not null references auth.users(id) on delete cascade,
 id uuid not null,
 payload bytea not null check (octet_length(payload) between 53 and 3000000),
 primary key(owner,id)
);
-- Ciphertext doesn't compress.
alter table plate_private.diary_parts alter column payload set storage external;
alter table plate_private.diary_parts enable row level security;
revoke all on plate_private.diary_parts from public,anon,authenticated,service_role;

-- As before, and a whole-diary write or an erase also drops the bundles.
create or replace function plate_private.exchange(action text, expected bigint, body text)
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
 delete from plate_private.diary_parts where owner=actor;
 return jsonb_build_object('status','ok','revision',item.revision,'epoch',item.epoch,'payload',null);
end;
$$;

create function plate_private.part(action text, expected bigint, part uuid, body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := plate_private.live_identity();
 bytes bytea;
begin
 if actor is null then raise insufficient_privilege; end if;
 if action='list' then
   return jsonb_build_object('status','ok','parts',coalesce(
     (select jsonb_agg(p.id) from plate_private.diary_parts p where p.owner=actor),'[]'::jsonb));
 end if;
 if part is null then raise invalid_parameter_value; end if;
 if action='read' then
   select p.payload into bytes from plate_private.diary_parts p where p.owner=actor and p.id=part;
   if not found then return jsonb_build_object('status','stale'); end if;
   return jsonb_build_object('status','ok','payload',translate(encode(bytes,'base64'),E'\n',''));
 end if;
 if action is distinct from 'write' or expected is null or expected<0 or body is null
    or octet_length(body) not between 72 and 4000000 or left(body,10)<>'RFBMQVRFMD'
    or body ~ '[^A-Za-z0-9+/=]' then raise invalid_parameter_value; end if;
 insert into plate_private.diary_sync(owner) values(actor) on conflict do nothing;
 -- Holding the row keeps a bundle from landing after an erase or a newer version.
 perform 1 from plate_private.diary_sync s where s.owner=actor and s.revision=expected for update;
 if not found then return jsonb_build_object('status','stale'); end if;
 bytes := decode(body,'base64');
 if octet_length(bytes)+(select coalesce(sum(octet_length(p.payload)),0)
     from plate_private.diary_parts p where p.owner=actor) > 200000000 then
   return jsonb_build_object('status','full');
 end if;
 insert into plate_private.diary_parts(owner,id,payload) values(actor,part,bytes);
 return jsonb_build_object('status','ok');
end;
$$;

create function plate_private.commit_parts(expected bigint, body text, parts uuid[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := plate_private.live_identity();
 item plate_private.diary_sync%rowtype;
begin
 if actor is null then raise insufficient_privilege; end if;
 if expected is null or expected<0 or parts is null or body is null
    or octet_length(body) not between 72 and 21333404 or left(body,10)<>'RFBMQVRFMD'
    or body ~ '[^A-Za-z0-9+/=]' then raise invalid_parameter_value; end if;
 insert into plate_private.diary_sync(owner) values(actor) on conflict do nothing;
 perform 1 from plate_private.diary_sync s where s.owner=actor and s.revision=expected for update;
 -- Records must never name a bundle the server doesn't hold.
 if not found or exists(select 1 from unnest(parts) as wanted(id) where not exists(
     select 1 from plate_private.diary_parts p where p.owner=actor and p.id=wanted.id)) then
   return jsonb_build_object('status','stale');
 end if;
 update plate_private.diary_sync s set revision=s.revision+1,payload=body
    where s.owner=actor returning s.revision,s.epoch into item.revision,item.epoch;
 delete from plate_private.diary_parts p where p.owner=actor and not p.id=any(parts);
 return jsonb_build_object('status','ok','revision',item.revision,'epoch',item.epoch,'payload',null);
end;
$$;
revoke all on function plate_private.part(text,bigint,uuid,text) from public,anon,authenticated,service_role;
revoke all on function plate_private.commit_parts(bigint,text,uuid[]) from public,anon,authenticated,service_role;
grant execute on function plate_private.part(text,bigint,uuid,text) to authenticated;
grant execute on function plate_private.commit_parts(bigint,text,uuid[]) to authenticated;

create function public.plate_part(action text, expected bigint, part uuid, body text)
returns jsonb language sql security invoker set search_path = ''
begin atomic
 select plate_private.part(action,expected,part,body);
end;
create function public.plate_commit(expected bigint, body text, parts uuid[])
returns jsonb language sql security invoker set search_path = ''
begin atomic
 select plate_private.commit_parts(expected,body,parts);
end;
revoke all on function public.plate_part(text,bigint,uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.plate_commit(bigint,text,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.plate_part(text,bigint,uuid,text) to authenticated;
grant execute on function public.plate_commit(bigint,text,uuid[]) to authenticated;
