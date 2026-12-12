/* Tiny static server so the site can be opened over http://, which the
   fonts and the kit's own images under ../content need. Node only.
   Run:  node design-kit/site/serve.js   then open the address it prints. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'); /* design-kit */
const PORT = Number(process.argv[2] || 5173);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.pdf': 'application/pdf'
};

createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/' || p === '/site' || p === '/site/') {   /* keep relative paths honest */
    res.writeHead(302, { location: '/site/index.html' }).end();
    return;
  }
  const file = normalize(join(ROOT, p));
  if (!file.startsWith(ROOT + sep)) { res.writeHead(403).end('no'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('not found: ' + p);
  }
}).listen(PORT, () => console.log('portfolio on http://localhost:' + PORT + '/'));
