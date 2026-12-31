'use strict';
const path = require('path');
const { ok, TAC_KINDS } = require('./common');

// 靜態檢查：遞迴掃描 js/ 與 src/，檢查語法、manifest 與 bundle 一致性，以及每個按鈕 data-* 屬性都有點擊處理
function walkFiles(dir, ext, prefix, rel = '') {
  const fs = require('fs'),
    out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + ent.name : ent.name;
    if (ent.isDirectory()) out.push(...walkFiles(path.join(dir, ent.name), ext, prefix, r));
    else if (ent.name.endsWith(ext)) out.push(prefix + r);
  }
  return out;
}
/** 底層引用畫面層的例外上限；改掉幾處就跟著調低 */
const LAYER_MAX = 101;
function lint() {
  const fs = require('fs'),
    vm = require('vm'),
    root = path.resolve(__dirname, '..', '..'),
    dir = path.join(root, 'js'),
    srcDir = path.join(root, 'src'),
    src = {},
    tsSrc = {},
    synErr = [];
  const diskFiles = walkFiles(dir, '.js', 'js/');
  for (const rel of diskFiles) {
    const code = fs.readFileSync(path.join(root, rel), 'utf8');
    src[rel] = code;
    try {
      new vm.Script(code, { filename: rel });
    } catch (e) {
      synErr.push(rel + ': ' + e.message);
    }
  }
  for (const rel of walkFiles(srcDir, '.ts', 'src/')) {
    tsSrc[rel] = fs.readFileSync(path.join(root, rel), 'utf8');
  }
  ok('所有 JS 檔語法正確', !synErr.length, synErr.slice(0, 5));
  const manifestPath = path.join(root, 'scripts/legacy-scripts.json');
  const loaded = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const missDisk = loaded.filter((f) => !fs.existsSync(path.join(root, f)));
  const orphan = diskFiles.filter((f) => !loaded.includes(f));
  ok('scripts/legacy-scripts.json 腳本清單與檔案一致', !missDisk.length && !orphan.length, { missDisk, orphan });
  // 相依方向的例外清單只減不增：檔案或名稱已經不在了就要刪掉（新增的引用由 ESLint 擋）
  const layer = JSON.parse(fs.readFileSync(path.join(root, 'scripts/layer-exceptions.json'), 'utf8'));
  const stale = Object.entries(layer).flatMap(([f, ns]) => {
    const code = (src[f] || '').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''),
      seen = new Set(code.match(/[A-Za-z_$][\w$]*/g));
    return ns.filter((n) => !seen.has(n)).map((n) => f + ' ' + n);
  });
  const layerN = Object.values(layer).flat().length;
  ok('相依方向例外清單沒有過期或增加', !stale.length && layerN <= LAYER_MAX, { stale, layerN, LAYER_MAX });
  // js/tac 依內容分子資料夾，最上層只留主流程（分類見 docs/DEVELOPMENT.md）
  const tacTop = diskFiles.filter((f) => /^js\/tac\/[^/]+$/.test(f) && !/tac-(core|init|incident|pace)\.js$/.test(f));
  ok('js/tac 最上層只放主流程檔', !tacTop.length, tacTop);
  // 檔名依內容命名：不用流水號（foo2.js、foo-b.js）；k9 是工作犬的正式名稱
  const serial = [...diskFiles, ...Object.keys(tsSrc)].filter(
    (f) => /(?:[0-9]|-[a-e])\.(?:js|ts)$/.test(f) && !/k9\.js$/.test(f),
  );
  ok('js/ 與 src/ 檔名不用流水號結尾', !serial.length, serial);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const bundlePath = path.join(root, 'dist/app.bundle.js');
  let bundleOk = /<script\s+src="dist\/app\.bundle\.js"><\/script>/.test(html) && fs.existsSync(bundlePath);
  let bundleErr = '';
  if (bundleOk) {
    try {
      new vm.Script(fs.readFileSync(bundlePath, 'utf8'), { filename: 'dist/app.bundle.js' });
    } catch (e) {
      bundleOk = false;
      bundleErr = e.message;
    }
  }
  ok('dist/app.bundle.js 已建置且語法正確', bundleOk, bundleErr || undefined);
  const allSrcMap = { ...src, ...tsSrc };
  const all = Object.values(allSrcMap).join('\n'),
    used = new Set([...all.matchAll(/data-([a-z0-9]+)=/g)].map((m) => m[1]));
  const handled = new Set();
  for (const m of all.matchAll(/(?:WF_CLICK)\s*=\s*\[([^\]]*)\]/g))
    for (const k of m[1].matchAll(/'([a-z0-9]+)'/g)) handled.add(k[1]);
  // 按鈕：處理函式就是對照表的項目；同名項目會被前面的表蓋掉，等於沒作用
  const tables = [...all.matchAll(/const (\w+)_CLICK = \{\n([\s\S]*?)\n\};/g)].map((m) => ({
    tac: m[1].startsWith('TAC'),
    keys: [...m[2].matchAll(/^ {2}(\w+)\(/gm)].map((k) => k[1]),
  }));
  const table = tables.flatMap((t) => t.keys);
  table.forEach((k) => handled.add(k));
  // 主畫面與戰術畫面各自一組，兩邊可以有同名的按鈕
  const dupKey = [true, false].flatMap((tac) => {
    const ks = tables.filter((t) => t.tac === tac).flatMap((t) => t.keys);
    return ks.filter((k, i) => ks.indexOf(k) !== i);
  });
  ok('按鈕對照表沒有重複項目', table.length > 190 && !dupKey.length, dupKey.length ? dupKey : table.length);
  const idle = table.filter(
    (k) => !new RegExp('data-' + k + '\\b|dataset\\.' + k + "\\b|'" + k + "'").test(all + html),
  );
  ok('按鈕對照表沒有用不到的項目', !idle.length, idle);
  for (const m of all.matchAll(/closest\(\s*'([^']*)',?\s*\)/g))
    for (const k of m[1].matchAll(/\[data-([a-z0-9]+)\]/g)) handled.add(k[1]);
  const SECONDARY = ['mode', 'wfs', 'wft', 'rmv', 'arradd']; // 搭配主要屬性一起使用，或不是按鈕（rmv 名冊移撥、arradd ARR 加車種皆為下拉，走 change 事件）
  const miss = [...used].filter((k) => !handled.has(k) && !SECONDARY.includes(k));
  ok('按鈕屬性都有點擊處理', !miss.length, miss);
  // 手機版面斷點要和 src/ui/layout.ts 的 PHONE_MQ 一致（含手機橫放），不能只寫寬度
  const cssBad = [];
  for (const f of fs.readdirSync(path.join(root, 'css'))) {
    if (!f.endsWith('.css')) continue;
    const css = fs.readFileSync(path.join(root, 'css', f), 'utf8');
    for (const m of css.matchAll(/@media\s*([^{]*)\{/g)) {
      const q = m[1].replace(/\s+/g, '');
      if (
        /\(max-width:820px\)/.test(q) &&
        !q.includes('(max-height:500px)and(pointer:coarse),(max-width:1024px)and(pointer:coarse)')
      )
        cssBad.push(f + ': ' + m[1].trim());
    }
  }
  ok('CSS 手機斷點與 PHONE_MQ 一致（含手機橫放）', !cssBad.length, cssBad);
  const rnd = Object.keys(allSrcMap).filter((f) => f !== 'src/core/rng.ts' && /Math\.random\b/.test(allSrcMap[f]));
  ok('模擬亂數一律用 rng()（不直接用 Math.random）', !rnd.length, rnd);
  const dupTac = TAC_KINDS.filter((k, i) => TAC_KINDS.indexOf(k) !== i);
  ok('TAC_KINDS 無重複案類', !dupTac.length, dupTac);
  // 地圖選取用的保留負數 id（局本部、消防學校、警訓中心、山域訓練場…）不可重複，否則點一個會開到另一個
  const selIds = [...all.matchAll(/\b([A-Z][A-Z0-9_]*_ID)\s*=\s*(-\d+)/g)].map((m) => [m[1], +m[2]]);
  const dupSel = selIds.filter(([, v], i) => selIds.findIndex((x) => x[1] === v) !== i);
  ok('地圖選取保留 id 不重複', selIds.length >= 4 && !dupSel.length, { selIds, dupSel });
  const tackKeys = new Set();
  for (const [rel, code] of Object.entries(src)) {
    if (!rel.startsWith('js/tac/') && rel !== 'js/data/tac-kinds.js') continue;
    for (const block of code.matchAll(/(?:const TACK\s*=\s*|Object\.assign\(\s*TACK,\s*)\{([\s\S]*?)\n?\}\)?;/g))
      for (const km of block[1].matchAll(/(?:^|[,\n\s])([a-z0-9_]+)\s*:\s*\{/g)) tackKeys.add(km[1]);
  }
  const badTacK = TAC_KINDS.filter((k) => !tackKeys.has(k));
  const emsSrc = src['js/tac/squad/tac-ems.js'] || '';
  const emsKinds = [];
  for (const m of emsSrc.matchAll(/const TAC_EMS_(?:FULL|COND)\s*=\s*new Set\(\[([^\]]*)\]\)/g))
    for (const k of m[1].matchAll(/'([a-z0-9_]+)'/g)) emsKinds.push(k[1]);
  const badEms = emsKinds.filter((k) => !tackKeys.has(k));
  ok('TAC_KINDS 與 EMS 編組白名單皆對應有效 TACK 案類', !badTacK.length && !badEms.length, { badTacK, badEms });
  if (process.env.LINT_DUMP)
    fs.writeFileSync(
      process.env.LINT_DUMP,
      JSON.stringify({
        used: [...used].sort(),
        handled: [...handled].sort(),
        tack: [...tackKeys].sort(),
        ems: emsKinds.slice().sort(),
      }),
    );
}

module.exports = lint;
