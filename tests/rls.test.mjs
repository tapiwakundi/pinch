// Runs supabase/migrations/*.sql against an in-process Postgres (PGlite)
// with a minimal stand-in for Supabase's `auth` schema, then checks that
// each person can only reach their own recipes.
//
//   pnpm test:db

import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const here = dirname(fileURLToPath(import.meta.url))
const migrationsDir = join(here, '..', 'supabase', 'migrations')

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated;
  -- mimic Supabase's permissive defaults, so the migration's revokes are tested
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;

  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (
    id uuid primary key,
    phone text
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
`

const U = {
  alice: '00000000-0000-0000-0000-00000000000a',
  bob: '00000000-0000-0000-0000-00000000000b',
  carol: '00000000-0000-0000-0000-00000000000c',
}

const CAKE = {
  title: 'Red Velvet Cake',
  description: 'A classic.',
  imageUrl: 'https://example.com/cake.jpg',
  sourceUrl: 'https://example.com/cake',
  prepTimeMinutes: 30,
  cookTimeMinutes: null,
  servings: 12,
  cookbooks: ['Dessert', ' Baking ', ''],
  ingredients: [
    { amount: 3, unit: 'cups', grams: 375, name: 'cake flour', note: 'sifted', section: null },
    { amount: 0.5, unit: 'tsp', name: 'salt', note: null, section: null },
    { amount: null, unit: null, name: 'cream cheese', note: null, section: 'Frosting' },
  ],
  instructions: [
    { text: 'Whisk the [[cake flour]] and [[salt]].', section: null },
    { text: 'Beat the [[cream cheese]].', section: 'Frosting' },
  ],
}

let db

/** Runs SQL the way the website does: as a signed-in person, or signed out (user = null). */
async function as(user, sql, params = []) {
  await db.exec('reset role')
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? ''])
  await db.exec(user ? 'set role authenticated' : 'set role anon')
  try {
    return (await db.query(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}

async function asSuper(sql, params = []) {
  await db.exec('reset role')
  return (await db.query(sql, params)).rows
}

const save = async (user, recipe) =>
  (await as(user, `select public.save_recipe($1::jsonb) as id`, [JSON.stringify(recipe)]))[0].id

const update = (user, id, patch) =>
  as(user, `select public.update_recipe($1::uuid, $2::jsonb)`, [id, JSON.stringify(patch)])

let cake

before(async () => {
  db = new PGlite()
  await db.exec(SUPABASE_STUB)
  for (const f of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(migrationsDir, f), 'utf8'))
  }
  for (const id of Object.values(U)) {
    await asSuper(`insert into auth.users (id) values ($1)`, [id])
  }
  cake = await save(U.alice, CAKE)
})

test('save_recipe stores the recipe, its parts in order, and its cookbooks', async () => {
  const [recipe] = await as(U.alice, `select * from recipes where id = $1`, [cake])
  assert.equal(recipe.title, 'Red Velvet Cake')
  assert.equal(recipe.user_id, U.alice)
  assert.equal(recipe.image_url, 'https://example.com/cake.jpg')
  assert.equal(recipe.prep_time_minutes, 30)
  assert.equal(recipe.cook_time_minutes, null)
  assert.equal(recipe.servings, 12)
  assert.equal(recipe.cooked, false)

  const ingredients = await as(U.alice, `select * from ingredients where recipe_id = $1 order by position`, [cake])
  assert.deepEqual(ingredients.map((i) => [i.position, i.name, i.amount, i.grams, i.section]), [
    [0, 'cake flour', 3, 375, null],
    [1, 'salt', 0.5, null, null],
    [2, 'cream cheese', null, null, 'Frosting'],
  ])

  const steps = await as(U.alice, `select * from instructions where recipe_id = $1 order by step`, [cake])
  assert.deepEqual(steps.map((s) => [s.step, s.section]), [[1, null], [2, 'Frosting']])

  // Blank names are skipped, the rest are trimmed and get different colours.
  const books = await as(U.alice, `select name, color from cookbooks order by created_at, name`)
  assert.deepEqual(books.map((b) => b.name).sort(), ['Baking', 'Dessert'])
  assert.equal(new Set(books.map((b) => b.color)).size, 2)
  assert.equal((await as(U.alice, `select * from recipe_cookbooks where recipe_id = $1`, [cake])).length, 2)
})

test('a second recipe reuses a cookbook whatever the capitals', async () => {
  const pie = await save(U.alice, { ...CAKE, title: 'Pie', cookbooks: ['dessert'] })
  assert.equal((await as(U.alice, `select * from cookbooks`)).length, 2)
  const links = await as(
    U.alice,
    `select c.name from recipe_cookbooks rc join cookbooks c on c.id = rc.cookbook_id where rc.recipe_id = $1`,
    [pie],
  )
  assert.deepEqual(links.map((l) => l.name), ['Dessert'])
  await as(U.alice, `delete from recipes where id = $1`, [pie])
})

test('nobody else can read any of it', async () => {
  for (const table of ['recipes', 'ingredients', 'instructions', 'cookbooks', 'recipe_cookbooks']) {
    assert.equal((await as(U.bob, `select * from ${table}`)).length, 0, table)
  }
})

test('signed-out visitors are refused outright', async () => {
  for (const table of ['recipes', 'ingredients', 'instructions', 'cookbooks', 'recipe_cookbooks', 'grocery_items', 'meal_plan_items']) {
    await assert.rejects(as(null, `select * from ${table}`), /permission denied/, table)
  }
  await assert.rejects(as(null, `select public.save_recipe($1::jsonb)`, [JSON.stringify(CAKE)]), /permission denied/)
  await assert.rejects(as(null, `select public.update_recipe($1::uuid, '{}'::jsonb)`, [cake]), /permission denied/)
})

test('nobody else can change or delete it', async () => {
  await as(U.bob, `update recipes set title = 'Hacked' where id = $1`, [cake])
  await as(U.bob, `delete from recipes where id = $1`, [cake])
  await as(U.bob, `delete from ingredients where recipe_id = $1`, [cake])
  const [recipe] = await asSuper(`select title from recipes where id = $1`, [cake])
  assert.equal(recipe.title, 'Red Velvet Cake')
  assert.equal((await asSuper(`select * from ingredients where recipe_id = $1`, [cake])).length, 3)

  await assert.rejects(update(U.bob, cake, { title: 'Hacked' }), /Recipe not found/)
})

test('nobody can attach rows to someone else’s recipe', async () => {
  await assert.rejects(
    as(U.bob, `insert into ingredients (recipe_id, name, position) values ($1, 'poison', 9)`, [cake]),
    /row-level security/,
  )
  await assert.rejects(
    as(U.bob, `insert into instructions (recipe_id, step, text) values ($1, 9, 'x')`, [cake]),
    /row-level security/,
  )
  await assert.rejects(
    as(U.bob, `insert into meal_plan_items (recipe_id, date) values ($1, '2026-12-25')`, [cake]),
    /row-level security/,
  )
  await assert.rejects(
    as(U.bob, `insert into grocery_items (recipe_id, name) values ($1, 'flour')`, [cake]),
    /row-level security/,
  )
  // Bob's own cookbook can't hold Alice's recipe either.
  const [{ id: bobsBook }] = await as(U.bob, `insert into cookbooks (name) values ('Bob') returning id`)
  await assert.rejects(
    as(U.bob, `insert into recipe_cookbooks (recipe_id, cookbook_id) values ($1, $2)`, [cake, bobsBook]),
    /row-level security/,
  )
})

test('rows can’t be created in someone else’s name', async () => {
  await assert.rejects(
    as(U.bob, `insert into recipes (user_id, title) values ($1, 'Planted')`, [U.alice]),
    /row-level security/,
  )
  await assert.rejects(
    as(U.bob, `insert into cookbooks (user_id, name) values ($1, 'Planted')`, [U.alice]),
    /row-level security/,
  )
  // Leaving user_id out fills in the caller.
  const [{ user_id }] = await as(U.bob, `insert into recipes (title) values ('Mine') returning user_id`)
  assert.equal(user_id, U.bob)
  // And a recipe can't be handed to someone else afterwards.
  await assert.rejects(
    as(U.bob, `update recipes set user_id = $1 where title = 'Mine'`, [U.alice]),
    /row-level security/,
  )
})

test('update_recipe only touches the keys it is given', async () => {
  await update(U.alice, cake, { rating: 4, cooked: true, notes: 'Lovely' })
  let [r] = await as(U.alice, `select * from recipes where id = $1`, [cake])
  assert.deepEqual([r.rating, r.cooked, r.notes, r.title, r.servings], [4, true, 'Lovely', 'Red Velvet Cake', 12])

  // null clears; everything not mentioned stays.
  await update(U.alice, cake, { rating: null, title: 'Velvet Cake' })
  ;[r] = await as(U.alice, `select * from recipes where id = $1`, [cake])
  assert.deepEqual([r.rating, r.cooked, r.notes, r.title], [null, true, 'Lovely', 'Velvet Cake'])
  assert.equal((await as(U.alice, `select * from ingredients where recipe_id = $1`, [cake])).length, 3)
  assert.equal((await as(U.alice, `select * from recipe_cookbooks where recipe_id = $1`, [cake])).length, 2)

  await assert.rejects(update(U.alice, cake, { rating: 9 }), /check constraint/)
  await assert.rejects(update(U.alice, cake, { servings: 0 }), /check constraint/)
})

test('update_recipe replaces ingredients, steps and cookbooks', async () => {
  const before = await as(U.alice, `select id, name from ingredients where recipe_id = $1 order by position`, [cake])
  const salt = before.find((i) => i.name === 'salt')

  await update(U.alice, cake, {
    ingredients: [
      { id: salt.id, amount: 1, unit: 'tsp', grams: null, name: 'sea salt', note: null, section: null },
      { amount: 2, unit: null, grams: null, name: 'eggs', note: null, section: null },
    ],
    instructions: [{ text: 'Mix.', section: null }],
    cookbookNames: ['Party'],
  })

  const after = await as(U.alice, `select id, name, position from ingredients where recipe_id = $1 order by position`, [cake])
  assert.deepEqual(after.map((i) => [i.position, i.name]), [[0, 'sea salt'], [1, 'eggs']])
  assert.equal(after[0].id, salt.id, 'an ingredient that was kept keeps its id')

  const steps = await as(U.alice, `select step, text from instructions where recipe_id = $1`, [cake])
  assert.deepEqual(steps, [{ step: 1, text: 'Mix.' }])

  const books = await as(
    U.alice,
    `select c.name from recipe_cookbooks rc join cookbooks c on c.id = rc.cookbook_id where rc.recipe_id = $1`,
    [cake],
  )
  assert.deepEqual(books.map((b) => b.name), ['Party'])
  // Cookbooks it was taken out of still exist.
  assert.equal((await as(U.alice, `select * from cookbooks`)).length, 3)

  // Empty lists clear.
  await update(U.alice, cake, { cookbookNames: [] })
  assert.equal((await as(U.alice, `select * from recipe_cookbooks where recipe_id = $1`, [cake])).length, 0)
})

test('groceries and meal plan are private and keep their order', async () => {
  await as(
    U.alice,
    `insert into grocery_items (recipe_id, name, amount) values ($1, 'flour', '3 cups'), ($1, 'eggs', '2'), ($1, 'salt', null)`,
    [cake],
  )
  await as(U.alice, `insert into grocery_items (name) values ('milk')`)
  const mine = await as(U.alice, `select name from grocery_items order by position`)
  assert.deepEqual(mine.map((g) => g.name), ['flour', 'eggs', 'salt', 'milk'])
  await assert.rejects(as(U.alice, `insert into grocery_items (name, position) values ('first!', 0)`), /position/)

  await as(U.alice, `insert into meal_plan_items (recipe_id, date) values ($1, '2026-12-25')`, [cake])
  const [plan] = await as(U.alice, `select date::text, meal from meal_plan_items`)
  assert.deepEqual(plan, { date: '2026-12-25', meal: 'dinner' })

  assert.equal((await as(U.bob, `select * from grocery_items`)).length, 0)
  assert.equal((await as(U.bob, `select * from meal_plan_items`)).length, 0)
  await as(U.bob, `update grocery_items set checked = true`)
  await as(U.bob, `delete from grocery_items`)
  await as(U.bob, `delete from meal_plan_items`)
  assert.equal((await asSuper(`select * from grocery_items where checked = false`)).length, 4)
  assert.equal((await asSuper(`select * from meal_plan_items`)).length, 1)
})

test('deleting a recipe keeps the grocery lines and drops the meal plan entry', async () => {
  const soup = await save(U.carol, { ...CAKE, title: 'Soup', cookbooks: [] })
  await as(U.carol, `insert into grocery_items (recipe_id, name) values ($1, 'leeks')`, [soup])
  await as(U.carol, `insert into meal_plan_items (recipe_id, date) values ($1, '2026-12-24')`, [soup])
  await as(U.carol, `delete from recipes where id = $1`, [soup])

  assert.equal((await as(U.carol, `select * from ingredients`)).length, 0)
  assert.deepEqual(await as(U.carol, `select name, recipe_id from grocery_items`), [{ name: 'leeks', recipe_id: null }])
  assert.equal((await as(U.carol, `select * from meal_plan_items`)).length, 0)
})

test('deleting an account removes everything it owned', async () => {
  await asSuper(`delete from auth.users where id = $1`, [U.alice])
  for (const table of ['recipes', 'ingredients', 'instructions', 'cookbooks', 'recipe_cookbooks', 'grocery_items', 'meal_plan_items']) {
    const rows = await asSuper(`select * from ${table}`)
    const leftovers = rows.filter((row) => row.user_id === U.alice || row.recipe_id === cake)
    assert.equal(leftovers.length, 0, table)
  }
})
