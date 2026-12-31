create table public.campaigns (
    id uuid primary key default gen_random_uuid(),

    setting_id uuid
        references public.settings(id)
        on delete set null,

    name text not null,
    description text,

    created_by uuid
        references public.profiles(id)
        on delete set null,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_campaigns_setting_id
on public.campaigns(setting_id);

create index idx_campaigns_created_by
on public.campaigns(created_by);

create trigger set_campaigns_updated_at
before update on public.campaigns
for each row
execute function public.set_updated_at();

alter table public.campaigns enable row level security;

revoke all on public.campaigns from anon, authenticated;

grant select, insert, update, delete
on public.campaigns
to authenticated;