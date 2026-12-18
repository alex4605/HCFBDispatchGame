'use strict';
const fs = require('node:fs');
const path = require('node:path');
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

  bundleCache = { sig, hash, js, html };
  return bundleCache;
}

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/css', express.static(path.join(__dirname, 'css'), { dotfiles: 'ignore', etag: false, lastModified: false }));
app.use('/js', express.static(path.join(__dirname, 'js'), { dotfiles: 'ignore', etag: false, lastModified: false }));

app.get(['/dist/app.bundle.js', '/app.bundle.js'], (_req, res) => {
  const { js } = readBundle();
  res.type('application/javascript; charset=utf-8').send(js);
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
