import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

async function resolveFile(urlPathname) {
  const decoded = decodeURIComponent(urlPathname);
  const segments = decoded.split('/').filter((s) => s && s !== '.' && s !== '..');
  let target = path.join(DIST_DIR, ...segments);

  try {
    const stat = await fs.stat(target);
    if (stat.isDirectory()) {
      target = path.join(target, 'index.html');
    }
    await fs.access(target);
    return target;
  } catch {
    try {
      const idx = path.join(DIST_DIR, ...segments, 'index.html');
      await fs.access(idx);
      return idx;
    } catch {
      return null;
    }
  }
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const filePath = await resolveFile(urlObj.pathname);

  if (!filePath) {
    const notFoundPath = path.join(DIST_DIR, '404.html');
    try {
      const html = await fs.readFile(notFoundPath);
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
    }
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const content = await fs.readFile(filePath);
  res.writeHead(200, { 'Content-Type': mime });
  res.end(content);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Serving Consumer Health Compass dist at http://127.0.0.1:${PORT}/`);
});
