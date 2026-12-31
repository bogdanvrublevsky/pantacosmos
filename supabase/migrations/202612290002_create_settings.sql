create table public.settings (
    id uuid primary key default gen_random_uuid(),

    name text not null,
    description_url text,

    created_at timestamptz not null default now()
);

alter table public.settings enable row level security;

create index idx_settings_name
on public.settings(name);

revoke all on public.settings from anon, authenticated;

grant select, insert, update, delete
on public.settings
to authenticated;
