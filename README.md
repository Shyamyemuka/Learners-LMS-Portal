# Welcome to your Learners' LMS

# Team Details:

# Team name: Alchemists

# Team members: Yemuka Shyam, M Narendra Reddy

[![Deploy Migrations](https://github.com/OWNER/REPO/actions/workflows/deploy-migrations.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/deploy-migrations.yml)

## Project info

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

## Initial Setup

### Prerequisites

- Node.js (recommended LTS) and npm. See the top of this README for quick install steps.
- The Supabase CLI is included in `devDependencies` (pinned version in `package.json`). No global Supabase CLI installation is required.

### Environment configuration

Create a `.env` file in the project root with the following values (obtain them from your Supabase Project Dashboard → Settings → API):

```bash
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

Save the file and do not commit secrets to version control.

### Linking to the Supabase project

After cloning and installing dependencies, link your local environment to the Supabase project:

```bash
npm run db:link
```

This command will link your local CLI to the Supabase project (project ref: `lfxhvrpcgxlmyxisecef`). You may be prompted to authenticate with Supabase. This is a one-time setup per machine.

### Verifying the setup

Check the pinned Supabase CLI version and migration status:

```bash
npm run db:version
npm run db:status
```

Successful output will show the CLI version and list migration files and their applied status.

## Database Migration Workflow

### Creating new migrations

Create a new migration file with a descriptive name:

```bash
npm run db:new <migration_name>
```

Use clear, descriptive names (for example: `add_user_roles_table`, `update_profiles_rls`). Migration files are created in `supabase/migrations/` with timestamp prefixes.

### Writing migration SQL

- Prefer idempotent statements (`IF EXISTS`, `IF NOT EXISTS`) to make migrations safer to re-run.
- When recreating objects, use `DROP ... IF EXISTS` before `CREATE` to avoid conflicts.
- Group logical changes into a single migration where appropriate and document complex steps with comments.
- See existing migration files under `supabase/migrations/` for examples (for instance, `20251020000000_add_email_based_approval_permissions.sql`).

### Testing migrations locally

Apply migrations to your linked project for testing:

```bash
npm run db:push
```

Then verify:

```bash
npm run db:status
```

If you need to re-run a full migration sequence in a local/dev database, you can reset (destructive):

```bash
npm run db:reset
```

WARNING: `db:reset` is destructive — it drops and recreates the database. Use it only for local/dev testing.

### Pulling remote changes

If changes were made directly in the Supabase dashboard or by other team members, you can pull the remote schema into your local project:

```bash
npm run db:pull
```

Note: `db:pull` fetches the remote schema (it does not automatically generate versioned migration files). If you want to create a migration that captures the difference between your local schema and the remote schema, use the Supabase diff command:

```bash
npx supabase db diff -f <migration_name>
```

You may add a convenience npm script (for example `db:diff`) to wrap the diff command and write the output to a new migration file; review and commit any generated SQL before pushing.

### Deploying migrations

Deployment options:

- Manual: run `npm run db:push` locally once changes are tested.
- Automatic: push migration files to `main` and let the CI workflow deploy them (see CI section below).

Automatic deployment works only after creating the workflow file at `.github/workflows/deploy-migrations.yml`. See "Setting Up GitHub Actions for Automatic Migrations" for steps to create and verify the workflow file.

The CI workflow can be configured to trigger on changes under `supabase/migrations/**` to avoid unnecessary runs.

### Best practices

- Test migrations locally before pushing to `main`.
- Use descriptive migration names and keep changes focused.
- Avoid editing migrations that have already been applied in production; create new migrations instead.
- Use transactions in SQL where appropriate for atomic changes.

## Troubleshooting Database Migrations

### Common issues and solutions

1. Permission denied or missing function errors

- Symptom: RPC calls fail or errors like "function does not exist".
- Solution:
  - Ensure migrations have been applied: `npm run db:status` and `npm run db:push`.
  - Verify functions exist in Supabase Dashboard → Database → Functions.
  - Add `GRANT EXECUTE` statements in migrations when creating functions (see `20251019000000_fix_approval_functions_permissions.sql`).

2. Project not linked / authentication errors

- Symptom: CLI commands fail with "not linked" or authentication errors.
- Solution:
  - Re-run linking: `npm run db:link` and authenticate when prompted.
  - Ensure `SUPABASE_PROJECT_REF` matches `lfxhvrpcgxlmyxisecef`.

3. Migration conflicts or "already exists" errors

- Symptom: `relation already exists` or `function already exists`.
- Solution:
  - Make migration statements idempotent (`IF NOT EXISTS`) or drop objects first.
  - Check `npm run db:status` to see which migrations applied.

4. GitHub Actions workflow failures

- Symptom: workflow fails in Actions tab.
- Solution:
  - Verify repository secrets are configured: `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` (see Setup section).
  - Check the workflow logs for specific error messages.
  - Test migrations locally first: `npm run db:push`.

5. Supabase CLI not found

- Symptom: commands fail with "supabase: command not found".
- Solution:
  - Install dependencies: `npm install` (or `npm ci` if you have a `package-lock.json`).
  - Verify CLI: `npm run db:version`.

6. Migration order issues

- Symptom: migrations fail due to missing dependencies.
- Solution:
  - Ensure timestamp order in filenames produces the correct sequencing.
  - Use `npm run db:status` to inspect applied order.

### Getting help

- Supabase docs: https://supabase.com/docs/guides/cli
- Supabase Discord and community channels for real-time help
- Check Supabase Dashboard logs for database error details

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/0b77f7ff-6cb6-42dc-9629-9fef62c5ea7e) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)

## CI: Supabase migrations

This project can use a GitHub Actions workflow placed at `.github/workflows/deploy-migrations.yml` to automatically deploy SQL migrations to your Supabase project when changes are pushed to the `main` branch under `supabase/migrations/`.

Note: the workflow file must be created at `.github/workflows/deploy-migrations.yml` for automatic deployments to work; see "Setting Up GitHub Actions for Automatic Migrations" below for creation steps.

Required repository secrets (GitHub Settings -> Secrets and variables -> Actions):

- `SUPABASE_ACCESS_TOKEN` — a non-interactive token created in Supabase for CLI access (required).
- `SUPABASE_PROJECT_REF` — your Supabase project ref (required; value: `lfxhvrpcgxlmyxisecef`).
- `SUPABASE_DB_PASSWORD` — the database password (optional; only needed if a job step requires direct DB authentication).

How it works:

1. The workflow triggers only when files under `supabase/migrations/**` change or when manually dispatched.
2. It checks out the repository and runs `npm ci` to install dependencies (including the pinned Supabase CLI from `devDependencies`).
3. It links the Supabase project using `npx supabase link --project-ref ${{ secrets.SUPABASE_PROJECT_REF }}` and the access token.
4. It runs `npx supabase db push` to apply pending migrations.
5. It runs `npx supabase migration list` to print migration status in the workflow logs.

Local development notes:

```bash
npm run db:push
```

## Setting Up GitHub Actions for Automatic Migrations

1. In GitHub, go to your repository → Settings → Secrets and variables → Actions.
2. Add a new secret named `SUPABASE_ACCESS_TOKEN` with a token generated from your Supabase Dashboard (Settings → Access Tokens).
3. Add a new secret named `SUPABASE_PROJECT_REF` with the value `lfxhvrpcgxlmyxisecef`.
4. (Optional) Add a new secret named `SUPABASE_DB_PASSWORD` if your migration steps require direct DB authentication.
5. After adding these secrets, pushing migration changes to `main` will automatically trigger the workflow.

If you'd like the workflow to run a repo-pinned binary instead of `npx`, we can update the workflow to run the `supabase:install` step and use the repo proxy scripts.

### Example workflow (minimal)

Below is a minimal example you can use as `.github/workflows/deploy-migrations.yml`. It installs dependencies, authenticates with Supabase, links the project, and pushes migrations.

```yaml
name: Deploy Supabase Migrations

on:
  push:
    branches: [main]
    paths:
      - "supabase/migrations/**"

jobs:
  deploy-migrations:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: npm install
      - run: npx supabase link --project-ref ${{ secrets.SUPABASE_PROJECT_REF }}
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
      - run: npx supabase db push
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
      - run: npx supabase migration list
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
```

Copy this file into `.github/workflows/deploy-migrations.yml` and adjust as needed for your environment.
# Learners-LMS-Portal
# Learners-LMS-Portal
# Learners-LMS-Portal
# Learners-LMS-Portal
# Learners-LMS-Portal
