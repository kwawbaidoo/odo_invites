// Tiny local preview server for dist/ (no dependencies): npm run preview
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../dist');
const types = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript' };
const port = Number(process.env.PORT) || 4173;
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(dir, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(body); }
  catch { const body = await readFile(path.join(dir, 'index.html')); res.writeHead(200, { 'content-type': types['.html'] }); res.end(body); }
}).listen(port, () => console.log(`Preview: http://localhost:${port}`));
