# Kiln & Thread

## 1. Supabase
1. Create a project at supabase.com.
2. SQL Editor: run `supabase/migrations/001_init.sql` once.
3. Authentication > Providers > Email: keep "Confirm email" on.
4. Authentication > URL Configuration: set Site URL to your live URL. Add redirect URLs
   `http://localhost:5173/**` and `https://YOUR-SITE.netlify.app/**`.

## 2. Google sign-in
1. In Google Cloud Console, create an OAuth client ID (Web application).
2. Authorized JavaScript origins: your local and live URLs.
3. Authorized redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
4. Paste the client ID and secret into Supabase > Authentication > Providers > Google.

## 3. Run locally (Node 20+)
    npm install
    cp .env.example .env    # fill in the project URL and anon key
    npm run dev

## 4. Make yourself admin
Sign up, then run in the SQL Editor:

    update public.profiles set role = 'admin'
    where id = (select id from auth.users where email = 'you@example.com');

## 5. Deploy to Netlify
- Git: push to GitHub, import the repo in Netlify, add both `VITE_` variables, deploy.
- Drag and drop: fill in `.env`, run `npm run build`, then drag `dist` to app.netlify.com/drop.

## Before real customers
Configure your own SMTP in Supabase, add privacy and returns policies, and test ordering end to end.
