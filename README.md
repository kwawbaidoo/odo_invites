# Odo Invites

Kente-woven digital wedding invitations: an envelope that opens to music and the couple's video, a scratch-to-reveal date, the families, the story, the schedule with directions, the dress code, gifts, RSVP and a guest list.

A static site: one HTML page with vanilla JavaScript, built by a small Node script with no dependencies. It is deployed to Vercel.

## Project layout

```
public/              site source (copied to dist/ at build time)
  index.html         the whole app: styles, markup and script
  favicon.svg, *.png icons and the social-sharing image (og.png)
  site.webmanifest
scripts/build.mjs    production build: injects environment variables, CSP, canonical/OG URLs, robots.txt, sitemap.xml
scripts/serve.mjs    local preview server for dist/
vercel.json          build settings, rewrites, security and cache headers
supabase-setup.sql   optional database (run once in Supabase)
.env.example         the environment variables, with placeholder values only
```

## Run locally

```bash
npm run preview          # builds dist/ and serves it at http://localhost:4173
```

You need Node 20 or newer. There is nothing to install.

## Environment variables

| Name | Required | What it does |
|------|----------|--------------|
| `SUPABASE_URL` | no | Turns on host accounts, uploads and the online guest list. Leave it empty for quick-link mode. |
| `SUPABASE_ANON_KEY` | with the URL | The **public anon** key. The build refuses a `service_role` key. |
| `SITE_URL` | no | The canonical address. On Vercel it defaults to the project's production domain. |

For local builds, copy `.env.example` to `.env.local` and fill it in; `npm run build` and `npm run preview` read it (Node 20.12 or newer). Variables already set in your shell win over the file.

Set them in **Vercel → Project → Settings → Environment Variables** for Production, Preview and Development. Never commit `.env` files; `.gitignore` excludes them.

The anon key ends up in the browser by design. The row-level security rules in `supabase-setup.sql` are what protect the data.

## Deploy to Vercel

**Option 1: from GitHub (recommended; each push deploys automatically)**
1. Push this repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository. The settings come from `vercel.json`:
   - Framework preset: Other
   - Install command: `npm install`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Node.js version: 20.x or newer
3. Add the environment variables if you use Supabase, then press **Deploy**.

**Option 2: from your computer**
```bash
npm i -g vercel
vercel            # first run links the project and makes a preview deployment
vercel --prod     # production deployment
```

**Custom domain:** open Vercel → Project → Settings → Domains and add the domain. `SITE_URL` follows the production domain automatically.

## Supabase (optional)

1. Create a free project at supabase.com.
2. Open the SQL Editor, paste `supabase-setup.sql`, and press Run. Run it again after updating the project; it is safe to re-run and replaces older security rules.
3. Copy the Project URL and the anon public key into the Vercel environment variables, then redeploy.
4. In Authentication → URL Configuration, set the **Site URL** to your Vercel domain.

## Routing

The app uses hash routes, such as `/#studio`, `/#invite-<id>` and `/#d=<quick link>`, so every route is served by `index.html`. `vercel.json` also rewrites unknown paths without a file extension to `index.html`.
