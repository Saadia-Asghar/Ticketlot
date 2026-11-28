# Setup: Supabase (accounts) + Vercel (hosting) + Fuji (contract)

The app works without any of this in **demo mode** (pick a role on the Sign in page). Do these steps to make it live. About 15 minutes.

## Who can do what
| Role | How you get it | Pages |
|---|---|---|
| **Event admin** | Automatically, by creating an event. Admins can promote co-admins | Everything: Organize, Entries, Results, Tickets, Gate, Team |
| **Gate volunteer** | An admin adds you by email (Organize → Team) | Gate |
| **Attendee** | Everyone who signs in | Attend, Wallet, Verify |

## 1. Supabase (login + roles): DONE for project mxnejanxzmjbunodlwmz (schema run, keys in web/auth.js, Site URL = http://localhost:5173)
1. Create a free project at https://supabase.com (pick the Mumbai or Singapore region for Pakistan).
2. **SQL Editor → New query** → paste all of `supabase/schema.sql` → **Run**. This creates profiles, events, team roles and gate check-ins, with row-level security.
3. **Authentication → Providers → Email**: keep it enabled (magic link, no passwords).
4. **Authentication → URL Configuration**: set *Site URL* to your Vercel URL (step 2) and add `http://localhost:5173` to *Redirect URLs*.
5. **Project Settings → API**: copy the *Project URL* and the *anon public* key into the top of `web/auth.js`:
   ```js
   const SUPABASE_URL = "https://xxxx.supabase.co";
   const SUPABASE_ANON_KEY = "eyJ...";
   ```
   The anon key is meant to be public; the security rules in the schema protect the data. **Never** put the `service_role` key in the website.

## 2. Vercel (public website)
1. Sign in at https://vercel.com with GitHub → **Add New → Project** → import `Saadia-Asghar/Ticketlot`.
2. Framework preset: **Other**. Leave the build command empty; `vercel.json` already serves the `web/` folder.
3. **Deploy**. Every push to `main` redeploys automatically.
4. Put the resulting URL into Supabase step 1.4.

## 3. Fuji contract
1. Open the site, follow **Wallet setup**, then **Go live → Deploy contract**.
2. Put the address into `CONTRACT_ADDRESS` in `web/app.js` and push.

## Wallet ↔ account
Signed-in users can **Link my wallet** on their account page. They sign a free message, the app checks the signature matches the address, and stores it in their profile.
Limitation: that check runs in the browser. For production, verify the signature in a Supabase Edge Function before saving.

## Running locally
```
npx http-server web -p 5173
```

## Vercel: DONE (https://ticketlot.vercel.app)
Environment variables (Project → Settings → Environment Variables, type **Config**, Production):
| Name | Value | Notes |
|---|---|---|
| `SUPABASE_URL` | https://mxnejanxzmjbunodlwmz.supabase.co | public |
| `SUPABASE_ANON_KEY` | the anon public key | public by design; the build refuses a service_role key |
| `AVAX_PKR` | 5000 | rupee rate for display; update before the demo |
| `CONTRACT_ADDRESS` | 0x760888773371AdA445Daca58C8DC1b115A30f879 | optional: already the default in web/app.js |

`scripts/gen-config.js` runs as the build command and writes these into `web/config.js`. Values in code are the fallback.
Supabase Site URL is https://ticketlot.vercel.app, with `http://localhost:5173/**` as an extra redirect.
