'use strict';
// 網頁發布包：產生可直接放上 GitHub Pages、itch.io 或任何靜態主機的 build/web/，另打包 build/hcfb-web.zip（itch.io 上傳用）
// - bundle 檔名帶內容雜湊（dist/app.<hash>.js），CSS 加 ?v=<hash>：新版部署後瀏覽器不會拿到舊快取
// - 全部使用相對路徑：可放在網域根目錄、子路徑（/HCFBDispatchGame/）或 itch.io 的 iframe 中
// - 只用 Node 內建模組，不新增依賴
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { ROOT, buildBundle } = require('./build-bundle');

const OUT_ROOT = path.join(ROOT, 'build');
const WEB_DIR = path.join(OUT_ROOT, 'web');
const ZIP_PATH = path.join(OUT_ROOT, 'hcfb-web.zip');
const BUNDLE_TAG_RE = /<script\s+src="dist\/app\.bundle\.js"><\/script>/;

/** 遞迴列出目錄內的檔案（相對路徑，正斜線，已排序） */
function listFiles(dir, rel = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) out.push(...listFiles(path.join(dir, ent.name), r));
    else out.push(r);
  }
  return out.sort();
}

/** 產生網頁發布包，回傳輸出資訊 */
function buildWeb(options = {}) {
  const { minify = true } = options;
  const { js } = buildBundle({ write: false, minify });

  const cssFiles = listFiles(path.join(ROOT, 'css')).filter((f) => f.endsWith('.css'));
  const cssHash = crypto.createHash('sha256');
  for (const f of cssFiles) cssHash.update(fs.readFileSync(path.join(ROOT, 'css', f)));
  const jsHash = crypto.createHash('sha256').update(js).digest('hex').slice(0, 12);
  const cssV = cssHash.digest('hex').slice(0, 12);
  const bundleName = `app.${jsHash}.js`;

  const rawHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  if (!BUNDLE_TAG_RE.test(rawHtml)) throw new Error('index.html 找不到 <script src="dist/app.bundle.js">');
  const html = rawHtml
    .replace(BUNDLE_TAG_RE, `<script src="dist/${bundleName}"></script>`)
    .replace(/href="(css\/[^"?]+\.css)"/g, `href="$1?v=${cssV}"`);

  fs.rmSync(WEB_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(WEB_DIR, 'dist'), { recursive: true });
  fs.mkdirSync(path.join(WEB_DIR, 'css'), { recursive: true });
  fs.writeFileSync(path.join(WEB_DIR, 'index.html'), html, 'utf8');
  fs.writeFileSync(path.join(WEB_DIR, 'dist', bundleName), js, 'utf8');
  for (const f of cssFiles) fs.copyFileSync(path.join(ROOT, 'css', f), path.join(WEB_DIR, 'css', f));
  for (const f of ['LICENSE']) fs.copyFileSync(path.join(ROOT, f), path.join(WEB_DIR, f));
  // GitHub Pages：不經 Jekyll 處理
  fs.writeFileSync(path.join(WEB_DIR, '.nojekyll'), '');

  const files = listFiles(WEB_DIR);
  writeZip(
    ZIP_PATH,
    files.filter((f) => f !== '.nojekyll').map((f) => ({ name: f, data: fs.readFileSync(path.join(WEB_DIR, f)) })),
  );
  return { dir: WEB_DIR, zip: ZIP_PATH, bundleName, files };
}

/** 寫出標準 ZIP（deflate），index.html 位於壓縮檔根目錄，符合 itch.io HTML 遊戲的上傳格式 */
function writeZip(outPath, entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  // 固定時間戳（1980-01-01）：同樣內容產生同樣的 zip
  const dosTime = 0;
  const dosDate = (0 << 9) | (1 << 5) | 1;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const crc = zlib.crc32(data) >>> 0;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4); // 解壓所需版本
    head.writeUInt16LE(0x0800, 6); // 檔名為 UTF-8
    head.writeUInt16LE(8, 8); // deflate
    head.writeUInt16LE(dosTime, 10);
    head.writeUInt16LE(dosDate, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(comp.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26);
    head.writeUInt16LE(0, 28);
    locals.push(head, nameBuf, comp);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(dosTime, 12);
    cen.writeUInt16LE(dosDate, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(comp.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    centrals.push(cen, nameBuf);
    offset += head.length + nameBuf.length + comp.length;
  }
  const cenBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cenBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.concat([...locals, cenBuf, end]));
}

if (require.main === module) {
  const t0 = Date.now();
  const out = buildWeb({ minify: !process.argv.includes('--no-minify') });
  const kb = (p) => (fs.statSync(p).size / 1024).toFixed(0) + ' KB';
  console.log(`[web] ${path.relative(ROOT, out.dir)}/ (${out.files.length} 個檔案，bundle ${out.bundleName})`);
  console.log(`[web] ${path.relative(ROOT, out.zip)} (${kb(out.zip)}，itch.io 上傳用) in ${Date.now() - t0}ms`);
}

module.exports = { buildWeb, writeZip, WEB_DIR, ZIP_PATH };
