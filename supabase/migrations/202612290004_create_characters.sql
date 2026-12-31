create table public.characters (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid
        references public.profiles(id)
        on delete set null,

    name text not null,
    race text,
    character_class text,

    level integer not null default 1
        check (level between 1 and 20),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_characters_owner_id
on public.characters(owner_id);

create trigger set_characters_updated_at
before update on public.characters
for each row
execute function public.set_updated_at();

alter table public.characters enable row level security;

revoke all on public.characters from anon, authenticated;

grant select, insert, update, delete
on public.characters
to authenticated;