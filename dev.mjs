// Servidor local para testar o site: `npm run dev` e abra http://localhost:3000
// (na Vercel isso não é usado; lá a pasta api/ vira função e o vercel.json faz as rotas).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.json': 'application/json',
};
const root = fileURLToPath(new URL('.', import.meta.url));

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;

  // /api/events → api/events.js (recarrega a cada requisição, para pegar edições)
  const api = path.match(/^\/api\/([a-z-]+)$/);
  if (api) {
    const file = join(root, 'api', `${api[1]}.js`);
    if (!existsSync(file)) { res.statusCode = 404; return res.end(); }
    const { default: handler } = await import(`${pathToFileURL(file)}?t=${Date.now()}`);
    const wrap = {
      status: (c) => ((res.statusCode = c), wrap),
      setHeader: (k, v) => res.setHeader(k, v),
      json: (b) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); },
    };
    return handler(req, wrap);
  }

  const rel = path === '/' ? 'index.html' : path.startsWith('/e/') ? 'evento.html' : path;
  const file = normalize(join(root, rel));
  if (!file.startsWith(root) || /\/\.env/.test(file)) { res.statusCode = 404; return res.end(); }
  try {
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end('404'); }
}).listen(3000, () => console.log('Site em http://localhost:3000'));
