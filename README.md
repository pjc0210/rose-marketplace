# Rose Marketplace

A place for Rose-Hulman students to buy and sell used items. See [SPEC.md](SPEC.md) for what it does and [PLAN.md](PLAN.md) for the milestones.

Built with Next.js, TypeScript and Supabase.

## Run it locally

You need Node 24 (`nvm install 24`) and Docker running.

```bash
npm install
cp .env.example .env.local
npm run db:start    # local Supabase; the first run downloads its images
npm run dev
```

Open http://localhost:3000 and sign in with any `@rose-hulman.edu` address. No real email is sent: read the code at http://localhost:54324.

## Checks

| Command | What it does |
|---|---|
| `npm run lint` and `npm run typecheck` | Static checks |
| `npm run test:db` | Permission rules, tested in the database |
| `npm run test:e2e` | Sign-in and page protection, tested in a browser. Run `npx playwright install chromium` once first. |

GitHub runs all of these on every push.

## Changing the database

1. Add a file with `npx supabase migration new <name>`. Don't edit a migration that has been deployed.
2. `npm run db:reset` rebuilds the local database. This deletes local data.
3. `npm run db:types` updates the TypeScript types.
4. Add tests in `supabase/tests/`.

New tables are unreachable until the migration grants access and adds row level security policies.

## Make someone an admin

After they have signed in once, run this in the Supabase SQL editor:

```sql
update public.profiles set role = 'admin' where email = 'someone@rose-hulman.edu';
```

## Deploy

Do these in order. The hosted Supabase project is separate from the local one.

1. **Create a Supabase project** in East US (North Virginia), near Vercel's default region.
2. **Set up email.** In Supabase, open Authentication > Email > SMTP Settings and add an outside email service. On the Free plan, the sign-in code template can't be used without one: Supabase's default email sends a link, which this app doesn't handle.
3. **Link and push**, from this folder:
   ```bash
   npx supabase login
   npx supabase link
   npx supabase db push --remote --dry-run   # preview
   npx supabase db push --remote
   npx supabase config diff                  # preview
   npx supabase config push
   ```
   `config push` copies `supabase/config.jsonc`, including the email template and the "confirm email" setting. **Confirm email must stay on.** Without `--remote`, `db push` targets the local database.
4. **Import the repo in Vercel** and add the two variables from `.env.example`, using the hosted project's URL and publishable key. Never put a secret key (`sb_secret_...`) there.
5. **Set the site URL** in Supabase (Authentication > URL Configuration) to the Vercel address.

After that, every push to `main` deploys to production, and other branches get preview deployments. Database changes don't deploy with them: run `db push --remote` yourself.
