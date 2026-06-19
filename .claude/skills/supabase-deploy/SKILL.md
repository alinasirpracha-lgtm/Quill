---
name: supabase-deploy
description: Deploy the Quill Supabase backend — applies database migrations and deploys Edge Functions to the live project (sdfriqnsjhbqibwfdcrj). Use this skill whenever the user says "deploy supabase", "push migrations", "push schema", "deploy functions", "push to supabase", or wants to sync the local supabase/ directory to the live project. Also use when the user wants to run supabase link, db push, or functions deploy for this project.
---

# Quill — Supabase Deploy

## Project info
- **Project ref:** `sdfriqnsjhbqibwfdcrj`
- **Working directory:** `/Users/alinasirpracha/development/web/Quill`
- **Migrations:** `supabase/migrations/001–008`
- **Edge Functions:** `generate-recurring-tasks`, `send-invitation`, `update-user-role`, `delete-user`

## Step 1 — Get access token

Ask the user:
> Paste your Supabase Access Token. Get it from https://app.supabase.com/account/tokens

Wait for them to paste it. Do not proceed without it.

## Step 2 — Link project

```bash
cd /Users/alinasirpracha/development/web/Quill
SUPABASE_ACCESS_TOKEN=<token> npx supabase link --project-ref sdfriqnsjhbqibwfdcrj
```

If it asks for a database password, tell the user to get it from:
`https://app.supabase.com/project/sdfriqnsjhbqibwfdcrj/settings/database` → Database password.

## Step 3 — Push migrations

```bash
SUPABASE_ACCESS_TOKEN=<token> npx supabase db push
```

Show output to the user. If any migration fails, report the exact error.

## Step 4 — Deploy Edge Functions

```bash
SUPABASE_ACCESS_TOKEN=<token> npx supabase functions deploy generate-recurring-tasks
SUPABASE_ACCESS_TOKEN=<token> npx supabase functions deploy send-invitation
SUPABASE_ACCESS_TOKEN=<token> npx supabase functions deploy update-user-role
SUPABASE_ACCESS_TOKEN=<token> npx supabase functions deploy delete-user
```

## Step 5 — Set Edge Function secrets

After deploying functions, set the service role key so functions can use the admin API:

```bash
SUPABASE_ACCESS_TOKEN=<token> npx supabase secrets set SERVICE_ROLE_KEY=<value-from-.env> SITE_URL=https://quill.pages.dev
```

Read the `SUPABASE_SERVICE_ROLE_KEY` value from `/Users/alinasirpracha/development/web/Quill/.env` (Supabase secrets cannot start with `SUPABASE_`, so it is stored as `SERVICE_ROLE_KEY`).

## Done

Confirm to the user:
- ✓ Migrations applied (list the migration files)
- ✓ Edge Functions deployed (`generate-recurring-tasks`, `send-invitation`, `update-user-role`, `delete-user`)
- ✓ Secrets set

Next step for the user: open the Supabase Table Editor at
`https://app.supabase.com/project/sdfriqnsjhbqibwfdcrj/editor` to verify tables exist.
