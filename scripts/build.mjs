// Production build for Odo Invites. No dependencies: copies public/ to dist/ and
// injects configuration from environment variables (set them in Vercel → Settings → Environment Variables).
import { readFile, writeFile, mkdir, cp, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pub = path.join(root, 'public');
const out = path.join(root, 'dist');
const fail = (msg) => { console.error(`\n✖ Build stopped: ${msg}\n`); process.exit(1); };

// Local builds read .env.local if it exists (copy .env.example). Variables already set in the
// environment, such as those on Vercel, take precedence over the file.
const envFile = path.join(root, '.env.local');
if (existsSync(envFile)) {
  if (typeof process.loadEnvFile !== 'function') fail('reading .env.local needs Node 20.12 or newer. Upgrade Node, or export the variables in your shell.');
  process.loadEnvFile(envFile);
  console.log('  Loaded .env.local');
}
const env = process.env;

const clean = (v) => String(v ?? '').trim().replace(/\/+$/, '');

// Site address: explicit SITE_URL, else Vercel's production domain, else this deployment's URL.
const SITE_URL = clean(env.SITE_URL)
  || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${clean(env.VERCEL_PROJECT_PRODUCTION_URL)}` : '')
  || (env.VERCEL_URL ? `https://${clean(env.VERCEL_URL)}` : '');
if (SITE_URL && !/^https?:\/\/[^\s"'<>]+$/.test(SITE_URL)) fail(`SITE_URL is not a valid URL: ${SITE_URL}`);

// Supabase is optional. Without it the site runs in quick-link mode.
const SUPABASE_URL = clean(env.SUPABASE_URL);
const SUPABASE_ANON_KEY = String(env.SUPABASE_ANON_KEY ?? '').trim();
if (!!SUPABASE_URL !== !!SUPABASE_ANON_KEY) fail('set both SUPABASE_URL and SUPABASE_ANON_KEY, or neither.');
if (SUPABASE_URL && !/^https:\/\/[a-z0-9.-]+$/i.test(SUPABASE_URL)) fail('SUPABASE_URL must look like https://xxxx.supabase.co');
if (SUPABASE_ANON_KEY) {
  // Refuse a service_role key: it bypasses every security rule and must never reach a browser.
  let role = '';
  try { role = JSON.parse(Buffer.from(SUPABASE_ANON_KEY.split('.')[1], 'base64url').toString()).role; } catch {}
  if (role === 'service_role' || /^sb_secret_/.test(SUPABASE_ANON_KEY)) fail('SUPABASE_ANON_KEY is a secret service key. Use the public "anon" key instead.');
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(pub, out, { recursive: true });

let html = await readFile(path.join(pub, 'index.html'), 'utf8');
const config = JSON.stringify({ supabaseUrl: SUPABASE_URL, supabaseAnonKey: SUPABASE_ANON_KEY }).replace(/</g, '\\u003c');
if (!html.includes('/*ODO_CONFIG*/{supabaseUrl:"",supabaseAnonKey:""}')) fail('config placeholder missing from public/index.html');
html = html.replace('/*ODO_CONFIG*/{supabaseUrl:"",supabaseAnonKey:""}', config);

// Content Security Policy, limited to the hosts the page actually uses.
const sbOrigin = SUPABASE_URL ? new URL(SUPABASE_URL).origin : '';
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  `img-src 'self' data: blob:${sbOrigin ? ' ' + sbOrigin : ''}`,
  `media-src 'self' blob:${sbOrigin ? ' ' + sbOrigin : ''}`,
  `connect-src 'self'${sbOrigin ? ` ${sbOrigin} ${sbOrigin.replace('https://', 'wss://')}` : ''}`,
  "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join('; ');
html = html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${csp}">`);

if (SITE_URL) {
  html = html.replaceAll('%SITE_URL%', SITE_URL);
} else {
  // Local build without a known address: drop tags that need an absolute URL.
  html = html.replace(/<link rel="canonical"[^>]*>\n?/, '')
             .replace(/<meta property="og:url"[^>]*>\n?/, '')
             .replaceAll('%SITE_URL%/og.png', '/og.png');
}
if (html.includes('%SITE_URL%')) fail('unreplaced %SITE_URL% placeholder');
await writeFile(path.join(out, 'index.html'), html);

await writeFile(path.join(out, 'robots.txt'),
  `User-agent: *\nAllow: /\n${SITE_URL ? `Sitemap: ${SITE_URL}/sitemap.xml\n` : ''}`);
if (SITE_URL) {
  await writeFile(path.join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc><changefreq>monthly</changefreq><priority>1.0</priority></url>\n</urlset>\n`);
}

const files = await readdir(out);
console.log(`✔ Built ${files.length} files into dist/`);
console.log(`  Site URL:  ${SITE_URL || '(not set — canonical/og:url omitted)'}`);
console.log(`  Storage:   ${SUPABASE_URL ? `Supabase (${new URL(SUPABASE_URL).host})` : 'quick links (no database)'}`);
