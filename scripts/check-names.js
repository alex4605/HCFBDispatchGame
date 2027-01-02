// 名稱檢查：欄位名稱打錯字、只讀不寫、只寫不讀、沒有人用的全域名稱、不存在的案類。
// 遊戲資料大多沒有細部型別，型別檢查看不到打錯的欄位名稱，所以另外比對全部程式裡出現過的名稱
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const espree = require('espree');

const ROOT = path.join(__dirname, '..');
/** 確認過沒有問題的名稱與原因；用不到的項目要刪掉 @type {Record<string, string>} */
const KNOWN = {
  maLed: '舊存檔的欄位',
  robovent: '舊存檔的欄位',
  fmAg: "寫入時用 x[f + 'g']（js/tac/fire/tac-foam-mark.js）",
  fmBg: "寫入時用 x[f + 'g']（js/tac/fire/tac-foam-mark.js）",
  mask_reserve: "讀取時用 look + '_reserve'（js/ui/portraits-special.js）",
};
const WORD = /[A-Za-z_$][\w$]*/g;
const read = (/** @type {string} */ f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
/** @param {string} dir @returns {string[]} */
const walk = (dir) =>
  fs
    .readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(dir + '/' + e.name) : [dir + '/' + e.name]));
/** @param {Set<string>} to @param {string} s */
const addWords = (to, s) => {
  for (const m of s.matchAll(WORD)) to.add(m[0]);
};

/** 瀏覽器與 JavaScript 內建的欄位名稱，取自 TypeScript 附的型別檔 */
function builtinNames() {
  const base = path.join(ROOT, 'node_modules'),
    out = new Set(),
    dirs = ['typescript/lib'];
  for (const d of fs.existsSync(path.join(base, '@typescript')) ? fs.readdirSync(path.join(base, '@typescript')) : [])
    dirs.push('@typescript/' + d + '/lib');
  for (const d of dirs) {
    const abs = path.join(base, d);
    if (!fs.existsSync(abs)) continue;
    for (const f of fs.readdirSync(abs))
      if (/^lib\..*\.d\.ts$/.test(f))
        for (const m of fs
          .readFileSync(path.join(abs, f), 'utf8')
          .matchAll(/^\s+(?:readonly )?([A-Za-z_$][\w$]*)\??[(:<]/gm))
          out.add(m[1]);
  }
  return out;
}

/**
 * @param {[string, string][]} sources 檔名與內容 @param {Set<string>} outside js/ 以外出現過的名稱
 * @param {Set<string>} inTests 測試用到的名稱 @param {Set<string>} builtin
 */
function checkNames(sources, outside, inTests, builtin) {
  /** 讀取的欄位、用 = 寫入的欄位與出現位置 @type {Map<string, string>} */
  const reads = new Map(),
    sets = new Map(),
    /** 最上層宣告的名稱 @type {Map<string, string>} */
    tops = new Map(),
    /** 和案類比對的字串 @type {[string, string][]} */
    cmps = [];
  const written = new Set(), // 出現在物件、字串或指定式左邊
    strings = new Set(),
    kinds = new Set(),
    /** @type {Map<string, number>} */
    idents = new Map();
  /** @param {any} n @param {any} p 上一層 @param {string} k 在上一層的哪個欄位 @param {string} f */
  const visit = (n, p, k, f) => {
    if (!n || typeof n.type !== 'string') return;
    const at = f + ':' + n.loc.start.line;
    if (n.type === 'MemberExpression' && !n.computed) {
      const nm = n.property.name,
        left = p.type === 'AssignmentExpression' && k === 'left';
      if (left) sets.set(nm, sets.get(nm) || at);
      if ((left && p.operator === '=') || p.type === 'ArrayPattern' || (p.type === 'ForOfStatement' && k === 'left'))
        written.add(nm);
      else if (!(p.type === 'UnaryExpression' && p.operator === 'delete')) reads.set(nm, reads.get(nm) || at);
    } else if (n.type === 'Property' && !n.computed) {
      const nm = String(n.key.name || n.key.value);
      if (p.type === 'ObjectPattern') reads.set(nm, reads.get(nm) || at);
      else written.add(nm);
    } else if (n.type === 'MethodDefinition' || n.type === 'PropertyDefinition') written.add(n.key.name);
    else if (n.type === 'Literal' && typeof n.value === 'string') addWords(strings, n.value);
    else if (n.type === 'TemplateElement') addWords(strings, n.value.raw);
    else if (n.type === 'Identifier') {
      const isName = (p.type === 'MemberExpression' && k === 'property') || (p.type === 'Property' && k === 'key');
      if (!isName || p.computed || p.shorthand) idents.set(n.name, (idents.get(n.name) || 0) + 1);
    } else if (n.type === 'BinaryExpression' && /^[!=]==$/.test(n.operator)) {
      const { left: l, right: r } = n;
      if (
        l.type === 'MemberExpression' &&
        l.object.name === 'inc' &&
        l.property.name === 'k' &&
        typeof r.value === 'string'
      )
        cmps.push([r.value, at]);
    }
    // 案類表：KIND.x = …、const KIND = {…} 與 Object.assign(KIND, {…})
    if (k === 'left' && n.type === 'MemberExpression' && !n.computed && n.object.name === 'KIND')
      kinds.add(n.property.name);
    const o =
      n.type === 'VariableDeclarator' && n.id.name === 'KIND'
        ? n.init
        : n.type === 'CallExpression' && n.callee.property && n.callee.property.name === 'assign'
          ? n.arguments[0] && n.arguments[0].name === 'KIND' && n.arguments[1]
          : null;
    if (o && o.properties) for (const x of o.properties) if (x.key) kinds.add(String(x.key.name || x.key.value));
    for (const c in n) {
      if (c === 'loc') continue;
      const v = n[c];
      if (Array.isArray(v)) for (const x of v) visit(x, n, c, f);
      else if (v && typeof v === 'object') visit(v, n, c, f);
    }
  };
  for (const [f, code] of sources) {
    const ast = espree.parse(code, { ecmaVersion: 'latest', loc: true });
    for (const s of ast.body) {
      visit(s, ast, 'body', f);
      const ds = s.type === 'VariableDeclaration' ? s.declarations : s.id ? [s] : [];
      for (const d of ds) if (d.id.name) tops.set(d.id.name, f + ':' + d.loc.start.line);
    }
  }
  const seen = (/** @type {string} */ n) => outside.has(n) || builtin.has(n) || strings.has(n);
  /** @type {[string, string, string][]} 名稱、位置、問題 */
  const bad = [];
  for (const [n, at] of reads)
    if (!written.has(n) && !seen(n)) bad.push([n, at, '讀取了從來沒有寫入過的欄位，可能是打錯字或漏寫']);
  for (const [n, at] of sets)
    if (!reads.has(n) && !seen(n) && !inTests.has(n)) bad.push([n, at, '寫入後沒有任何地方讀取']);
  for (const [n, at] of tops)
    if ((idents.get(n) || 0) < 2 && !outside.has(n)) bad.push([n, at, '宣告後沒有任何地方使用']);
  for (const [n, at] of cmps) if (!kinds.has(n)) bad.push([n, at, '不存在的案類']);
  return { bad, size: { reads: reads.size, tops: tops.size, kinds: kinds.size } };
}

function main() {
  const files = JSON.parse(read('scripts/legacy-scripts.json'));
  const outside = new Set(),
    inTests = new Set();
  for (const f of walk('src')) addWords(outside, read(f));
  addWords(outside, read('index.html'));
  for (const f of walk('tests')) if (f.endsWith('.js')) addWords(inTests, read(f));
  const builtin = builtinNames();
  const { bad, size } = checkNames(
    files.map((/** @type {string} */ f) => [f, read(f)]),
    outside,
    inTests,
    builtin,
  );
  // 讀不到內建名稱或案類表時不能當成通過
  if (builtin.size < 3000 || size.kinds < 200 || size.reads < 1000) {
    console.error('名稱檢查沒有跑起來', { builtin: builtin.size, ...size });
    process.exit(1);
  }
  const out = bad.filter(([n]) => !KNOWN[n]).map(([n, at, why]) => at + ' ' + n + '：' + why);
  for (const n of Object.keys(KNOWN)) if (!bad.some((b) => b[0] === n)) out.push(n + '：KNOWN 裡已經用不到，請刪掉');
  if (out.length) {
    console.error(out.join('\n') + '\n名稱檢查：' + out.length + ' 處');
    process.exit(1);
  }
  console.log('名稱檢查通過（' + size.reads + ' 個欄位、' + size.tops + ' 個全域名稱、' + size.kinds + ' 種案類）');
}

module.exports = { checkNames };
if (require.main === module) main();
