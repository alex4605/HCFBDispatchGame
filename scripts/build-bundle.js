'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const SRC_ENTRY = path.join(SRC_DIR, 'index.ts');
const MANIFEST_PATH = path.join(__dirname, 'legacy-scripts.json');
const DIST_DIR = path.join(ROOT, 'dist');
const BUNDLE_OUT = path.join(DIST_DIR, 'app.bundle.js');

/** 遞迴列出指定目錄下的所有檔案（相對路徑，已排序） */
function listFilesRecursive(dir, rel = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) out.push(...listFilesRecursive(path.join(dir, ent.name), r));
    else out.push(r);
  }
  return out.sort();
}

/** 讀取傳統腳本載入順序清單 */
function readLegacyManifest() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

/** 遊戲版本：唯一來源是 package.json 的 version，打包時寫成全域常數 GAME_VER */
function readVersion() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
}

/** 計算所有輸入檔（src/**、legacy-scripts.json、js/**）的快取簽章 */
function computeInputSignature(extraFiles = []) {
  const legacyFiles = readLegacyManifest();
  const tsFiles = listFilesRecursive(SRC_DIR)
    .filter((f) => f.endsWith('.ts'))
    .map((f) => `src/${f}`);
  const allFiles = ['package.json', 'scripts/legacy-scripts.json', ...extraFiles, ...tsFiles, ...legacyFiles];
  let sig = '';
  for (const rel of allFiles) {
    const abs = path.join(ROOT, rel);
    const st = fs.statSync(abs);
    sig += `|${rel}:${st.mtimeMs}:${st.size}`;
  }
  return { sig, legacyFiles, tsFiles };
}

/**
 * 以 esbuild 編譯 src/index.ts（TypeScript ES Modules → IIFE），
 * 並串接 scripts/legacy-scripts.json 中的既有腳本，輸出單一瀏覽器可用 bundle。
 * 同時支援 HTTP 伺服器與雙擊 index.html（file://）直接執行。
 */
function buildBundle(options = {}) {
  const { write = true, minify = false } = options;
  const legacyFiles = readLegacyManifest();

  const res = esbuild.buildSync({
    entryPoints: [SRC_ENTRY],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2022'],
    minify,
    write: false,
    charset: 'utf8',
    logLevel: 'silent',
  });

  if (!res.outputFiles || !res.outputFiles.length) {
    throw new Error('esbuild 未產生輸出檔');
  }

  const coreCode = res.outputFiles[0].text;
  const parts = [
    `/* === esbuild: src/index.ts (TypeScript ESM) === */\n${coreCode}\n;`,
    `const GAME_VER = ${JSON.stringify(readVersion())}; // package.json 的 version`,
  ];
  for (const rel of legacyFiles) {
    const abs = path.join(ROOT, rel);
    const code = fs.readFileSync(abs, 'utf8');
    parts.push(`\n;/* === ${rel} === */\n${code}\n;`);
  }

  let js = parts.join('\n');
  if (minify) {
    js = esbuild.transformSync(js, {
      loader: 'js',
      minify: true,
      target: 'es2022',
      charset: 'utf8',
    }).code;
  }
  const hash = crypto.createHash('sha256').update(js).digest('hex').slice(0, 12);

  if (write) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.writeFileSync(BUNDLE_OUT, js, 'utf8');
  }

  return { js, hash, legacyCount: legacyFiles.length, outPath: BUNDLE_OUT, minified: minify };
}

const BUNDLE_ATTR_RE = /data-src="dist\/app\.bundle\.js" data-size="0"/;
/** 把 bundle 的網址與大小（位元組，載入進度用）寫進 index.html 的載入畫面 */
function injectBundle(html, src, js) {
  if (!BUNDLE_ATTR_RE.test(html)) throw new Error('index.html 找不到載入畫面的 data-src="dist/app.bundle.js"');
  return html.replace(BUNDLE_ATTR_RE, `data-src="${src}" data-size="${Buffer.byteLength(js, 'utf8')}"`);
}

if (require.main === module) {
  const t0 = Date.now();
  const minify = process.argv.includes('--minify');
  const out = buildBundle({ write: true, minify });
  const kb = (Buffer.byteLength(out.js, 'utf8') / 1024).toFixed(1);
  console.log(
    `[bundle] dist/app.bundle.js (${kb} KB${minify ? ', minified' : ''}, hash=${out.hash}, legacy=${out.legacyCount}) in ${Date.now() - t0}ms`,
  );
}

module.exports = {
  ROOT,
  SRC_DIR,
  MANIFEST_PATH,
  DIST_DIR,
  BUNDLE_OUT,
  listFilesRecursive,
  readLegacyManifest,
  computeInputSignature,
  buildBundle,
  injectBundle,
};
