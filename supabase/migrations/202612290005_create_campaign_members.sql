create table public.campaign_members (
    id uuid primary key default gen_random_uuid(),

    campaign_id uuid not null
        references public.campaigns(id)
        on delete cascade,

    user_id uuid not null
        references public.profiles(id)
        on delete cascade,

    character_id uuid
        references public.characters(id)
        on delete set null,

    role text not null default 'player'
        check (role in ('owner', 'dm', 'player')),

    joined_at timestamptz not null default now(),

    unique (campaign_id, user_id)
);

create index idx_campaign_members_user_id
on public.campaign_members(user_id);

create index idx_campaign_members_character_id
on public.campaign_members(character_id);


-- Автоматическое добавление создателя кампании
-- в качестве владельца
create or replace function public.add_campaign_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.created_by is not null then
        insert into public.campaign_members (
            campaign_id,
            user_id,
            role
        )
        values (
            new.id,
            new.created_by,
            'owner'
        );
    end if;

    return new;
end;
$$;

create trigger on_campaign_created
after insert on public.campaigns
for each row
execute function public.add_campaign_owner();


-- Проверка принадлежности персонажа участнику кампании
create or replace function public.validate_campaign_character()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    character_owner uuid;
begin
    if new.character_id is not null then
        select owner_id
        into character_owner
        from public.characters
        where id = new.character_id;

        if not found then
            raise exception 'Character does not exist';
        end if;

        if character_owner is distinct from new.user_id then
            raise exception 'Character does not belong to this user';
        end if;
    end if;

    return new;
end;
$$;

create trigger validate_campaign_member_character
before insert or update of character_id, user_id
on public.campaign_members
for each row
execute function public.validate_campaign_character();


alter table public.campaign_members enable row level security;

revoke all on public.campaign_members from anon, authenticated;

grant select, insert, update, delete
on public.campaign_members
to authenticated;