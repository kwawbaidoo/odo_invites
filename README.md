# Odo Invites — put it on your own website

The whole site is one file: `index.html`. It works in two ways.

## Option A — no setup (quick links)

Upload `index.html` to any host (Netlify, Vercel, GitHub Pages, cPanel…). That's it.

- **Save** keeps your invitations in the browser you used to create them.
- **Share & send** makes links that carry the invitation's details inside them, so any guest can open them, and no account is needed.
- RSVPs arrive on the WhatsApp number you set in the invitation.
- Limits: no photo or video uploads, and no online guest list. Links are long (around 1,500 characters), but WhatsApp handles them fine.

Quickest host: open https://app.netlify.com/drop and drag the `odo-invites` folder onto the page.

## Option B — full version with a free database (about 5 minutes)

This turns on accounts, photo, video and music uploads (up to 50 MB each), short links, and the online guest list with RSVP status.

1. Create a free project at https://supabase.com (choose a region near Ghana, for example Europe West).
2. In the project, open **SQL Editor → New query**, paste everything from `supabase-setup.sql`, and press **Run**.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. Open `index.html` in a text editor, find `window.ODO_CONFIG`, and paste them in:
   ```js
   window.ODO_CONFIG = window.ODO_CONFIG || {supabaseUrl:"https://xxxx.supabase.co", supabaseAnonKey:"eyJ..."};
   ```
   The anon key is meant to be public. The database rules in the setup script protect your data.
5. In Supabase, open **Authentication → URL Configuration** and set **Site URL** to your website's address (for example `https://yourname.netlify.app`).
   If you don't want to confirm your email when you sign up, open **Authentication → Providers → Email** and turn off **Confirm email**.
6. Upload `index.html` to your host again.

Then open your site, go to **Create**, press **Create account**, and save your first invitation. Guests never need an account.

## Using your own domain

Every host lets you connect a domain you own (for example `yourbrand.com`) under its domain settings. Links update automatically, because the site builds them from its own address.
