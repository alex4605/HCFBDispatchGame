'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const express = require('express');
const { buildBundle, computeInputSignature } = require('./scripts/build-bundle');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const INDEX_PATH = path.join(__dirname, 'index.html');
const BUNDLE_TAG_RE = /<script\s+src="dist\/app\.bundle\.js"><\/script>/;

let bundleCache = null;

function readBundle() {
  const { sig } = computeInputSignature(['index.html']);
  if (bundleCache && bundleCache.sig === sig) {
    return bundleCache;
  }

  const { js, hash } = buildBundle({ write: true });
  const rawHtml = fs.readFileSync(INDEX_PATH, 'utf8');
  const html = rawHtml
    .replace(/href="(css\/[^"]+)"/g, 'href="/$1"')
    .replace(BUNDLE_TAG_RE, `<script src="/dist/app.bundle.js?v=${hash}"></script>`);

  // 每次重建只壓縮一次，之後直接送記憶體中的壓縮結果（開發版 bundle 約 5 MB，gzip 後約 1.7 MB）
  const raw = Buffer.from(js, 'utf8');
  const br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
  const gz = zlib.gzipSync(raw, { level: 6 });
  bundleCache = { sig, hash, js, html, raw, br, gz };
  return bundleCache;
}

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/css', express.static(path.join(__dirname, 'css'), { dotfiles: 'ignore', etag: false, lastModified: false }));
app.use('/js', express.static(path.join(__dirname, 'js'), { dotfiles: 'ignore', etag: false, lastModified: false }));

app.get(['/dist/app.bundle.js', '/app.bundle.js'], (req, res) => {
  const { hash, raw, br, gz } = readBundle();
  const etag = `"${hash}"`;
  res.type('application/javascript; charset=utf-8');
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('ETag', etag);
  // index.html 以 ?v=<hash> 引用：內容一變網址就變，同版本可長期快取；其他網址每次以 ETag 驗證
  res.setHeader('Cache-Control', req.query.v === hash ? 'public, max-age=31536000, immutable' : 'no-cache');
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  const accept = String(req.headers['accept-encoding'] || '');
  if (/\bbr\b/.test(accept)) {
    res.setHeader('Content-Encoding', 'br');
    res.send(br);
  } else if (/\bgzip\b/.test(accept)) {
    res.setHeader('Content-Encoding', 'gzip');
    res.send(gz);
  } else {
    res.send(raw);
  }
});

app.get(['/', '/index.html'], (_req, res) => {
  const { html } = readBundle();
  res.type('text/html; charset=utf-8').send(html);
});

app.use((req, res) => {
  if (req.path.endsWith('.js') || req.path.startsWith('/js/') || req.path.startsWith('/dist/')) {
    res.status(404).type('application/javascript; charset=utf-8').send('/* 404 Not Found */\n');
    return;
  }
  if (req.path.endsWith('.css') || req.path.startsWith('/css/')) {
    res.status(404).type('text/css; charset=utf-8').send('/* 404 Not Found */\n');
    return;
  }
  res.status(404).type('text/plain; charset=utf-8').send('Not Found');
});

readBundle();
app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
