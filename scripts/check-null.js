// 空資料檢查：已經清乾淨的資料夾，不准再出現「資料可能不存在卻直接拿來用」的寫法
// 設定在 jsconfig.null.json；還沒納入的資料夾不擋，執行 node scripts/check-null.js --all 可看各資料夾剩幾處
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
/** 已納入的資料夾：清完一層就加進來，只增不減 */
const CLEAN = ['js/data/', 'js/world/', 'js/sim/', 'js/ui/', 'js/tac/', 'js/render/', 'js/main.js'];
// 開 noImplicitAny 是為了讓 let best = null 之後的指定能被正確推論；它自己的提示（TS7xxx）與欄位沒宣告（TS2339、TS2551）不屬於這項檢查
const SKIP = /^TS(7\d{3}|2339|2551)$/;

const tsc = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc');
const r = spawnSync(process.execPath, [tsc, '-p', 'jsconfig.null.json', '--noEmit', '--pretty', 'false'], {
  cwd: ROOT,
  encoding: 'utf8',
  maxBuffer: 1 << 28,
});
const out = (r.stdout || '').split(/\r?\n/);
const found = [];
let broken = r.error ? String(r.error) : '';
for (const line of out) {
  const m = /^(.+?)\(\d+,\d+\): error (TS\d+): /.exec(line);
  if (m && m[1].endsWith('.json'))
    broken = broken || line; // 設定檔寫錯，檢查等於沒開
  else if (m) {
    if (!SKIP.test(m[2])) found.push({ f: m[1].replace(/\\/g, '/'), line });
  } else if (/^error /.test(line)) broken = broken || line;
}
// 型別檢查本身沒跑起來時不能當成通過
if (!broken && r.status !== 0 && !out.some((l) => / error TS\d+: /.test(l)))
  broken = r.stderr || 'tsc 結束代碼 ' + r.status;
if (broken) {
  console.error('空資料檢查沒有跑起來：' + broken);
  process.exit(1);
}

if (process.argv.includes('--all')) {
  const n = {};
  for (const x of found) {
    const d = x.f.split('/').slice(0, 2).join('/');
    n[d] = (n[d] || 0) + 1;
  }
  console.table(n);
}
const bad = found.filter((x) => CLEAN.some((d) => x.f.startsWith(d)));
if (bad.length) {
  for (const x of bad) console.error(x.line);
  console.error('空資料檢查：' + bad.length + ' 處可能用到不存在的資料，請先確認資料存在再使用');
  process.exit(1);
}
console.log('空資料檢查通過（' + CLEAN.join('、') + '）');
