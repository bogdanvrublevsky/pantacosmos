-- =========================================
-- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
-- =========================================

-- Проверка администратора сайта
create or replace function public.is_site_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
          and role = 'admin'
    );
$$;


-- Проверка участия пользователя в кампании
create or replace function public.is_campaign_member(
    target_campaign_id uuid
)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select exists (
        select 1
        from public.campaign_members
        where campaign_id = target_campaign_id
          and user_id = (select auth.uid())
    );
$$;


-- Проверка роли пользователя в кампании
create or replace function public.has_campaign_role(
    target_campaign_id uuid,
    allowed_roles text[]
)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
    select exists (
        select 1
        from public.campaign_members
        where campaign_id = target_campaign_id
          and user_id = (select auth.uid())
          and role = any(allowed_roles)
    );
$$;


-- =========================================
-- ДОСТУП К ПРОФИЛЯМ
-- =========================================

create policy "Authenticated users can view profiles"
on public.profiles
for select
to authenticated
using (true);

create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));


-- =========================================
-- ДОСТУП К СЕТТИНГАМ
-- =========================================

create policy "Authenticated users can view settings"
on public.settings
for select
to authenticated
using (true);

create policy "Admins can create settings"
on public.settings
for insert
to authenticated
with check (public.is_site_admin());

create policy "Admins can update settings"
on public.settings
for update
to authenticated
using (public.is_site_admin())
with check (public.is_site_admin());

create policy "Admins can delete settings"
on public.settings
for delete
to authenticated
using (public.is_site_admin());


-- =========================================
-- ДОСТУП К КАМПАНИЯМ
-- =========================================

create policy "Members can view campaigns"
on public.campaigns
for select
to authenticated
using (
    public.is_campaign_member(id)
);

create policy "Users can create campaigns"
on public.campaigns
for insert
to authenticated
with check (
    created_by = (select auth.uid())
);

create policy "Owners and DMs can update campaigns"
on public.campaigns
for update
to authenticated
using (
    public.has_campaign_role(id, array['owner', 'dm'])
)
with check (
    public.has_campaign_role(id, array['owner', 'dm'])
);

create policy "Owners can delete campaigns"
on public.campaigns
for delete
to authenticated
using (
    public.has_campaign_role(id, array['owner'])
);


-- =========================================
-- ДОСТУП К УЧАСТНИКАМ КАМПАНИЙ
-- =========================================

create policy "Members can view campaign members"
on public.campaign_members
for select
to authenticated
using (
    public.is_campaign_member(campaign_id)
);

-- Владелец может добавлять DM и игроков.
-- DM может добавлять только игроков.
create policy "Owners and DMs can add members"
on public.campaign_members
for insert
to authenticated
with check (
    (
        public.has_campaign_role(campaign_id, array['owner'])
        and role in ('dm', 'player')
    )
    or
    (
        public.has_campaign_role(campaign_id, array['dm'])
        and role = 'player'
    )
);

-- Изменять роли участников может только владелец.
-- Назначить другого владельца этой политикой нельзя.
create policy "Owners can update members"
on public.campaign_members
for update
to authenticated
using (
    public.has_campaign_role(campaign_id, array['owner'])
    and role <> 'owner'
)
with check (
    public.has_campaign_role(campaign_id, array['owner'])
    and role in ('dm', 'player')
);

-- Владелец может удалить DM и игроков.
-- DM может удалить только игрока.
create policy "Owners and DMs can remove members"
on public.campaign_members
for delete
to authenticated
using (
    (
        public.has_campaign_role(campaign_id, array['owner'])
        and role <> 'owner'
    )
    or
    (
        public.has_campaign_role(campaign_id, array['dm'])
        and role = 'player'
    )
);


-- =========================================
-- ДОСТУП К ПЕРСОНАЖАМ
-- =========================================

-- Владелец персонажа может видеть его всегда.
-- Остальные участники видят персонажа,
-- если он привязан к их кампании.
create policy "Users can view accessible characters"
on public.characters
for select
to authenticated
using (
    owner_id = (select auth.uid())
    or exists (
        select 1
        from public.campaign_members cm
        where cm.character_id = id
          and cm.user_id = (select auth.uid())
    )
    or exists (
        select 1
        from public.campaign_members cm
        where cm.character_id = id
          and public.has_campaign_role(
              cm.campaign_id,
              array['owner', 'dm']
          )
    )
);

create policy "Users can create own characters"
on public.characters
for insert
to authenticated
with check (
    owner_id = (select auth.uid())
);

-- Владелец может редактировать своего персонажа.
-- DM и владелец кампании могут редактировать
-- персонажей, привязанных к их кампании.
create policy "Owners and DMs can update characters"
on public.characters
for update
to authenticated
using (
    owner_id = (select auth.uid())
    or exists (
        select 1
        from public.campaign_members cm
        where cm.character_id = id
          and public.has_campaign_role(
              cm.campaign_id,
              array['owner', 'dm']
          )
    )
)
with check (
    owner_id = (select auth.uid())
);

create policy "Owners and DMs can delete characters"
on public.characters
for delete
to authenticated
using (
    owner_id = (select auth.uid())
    or exists (
        select 1
        from public.campaign_members cm
        where cm.character_id = id
          and public.has_campaign_role(
              cm.campaign_id,
              array['owner', 'dm']
          )
    )
);


-- =========================================
-- ПРАВА НА ВЫЗОВ ВСПОМОГАТЕЛЬНЫХ ФУНКЦИЙ
-- =========================================

revoke execute on function public.is_site_admin()
from public, anon;

revoke execute on function public.is_campaign_member(uuid)
from public, anon;

revoke execute on function public.has_campaign_role(uuid, text[])
from public, anon;

grant execute on function public.is_site_admin()
to authenticated;

grant execute on function public.is_campaign_member(uuid)
to authenticated;

grant execute on function public.has_campaign_role(uuid, text[])
to authenticated;