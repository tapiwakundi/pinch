-- =====================================================================
-- Pinch: a recipe box you fill by pasting a link
--
-- The website talks to this database straight from the browser, so the
-- rule "you only ever see and change your own recipes" is enforced here
-- with row-level security. It holds even if someone calls the API by hand.
-- =====================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table public.recipes (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title             text not null check (char_length(title) between 1 and 300),
  description       text,
  image_url         text,
  source_url        text,
  prep_time_minutes integer check (prep_time_minutes >= 0),
  cook_time_minutes integer check (cook_time_minutes >= 0),
  servings          integer not null default 4 check (servings > 0),
  rating            integer check (rating between 1 and 5),
  cooked            boolean not null default false,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index recipes_user_id_idx on public.recipes (user_id);

create table public.ingredients (
  id        uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  amount    double precision,
  unit      text,
  grams     double precision,
  name      text not null check (char_length(name) >= 1),
  note      text,
  section   text,
  position  integer not null
);
create index ingredients_recipe_id_idx on public.ingredients (recipe_id);

create table public.instructions (
  id        uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  step      integer not null,
  text      text not null check (char_length(text) >= 1),
  section   text
);
create index instructions_recipe_id_idx on public.instructions (recipe_id);

create table public.cookbooks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  color      text not null default '#7CB87C',
  created_at timestamptz not null default now()
);
create index cookbooks_user_id_idx on public.cookbooks (user_id);

create table public.recipe_cookbooks (
  recipe_id   uuid not null references public.recipes (id) on delete cascade,
  cookbook_id uuid not null references public.cookbooks (id) on delete cascade,
  primary key (recipe_id, cookbook_id)
);
create index recipe_cookbooks_cookbook_id_idx on public.recipe_cookbooks (cookbook_id);

create table public.grocery_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id  uuid references public.recipes (id) on delete set null,
  name       text not null check (char_length(name) >= 1),
  amount     text,
  checked    boolean not null default false,
  -- Counts up with every row, so the list keeps the order things were added in
  -- (rows added together share a created_at).
  position   bigint generated always as identity,
  created_at timestamptz not null default now()
);
create index grocery_items_user_id_idx on public.grocery_items (user_id);

create table public.meal_plan_items (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  date      date not null,
  meal      text not null default 'dinner'
);
create index meal_plan_items_user_id_idx on public.meal_plan_items (user_id);

-- ---------------------------------------------------------------------
-- Row-level security: everything belongs to exactly one person
-- ---------------------------------------------------------------------

alter table public.recipes          enable row level security;
alter table public.ingredients      enable row level security;
alter table public.instructions     enable row level security;
alter table public.cookbooks        enable row level security;
alter table public.recipe_cookbooks enable row level security;
alter table public.grocery_items    enable row level security;
alter table public.meal_plan_items  enable row level security;

create policy "own recipes" on public.recipes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Ingredients and steps follow the recipe they belong to.
create policy "own recipe's ingredients" on public.ingredients
  for all to authenticated
  using (exists (
    select 1 from public.recipes r
    where r.id = recipe_id and r.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.recipes r
    where r.id = recipe_id and r.user_id = (select auth.uid())
  ));

create policy "own recipe's instructions" on public.instructions
  for all to authenticated
  using (exists (
    select 1 from public.recipes r
    where r.id = recipe_id and r.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.recipes r
    where r.id = recipe_id and r.user_id = (select auth.uid())
  ));

create policy "own cookbooks" on public.cookbooks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- A link needs both ends to be yours.
create policy "own recipe in own cookbook" on public.recipe_cookbooks
  for all to authenticated
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_id and r.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.cookbooks c
      where c.id = cookbook_id and c.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_id and r.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.cookbooks c
      where c.id = cookbook_id and c.user_id = (select auth.uid())
    )
  );

create policy "own groceries" on public.grocery_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      recipe_id is null
      or exists (
        select 1 from public.recipes r
        where r.id = recipe_id and r.user_id = (select auth.uid())
      )
    )
  );

create policy "own meal plan" on public.meal_plan_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.recipes r
      where r.id = recipe_id and r.user_id = (select auth.uid())
    )
  );

-- Signed-out visitors get nothing; signed-in people get their own rows (above).
revoke all on public.recipes, public.ingredients, public.instructions, public.cookbooks,
              public.recipe_cookbooks, public.grocery_items, public.meal_plan_items
  from anon, authenticated;

grant select, insert, update, delete
  on public.recipes, public.ingredients, public.instructions, public.cookbooks,
     public.recipe_cookbooks, public.grocery_items, public.meal_plan_items
  to authenticated;

-- ---------------------------------------------------------------------
-- Functions
--
-- Saving a recipe touches several tables. Doing it in one function means
-- it either all lands or none of it does. These run as the person calling
-- them (security invoker), so the policies above still apply.
-- ---------------------------------------------------------------------

-- JSON arrays arrive as-is; anything else (missing, null) counts as empty.
create function private.json_array(value jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(value) = 'array' then value else '[]'::jsonb end;
$$;

-- Files a recipe under cookbooks by name, creating any that don't exist yet.
-- Names match case-insensitively ("dessert" reuses "Dessert").
create function private.assign_cookbooks(rid uuid, names text[])
returns void language plpgsql set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  colors constant text[] := array['#7CB87C', '#E8A87C', '#6BA3C7', '#C77B9B', '#C4A35A', '#8B7EC8'];
  raw_name text;
  clean text;
  cid uuid;
  n integer;
begin
  foreach raw_name in array coalesce(names, '{}'::text[]) loop
    clean := btrim(raw_name);
    continue when clean is null or clean = '';

    select c.id into cid
    from public.cookbooks c
    where c.user_id = uid and lower(c.name) = lower(clean)
    limit 1;

    if cid is null then
      select count(*) into n from public.cookbooks c where c.user_id = uid;
      insert into public.cookbooks (user_id, name, color)
      values (uid, clean, colors[(n % array_length(colors, 1)) + 1])
      returning id into cid;
    end if;

    insert into public.recipe_cookbooks (recipe_id, cookbook_id)
    values (rid, cid)
    on conflict do nothing;
  end loop;
end;
$$;

-- Saves a whole recipe: the recipe, its ingredients and steps (in the order
-- given), and its cookbooks. Returns the new recipe's id.
--
--   payload: { title, description, imageUrl, sourceUrl, prepTimeMinutes,
--              cookTimeMinutes, servings, cookbooks: [name],
--              ingredients: [{ amount, unit, grams, name, note, section }],
--              instructions: [{ text, section }] }
create function public.save_recipe(payload jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  rid uuid;
begin
  if uid is null then
    raise exception 'Sign in to continue' using errcode = '28000';
  end if;

  insert into public.recipes
    (user_id, title, description, image_url, source_url, prep_time_minutes, cook_time_minutes, servings)
  values (
    uid,
    payload ->> 'title',
    payload ->> 'description',
    payload ->> 'imageUrl',
    payload ->> 'sourceUrl',
    (payload ->> 'prepTimeMinutes')::integer,
    (payload ->> 'cookTimeMinutes')::integer,
    coalesce((payload ->> 'servings')::integer, 4)
  )
  returning id into rid;

  insert into public.ingredients (recipe_id, amount, unit, grams, name, note, section, position)
  select
    rid,
    (i.item ->> 'amount')::double precision,
    i.item ->> 'unit',
    (i.item ->> 'grams')::double precision,
    i.item ->> 'name',
    i.item ->> 'note',
    i.item ->> 'section',
    (i.ord - 1)::integer
  from jsonb_array_elements(private.json_array(payload -> 'ingredients')) with ordinality as i(item, ord);

  insert into public.instructions (recipe_id, step, text, section)
  select rid, s.ord::integer, s.item ->> 'text', s.item ->> 'section'
  from jsonb_array_elements(private.json_array(payload -> 'instructions')) with ordinality as s(item, ord);

  perform private.assign_cookbooks(
    rid,
    array(select jsonb_array_elements_text(private.json_array(payload -> 'cookbooks')))
  );

  return rid;
end;
$$;

-- Changes a recipe. Only the keys present in `patch` are touched, so
-- { "rating": null } clears the rating and {} changes nothing.
--
--   patch: { title, description, imageUrl, sourceUrl, prepTimeMinutes,
--            cookTimeMinutes, notes, rating, cooked, servings,
--            ingredients: [...]   replaces the whole list
--            instructions: [...]  replaces the whole list
--            cookbookNames: [...] replaces which cookbooks it is filed under }
create function public.update_recipe(rid uuid, patch jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  update public.recipes r set
    title             = case when patch ? 'title' then patch ->> 'title' else r.title end,
    description       = case when patch ? 'description' then patch ->> 'description' else r.description end,
    image_url         = case when patch ? 'imageUrl' then patch ->> 'imageUrl' else r.image_url end,
    source_url        = case when patch ? 'sourceUrl' then patch ->> 'sourceUrl' else r.source_url end,
    prep_time_minutes = case when patch ? 'prepTimeMinutes' then (patch ->> 'prepTimeMinutes')::integer else r.prep_time_minutes end,
    cook_time_minutes = case when patch ? 'cookTimeMinutes' then (patch ->> 'cookTimeMinutes')::integer else r.cook_time_minutes end,
    notes             = case when patch ? 'notes' then patch ->> 'notes' else r.notes end,
    rating            = case when patch ? 'rating' then (patch ->> 'rating')::integer else r.rating end,
    cooked            = case when patch ? 'cooked' then (patch ->> 'cooked')::boolean else r.cooked end,
    servings          = case when patch ? 'servings' then (patch ->> 'servings')::integer else r.servings end,
    updated_at        = now()
  where r.id = rid;

  -- Row-level security hides other people's recipes, so "not yours" looks the same as "not there".
  if not found then
    raise exception 'Recipe not found' using errcode = 'P0002';
  end if;

  if patch ? 'ingredients' then
    delete from public.ingredients i where i.recipe_id = rid;
    insert into public.ingredients (id, recipe_id, amount, unit, grams, name, note, section, position)
    select
      coalesce((i.item ->> 'id')::uuid, gen_random_uuid()),
      rid,
      (i.item ->> 'amount')::double precision,
      i.item ->> 'unit',
      (i.item ->> 'grams')::double precision,
      i.item ->> 'name',
      i.item ->> 'note',
      i.item ->> 'section',
      (i.ord - 1)::integer
    from jsonb_array_elements(private.json_array(patch -> 'ingredients')) with ordinality as i(item, ord);
  end if;

  if patch ? 'instructions' then
    delete from public.instructions s where s.recipe_id = rid;
    insert into public.instructions (id, recipe_id, step, text, section)
    select
      coalesce((s.item ->> 'id')::uuid, gen_random_uuid()),
      rid,
      s.ord::integer,
      s.item ->> 'text',
      s.item ->> 'section'
    from jsonb_array_elements(private.json_array(patch -> 'instructions')) with ordinality as s(item, ord);
  end if;

  if patch ? 'cookbookNames' then
    delete from public.recipe_cookbooks rc where rc.recipe_id = rid;
    perform private.assign_cookbooks(
      rid,
      array(select jsonb_array_elements_text(private.json_array(patch -> 'cookbookNames')))
    );
  end if;
end;
$$;

revoke all on all functions in schema private from public, anon;
grant execute on function private.json_array(jsonb),
                          private.assign_cookbooks(uuid, text[])
  to authenticated;

revoke all on function public.save_recipe(jsonb),
                       public.update_recipe(uuid, jsonb)
  from public, anon;
grant execute on function public.save_recipe(jsonb),
                          public.update_recipe(uuid, jsonb)
  to authenticated;
