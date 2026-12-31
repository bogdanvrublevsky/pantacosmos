create table public.profiles (
    id uuid primary key
        references auth.users(id)
        on delete cascade,

    display_name text,
    avatar_url text,

    role text not null default 'user'
        check (role in ('user', 'admin')),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Обновление updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger set_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();


-- Создание профиля после регистрации
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (
        id,
        display_name,
        avatar_url
    )
    values (
        new.id,
        coalesce(
            new.raw_user_meta_data ->> 'full_name',
            new.raw_user_meta_data ->> 'name'
        ),
        new.raw_user_meta_data ->> 'avatar_url'
    );

    return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();


-- Права доступа
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;

grant select on public.profiles to authenticated;

-- Пользователь может изменять только имя и аватар
grant update (display_name, avatar_url)
on public.profiles
to authenticated;