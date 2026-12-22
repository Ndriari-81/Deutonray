-- Deutonray Characters v0.1. Additive migration; no calendar tables changed.
create table public.universes (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (length(btrim(name)) > 0),
 unique(owner_id,name), unique(id,owner_id)
);
create table public.characters (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(),
 universe_id uuid not null,
 name text not null check (length(btrim(name)) > 0),
 importance text not null default 'secondary' check(importance in ('main','secondary','episodic')),
 status text not null default 'draft' check(status in ('canon','draft','question','idea','alternative','rejected')),
 species text not null default '',
 description text not null default '',
 notes text not null default '',
 tags text[] not null default '{}',
 created_at timestamptz not null default now(),
 foreign key(universe_id,owner_id) references public.universes(id,owner_id) on delete cascade,
 unique(id,owner_id,universe_id)
);
create table public.character_identities (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(), universe_id uuid not null, character_id uuid not null,
 name text not null check(length(btrim(name))>0),
 contexts text[] not null default '{}',
 start_date text, end_date text, official_birth_date text,
 status text not null default 'draft' check(status in ('canon','draft','question','idea','alternative','rejected')),
 notes text not null default '',
 foreign key(character_id,owner_id,universe_id) references public.characters(id,owner_id,universe_id) on delete cascade
);
create table public.character_incarnations (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(), universe_id uuid not null, character_id uuid not null,
 name text not null check(length(btrim(name))>0), species text not null default '',
 start_date text, end_date text,
 status text not null default 'draft' check(status in ('canon','draft','question','idea','alternative','rejected')),
 notes text not null default '',
 foreign key(character_id,owner_id,universe_id) references public.characters(id,owner_id,universe_id) on delete cascade,
 unique(id,character_id,owner_id,universe_id)
);
create table public.character_states (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(), universe_id uuid not null, character_id uuid not null,
 incarnation_id uuid,
 name text not null check(length(btrim(name))>0), state_date text,
 actual_age_days bigint check(actual_age_days >= 0),
 body_age_days bigint check(body_age_days >= 0),
 profile jsonb not null default '{}' check(jsonb_typeof(profile)='object'),
 status text not null default 'draft' check(status in ('canon','draft','question','idea','alternative','rejected')),
 notes text not null default '',
 foreign key(character_id,owner_id,universe_id) references public.characters(id,owner_id,universe_id) on delete cascade,
 foreign key(incarnation_id,character_id,owner_id,universe_id) references public.character_incarnations(id,character_id,owner_id,universe_id) on delete set null (incarnation_id)
);
create table public.character_events (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid(), universe_id uuid not null,
 title text not null check(length(btrim(title))>0),
 kind text not null default 'event' check(kind in ('event','period','change','process')),
 start_date text, end_date text,
 relative_to uuid, offset_days integer,
 status text not null default 'draft' check(status in ('canon','draft','question','idea','alternative','rejected')),
 location text not null default '', description text not null default '',
 foreign key(universe_id,owner_id) references public.universes(id,owner_id) on delete cascade,
 unique(id,owner_id,universe_id),
 foreign key(relative_to,owner_id,universe_id) references public.character_events(id,owner_id,universe_id) on delete restrict,
 check(relative_to is null or relative_to <> id),
 check((relative_to is null and offset_days is null) or (relative_to is not null and offset_days is not null and start_date is null))
);
create table public.event_participants (
 event_id uuid not null, character_id uuid not null, owner_id uuid not null default auth.uid(), universe_id uuid not null,
 role text not null default '', consequences text not null default '',
 personal_order numeric, narrative_order numeric, lived_days bigint check(lived_days is null or lived_days>=0),
 primary key(event_id,character_id),
 foreign key(event_id,owner_id,universe_id) references public.character_events(id,owner_id,universe_id) on delete cascade,
 foreign key(character_id,owner_id,universe_id) references public.characters(id,owner_id,universe_id) on delete cascade
);
create index characters_universe_idx on public.characters(universe_id,owner_id);
create index identities_character_idx on public.character_identities(character_id,owner_id,universe_id);
create index incarnations_character_idx on public.character_incarnations(character_id,owner_id,universe_id);
create index states_character_idx on public.character_states(character_id,owner_id,universe_id);
create index states_incarnation_idx on public.character_states(incarnation_id,character_id,owner_id,universe_id);
create index events_universe_idx on public.character_events(universe_id,owner_id);
create index events_relative_idx on public.character_events(relative_to,owner_id,universe_id);
create index participants_character_idx on public.event_participants(character_id,owner_id,universe_id);
create index participants_event_idx on public.event_participants(event_id,owner_id,universe_id);
do $$
declare t text;
begin
 for t in select unnest(array['universes','characters','character_identities','character_incarnations','character_states','character_events','event_participants']) loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy owner_only on public.%I for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id)',t);
 end loop;
end$$;
-- One transaction for a shared event and all its participants.
create function public.save_character_event(p_event jsonb, p_participants jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare eid uuid := coalesce(nullif(p_event->>'id','')::uuid,gen_random_uuid());
 uid uuid := auth.uid();
 univ uuid := (p_event->>'universe_id')::uuid;
 anchor uuid := nullif(p_event->>'relative_to','')::uuid;
 has_cycle boolean;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants)=0 then raise exception 'At least one participant required'; end if;
 if anchor is not null then
  with recursive chain(id,relative_to) as (
   select e.id,e.relative_to from public.character_events e where e.id=anchor
   union
   select e.id,e.relative_to from public.character_events e join chain c on e.id=c.relative_to
  ) select exists(select 1 from chain where id=eid) into has_cycle;
  if has_cycle then raise exception 'Circular relative date'; end if;
 end if;
 insert into public.character_events(id,owner_id,universe_id,title,kind,start_date,end_date,relative_to,offset_days,status,location,description)
 values(eid,uid,univ,p_event->>'title',p_event->>'kind',nullif(p_event->>'start_date',''),nullif(p_event->>'end_date',''),anchor,
 nullif(p_event->>'offset_days','')::integer,p_event->>'status',coalesce(p_event->>'location',''),coalesce(p_event->>'description',''))
 on conflict(id) do update set title=excluded.title,kind=excluded.kind,start_date=excluded.start_date,end_date=excluded.end_date,
 relative_to=excluded.relative_to,offset_days=excluded.offset_days,status=excluded.status,location=excluded.location,description=excluded.description;
 if not exists(select 1 from public.character_events where id=eid and owner_id=uid and universe_id=univ) then raise exception 'Event universe mismatch'; end if;
 delete from public.event_participants where event_id=eid and owner_id=uid;
 insert into public.event_participants(event_id,character_id,owner_id,universe_id,role,consequences,personal_order,narrative_order,lived_days)
 select eid,(p->>'character_id')::uuid,uid,univ,coalesce(p->>'role',''),coalesce(p->>'consequences',''),
 nullif(p->>'personal_order','')::numeric,nullif(p->>'narrative_order','')::numeric,nullif(p->>'lived_days','')::bigint
 from jsonb_array_elements(p_participants) p;
 return eid;
end$$;
revoke all on function public.save_character_event(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.save_character_event(jsonb,jsonb) to authenticated;
