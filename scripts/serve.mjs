#!/usr/bin/env node
/**
 * docs/ klasörünü yerelde statik sunar (önizleme için).
 * Kullanım: npm run serve  →  http://localhost:8080
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const PORT = Number(process.env.PORT || 8080);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  const urlPath = normalize(decodeURIComponent((req.url || '/').split('?')[0]));
  let filePath = join(ROOT, urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.statusCode = 403;
    res.end('forbidden');
    return;
  }
  try {
    const data = await readFile(filePath);
    res.setHeader('content-type', TYPES[extname(filePath)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-store');
    res.end(data);
  } catch {
    // dizin ise index.html dene
    try {
      const data = await readFile(join(filePath, 'index.html'));
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.end(data);
    } catch {
      res.statusCode = 404;
      res.end('404 — bulunamadı');
    }
  }
}).listen(PORT, () => {
  console.log(`Önizleme hazır: http://localhost:${PORT}`);
});
