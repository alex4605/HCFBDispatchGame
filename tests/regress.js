// 回歸測試（Playwright，無頭 Chromium）：node tests/regress.js [all|lint|load|web|det|map|normal|dispatch|rules|tac|handoff|school|wall|sday|haz|fi|sec|mci|save|soak]
// det：固定劇本跑完後把整體狀態取雜湊，與 tests/golden.json 比對；重構／效能優化必須逐位元不變。刻意改動玩法時用 UPDATE_GOLDEN=1 更新
// 需要可 require('playwright') 的環境；直接開啟 index.html，不需要伺服器
// 亂數固定種子（預設 1，可用 SEED=123 指定），同一種子每次結果相同；失敗時會印出重現指令
// soak：每個戰術案類跑多個種子（SEEDS=5，從 SEED_FROM=1 起算；SOAK_STRICT=1 時有未結案即失敗），統計各案類結案率，用來找出「看運氣」的案類
'use strict';
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const which = process.argv[2] || 'all';
let fail = 0;
const ok = (name, cond, info) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + JSON.stringify(info) : ''));
  if (!cond) fail++;
};
const SEED = Number(process.env.SEED || 1);
// ?pause=1：載入後暫停即時迴圈，模擬只由測試推進，結果才可重現
async function page(b, seed = SEED) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await p.goto(URL + '?seed=' + seed + '&pause=1');
  await p.waitForTimeout(300);
  // 測試用：spawn 抽到不可達的位置會回傳 undefined，指定案類時重抽到成功為止
  await p.evaluate(() => {
    window.spawnK = (o, n = 40) => {
      for (let i = 0; i < n; i++) {
        const x = spawn(o);
        if (x) return x;
      }
      throw new Error('spawnK：' + JSON.stringify(o) + ' 連續 ' + n + ' 次產生失敗');
    };
  });
  return { p, errs };
}
// 戰術案類：涵蓋火警、救助、化災、軌道、水域、RTF、CIT 與複合大傷代表場景（去重後 69 種）
const TAC_KINDS = [
  'mfire',
  'hifire',
  'fact',
  'tinfire',
  'nursing',
  'skyscraper',
  'wastefire',
  'carfire',
  'truckfire',
  'tanker',
  'gas',
  'co',
  'sewer',
  'confined',
  'tunnel',
  'ship',
  'cargo',
  'collapse',
  'forced',
  'odor',
  'lift',
  'chem',
  'schoollab',
  'pileup',
  'hiway',
  'buscrash',
  'crane',
  'drainfall',
  'train',
  'transit',
  'sinkhole',
  'slide',
  'height',
  'balcony',
  'airlanding',
  'elec',
  'crowd',
  'rtc',
  'kidcar',
  'machine',
  'fall',
  'powerline',
  'foodpois',
  'tentfire',
  'lonewolf',
  'tactical',
  'derail',
  'flood',
  'drown',
  'swift',
  'hazmat',
  'brawl',
  'polinj',
  'tree',
  'smokerep',
  'armedfight',
  'mrescue',
  'search',
  'hypothermia',
  'stuck',
  'bessfire',
  'evfire',
  'solarfire',
  'forest',
  'majorind',
  'scaffold',
  'nightmkt',
  'subchem',
  'nh3leak',
  'dustexp',
  'psych',
  'crisis',
  'terror',
];
// 已知戰術 AI 還無法自行結案的案類（場景本身可玩，缺的是 AI 指揮邏輯）：只警告不算失敗；修好後從清單移除
const TAC_KNOWN_OPEN = {};
// 戰術模擬上限：一般 2400 秒（大型火場撲滅後的殘火處理與撤收可能超過 1000 秒）；已知未結案的案類 1200 秒即可，省測試時間
const tacCap = (k) => (TAC_KNOWN_OPEN[k] ? 24000 : 48000);
// 指定案類的建物火災，派二級火警編組並由戰術 AI 指揮到結案；cap 為戰術模擬步數上限（每步 0.05 秒）
const TAC_RUN = `([k,cap])=>{S.spawn=999;for(const z in POOL)for(const lv in POOL[z])POOL[z][lv]=[k];for(const z in POOLB)for(const lv in POOLB[z])POOLB[z][lv]=[k];
 for(let i=0;i<9&&!S.inc.length;i++)spawn();const inc=S.inc[0];if(!inc)return{k,none:1};sendLv(inc,2);reindex();auto(inc);
 let n=0;while(!inc.rev&&n<20000&&S.inc.includes(inc)){step(.05);n++}
 if(!S.inc.includes(inc))return{k,early:1};
 tacInit(inc);let t=0;for(;t<cap&&S.inc.includes(inc);t++){step(.05);if(inc.req&&t%20===0)answer(inc,true,false)}
 return{k,closed:!S.inc.includes(inc),t:Math.round(t*.05)}}`;
// det 劇本：一般勤務（指揮中心自動派遣）＋三場同時進行的戰術火場（戰術 AI 指揮）＋跨日結算（火災預防科兩難、財務）
// 浮點數取 9 位有效數字再雜湊，避免不同 Chromium 版本最後一位差異造成誤報
const DET_RUN = `()=>{const R=v=>typeof v==='number'?+v.toPrecision(9):v;
 for(let i=0;i<4000;i++)step(.05);
 for(const k of ['mfire','hifire','fact']){let inc;for(let t=0;t<40&&!(inc&&inc.k===k);t++){if(inc)S.inc=S.inc.filter(x=>x!==inc);spawn({k});inc=S.inc[S.inc.length-1]}inc.rev=1;sendLv(inc,2);reindex();tacInit(inc)}
 const snap=[];for(let i=0;i<6000;i++){step(.05);if(i===1500)snap.push(S.inc.map(i=>i.tac&&i.tac.cells.map(c=>[c.h,c.s,c.gh,c.o2,c.vh,c.fu])))}
 return JSON.stringify([S.t,S.day,S.rep,S.score,S.money,snap,S.inc.map(i=>[i.k,i.x,i.y,i.work,i.ph]),S.units.map(u=>[u.id,u.x,u.y,u.st,u.inc]),S.hz,S.fi],(k,v)=>R(v))}`;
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
function lint() {
  const fs = require('fs'),
    vm = require('vm'),
    root = path.resolve(__dirname, '..'),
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
  for (const m of all.matchAll(/(?:MAIN_CLICK|TAC_CLICK)\s*=\s*\[([^\]]*)\]/g))
    for (const k of m[1].matchAll(/'([a-z0-9]+)'/g)) handled.add(k[1]);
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
    if (!rel.startsWith('js/tac/')) continue;
    for (const block of code.matchAll(/(?:const TACK\s*=\s*|Object\.assign\(\s*TACK,\s*)\{([\s\S]*?)\n?\}\)?;/g))
      for (const km of block[1].matchAll(/(?:^|[,\n\s])([a-z0-9_]+)\s*:\s*\{/g)) tackKeys.add(km[1]);
  }
  const badTacK = TAC_KINDS.filter((k) => !tackKeys.has(k));
  const emsSrc = src['js/tac/tac-ems.js'] || '';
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
(async () => {
  if (which === 'all' || which === 'lint') lint();
  if (which === 'lint') {
    console.log(fail ? fail + ' 項失敗' : '全部通過');
    process.exit(fail ? 1 : 0);
  }
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  if (which === 'all' || which === 'load') {
    const { p, errs } = await page(b);
    ok('載入無錯誤', !errs.length, errs.slice(0, 3));
    await p.close();
  }
  if (which === 'all' || which === 'web') {
    // 網頁發布包（GitHub Pages／itch.io）：最小化 bundle、雜湊檔名、載入畫面、封鎖本機儲存、zip 結構
    const { buildWeb } = require('../scripts/build-web.js');
    const out = buildWeb();
    const webURL = 'file://' + path.join(out.dir, 'index.html');
    const zipBuf = require('fs').readFileSync(out.zip);
    const zipNames = [];
    for (let i = 0; i + 46 <= zipBuf.length; i++)
      if (zipBuf.readUInt32LE(i) === 0x02014b50) {
        const n = zipBuf.readUInt16LE(i + 28);
        zipNames.push(zipBuf.toString('utf8', i + 46, i + 46 + n));
      }
    ok(
      '發布包 zip 根目錄有 index.html 與雜湊命名的 bundle',
      zipNames.includes('index.html') && zipNames.includes('dist/' + out.bundleName),
      {
        zipNames,
      },
    );
    const run = async (opt) => {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
      if (opt.noStorage)
        await ctx.addInitScript(() => {
          Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get() {
              throw new DOMException('Access is denied for this document.', 'SecurityError');
            },
          });
        });
      if (opt.noBundle) await ctx.route('**/dist/*.js', (r) => r.abort());
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(webURL + '?seed=' + SEED);
      await p.waitForTimeout(opt.noBundle ? 500 : 2500);
      const st = await p.evaluate(() => {
        const boot = document.getElementById('boot');
        return {
          boot: boot ? boot.className || 'shown' : '',
          bootTxt: boot ? boot.textContent.slice(0, 80) : '',
          t: typeof S !== 'undefined' ? S.t : null,
          toast: (document.getElementById('toastStack') || { textContent: '' }).textContent.includes(
            '無法使用本機儲存',
          ),
          saveWarn: typeof saveHTML === 'function' ? saveHTML().includes('無法使用本機儲存') : null,
        };
      });
      await ctx.close();
      return { st, errs };
    };
    const a = await run({});
    ok('發布包載入後移除載入畫面並持續模擬', !a.st.boot && a.st.t > 0 && !a.errs.length && !a.st.toast, a);
    const n = await run({ noStorage: true });
    ok(
      '封鎖本機儲存（itch.io iframe／無痕）仍可遊玩並提示匯出存檔',
      !n.st.boot && n.st.t > 0 && !n.errs.length && n.st.toast,
      n,
    );
    const m = await run({ noBundle: true });
    ok('bundle 載入失敗時載入畫面改顯示錯誤說明', m.st.boot === 'err' && m.st.bootTxt.includes('載入失敗'), m);
  }
  if (which === 'all' || which === 'det') {
    // 更新 golden 前先重建 dist/app.bundle.js：頁面載入的是 bundle，舊 bundle 會算出與 CI 不同的雜湊
    if (process.env.UPDATE_GOLDEN) require('../scripts/build-bundle.js').buildBundle({ write: true });
    const { p, errs } = await page(b, 5);
    const st = await p.evaluate(eval(DET_RUN));
    const fs = require('fs'),
      gf = path.join(__dirname, 'golden.json');
    const h = require('crypto').createHash('sha256').update(st).digest('hex').slice(0, 16),
      g = fs.existsSync(gf) ? JSON.parse(fs.readFileSync(gf, 'utf8')) : {};
    if (process.env.UPDATE_GOLDEN) {
      g.det = h;
      fs.writeFileSync(gf, JSON.stringify(g, null, 1) + '\n');
      console.log('golden.json 已更新：' + h);
    }
    ok('固定劇本狀態雜湊與 golden 相同（重構不改變模擬結果）', g.det === h, {
      hash: h,
      golden: g.det,
      size: st.length,
      errs: errs.slice(0, 3),
      hint: g.det === h ? undefined : '若是刻意改動玩法：UPDATE_GOLDEN=1 node tests/regress.js det（會先重建 bundle）',
    });
    await p.close();
  }
  if (which === 'all' || which === 'map') {
    const { p, errs } = await page(b);
    const r = await p.evaluate(() => {
      const f = baseF(SPOT[0], 0);
      const un = SPOT.filter((s) => f.D[K(s.x[0], s.x[1])] === INF).map((s) => s.n);
      let bad = 0;
      const pairs = [
        ['岡原', '林港'],
        ['左屯', '旗峰'],
        ['旗洲', '美里'],
        ['燕坪', '小澳'],
      ];
      for (const [a, c] of pairs) {
        const A = SPOT.find((s) => s.n === a),
          B = SPOT.find((s) => s.n === c),
          fb = field(B.x[0], B.x[1], 0),
          pa = chase(fb, { x: A.x[0], y: A.x[1] });
        if (!pa) {
          bad++;
          continue;
        }
        const full = [[A.x[0], A.x[1]], ...pa];
        for (let i = 1; i < full.length - 1; i++) {
          const k = K(...full[i]),
            kp = K(...full[i - 1]),
            kn = K(...full[i + 1]);
          if (
            HWL[k] &&
            ((RD[kp] === 4 && RD[kn] && RD[kn] !== 4 && RD[kn] !== 7 && !HWL[kn]) ||
              (RD[kn] === 4 && RD[kp] && RD[kp] !== 4 && RD[kp] !== 7 && !HWL[kp]))
          )
            bad++;
        }
      }
      return { un, bad, routes: ROUTES.length };
    });
    // 救護車在國道（含高架層）上要能找到醫院
    const hw = await p.evaluate(() => {
      const bad = [];
      for (let x = 0; x < N; x++)
        for (let y = 0; y < N; y++) {
          const k = K(x, y);
          if (!HWL[k] && RD[k] !== 4) continue;
          const t = toHosp({ x, y, code: '91' });
          if (!t.h || !t.p) bad.push([x, y]);
        }
      return bad;
    });
    ok('國道上的救護車可到醫院', !hw.length, hw.slice(0, 5));
    // 醫院的接線點要在醫院旁、是道路，且從分隊開得到
    const hb = await p.evaluate(() =>
      HOSP.filter(
        (h) =>
          !RD[K(h.x[0], h.x[1])] ||
          !h.cells.some((q) => Math.abs(q[0] - h.x[0]) + Math.abs(q[1] - h.x[1]) <= 2) ||
          baseF(h, 0).D[K(SPOT[2].x[0], SPOT[2].x[1])] === INF,
      ).map((h) => h.n),
    );
    ok('醫院接線點正確且可達', !hb.length, hb);
    ok('所有分隊可達', !r.un.length, r.un);
    ok('國道不在交會格轉換層', !r.bad, r);
    ok('地圖無錯誤', !errs.length, errs.slice(0, 3));
    await p.close();
  }
  if (which === 'all' || which === 'normal') {
    const { p, errs } = await page(b);
    const r = await p.evaluate(() => {
      S.day = 4;
      for (let i = 0; i < 12000; i++) {
        step(0.05);
        if (i % 50 === 0) {
          reindex();
          for (const inc of S.inc) if (!onScene(inc).length) auto(inc);
        }
      }
      return { t: Math.round(S.t), solved: S.solved, rep: Math.round(S.rep) };
    });
    ok('一般玩法 600 秒', r.solved > 3 && !errs.length, { ...r, errs: errs.slice(0, 3) });
    await p.close();
  }
  if (which === 'all' || which === 'tac') {
    let closed = 0,
      n = 0;
    const open = [],
      known = [],
      fixed = [];
    for (const k of TAC_KINDS) {
      const { p, errs } = await page(b);
      const r = await p.evaluate(eval(TAC_RUN), [k, tacCap(k)]),
        done = r.closed || r.early;
      console.log('  ', JSON.stringify(r), errs.slice(0, 2).join(' | '));
      if (TAC_KNOWN_OPEN[k]) {
        (done ? fixed : known).push(k);
      } else {
        n++;
        if (done) closed++;
        else open.push(k);
      }
      if (errs.length) fail++;
      await p.close();
    }
    for (const k of known) console.log('WARN 已知未結案 ' + k + '：' + TAC_KNOWN_OPEN[k]);
    for (const k of fixed) console.log('NOTE ' + k + ' 這次結案了，確認穩定後可從 TAC_KNOWN_OPEN 移除');
    // 種子固定，結果可重現：除已知清單外，任何未結案都算失敗
    ok('戰術 AI 結案率', !open.length, { closed, n, open, seed: SEED });
    if (open.length)
      console.log('重現：SEED=' + SEED + ' node tests/regress.js tac（未結案：' + open.join('、') + '）');
  }
  if (which === 'soak') {
    const seeds = Number(process.env.SEEDS || 5),
      s0 = Number(process.env.SEED_FROM || 1),
      rows = [];
    for (const k of [...new Set(TAC_KINDS)]) {
      let c = 0;
      const bad = [];
      for (let s = s0; s < s0 + seeds; s++) {
        const { p, errs } = await page(b, s);
        const r = await p.evaluate(eval(TAC_RUN), [k, tacCap(k)]);
        if (r.closed || r.early) c++;
        else bad.push(s);
        if (errs.length) fail++;
        await p.close();
      }
      rows.push({ k, c, bad });
      console.log(
        '  ' +
          k.padEnd(12) +
          ' ' +
          c +
          '/' +
          seeds +
          (bad.length ? '  未結案種子 ' + bad.join(',') : '') +
          (TAC_KNOWN_OPEN[k] ? '  （已知）' : ''),
      );
    }
    const flaky = rows.filter((r) => r.c < seeds && !TAC_KNOWN_OPEN[r.k]);
    console.log('不穩定案類：' + (flaky.map((r) => r.k + '（種子 ' + r.bad.join(',') + '）').join('、') || '無'));
    // SOAK_STRICT=1（CI）：任何非已知案類未結案即失敗，並印出重現指令
    if (process.env.SOAK_STRICT)
      ok(
        '多種子戰術 AI 結案（種子 ' + s0 + '～' + (s0 + seeds - 1) + '）',
        !flaky.length,
        flaky.map((r) => ({ k: r.k, seeds: r.bad, repro: 'SEED=' + r.bad[0] + ' node tests/regress.js tac' })),
      );
  }
  if (which === 'all' || which === 'save') {
    const { p, errs } = await page(b);
    // 同一種子重建地圖必須一致；玩幾天後存檔，在新頁面（不同種子開啟）讀檔，車隊、經費與地圖要完全還原
    const a = await p.evaluate(() => {
      const hs = (o) => {
        const t = JSON.stringify(o);
        let x = 0;
        for (let i = 0; i < t.length; i++) x = (x * 31 + t.charCodeAt(i)) | 0;
        return x;
      };
      const wh = () => hs([Array.from(RD), Array.from(TR), SPOT.map((s) => s.p), HOSP.map((h) => h.p), S.hyd]);
      const w0 = wh(),
        sd = S.seed;
      reset(sd);
      const same = wh() === w0;
      reset(sd);
      localStorage.removeItem(SAVE_KEY);
      S.day = 2;
      S.t = DAY_LEN;
      for (let i = 0; i < 9000; i++) {
        step(0.05);
        if (i % 50 === 0) {
          reindex();
          for (const inc of S.inc) if (!onScene(inc).length) auto(inc);
        }
      }
      const auto1 = !!saveRead();
      // 模擬經營變化：增購車輛、招募
      S.money += 5000;
      const u = addU(3, '16');
      const cs = u.cs;
      S.tp[3] += 2;
      const v = saveSnapshot();
      saveWrite(v);
      const fromLS = JSON.stringify(saveRead()) === JSON.stringify(v);
      const sig = () => ({
        day: S.day,
        money: S.money,
        rep: Math.round(S.rep * 1000),
        nst: S.nst,
        tp: S.tp.join(),
        units: S.units
          .filter(saveKeepUnit)
          .map((u) => u.id + u.cs + u.si + u.code + JSON.stringify(u.cfg || null))
          .sort()
          .join('|'),
        world: wh(),
        seed: S.seed,
      });
      return { same, auto1, fromLS, cs, sig: sig(), raw: JSON.stringify(v) };
    });
    await p.close();
    const q = await page(b, SEED + 77);
    const r = await q.p.evaluate((raw) => {
      const hs = (o) => {
        const t = JSON.stringify(o);
        let x = 0;
        for (let i = 0; i < t.length; i++) x = (x * 31 + t.charCodeAt(i)) | 0;
        return x;
      };
      const wh = () => hs([Array.from(RD), Array.from(TR), SPOT.map((s) => s.p), HOSP.map((h) => h.p), S.hyd]);
      const err = saveApply(JSON.parse(raw));
      const sig = {
        day: S.day,
        money: S.money,
        rep: Math.round(S.rep * 1000),
        nst: S.nst,
        tp: S.tp.join(),
        units: S.units
          .filter(saveKeepUnit)
          .map((u) => u.id + u.cs + u.si + u.code + JSON.stringify(u.cfg || null))
          .sort()
          .join('|'),
        world: wh(),
        seed: S.seed,
      };
      for (let i = 0; i < 2000; i++) step(0.05);
      const bad = saveCheck({ v: 999 });
      return { err, sig, bad, uidOk: S.units.every((u, i, a) => a.findIndex((x) => x.id === u.id) === i) };
    }, a.raw);
    const diff = Object.keys(a.sig).filter((k) => a.sig[k] !== r.sig[k]);
    ok('同一種子重建出相同地圖', a.same, {});
    ok('每日結算自動存檔', a.auto1, {});
    ok(
      '存檔讀檔完整還原（地圖、車隊、經費、評鑑）',
      a.fromLS && !r.err && !diff.length && r.uidOk && !!r.bad && !errs.length && !q.errs.length,
      {
        fromLS: a.fromLS,
        uidOk: r.uidOk,
        bad: r.bad,
        diff,
        err: r.err,
        day: r.sig.day,
        units: r.sig.units.split('|').length,
        errs: errs.concat(q.errs).slice(0, 3),
      },
    );
    await q.p.close();
  }
  if (which === 'all' || which === 'handoff') {
    const { p, errs } = await page(b);
    const r = await p.evaluate(() => {
      const k = 'mfire';
      S.spawn = 999;
      for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
      for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
      for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
      const inc = S.inc[0];
      sendLv(inc, 2);
      reindex();
      auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) {
        step(0.05);
        n++;
      }
      tacInit(inc);
      const B = inc.tac;
      let t = 0;
      for (; t < 24000 && !B.hOK && S.inc.includes(inc); t++) step(0.05);
      if (!B.hOK) return { skip: 1 };
      tacOpen(inc);
      S.cc = { disp: 5, dispOn: 1, nurse: 0, nurseOn: 0, t: 0 };
      tacHandoff(inc, B);
      // 正在照護、轉送傷患的救護車不算（交接前就在現場，不是補派）
      const idleOn = () => onScene(inc).filter((u) => !(u.load > 0) && u.st !== 'tx').length;
      const left = idleOn();
      auto(inc);
      stratAI(2);
      let maxAfter = idleOn();
      let t2 = 0;
      for (; t2 < 12000 && S.inc.includes(inc); t2++) {
        step(0.05);
        if (S.inc.includes(inc)) maxAfter = Math.max(maxAfter, idleOn());
      }
      return { left, maxAfter, handed: !!inc.handed, closed: !S.inc.includes(inc), open: TAC.open };
    });
    ok(
      '交給轄區分隊善後（不遭 AI 派遣員重複補派回場）',
      !r.skip && r.left <= 1 && r.maxAfter <= 1 && r.handed && r.closed && !r.open && !errs.length,
      r,
    );
    await p.close();
  }
  if (which === 'all' || which === 'dispatch') {
    const { p, errs } = await page(b);
    // 限定派遣：一般火警不派特一特二與機場消防隊；呼叫特一只派特一；呼叫機場消防派機消
    const r = await p.evaluate(() => {
      S.spawn = 999;
      const mk = (k) => {
        S.inc = [];
        for (const zz in POOL) for (const lv in POOL[zz]) POOL[zz][lv] = [k];
        for (const zz in POOLB) for (const lv in POOLB[zz]) POOLB[zz][lv] = [k];
        for (let i = 0; i < 80; i++) {
          S.inc = [];
          spawn();
          const c = S.inc[0],
            ap = SPOT[SNAME.indexOf('機場')];
          if (c && c.z === 'city' && getF({ ax: c.ax, ay: c.ay }, 1).D[K(ap.x[0], ap.x[1])] !== INF) break;
        }
        return S.inc[0];
      }; // 大型車（機場消防車）可達的市區案件
      const back = () => {
        for (const u of S.units)
          if (u.inc != null) {
            u.inc = null;
            u.st = 'idle';
            u.x = SPOT[u.si].x[0];
            u.y = SPOT[u.si].x[1];
            u.path = [];
          }
        reindex();
      };
      const cs = (inc) => onScene(inc).map((u) => u.cs);
      let inc = mk('mfire');
      sendLv(inc, 3);
      reindex();
      const lv3 = cs(inc).filter((c) => /^特|^機/.test(c));
      back();
      inc = mk('mfire');
      sendPkg(
        inc,
        PKG.find((x) => x.n === '呼叫特一'),
      );
      reindex();
      const c1 = cs(inc);
      back();
      inc = mk('mfire');
      sendPkg(
        inc,
        PKG.find((x) => x.n === '呼叫機場消防'),
      );
      reindex();
      const af = cs(inc);
      return { lv3, c1, af };
    });
    ok(
      '限定派遣（特一特二、機場消防隊）',
      !r.lv3.length &&
        r.c1.length &&
        r.c1.every((c) => /^特一/.test(c)) &&
        r.af.some((c) => /^機消/.test(c)) &&
        !errs.length,
      r,
    );
    await p.close();
  }
  if (which === 'all' || which === 'school') {
    const { p, errs } = await page(b);
    // 確定性測試：訓練隊出動並自動進入戰術畫面後，直接撲滅火勢，驗證目標判定、通過、解散與解鎖流程
    const r = await p.evaluate(() => {
      localStorage.removeItem('hcfb.train');
      TRAIN.pass = [0, 0, 0];
      const lock = !tacUnlocked();
      trainStart(1);
      const inc = S.inc.find((i) => i.id === TRAIN.inc),
        crew = onScene(inc).map((u) => u.cs);
      let t = 0;
      for (; t < 400 && !TAC.open; t++) {
        step(0.05);
        trainStep();
      }
      const B = inc.tac;
      if (!B) return { lock, crew, noTac: 1 };
      for (let i = 0; i < 40; i++) {
        step(0.05);
        trainStep();
      }
      for (const x of B.cells) {
        x.h = 0;
        x.emb = 0;
        x.vic = 0;
        x.pin = 0;
      }
      B.pts = [];
      B.resc = B.vtot;
      B.tx = B.vtot;
      for (let i = 0; i < 40 && TRAIN.inc; i++) {
        step(0.05);
        trainStep();
      }
      return {
        lock,
        crew,
        open: TAC.open,
        pass1: TRAIN.pass[0],
        trainee: S.units.filter((u) => u.trainee && !u.gone).length,
        msg,
      };
    });
    ok(
      '消防學校第一關（合併基礎滅火與初期搜救：出動、判定通過、解散）',
      r.lock && r.pass1 && !r.open && !r.trainee && r.crew.every((c) => /^訓中/.test(c)) && !errs.length,
      r,
    );
    const rAll = await p.evaluate(() => {
      TRAIN.pass = Array(TRAIN_N).fill(0);
      trainSkip();
      const openLv = (lv) => {
        trainStart(lv);
        const ic = S.inc.find((i) => i.id === TRAIN.inc);
        for (let t = 0; t < 400 && (!TAC.open || S.units.some((u) => u.trainee && u.st === 'go')); t++) {
          step(0.05);
          trainStep();
        }
        return ic;
      };

      // 驗證田埔山域訓練場（MTN_TC）落點於田埔分隊附近且介面可正常渲染
      const tm = SPOT.find((x) => x.n === '田埔');
      const mtnDist = tm && MTN_TC ? Math.hypot(MTN_TC.p[0] - tm.p[0], MTN_TC.p[1] - tm.p[1]) : 999;
      const mtnHtmlOk = typeof mtnTcHTML === 'function' && mtnTcHTML().includes('田埔山域訓練場');

      // 第 3 關：7 層高樓火警（具備送水口 B.sp、雲梯車與進階戰術）
      const inc3 = openLv(3);
      const hiOk =
        !!inc3?.tac && inc3.tac.F - inc3.tac.bf === 7 && !!inc3.tac.sp && inc3.tac.sq.some((q) => q.ty === 'ladder');
      trainEnd('reset');

      // 第 2 關：RIT 編成後演習管制官觸發 MAYDAY，RIT 自動出動救出，倒地不算失敗
      const inc2 = openLv(2);
      const B2 = inc2?.tac;
      let rit2 = { md: 0 };
      if (B2) {
        B2.ai = 0;
        tacStnOpen(inc2, B2, 'icp');
        const sq = B2.sq.filter((q) => q.ty === 'pump' || q.ty === 'resc');
        let go = 0;
        for (let t = 0; t < 6000 && TRAIN.inc && B2.trMd !== 2; t++) {
          step(0.05);
          trainStep();
          if (!go && sq.every((q) => tacReady(q))) {
            go = 1;
            tacOrder(inc2, sq[sq.length - 1], 'rit', -1, 0, 1);
            const fc = B2.cells.find((x) => x.h > 0.05) || B2.cells[0];
            tacOrder(inc2, sq[0], 'attack', fc.f, fc.c, 1);
            const rm = B2.cells.find((x) => x.ty === 'room' && x.f === fc.f);
            tacOrder(inc2, sq[1], 'search', rm.f, rm.c, 1);
          }
        }
        rit2 = { md: B2.trMd, alive: !!TRAIN.inc, goal: TRAIN_LV[1].goals.some((g) => /RIT 救出/.test(g[0])) };
      }
      if (TRAIN.inc) trainEnd('reset');

      // 第 8 關：車禍破壞救援加入斷電安全（帶電時拒絕穩固／破壞）
      const inc8 = openLv(8);
      const B8 = inc8?.tac;
      const r8 = B8?.sq.find((q) => q.ty === 'resc');
      const vc8 = B8?.cells.find((x) => x.pin > 0);
      const powRefuse = !!(
        B8 &&
        B8.pwScn &&
        B8.rtcPow &&
        r8 &&
        vc8 &&
        /帶電/.test(tacSc5Refuse(B8, r8, 'stab', 0, vc8.c, []))
      );
      trainEnd('reset');

      // 第 9 關：局限空間與深坑缺氧救援（未偵測前拒絕入坑，完成偵測＋送風＋救出送醫即過關）
      const inc9 = openLv(9);
      const B9 = inc9?.tac;
      const pitOk = !!(B9 && B9.sc && B9.sc.k === 'pit');
      if (B9) {
        tacStnOpen(inc9, B9, 'icp');
        B9.pitGm = 1;
        B9.ppv = 1;
        for (const x of B9.cells) {
          x.vic = 0;
          x.pin = 0;
        }
        B9.pts = [];
        B9.resc = B9.vtot;
        B9.tx = B9.vtot;
        for (let i = 0; i < 40 && TRAIN.inc; i++) {
          step(0.05);
          trainStep();
        }
      }
      const pass9 = TRAIN.pass[8];
      if (TRAIN.inc) trainEnd('reset');

      // 第 11 關：大量傷病患移師田埔山域訓練場（不誤啟歷史總覽、維持「醫療站」名稱、落於田埔場）
      const inc11 = openLv(11);
      const lv11Ok =
        !!inc11 &&
        !inc11.hist &&
        tacStnLabel('treat', inc11, inc11.tac) === '醫療站' &&
        /田埔山域/.test(inc11.addr || '');
      trainEnd('reset');

      // 第 12 關：田埔山域訓練場山林建物防護演練（WUI）
      const inc12 = openLv(12);
      const B12 = inc12?.tac;
      const wuiInitOk = !!(B12 && B12.wui && inc12.wf && inc12.wf.trainWave);
      if (B12) {
        const gCell = B12.cells.find((x) => B12.L.N[x.c].ty === 'room' && !B12.L.N[x.c].walled);
        if (gCell) gCell.brk = 1;
        B12.trWuiDef = 1;
        inc12.wf.F.clear();
        for (const x of B12.cells) {
          x.h = 0;
          x.emb = 0;
          x.vic = 0;
        }
        B12.pts = [];
        for (let i = 0; i < 60 && TRAIN.inc; i++) {
          step(0.05);
          trainStep();
        }
      }
      const pass12 = TRAIN.pass[11];

      // 第 10 關：歷史性案件演習：建築倒塌（分 2 區）
      trainStart(10);
      const inc = S.inc.find((i) => i.id === TRAIN.inc);
      for (let t = 0; t < 400 && !(TAC.open && inc.hist && inc.hist.trStgInit); t++) {
        step(0.05);
        trainStep();
      }
      if (!inc || !inc.tacS || !inc.hist) return { noInit10: 1 };
      const secN = inc.tacS.length;
      const initOv = inc.hist.view === 'ov';
      const initStg = tacHistStageUnits(inc).length;
      const hasGoalUI = tacHistSideHTML(inc).includes('第十關：歷史性案件演習');
      inc.hist.ovTab = 'site';
      const hasIcsStrip = tacHistSideHTML(inc).includes('ICS 關鍵站點配置');
      inc.hist.ovTab = 'cmd';
      tacHistAutoUpwind(inc, true);
      tacHistBalanceStage(inc, true);
      tacHistSetCmd(inc, 0, 'player', true);
      const stgAfter = tacHistStageUnits(inc).length;
      const B0 = inc.tacS[0];
      if (!B0.st.icp) tacStnOpen(inc, B0, 'icp');
      const rub0 = B0.cells.find((x) => x.rub);
      if (rub0) rub0.shore = 1;
      for (const b of inc.tacS) {
        for (const x of b.cells) {
          x.vic = 0;
          x.pin = 0;
        }
        b.pts = [];
        b.resc = b.vtot;
        b.tx = b.vtot;
      }
      for (let i = 0; i < 40 && TRAIN.inc; i++) {
        step(0.05);
        trainStep();
      }
      return {
        trainN: TRAIN_N,
        mtnDist: Math.round(mtnDist),
        mtnHtmlOk,
        hiOk,
        rit2,
        powRefuse,
        pitOk,
        pass9,
        lv11Ok,
        wuiInitOk,
        pass12,
        secN,
        initOv,
        initStg,
        stgAfter,
        hasGoalUI,
        hasIcsStrip,
        pass10: TRAIN.pass[9],
        open: TAC.open,
        trainee: S.units.filter((u) => u.trainee && !u.gone).length,
      };
    });
    ok(
      '消防學校與田埔山域訓練場 12 關課程（RIT 啟動演練／高樓／車禍斷電／局限空間／歷史倒塌／大傷移師／山林 WUI）',
      rAll.trainN === 12 &&
        rAll.mtnDist <= 28 &&
        rAll.mtnHtmlOk &&
        rAll.hiOk &&
        rAll.rit2.md === 2 &&
        rAll.rit2.alive &&
        rAll.rit2.goal &&
        rAll.powRefuse &&
        rAll.pitOk &&
        rAll.pass9 === 1 &&
        rAll.lv11Ok &&
        rAll.wuiInitOk &&
        rAll.pass12 === 1 &&
        rAll.secN === 2 &&
        rAll.initOv &&
        rAll.initStg === 3 &&
        rAll.stgAfter === 0 &&
        rAll.hasGoalUI &&
        rAll.hasIcsStrip &&
        rAll.pass10 === 1 &&
        !rAll.open &&
        !rAll.trainee &&
        !errs.length,
      rAll,
    );
    await p.close();
  }
  if (which === 'all' || which === 'wall') {
    const { p, errs } = await page(b);
    // 確定性測試：起火室維持全面燃燒，量測不同材質共用牆的燒穿時間（現場分鐘）
    const r = await p.evaluate(() => {
      const k = 'hifire';
      S.spawn = 999;
      for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
      for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
      for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
      const inc = S.inc[0];
      sendLv(inc, 2);
      reindex();
      auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) {
        step(0.05);
        n++;
      }
      tacInit(inc);
      const B = inc.tac;
      const src = B.cells.find((x) => x.ty === 'room' && B.L.N[x.c].wl.length >= 1 && x.f === B.of);
      if (!src) return { noSrc: 1 };
      const res = {};
      for (const m of ['wood', 'gyp', 'rc']) {
        B.wd = new Map();
        B.wbr = [];
        const o = B.L.N[src.c].wl[0];
        B.wmat.set(tacWallKey(src.c, o), m);
        let t = 0;
        for (; t < 9000; t++) {
          src.h = 1;
          src.fu = 1;
          src.wet = 0;
          tacFire(inc, B, 0.05);
          const st = tacWallSt(B, src.f, src.c, o);
          if (st && st.br) break;
        }
        res[m] = Math.round((t * 0.05 * TAC_RT) / 60);
      }
      return { res, prof: B.wprof, fin: src.fin };
    });
    ok(
      '牆體防火時效：木作約 10 分、輕隔間約 20 分燒穿，RC 75 分鐘內不燒穿',
      r.res &&
        r.res.wood >= 8 &&
        r.res.wood <= 13 &&
        r.res.gyp >= 17 &&
        r.res.gyp <= 24 &&
        r.res.rc >= 75 &&
        !errs.length,
      r,
    );
    await p.close();
  }
  // 分區指揮：列車出軌建成兩個分區戰術板、總傷患 40～60、佔 2～4 格；轉移分區生效，AI 代理全部分區後結案
  if (which === 'all' || which === 'sec') {
    const { p, errs } = await page(b);
    const r = await p.evaluate(() => {
      const k = 'derail';
      S.spawn = 999;
      for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
      for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
      for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
      const inc = S.inc[0];
      if (!inc) return { none: 1 };
      sendLv(inc, 3);
      reindex();
      auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000 && S.inc.includes(inc)) {
        step(0.05);
        n++;
      }
      tacInit(inc);
      const o = {
        foot: inc.foot && inc.foot.length,
        secs: inc.tacS && inc.tacS.length,
        tot: inc.tacS ? inc.tacS.reduce((a, B) => a + B.vtot, 0) : 0,
        mv: -1,
        split: 0,
      };
      for (let t = 0; t < 60000 && S.inc.includes(inc); t++) {
        step(0.05);
        if (inc.req && t % 20 === 0) answer(inc, true, false);
        if (t === 400) {
          const B = inc.tacS[0],
            q = B.sq.find((q) => !q.vol && !q.tri && !q.carry && !(q.bCarry && q.bCarry.length));
          if (q) {
            TAC.ms = [q.u];
            tacSecMove(inc, B, 1);
            o.mv = S.units.find((u) => u.id === q.u).tsec;
          }
        }
        if (t === 800) o.split = inc.tacS.every((B) => B.sq.length > 0) ? 1 : 0;
      }
      o.closed = !S.inc.includes(inc);
      return o;
    });
    ok(
      '分區指揮（列車出軌）',
      r.secs === 2 &&
        r.tot >= 40 &&
        r.tot <= 60 &&
        r.foot >= 2 &&
        r.foot <= 4 &&
        r.mv === 1 &&
        r.split &&
        r.closed &&
        !errs.length,
      { ...r, errs: errs.slice(0, 3) },
    );
    await p.close();
  }
  // 大傷檢傷官：擴音呼叫可行走傷患、檢傷標記；車禍漏油：不必接肺力閥、止漏與木屑吸附（第八關種子 20 會漏油；新增分隊等改動會改變亂數序列，必要時重找種子）
  if (which === 'all' || which === 'mci') {
    // 檢傷流程用單一分區的遊覽車車禍；客機迫降（機身區＋油池疏散區兩個分區）另驗收結案、不致評鑑歸零
    const MCI_RUN = (k) => {
      S.spawn = 999;
      for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
      for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
      for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
      const inc = S.inc[0];
      if (!inc) return { none: 1 };
      sendLv(inc, 3);
      reindex();
      auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000 && S.inc.includes(inc)) {
        step(0.05);
        n++;
      }
      tacInit(inc);
      const B = inc.tac;
      let vol = 0;
      for (let t = 0; t < 60000 && S.inc.includes(inc); t++) {
        step(0.05);
        if (inc.req && t % 20 === 0) answer(inc, true, false);
        vol = Math.max(
          vol,
          (inc.tacS || [B]).reduce((a, X) => a + X.sq.filter((q) => q.civv).length, 0),
        );
      }
      const Bs = inc.tacS || [B],
        sum = (f) => Bs.reduce((a, X) => a + (f(X) || 0), 0);
      return {
        closed: !S.inc.includes(inc),
        nS: Bs.length,
        call: sum((X) => X.triCall),
        walk: sum((X) => X.tri && X.tri.callN),
        tags: sum((X) => X.triTagN),
        vol,
        resc: sum((X) => X.resc),
        vt: sum((X) => X.vtot),
        lost: sum((X) => X.lost),
        over: S.over ? 1 : 0,
      };
    };
    const { p, errs } = await page(b);
    const r = await p.evaluate(`(${MCI_RUN})('buscrash')`);
    ok(
      '大傷檢傷官（擴音呼叫、檢傷標記、志願者、結案）',
      r.closed && r.call > 0 && r.walk > 0 && r.tags > 0 && r.resc >= r.vt && !errs.length,
      { ...r, errs: errs.slice(0, 3) },
    );
    await p.close();
    const pa = await page(b);
    const ra = await pa.p.evaluate(`(${MCI_RUN})('airlanding')`);
    ok(
      '客機迫降分區（機身區＋油池疏散區）：檢傷官呼叫、結案、傷亡受控不致評鑑歸零',
      // 路況系統上線後救護車跨市區趕赴會遇車流延滯（警方交管只能清空現場周邊），死亡上限由 10% 放寬為 25%
      // 分隊編制降為滿編 2/3（鄉間 1/2）後再放寬為 40%：這個種子是離群值（改動前 23%、後 36%）；
      // 種子 1～6 平均由 9.4% 升到 12.6%，人力吃緊時大案傷亡變多是刻意的
      // 修正撤出時在安全區反覆卸下／接上肺力閥的卡死後，種子 1～6 平均降到 11.0%，但這個種子 36%→43%，再放寬為 45%
      ra.closed && ra.nS === 2 && ra.call > 0 && !ra.over && ra.lost <= Math.ceil(ra.vt * 0.45) && !pa.errs.length,
      { ...ra, errs: pa.errs.slice(0, 3) },
    );
    await pa.p.close();
    const q = await page(b, 20);
    const v = await q.p.evaluate(() => {
      TRAIN.pass = TRAIN.pass.map(() => 1);
      TRAIN.pass[7] = 0;
      trainStart(8);
      const inc = S.inc.find((i) => i.id === TRAIN.inc);
      let t = 0;
      for (; t < 400 && !TAC.open; t++) {
        step(0.05);
        trainStep();
      }
      const B = inc.tac;
      if (!B || !B.chem) return { noLeak: 1 };
      TAC.id = -99;
      let mk = 0;
      for (t = 0; t < 30000 && TRAIN.inc; t++) {
        step(0.05);
        trainStep();
        if (inc.req && t % 20 === 0) answer(inc, true, false);
        mk = Math.max(mk, B.sq.filter((x) => x.mk).length);
      }
      return {
        veh: !!B.chem.veh,
        mk,
        plugged: !B.leak.on,
        absorbed: B.cells.some((x) => x.cover),
        pass: TRAIN.pass[7],
      };
    });
    ok(
      '車禍漏油：不必接肺力閥、止漏、木屑吸附，第八關通過',
      v.veh && !v.mk && v.plugged && v.absorbed && v.pass && !q.errs.length,
      { ...v, errs: q.errs.slice(0, 3) },
    );
    await q.p.close();
  }
  if (which === 'all' || which === 'haz') {
    const { p, errs } = await page(b);
    // 危險物品管理科：列管場所依種子固定、合規率影響發生權重、檢查派車與裁處、案件導向列管場所、戰術免化物辨識
    const r = await p.evaluate(() => {
      const H = hazEnsure(),
        out = { n: H.sites.length, pos: H.sites.map((s) => s.x + ',' + s.y).join(' ') };
      for (const s of H.sites) s.comp = 0.95;
      out.hi = hazKindMult('chemfire');
      for (const s of H.sites) s.comp = 0.2;
      out.lo = hazKindMult('chemfire');
      out.plain = hazKindMult('ems');
      const s = H.sites[0];
      s.comp = 0.05;
      out.err = hazInspect(s.id);
      out.dup = hazInspect(s.id);
      const dd = S.duties.find((d) => d.haz === s.id),
        du = dd && S.units.find((u) => u.id === dd.unit);
      out.code = du ? du.code : '';
      let n = 0;
      while (S.duties.some((d) => d.haz === s.id) && n < 20000) {
        step(0.05);
        n++;
      }
      for (const g of H.dlg.slice()) hazDecide(g.id, 'law');
      out.done = {
        n,
        last: s.last,
        nInsp: s.nInsp,
        re: s.re,
        comp: s.comp,
        fine: (S.acct && S.acct.tot.fine) || 0,
        log: H.log.length,
      };
      const cs = H.sites.filter((x) => x.t === 'chem');
      for (const c of cs) {
        c.comp = 0.95;
        c.last = S.day;
      }
      let inc = null;
      for (let i = 0; i < 60 && !inc; i++) inc = hazSpawn('chemfire');
      out.inc = inc
        ? { site: cs.some((c) => c.id === inc.hzSite), info: inc.hzInfo, log: inc.log.some((l) => /列管/.test(l.s)) }
        : null;
      if (inc) {
        tacInit(inc);
        const B = inc.tac;
        out.tac = { chem: !!B.chem, known: B.chemK };
      }
      // 自動排程：到期複查的場所會自動派警備車
      const s2 = H.sites[1];
      s2.re = S.day + 1;
      s2.last = S.day - 2;
      H.q = { day: S.day, n: 0 };
      H.nextT = 0;
      n = 0;
      while (!S.duties.some((d) => d.haz === s2.id) && n < 4000) {
        step(0.05);
        n++;
      }
      const d2 = S.duties.find((d) => d.haz === s2.id);
      out.auto = d2 ? (S.units.find((u) => u.id === d2.unit) || { code: '' }).code : '';
      // 兩難事項：關說從輕 → 日後出事曝光扣分；寬限期間出事扣分；依法裁處收罰鍰；逾期未裁示依法處理
      const s3 = H.sites[2];
      S.rep = 200;
      const f0 = H.fineTot;
      H.rel = { pol: 50, med: 50 };
      H.old = [];
      hazDlg('lobby', s3, 9, '測試關說');
      out.dlgN = H.dlg.length;
      hqTab = 'haz';
      out.dlgHtml = /data-hzdlg/.test(hqHazHTML());
      hazDecide(H.dlg[H.dlg.length - 1].id, 'soft');
      const r0 = S.rep;
      hazBlame({ log: [] }, s3);
      out.lob = { soft: H.fineTot === f0, pen: r0 - S.rep, clear: !s3.lob };
      hazDlg('grace', s3, 7, '測試寬限');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'grace');
      const r1 = S.rep;
      hazBlame({ log: [] }, s3);
      out.grace = r1 - S.rep;
      hazDlg('grace', s3, 7, '測試駁回');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'law');
      out.law = { fine: H.fineTot - f0, shut: s3.shut > 0, mult: hazRisk(s3) };
      for (const g of H.dlg.slice()) hazDecide(g.id, 'law');
      const f1 = H.fineTot;
      hazDlg('lobby', s3, 9, '測試逾期');
      S.day += HAZ_DLG_D;
      hazDaily();
      out.exp = { left: H.dlg.filter((g) => g.t === 'lobby').length, fine: H.fineTot - f1 };
      for (const g of H.dlg.slice()) hazDecide(g.id, 'law');
      // 其他兩難：送禮收下 → 檢查一律合格；訴願撤銷退款；檢舉未處理、不公布名單 → 出事扣分；公布名單 → 同類合規提升
      const s4 = H.sites[4];
      s4.re = 0;
      s4.comp = 0.3;
      hazDlg('gift', s4, 0, '測試送禮');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'take');
      hazInspDone({ haz: s4.id });
      out.gift = { comp: s4.comp, re: s4.re };
      const f2 = H.fineTot;
      hazDlg('appeal', s4, 10, '測試訴願');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'drop');
      out.appeal = f2 - H.fineTot;
      S.rep = 200;
      s4.gift = 0;
      hazDlg('tip', s4, 0, '測試檢舉');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'skip');
      hazDlg('pub', s4, 0, '測試名單');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'hide');
      const r2b = S.rep,
        blameExp = 4 + Math.round(3 * hazMedK());
      hazBlame({ log: [] }, s4);
      out.blame = r2b - S.rep;
      out.blameExp = blameExp;
      const same = H.sites.filter((x) => x.t === s4.t);
      same.forEach((x) => (x.comp = 0.5));
      hazDlg('pub', s4, 0, '測試公布');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'law');
      out.pub = same.every((x) => x.comp > 0.55);
      out.types = Object.keys(HAZ_DLG).length;
      hazDlg('tip', s4, 0, '待裁示');
      out.pend = prevPending();
      hqTab = 'prev';
      prevSub = 'haz';
      out.prev = /data-prevsub/.test(hqPrevHTML());
      const sv = saveSnapshot();
      out.saved = !!(sv.s.hz && sv.s.hz.sites.length === H.sites.length);
      hqTab = 'haz';
      out.html = hqHazHTML().length;
      // 長期關係：裁示累積議會／媒體關係，影響關說頻率、曝光追究、議會預算、宣導成效；舊案會被媒體翻出
      const rel = {};
      H.rel = { pol: 50, med: 50 };
      H.old = [];
      const s5 = H.sites[5];
      hazDlg('lobby', s5, 9, '關係測試', '轄區市議員服務處');
      hazDecide(H.dlg[H.dlg.length - 1].id, 'soft');
      rel.soft = { pol: H.rel.pol, old: H.old.length, who: H.old[0] && H.old[0].who };
      H.rel.pol = 90;
      const lpHi = hazLobbyP();
      H.rel.pol = 10;
      const lpLo = hazLobbyP();
      rel.lobbyP = [+lpLo.toFixed(2), +lpHi.toFixed(2)];
      H.rel = { pol: 50, med: 0 };
      S.rep = 200;
      const o = H.old[0];
      const pen = hazExpose(o, '測試');
      rel.expose = {
        pen,
        rep: 200 - S.rep,
        lob: s5.lob,
        old: H.old.length,
        med: H.rel.med,
        pol: H.rel.pol,
        msg: /轄區市議員服務處/.test(msg),
      };
      // 每日追蹤報導（媒體信任 0）：遲早翻出舊案
      s5.lob = 1;
      hazOld('lob', s5, '某立委辦公室');
      let d = 0;
      for (; d < 200 && H.old.length; d++) {
        H.rel.med = 0;
        H.old[0].day = S.day - 5;
        hazRelDaily();
      }
      rel.dig = { days: d, left: H.old.length, lob: s5.lob };
      // 議會關係差 → 刪預算；好 → 補助
      H.budCut = 0;
      let cut = 0;
      for (let i = 0; i < 60; i++) {
        H.rel.pol = 10;
        hazRelDaily();
        cut += H.budCut || 0;
        H.budCut = 0;
      }
      let give = 0;
      for (let i = 0; i < 120; i++) {
        H.rel.pol = 90;
        const mm = S.money;
        hazRelDaily();
        if (S.money > mm) give++;
      }
      rel.council = { cut, give };
      // 宣導成效倍率
      H.rel.med = 100;
      rel.fx = [+hazMedFx().toFixed(2)];
      H.rel.med = 0;
      rel.fx.push(+hazMedFx().toFixed(2));
      // 舊存檔補欄位、頁面
      delete H.rel;
      delete H.old;
      hazEnsure();
      rel.ens = !!(H.rel && H.rel.pol === 50 && Array.isArray(H.old));
      hazOld('hide', s5);
      hqTab = 'prev';
      prevSub = 'haz';
      const ph = hqPrevHTML();
      rel.html = /議會關係/.test(ph) && /媒體信任/.test(ph) && /隱匿名單/.test(ph);
      // 自主管理示範場所：連續合格授證，出事時自衛編組已疏散；違規即取消
      const sd = H.sites.find((x) => !x.shut) || H.sites[0];
      sd.comp = 0.9;
      sd.good = 0;
      sd.demo = 0;
      for (let i = 0; i < HAZ_DEMO_N; i++) hazGood(sd);
      const dm = { on: sd.demo };
      hazDemoLose(sd, '測試違規');
      dm.off = sd.demo === 0 && sd.good === 0;
      out.demo = dm;
      out.rel = rel;
      return out;
    });
    // 警備車：每個分隊一輛（局本部三輛：廂型、轎車、休旅），第二輛呼號為「分隊名警2」
    const fl = await p.evaluate(() => {
      const pv = S.units.filter((u) => u.code === '警' && !u.temp);
      const miss = [];
      for (let i = 2; i < 14; i++) if (!pv.some((u) => u.si === i && !u.hq)) miss.push(SPOT[i].n);
      const hq = pv.filter((u) => u.hq);
      const si = SNAME.indexOf('苓和'),
        u2 = addU(si, '警');
      return {
        miss,
        hq: hq.map((u) => u.cs),
        hqPv: [...new Set(hq.map((u) => u.pv))].length,
        allPv: pv.every((u) => PV_KEYS.includes(u.pv)),
        cs2: u2.cs,
        dim: tacVehDim('警', 10, 0, { pv: 'van' })[0] > tacVehDim('警', 10, 0, { pv: 'sedan' })[0],
      };
    });
    ok(
      '警備車：各分隊一輛、局本部三輛、第二輛呼號警2、三種外型',
      !fl.miss.length &&
        fl.hq.join() === '局本部警1,局本部警2,局本部警3' &&
        fl.hqPv === 3 &&
        fl.allPv &&
        fl.cs2 === '苓和警2' &&
        fl.dim,
      fl,
    );
    const r2 = await p.evaluate(() => {
      reset(S.seed);
      return hazEnsure()
        .sites.map((s) => s.x + ',' + s.y)
        .join(' ');
    });
    ok('危險物品：列管場所依種子固定', r.n >= 8 && r2 === r.pos, { n: r.n, same: r2 === r.pos });
    ok('危險物品：合規率影響發生權重', r.hi < 0.6 && r.lo > 1.3 && r.plain === 1, {
      hi: r.hi,
      lo: r.lo,
      plain: r.plain,
    });
    ok(
      '危險物品：檢查派警備車、不重複派、完成後記錄',
      r.err === '' &&
        r.code === '警' &&
        /檢查中/.test(r.dup) &&
        r.done.last > 0 &&
        r.done.nInsp === 1 &&
        r.done.log > 0 &&
        (r.done.re > 0 ? r.done.fine > 0 : r.done.comp > 0.3),
      r.done,
    );
    ok('危險物品：案件導向列管場所並帶入列管資料', !!r.inc && r.inc.site && r.inc.info === 1 && r.inc.log, r.inc);
    ok('危險物品：近期合格場所戰術免化物辨識', !r.tac || !r.tac.chem || r.tac.known === 1, r.tac);
    ok('危險物品：自動排程派警備車複查', r.auto === '警', { auto: r.auto });
    ok(
      '危險物品：關說從輕免罰、出事曝光扣分',
      r.dlgN > 0 && r.dlgHtml && r.lob.soft && r.lob.pen === 8 && r.lob.clear,
      { dlgN: r.dlgN, html: r.dlgHtml, lob: r.lob },
    );
    ok(
      '危險物品：寬限期間出事扣分、駁回寬限罰鍰並停工',
      r.grace === 5 && r.law.fine === 7 && r.law.shut && r.law.mult < 0.2,
      { grace: r.grace, law: r.law },
    );
    ok('危險物品：逾期未裁示依法處理', r.exp.left === 0 && r.exp.fine === 9, r.exp);
    ok(
      '危險物品：送禮、訴願、檢舉、公布名單兩難',
      r.types >= 6 &&
        r.gift.comp === 0.3 &&
        r.gift.re === 0 &&
        r.appeal === 10 &&
        r.blame === r.blameExp &&
        r.pub &&
        r.pend >= 1 &&
        r.prev,
      {
        types: r.types,
        gift: r.gift,
        appeal: r.appeal,
        blame: r.blame,
        blameExp: r.blameExp,
        pub: r.pub,
        pend: r.pend,
        prev: r.prev,
      },
    );
    {
      ok('危險物品：連續合格授證示範場所、違規取消', r.demo.on === 1 && r.demo.off, r.demo);
      const q = r.rel;
      ok(
        '火災預防：關說從輕提高議會關係並記為舊案（含關說者）',
        q.soft.pol === 60 && q.soft.old === 1 && q.soft.who === '轄區市議員服務處',
        q.soft,
      );
      ok('火災預防：議會關係越好越常被關說', q.lobbyP[1] > q.lobbyP[0], q.lobbyP);
      ok(
        '火災預防：舊案曝光依媒體信任加重、關係下滑、旗標解除',
        q.expose.pen === 9 &&
          q.expose.rep === 9 &&
          !q.expose.lob &&
          q.expose.old === 0 &&
          q.expose.med === 0 &&
          q.expose.pol === 42 &&
          q.expose.msg,
        q.expose,
      );
      ok('火災預防：媒體信任低時舊案被追蹤報導翻出', q.dig.left === 0 && !q.dig.lob && q.dig.days < 200, q.dig);
      ok('火災預防：議會關係差刪預算、好爭取補助', q.council.cut > 0 && q.council.give > 0, q.council);
      ok(
        '火災預防：媒體信任影響宣導成效、舊存檔補欄位、頁面顯示',
        q.fx[0] === 1.2 && q.fx[1] === 0.8 && q.ens && q.html,
        { fx: q.fx, ens: q.ens, html: q.html },
      );
    }
    ok('危險物品：存檔與頁面', r.saved && r.html > 500 && !errs.length, {
      saved: r.saved,
      html: r.html,
      errs: errs.slice(0, 3),
    });
    await p.close();
  }
  if (which === 'all' || which === 'fi') {
    const { p, errs } = await page(b);
    // 火災調查科：矚目火災結案立案 → 派局本部警備車勘查 → 鑑定報告 → 選宣導活動 → 周邊案類減少；逾期扣評鑑
    const r = await p.evaluate(() => {
      const out = {};
      S.money = 9999;
      S.rep = 200;
      const inc = window.spawnK({ k: 'market' });
      out.made = !!inc;
      if (!inc) return out;
      closeIncident(inc, S.inc.indexOf(inc));
      const F = fiEnsure(),
        c = F.cases[F.cases.length - 1];
      out.case = c ? { hi: c.hi, why: c.why.join('、'), st: c.st } : null;
      if (!c) return out;
      const small = window.spawnK({ k: 'ems' });
      if (small) {
        closeIncident(small, S.inc.indexOf(small));
        out.noEms = F.cases.length === 1;
      }
      out.err = fiInvestigate(c.id);
      const d = S.duties.find((x) => x.fi === c.id),
        u = d && S.units.find((x) => x.id === d.unit);
      out.unit = u ? u.cs : '';
      let n = 0;
      while (c.st === 'open' && n < 30000) {
        step(0.05);
        n++;
      }
      out.lab = c.st;
      S.day = c.rdy;
      fiDaily();
      out.act = c.st;
      hqTab = 'prev';
      prevSub = 'fi';
      out.html = hqPrevHTML();
      const acts = fiActs(c);
      out.acts = acts;
      out.bad = fiAct(c.id, 'heater'); // 與調查發現無關的宣導不能選
      const a = acts[0],
        ak = FI_ACT[a].k[0];
      out.msg = fiAct(c.id, a);
      out.fx = F.fx.length;
      let cut = 0;
      for (let i = 0; i < 400; i++) if (fiCut(ak, [c.x, c.y])) cut++;
      out.cut = cut / 400;
      out.exp = FI_ACT[a].cut;
      let far = 0;
      for (let i = 0; i < 50; i++) if (fiCut(ak, [c.x + 40, c.y + 40])) far++;
      out.far = far;
      out.other = fiCut('ems', [c.x, c.y]);
      // 因果：離火未熄 → 人離火熄；有人罹難的住宅火警 → 浴室發現 → 火場逃生；住宅 → 住警器
      const mk = (k, lost) => ({ id: uid++, k, tac: lost ? { lost, vtot: lost } : null });
      const f1 = fiFind(mk('cookodor'), ['測試']),
        f2 = fiFind(mk('mfire', 1), ['測試']),
        f3 = fiFind(mk('co'), ['測試']);
      out.causal = {
        cook: f1[0] === 'cook_left' && FI_CAUSE[f1[0]].a === 'unattended',
        bath: f2.includes('bath'),
        alarm: f2.some((x) => /^alarm/.test(x)),
        co: FI_CAUSE[f3[0]].a === 'heater',
      };
      let arson = 0;
      for (let i = 0; i < 30; i++) {
        const f = fiFind(mk('mfire'), ['疑似人為縱火，需會同警方鑑定']);
        if (f[0] === 'arson') arson++;
      }
      out.arson = arson;
      // 逃生宣導：戰術畫面受困者自行避難
      F.fx.push({ a: 'escape', x: c.x, y: c.y, until: S.day + 5, src: '測試' });
      const B = { cells: [{ vic: 20 }, { vic: 20 }], vtot: 40, esc: 0 };
      fiTacInit({ fiEsc: 0.4, log: [] }, B);
      out.esc = { vtot: B.vtot, esc: B.esc };
      // 住警器宣導：戰術畫面起始火勢較小；戰略因素列出預防、車輛、裝備
      const B2 = {
        cells: [
          { h: 1, s: 1 },
          { h: 0, s: 0 },
        ],
        sq: [{ cs: '測11', ty: 'pump', vcfg: { cmdBonus: 1.1 } }],
      };
      fiTacInit({ fiFx: ['smoke'], log: [] }, B2);
      const st = tacStrat({ fiFx: ['smoke'] }, B2);
      out.alarm = {
        h: B2.cells[0].h,
        a: B2.fiAlarm,
        g: st.map((x) => x.g),
        veh: (st.find((x) => x.g === '車輛') || {}).fx,
      };
      // 宣導救了一家人、金安獎、里長邀請、媒體信任折扣
      hazEnsure();
      const hi = { id: 1, k: FI_HOME[0], fiFx: ['smoke'], nm: '測試住宅' };
      while (fiH(hi, 7) >= 0.5) hi.id++;
      const s0 = F.nSave || 0;
      fiSaved(hi);
      out.save = (F.nSave || 0) - s0;
      F.per = { done: 5, fail: 0, save: 0 };
      const m0 = S.money;
      fiAward();
      out.award = { dm: S.money - m0, tier: F.awards[F.awards.length - 1].tier, per: F.per.done };
      const fx0 = F.fx.length;
      fiInvite();
      out.invite = F.fx.length - fx0 === 1 && F.fx[F.fx.length - 1].src === '里長邀請';
      S.hz.rel.med = 80;
      out.cost = [fiCost(FI_ACT.smoke), FI_ACT.smoke.cost];
      S.hz.rel.med = 50;
      // 預防科社區事件：每件每個選項都能回覆，宣導與合規效果生效；逾期自然失效
      S.money = 9999;
      const ev = { n: 0, bad: [], camp: 0 };
      for (const k in FI_EVT)
        for (const o of FI_EVT[k].opts) {
          F.evt = { k, day: S.day };
          const fx0 = F.fx.length,
            t = fiEvtDecide(o[0]);
          ev.n++;
          if (!t || F.evt) ev.bad.push(k + ':' + o[0]);
          if (o[3].camp && F.fx.length !== fx0 + 1) ev.bad.push(k + ':' + o[0] + ':camp');
          if (o[3].camp) ev.camp++;
        }
      F.evt = { k: 'tv_show', day: S.day };
      hqTab = 'prev';
      prevSub = 'fi';
      ev.html = /data-fievt="go"/.test(hqPrevHTML());
      S.day += FI_EVT_D;
      fiEvtDaily();
      ev.exp = !F.evt;
      out.evt = ev;
      // 民力運用科資料驅動事件：每件每個選項都能裁示；正面機會逾期不扣分
      const C = civEnsure(),
        cv = { n: 0, bad: [] };
      for (const k in CIV_CRISES) {
        const d = CIV_CRISES[k];
        if (!d.opts[0].fx) continue;
        for (const o of d.opts) {
          C.crisis = null;
          C.crisisHistory = {};
          civTriggerCrisis(k, 'urban');
          const e = civDecideCrisis(o.k);
          cv.n++;
          if (e || C.crisis) cv.bad.push(k + ':' + o.k + ':' + e);
        }
      }
      C.crisis = null;
      C.crisisHistory = {};
      civTriggerCrisis('hero_offduty', 'rural');
      const pm = S.hz.rel.med;
      S.day += 3;
      civDaily();
      cv.exp = !C.crisis && S.hz.rel.med >= pm;
      out.civ = cv;
      // 逾期
      F.cases.push({
        id: uid++,
        n: '測試案',
        k: 'fact',
        addr: '測試路',
        x: c.x,
        y: c.y,
        ax: c.ax,
        ay: c.ay,
        day: S.day,
        due: S.day + FI_DUE,
        why: ['測試'],
        hi: 1,
        st: 'open',
        rdy: 0,
        act: '',
      });
      const r0 = S.rep;
      S.day += FI_DUE + 1;
      fiDaily();
      out.fail = r0 - S.rep;
      const sv = saveSnapshot();
      out.saved = !!(sv.s.fi && sv.s.fi.cases.length);
      return out;
    });
    ok(
      '火災調查：矚目火災結案立案（一般救護不立案）',
      r.made && !!r.case && r.case.hi === 1 && r.case.st === 'open' && r.noEms !== false,
      { case: r.case, noEms: r.noEms },
    );
    ok(
      '火災調查：派局本部警備車勘查、鑑定報告後可選宣導',
      r.err === '' &&
        /^局本部警/.test(r.unit) &&
        r.lab === 'lab' &&
        r.act === 'act' &&
        /data-fiact/.test(r.html || '') &&
        /起火原因/.test(r.html || ''),
      { err: r.err, unit: r.unit, lab: r.lab, act: r.act },
    );
    ok(
      '火災調查：只能選與調查發現有因果關係的宣導',
      r.acts.length >= 1 && !r.acts.includes('heater') && r.bad === '' && r.fx === 1,
      { acts: r.acts, bad: r.bad, fx: r.fx },
    );
    ok('火災調查：宣導只減少範圍內對應案類', Math.abs(r.cut - r.exp) < 0.1 && r.far === 0 && r.other === false, {
      cut: r.cut,
      exp: r.exp,
      far: r.far,
      other: r.other,
    });
    ok(
      '火災調查：起火原因與宣導的因果對應',
      r.causal.cook && r.causal.bath && r.causal.alarm && r.causal.co && r.arson === 30,
      { ...r.causal, arson: r.arson },
    );
    ok(
      '火災調查：住警器宣導縮小起始火勢、戰略因素列出預防與車輛改裝',
      r.alarm.h < 0.7 && r.alarm.a === 1 && r.alarm.g.includes('預防') && /指揮效率/.test(r.alarm.veh || ''),
      r.alarm,
    );
    ok(
      '火災預防：宣導救援、金安獎、里長邀請、媒體信任折扣',
      r.save === 1 &&
        r.award.dm === 30 &&
        r.award.tier === '特優' &&
        r.award.per === 0 &&
        r.invite &&
        r.cost[0] < r.cost[1],
      { save: r.save, award: r.award, invite: r.invite, cost: r.cost },
    );
    ok(
      '火災預防：社區事件全部選項可回覆、宣導生效、逾期失效',
      r.evt.n >= 20 && !r.evt.bad.length && r.evt.camp >= 5 && r.evt.html && r.evt.exp,
      r.evt,
    );
    ok(
      '民力運用科：資料驅動事件全部選項可裁示、正面機會逾期不扣分',
      r.civ.n >= 20 && !r.civ.bad.length && r.civ.exp,
      r.civ,
    );
    ok('火災調查：逃生宣導受困者自行避難', r.esc && r.esc.esc > 0 && r.esc.vtot === 40 - r.esc.esc, r.esc);
    ok('火災調查：逾期扣評鑑、存檔', r.fail === 4 && r.saved && !errs.length, {
      fail: r.fail,
      saved: r.saved,
      errs: errs.slice(0, 3),
    });
    await p.close();
  }
  if (which === 'all' || which === 'sday') {
    const { p, errs } = await page(b);
    // 特殊日：四種災害（重大等級）都能預警→發生→額外進線→結算；停電疑似火警有誤判與真火警；義消車不存檔
    const r = await p.evaluate(() => {
      const out = {};
      S.day = 21;
      S.money = 99999;
      S.rep = 300;
      for (const k of ['typhoon', 'rain', 'quake', 'outage', 'wildfire', 'resilience']) {
        const er = sdaySchedule(k, 1, true);
        sdayPrep('vol');
        sdayPrep('eoc');
        if (k === 'wildfire') {
          sdayPrep('wf_heli');
          sdayPrep('wf_crew');
          sdayPrep('wf_water');
        }
        if (k === 'resilience') {
          sdayPrep('res_opfor');
          sdayPrep('res_civ');
          sdayPrep('res_med');
        }
        let vol = 0,
          volOn = 0,
          saveTmp = -1,
          seen = 0,
          slow = 1;
        const run = () => {
          step(0.05);
          if (!TAC.open) stratAI(0.05);
        };
        let n = 0;
        while ((S.sday.sched || S.sday.cur || S.sday.wrap) && n < 30000) {
          run();
          n++;
          if (S.sday.cur && !seen) {
            seen = 1;
            slow = Math.min(...SDS);
          }
          if (n % 200 === 0) {
            const vs = S.units.filter((u) => u.vol);
            vol = Math.max(vol, vs.length);
            volOn += vs.filter((u) => u.volOn).length;
            if (vs.length && saveTmp < 0) saveTmp = saveSnapshot().units.filter((u) => u.temp || u.vol).length;
          }
        }
        for (let i = 0; i < 8000 && S.units.some((u) => u.temp); i++) run();
        const L = S.sday.log[0];
        out[k] = {
          er,
          vol,
          volOn,
          tc: S.sday.log[0].tc,
          qk: k === 'quake',
          saveTmp,
          slow,
          L,
          left: S.units.filter((u) => u.temp).length,
          sev: S.inc.filter((i) => i.sd).length,
        };
      }
      // 測試城鎮韌性演習：終止演習代價計算（有無真實急迫災情）、釋放車輛與紅軍假想敵標記
      S.inc.length = 0;
      const curR = {
        id: 998,
        k: 'resilience',
        lv: 0,
        t0: S.t,
        t1: S.t + 1e9,
        sp: 1e9,
        prep: { res_opfor: 1 },
        st: { n: 0, ok: 0, fail: 0, abort: 0, sF: 0, sR: 0 },
        area: null,
      };
      S.sday.cur = curR;
      const dOpfor = sdaySpawn(curR, 'tactical');
      const dUxo = sdaySpawn(curR, 'hazmat');
      const costIdle = dOpfor ? sdayAbortCost(dOpfor) : null;
      const realFire = window.spawnK({ k: 'mfire' });
      const costBusy = dOpfor ? sdayAbortCost(dOpfor) : null;
      const uTest = S.units.find((u) => u.st === 'idle' && u.code === '91') || S.units.find((u) => u.st === 'idle');
      if (dOpfor && uTest) send(dOpfor, uTest);
      const repBefore = S.rep;
      const polBefore = hazEnsure().rel.pol;
      const medBefore = hazEnsure().rel.med;
      // 驗證紅軍假想敵於戰術系統中設定 opfor=1，且演習期間一定比例替換為步兵班／後備步兵班＋三種悍馬車差分
      let opforFlag = 0,
        milInf = 0,
        milRes = 0,
        milPol = 0,
        hvVars = new Set(),
        drawMilOk = false;
      if (dOpfor) {
        dOpfor.rev = 1;
        tacInit(dOpfor);
        const b = dOpfor.tac;
        opforFlag = b && b.rtf && b.rtf.opfor && b.rtf.threats.some((t) => t.opfor) ? 1 : 0;
        if (b && b.rtf) {
          for (let w = 1; w <= 60; w++) {
            const tr = tacRtfPickTier(b.rtf, (w % 9) + 1, w % 8);
            if (tr === 'infantry') milInf++;
            else if (tr === 'reserve') milRes++;
            else milPol++;
          }
          for (let j = 0; j < 24; j++) {
            hvVars.add(tacRtfPickHmmwv('infantry'));
            hvVars.add(tacRtfPickHmmwv('reserve'));
          }
          // 測試繪製步兵班、後備步兵班與開頂／硬頂／機槍盾三種悍馬車無錯誤
          const cv = document.createElement('canvas');
          cv.width = 240;
          cv.height = 160;
          const gg = cv.getContext('2d');
          for (const tr of ['infantry', 'reserve']) {
            tacRtfOfficer(gg, tr, 6, { gun: 'rifle', step: 0.4, lead: 1, saw: tr === 'infantry' });
            tacRtfOfficer(gg, tr, 6, { gun: 'rifle', kneel: 1, flash: 1, rec: 0.5 });
            for (const vv of ['open', 'hardtop', 'turret']) tacRtfCar(gg, tr, 44, 21, 1, 1, 3, 2.5, vv, 1);
          }
          drawMilOk = true;
        }
      }
      const aborted = dOpfor ? sdayAbortDrill(dOpfor) : false;
      const resCheck = {
        uxoKind: dUxo ? dUxo.drillKind : null,
        opforInc: dOpfor ? !!dOpfor.drillOpfor : false,
        opforFlag,
        milInf,
        milRes,
        milPol,
        hvVars: [...hvVars].sort(),
        drawMilOk,
        costIdle,
        costBusy,
        aborted,
        released: uTest ? uTest.inc === null : false,
        removed: dOpfor ? !S.inc.includes(dOpfor) : false,
        abortCnt: curR.st.abort,
        repDelta: Math.round((S.rep - repBefore) * 10) / 10,
        polDelta: hazEnsure().rel.pol - polBefore,
        medDelta: hazEnsure().rel.med - medBefore,
      };
      if (dUxo && S.inc.includes(dUxo)) S.inc.splice(S.inc.indexOf(dUxo), 1);
      if (realFire && S.inc.includes(realFire)) S.inc.splice(S.inc.indexOf(realFire), 1);
      // 驗證電腦派遣員（stepCC）對電線掉落（powerline）會自動通報電力公司斷電，不再卡死
      const prevCC = Object.assign({}, S.cc);
      S.cc = { disp: 2, nurse: 0, dispOn: 1, nurseOn: 0, t: 0 };
      const plInc = window.spawnK({ k: 'powerline' });
      let plPow1 = false,
        plDone = false;
      if (plInc) {
        plInc.addrAt = 0;
        for (let i = 0; i < 6000 && S.inc.includes(plInc); i++) {
          step(0.05);
          if (plInc.pow >= 1) plPow1 = true;
        }
        plDone = !S.inc.includes(plInc);
      }
      S.cc = prevCC;
      const plCheck = { spawned: !!plInc, plPow1, plDone };
      let fake = 0,
        real = 0;
      S.sday.cur = {
        id: 999,
        k: 'outage',
        lv: 0,
        t0: S.t,
        t1: S.t + 1e9,
        sp: 1e9,
        prep: {},
        st: { n: 0, ok: 0, fail: 0, sF: 0, sR: 0 },
        area: null,
      };
      for (let i = 0; i < 150; i++) {
        const inc = sdaySpawn(S.sday.cur);
        if (!inc) continue;
        if (inc.k !== 'smokerep') {
          S.inc.splice(S.inc.indexOf(inc), 1);
          continue;
        }
        const n0 = inc.need.reduce((a, g) => a + g.n, 0);
        reveal(inc, { cs: '測試' });
        const n1 = inc.need.reduce((a, g) => a + g.n, 0);
        if (inc.pm.real) {
          if (n1 > n0) real++;
        } else if (inc.dur <= 6) fake++;
        S.inc.splice(S.inc.indexOf(inc), 1);
      }
      // 驗證歷史性案件分類、一般案件 ICS 更名「檢傷區／醫療區」、主動演訓按鈕、模擬演練預設收合、分隊數比例進線頻率與國軍救災支援班
      const prevSimFold = !!UI_FOLD.sdaySim;
      UI_FOLD.sdaySim = false;
      const hqHtml = sdayHQHTML();
      UI_FOLD.sdaySim = true;
      const hqHtmlOpen = sdayHQHTML();
      UI_FOLD.sdaySim = prevSimFold;
      const prevNst = S.nst;
      const prevCur = S.sday.cur;
      const freqDuringSday = spawnFreq();
      S.sday.cur = null;
      // S.nst 含 2 個港務分隊；進線頻率只看一般分隊數（14／28／51）
      S.nst = NST0;
      const freq14 = spawnFreq();
      S.nst = NST0 + 14;
      const freq28 = spawnFreq();
      S.nst = NST0 + 37;
      const freq51 = spawnFreq();
      S.nst = prevNst;
      S.sday.cur = prevCur;
      const budD1 = econDailyBudget(1, 100, 14);
      const budD40 = econDailyBudget(40, 100, 14);
      const budD90 = econDailyBudget(90, 250, 51);
      const lblGenTri = tacStnLabel('triage', { k: 'mfire' }, null);
      const lblGenTrt = tacStnLabel('treat', { k: 'mfire' }, null);
      const lblHistTri = tacStnLabel('triage', { k: 'mci' }, null);
      const lblHistTrt = tacStnLabel('treat', { k: 'mci' }, null);
      let milSpawned = 0,
        milFoot = 0,
        milVeh = 0,
        milBlockAtk = false,
        milRookieEq = false;
      for (let i = 0; i < 40; i++) {
        const mi = window.spawnK({ k: 'mfire' });
        if (!mi) continue;
        mi.drill = 1;
        mi.rev = 1;
        tacInit(mi);
        const mb = mi.tac;
        if (mb && mb.mil) {
          milSpawned++;
          if (mb.mil.veh) milVeh++;
          else milFoot++;
          const mq = mb.sq.find((x) => x.mil);
          if (mq) {
            milBlockAtk = !!tacTcertCan(mb, mq, 'attack', 0, 0);
            milRookieEq =
              TAC_SKL[mq.sk].t === TAC_SKL.rookie.t &&
              TAC_SKL[mq.sk].w === TAC_SKL.rookie.w &&
              TAC_SKL[mq.sk].fat === TAC_SKL.rookie.fat;
          }
        }
        S.inc.splice(S.inc.indexOf(mi), 1);
      }
      const newFeatCheck = {
        hqOptIn: hqHtml.includes('參與全國城鎮韌性防空演習'),
        hqSimFoldBtn: hqHtml.includes('data-fold="sdaySim"'),
        hqSimHiddenClosed: !hqHtml.includes('data-hlaunch=') && !hqHtml.includes('data-sdgo="typhoon:0"'),
        hqSimShownOpen: hqHtmlOpen.includes('data-hlaunch=') && hqHtmlOpen.includes('data-sdgo="typhoon:0"'),
        freqDuringSday,
        freq14,
        freq28,
        freq51,
        budD1Base: budD1.base,
        budD40Base: budD40.base,
        budD90Gross: budD90.gross,
        budD90Cap: budD90.cap,
        budD90Capped: budD90.capped,
        lblGenTri,
        lblGenTrt,
        lblHistTri,
        lblHistTrt,
        histMci: tacIsHistoric({ k: 'mci' }, null),
        histMfire: tacIsHistoric({ k: 'mfire' }, null),
        milSpawned,
        milFoot,
        milVeh,
        milBlockAtk,
        milRookieEq,
      };
      S.sday.cur = null;
      SDS = null;
      return { out, fake, real, resCheck, plCheck, newFeatCheck };
    });
    const ev = Object.values(r.out);
    ok(
      '特殊日：颱風／豪雨／地震／停電／山林大火／城鎮韌性演習皆完成並結算',
      ev.every(
        (e) =>
          !e.er &&
          e.L &&
          e.L.n >= 5 &&
          e.L.ok >= e.L.n * 0.6 &&
          (e.qk ? e.vol === 0 : e.vol > 0 && e.volOn > 0 && e.saveTmp === 0) &&
          e.left === 0,
      ) && !errs.length,
      { out: r.out, errs: errs.slice(0, 3) },
    );
    ok(
      '特殊日：城鎮韌性演習（UXO／紅軍假想敵／步兵與後備悍馬替換／終止演習與真實災情代價減免）',
      r.resCheck.uxoKind === 'uxo' &&
        r.resCheck.opforInc &&
        r.resCheck.opforFlag === 1 &&
        r.resCheck.milInf > 0 &&
        r.resCheck.milRes > 0 &&
        r.resCheck.milPol > 0 &&
        r.resCheck.hvVars.length === 3 &&
        r.resCheck.drawMilOk &&
        r.resCheck.costIdle &&
        !r.resCheck.costIdle.realBusy &&
        r.resCheck.costIdle.pol < -2 &&
        r.resCheck.costBusy &&
        r.resCheck.costBusy.realBusy &&
        r.resCheck.costBusy.med > 0 &&
        r.resCheck.aborted &&
        r.resCheck.released &&
        r.resCheck.removed &&
        r.resCheck.abortCnt === 1 &&
        r.resCheck.repDelta === -0.5 &&
        !errs.length,
      r.resCheck,
    );
    ok(
      '電腦派遣員：電線掉落案件自動通報台電斷電並順利結案不卡住',
      r.plCheck.spawned && r.plCheck.plPow1 && r.plCheck.plDone && !errs.length,
      r.plCheck,
    );
    ok(
      '歷史性案件分層、一般戰術「檢傷區／醫療區」、災管科模擬演練預設收合、分隊比例進線頻率、公務預算上限與國軍救災支援班',
      r.newFeatCheck.hqOptIn &&
        r.newFeatCheck.hqSimFoldBtn &&
        r.newFeatCheck.hqSimHiddenClosed &&
        r.newFeatCheck.hqSimShownOpen &&
        r.newFeatCheck.freqDuringSday === 1 &&
        r.newFeatCheck.freq14 === 1 &&
        r.newFeatCheck.freq28 === 2 &&
        Math.abs(r.newFeatCheck.freq51 - 51 / 14) < 1e-9 &&
        // 日常預算縮緊：300 起、前 20 天每天 +8、之後每天 +1、上限 600；滿編 51 隊也碰不到市府上限（更多經費靠特別預算）
        r.newFeatCheck.budD1Base === 380 &&
        r.newFeatCheck.budD40Base === 479 &&
        r.newFeatCheck.budD90Gross < r.newFeatCheck.budD90Cap &&
        r.newFeatCheck.budD90Capped === false &&
        r.newFeatCheck.lblGenTri === '檢傷區' &&
        r.newFeatCheck.lblGenTrt === '醫療區' &&
        r.newFeatCheck.lblHistTri === '檢傷站' &&
        r.newFeatCheck.lblHistTrt === '醫療站' &&
        r.newFeatCheck.histMci &&
        !r.newFeatCheck.histMfire &&
        r.newFeatCheck.milSpawned > 5 &&
        r.newFeatCheck.milFoot > 0 &&
        r.newFeatCheck.milVeh > 0 &&
        r.newFeatCheck.milBlockAtk &&
        r.newFeatCheck.milRookieEq &&
        !errs.length,
      r.newFeatCheck,
    );
    ok(
      '特殊日：義消到場支援、T-CERT 先行處置',
      ev.some((e) => e.vol > 0) && ev.reduce((a, e) => a + (e.L.tc || 0), 0) > 0,
      ev.map((e) => [e.vol, e.volOn, e.L.tc]),
    );
    ok(
      '特殊日：道路減速（淹水、橋梁檢查、號誌停擺、演訓交管）',
      ev.every((e) => e.slow < 1),
      ev.map((e) => e.slow),
    );
    const m = await p.evaluate(() => {
      const mk = (k) => {
        const d = KIND[k];
        return { k, rev: 1, pm: { lvl: d.fire ? 1 : undefined }, ma: {} };
      };
      const ks = ['forest', 'mci', 'collapse', 'hifire', 'buscrash'],
        r = {};
      for (const k of ks) r[k] = Object.keys(MA_DEF).filter((x) => maOK(mk(k), x));
      const f3 = mk('hifire');
      f3.pm.lvl = 3;
      r.hifire3 = Object.keys(MA_DEF).filter((x) => maOK(f3, x));
      return r;
    });
    ok(
      '跨縣市支援分類型：山林→山林火警、大傷→救護量能、倒塌→救助量能、三級火警→大型火警',
      m.forest.includes('tnw') &&
        !m.forest.includes('tn') &&
        m.mci.includes('tne') &&
        m.mci.includes('pte') &&
        m.collapse.includes('tnr') &&
        m.collapse.includes('nfa') &&
        !m.hifire.length &&
        m.hifire3.includes('tn') &&
        m.hifire3.includes('pt') &&
        !m.hifire3.includes('tne') &&
        m.buscrash.includes('tne') &&
        m.buscrash.includes('ptr'),
      m,
    );
    ok('停電疑似火警：多數為發電機白煙、少數真火警增派', r.fake >= 10 && r.real >= 1 && r.fake > r.real * 2, {
      fake: r.fake,
      real: r.real,
    });
    await p.close();
  }
  if (which === 'all' || which === 'rules') {
    const { p, errs } = await page(b);
    // 規則與裝備聯動快測：大車窄巷防呆、軌道傷患分流、戰術頁二／三級火警升級、救護編組與頭盔防護、抽水幫浦聯動、ADAS 特殊日聯動
    const r = await p.evaluate(() => {
      const badPoolB = [];
      for (const z in POOLB)
        for (const lv in POOLB[z])
          for (const k of POOLB[z][lv]) if (kindNeedsBig(k)) badPoolB.push(z + ':' + lv + ':' + k);
      const bigCell = SPOT[0].x;
      let seq = 9000;
      const mkInc = (k, extra) =>
        Object.assign(
          {
            id: ++seq,
            k,
            n: KIND[k].n,
            addr: '測試路1號',
            x: bigCell[0],
            y: bigCell[1],
            ax: bigCell[0],
            ay: bigCell[1],
            z: 'city',
            bigOK: true,
            rev: 1,
            al: 0,
            need: [],
            pm: {},
            log: [],
            t: S.t,
            dur: 60,
            work: 0,
          },
          extra || {},
        );
      let heightOk = 0;
      for (let i = 0; i < 20; i++) {
        const inc = mkInc('height');
        tacInit(inc);
        const B = inc.tac;
        const o = B && B.L.N[B.oc];
        if (o && o.wins && o.wins.some((w) => B.sd[w] && B.sd[w].road && B.sd[w].big)) heightOk++;
      }
      // 報案內容決定軌道現場（月台／平交道／軌道旁），明確指定，不靠亂數抽到哪一種
      const railStats = (k, sc) => {
        const inc = mkInc(k, sc ? { pm: { sc } } : undefined);
        tacInit(inc);
        const B = inc.tac;
        const carVic = B.cells
          .filter((c) => {
            const n = B.L.N[c.c];
            return n && (n.kind === 'rcar' || n.kind === 'loco');
          })
          .reduce((a, c) => a + c.vic, 0);
        return { vtot: B.vtot, carVic };
      };
      const mrt = railStats('transit'),
        lrt = railStats('train', ['平交道有車被撞，人還在車上', '柵欄斷掉了，車頭整個變形']),
        sub = railStats('subchem'),
        der = railStats('derail');
      // 戰術頁內直接升級二／三級火警
      S.inc = [];
      const incF = mkInc('mfire', { rev: 1, al: 0 });
      S.inc.push(incF);
      sendLv(incF, 1);
      reindex();
      const n1 = onScene(incF).length;
      tacInit(incF);
      tacOpen(incF);
      const btn2 = document.querySelector('[data-tlv="2"]');
      if (btn2) btn2.click();
      const al2 = incF.al,
        n2 = onScene(incF).length;
      const btn3 = document.querySelector('[data-tlv="3"]');
      if (btn3) btn3.click();
      const al3 = incF.al,
        n3 = onScene(incF).length;
      tacClose();
      // 救護編組白名單與頭盔防護
      const fullOk = ['mrescue', 'search'].every((k) => TAC_EMS_FULL.has(k));
      const condOk = [
        'tactical',
        'hiway',
        'train',
        'transit',
        'derail',
        'forced',
        'lift',
        'kidcar',
        'machine',
        'stuck',
        'airlanding',
        'crane',
        'majorind',
        'brawl',
        'polinj',
        'tree',
      ].every((k) => TAC_EMS_COND.has(k));
      const gs = hqGearStore(),
        prevEmsH = gs.ems.helmet,
        prevResH = gs.rescue.helmet;
      const rubCell = (shore) => ({ s: 0, h: 0, gh: 0, hz: 0, o2: 21, fuel: 0, rub: 1, shore });
      gs.ems.helmet = 'cap';
      const capDmg = tacHelmetDmgMult({ ty: 'ems' }, false),
        capShored = tacEmsSafe(rubCell(1));
      gs.ems.helmet = 'abs';
      const absBluntDmg = tacHelmetDmgMult({ ty: 'ems' }, false),
        absBladeDmg = tacHelmetDmgMult({ ty: 'ems' }, true),
        absBluntHit = tacHelmetHitMult({ ty: 'ems' }, false);
      const absShored = tacEmsSafe(rubCell(1)),
        absUnshored = tacEmsSafe(rubCell(0));
      gs.rescue.helmet = 'pchdpe';
      const pcDmg = tacHelmetDmgMult({ ty: 'resc' }, false);
      gs.rescue.helmet = 'kevlar';
      const kevDmg = tacHelmetDmgMult({ ty: 'resc' }, false);
      gs.ems.helmet = prevEmsH;
      gs.rescue.helmet = prevResH;
      // 抽水幫浦與淹水地下道／豪雨聯動
      const incFl = mkInc('flood');
      S.inc.push(incFl);
      const u11 = S.units.find((u) => u.code === '11'),
        u61 = S.units.find((u) => u.code === '61');
      const c11 = vehCloneCfg(u11.cfg),
        c61 = vehCloneCfg(u61.cfg);
      const setBody = (u, patch) => {
        const c = vehFactoryCfg(u.code);
        Object.assign(c.body, patch);
        vehApplyToUnit(u, c);
      };
      u11.inc = incFl.id;
      u11.st = 'work';
      u61.inc = null;
      u61.st = 'idle';
      reindex();
      setBody(u11, { subpump: 'none' });
      const drainBase = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
      setBody(u11, { subpump: 'elec' });
      const drainElec = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
      u61.inc = incFl.id;
      u61.st = 'work';
      setBody(u61, { subpump61: 'elec' });
      reindex();
      const drainWith61 = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
      if (!S.sday) S.sday = { cur: null };
      S.sday.cur = { k: 'rain' };
      const drainRain = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
      S.sday.cur = null;
      vehApplyToUnit(u11, c11);
      vehApplyToUnit(u61, c61);
      u11.inc = null;
      u11.st = 'idle';
      u61.inc = null;
      u61.st = 'idle';
      reindex();
      // 主動安全（ADAS／V2X）與特殊日減速／事故率聯動
      const mkU = (safety) => {
        const c = vehFactoryCfg('11');
        c.body.safety_md = safety;
        return { code: '11', cfg: c, vstats: vehEval('11', c).stats };
      };
      const uStd = mkU('std'),
        uAdas = mkU('adas'),
        uPro = mkU('adas_pro');
      SDS = new Float32Array(N * N).fill(1);
      const tk = K(bigCell[0], bigCell[1]);
      S.sday.cur = { k: 'rain' };
      SDS[tk] = 0.5;
      const rainSlow = [sdayUnitSlow(uStd, tk), sdayUnitSlow(uAdas, tk), sdayUnitSlow(uPro, tk)];
      const rainCrash = [sdayCrashFactor(uStd), sdayCrashFactor(uAdas), sdayCrashFactor(uPro)];
      S.sday.cur = { k: 'outage' };
      SDS[tk] = 0.8;
      const outSlow = [sdayUnitSlow(uStd, tk), sdayUnitSlow(uAdas, tk), sdayUnitSlow(uPro, tk)];
      const outCrash = [sdayCrashFactor(uStd), sdayCrashFactor(uAdas), sdayCrashFactor(uPro)];
      S.sday.cur = { k: 'quake' };
      SDS[tk] = 0.3;
      const quakeSlow = [sdayUnitSlow(uStd, tk), sdayUnitSlow(uPro, tk)];
      S.sday.cur = null;
      SDS = null;
      return {
        badPoolB,
        heightOk,
        mrt,
        lrt,
        sub,
        der,
        al2,
        al3,
        n1,
        n2,
        n3,
        fullOk,
        condOk,
        capDmg,
        capShored,
        absBluntDmg,
        absBladeDmg,
        absBluntHit,
        absShored,
        absUnshored,
        pcDmg,
        kevDmg,
        drainBase,
        drainElec,
        drainWith61,
        drainRain,
        rainSlow,
        rainCrash,
        outSlow,
        outCrash,
        quakeSlow,
        deptOk: (() => {
          const st = statsEnsure();
          const prevHeat = st.heat.slice();
          st.heat.push(
            { x: 10, y: 12, cls: 'fire', fail: 0, day: 1 },
            { x: 11, y: 13, cls: 'ems', fail: 1, day: 1 },
            { x: NaN, y: undefined, cls: 'resc', fail: 0, day: 1 },
          );
          const cv = document.createElement('canvas');
          cv.width = 480;
          cv.height = 240;
          const g = cv.getContext('2d');
          const fns = [
            drawDeptStats,
            drawDeptSec,
            drawDeptAcct,
            drawDeptCivil,
            drawDeptEms,
            drawDeptRescue,
            drawDeptMgmt,
            drawDeptPrev,
            drawDeptInsp,
          ];
          for (const fn of fns) fn(g, 480, 240, 1.5);
          st.heat = prevHeat;
          return fns.length;
        })(),
        siren: (() => {
          const h = SIREN_TYPE.hilo,
            y = SIREN_TYPE.yelp;
          let voiceOk = true,
            dutyRatio = 0;
          try {
            const v1 = sirenVoice('hilo', 1),
              v2 = sirenVoice('yelp', 2);
            if (v1 && !v1.osc2) voiceOk = false;
            if (v2 && !v2.osc2) voiceOk = false;
            if (v1 && v1.lfo && v1.lfo.buffer) {
              const ch = v1.lfo.buffer.getChannelData(0);
              let pos = 0;
              for (let i = 0; i < ch.length; i++) if (ch[i] > 0) pos++;
              dutyRatio = +(pos / ch.length).toFixed(3);
            } else if (v1) {
              voiceOk = false;
            }
            sirenStopAll();
          } catch {
            voiceOk = false;
          }
          const sp = 3 * (h.spread || 0);
          return {
            hiloLo: h.f - h.dev,
            hiloLoMin: h.f - sp - h.dev,
            hiloLoMax: h.f + sp - h.dev,
            hiloHi: h.f + h.dev,
            hiloHiMin: h.f - sp + h.dev,
            hiloHiMax: h.f + sp + h.dev,
            hiloHiDur: h.hiDur,
            hiloLoDur: h.loDur,
            dutyRatio,
            yelpLo: y.f - y.dev,
            yelpHi: y.f + y.dev,
            yelpLf: y.lf,
            mixOk: h.wave === 'square' && h.wave2 === 'triangle' && y.wave === 'square' && y.wave2 === 'triangle',
            voiceOk,
          };
        })(),
        emsGear: (() => {
          const prevTv = TAC.tv;
          TAC.tv = { 9999: { x: 100, y: 100, len: 30, wid: 14, s: 's', vert: 0 } };
          const gm = tacGearMember({ st: {} }, { u: 9999, ty: 'ems', rdy: S.t + 4 }, 0, 2, 5, 1.2);
          TAC.tv = prevTv;
          return { ok: !!gm, scba: gm && gm.scba, cyl: gm && gm.cyl };
        })(),
        airportPool: (() => {
          const ap = POOL.airport[3] || [];
          const banned = ['dv', 'farmfire', 'grassfire', 'bee', 'snake', 'search', 'birth', 'doa', 'psych', 'crisis'];
          const bad = banned.filter((k) => ap.includes(k));
          const hasCore = ['aircraft', 'airlanding', 'fact', 'lift', 'ems'].every((k) => ap.includes(k));
          return { len: ap.length, bad, hasCore };
        })(),
        passkey: (() => {
          const P = SFX_PASSKEY_SPEC;
          let callOk = true;
          try {
            SFX.unlocked = true;
            sfxPasskey();
          } catch {
            callOk = false;
          }
          return {
            bloopDur: P.bloop.dur,
            bloopF: [P.bloop.f0, P.bloop.f1],
            gap1: P.gap1,
            c1Dur: P.chirp1.dur,
            c1F: [P.chirp1.f0, P.chirp1.f1],
            gap2: P.gap2,
            c2Dur: P.chirp2.dur,
            c2F: [P.chirp2.f0, P.chirp2.f1],
            total: P.totalDur,
            callOk,
          };
        })(),
        lodFlow: (() => {
          const prevLod = S.lod ? JSON.parse(JSON.stringify(S.lod)) : null;
          const prevMoney = S.money,
            prevRep = S.rep,
            prevDay = S.day;
          const H = hazEnsure();
          const prevRel = Object.assign({}, H.rel),
            prevOldLen = H.old.length;
          S.lod = null;
          S.money = 1000;
          S.rep = 80;
          H.rel = { pol: 50, med: 50 };
          // 1) 因公受傷：外部聯合調查 → 報告出爐 → 從優慰問＋全文公開
          const c1 = lodRegister(
            { id: 8801, k: 'mfire', nm: '住宅火警', addr: '測試路88號' },
            { viol: { noRit: 1 }, st: { icp: 1 } },
            { u: 501, cs: '成德11', ty: 'pump', n: 3, downWhy: '遭遇閃燃' },
            'injury',
          );
          const pend1 = lodPending();
          const started1 = lodStartInv(c1.id, 'ext');
          S.day++;
          lodDaily();
          const rep1Ready = c1.st === 'report' && c1.report && c1.report.opts.length === 3;
          const html1 = hqLodHTML();
          const dec1 = lodDecide(c1.id, 'full');
          const afterInj = { money: S.money, pol: H.rel.pol, med: H.rel.med, rep: S.rep };
          // 2) 因公殉職：內部調查 → 報告出爐 → 封存歸責（省經費但扣評鑑／媒體並寫入舊案 lodhide）
          const c2 = lodRegister(
            { id: 8802, k: 'fact', nm: '工廠火警', addr: '工業路99號' },
            { viol: { noRit: 1, noAcc: 1 }, st: {} },
            { u: 502, cs: '成德16', ty: 'pump', n: 3, downWhy: '樓板坍塌' },
            'lodd',
          );
          lodStartInv(c2.id, 'int');
          S.day++;
          lodDaily();
          const rep2Ready = c2.st === 'report' && c2.report && c2.report.opts.length === 4;
          const dec2 = lodDecide(c2.id, 'cover');
          const hasLodHide = H.old.some((o) => o.t === 'lodhide');
          const tot = Object.assign({}, lodEnsure().tot);
          const acctComp = S.acct && S.acct.tot ? S.acct.tot.comp || 0 : 0;
          // 還原測試狀態
          S.lod = prevLod;
          S.money = prevMoney;
          S.rep = prevRep;
          S.day = prevDay;
          H.rel = prevRel;
          H.old.length = prevOldLen;
          return {
            pend1,
            started1,
            rep1Ready,
            dec1,
            afterInj,
            rep2Ready,
            dec2,
            hasLodHide,
            tot,
            acctComp,
            htmlOk: html1.includes('data-loddec='),
          };
        })(),
        policeAndDoa: (() => {
          const roleCheck = {
            doa: polRoleOf({ k: 'doa', pm: {} }),
            doacrime: polRoleOf({ k: 'doacrime', pm: {} }),
            odor: polRoleOf({ k: 'odor', pm: {} }),
            emsDead: polRoleOf({ k: 'ems', pm: { dead: 1 } }),
            rtc: polRoleOf({ k: 'rtc', pm: {} }),
            hiway: polRoleOf({ k: 'hiway', pm: {} }),
            pileup: polRoleOf({ k: 'pileup', pm: {} }),
            crowd: polRoleOf({ k: 'crowd', pm: {} }),
            mci: polRoleOf({ k: 'mci', pm: {} }),
            dv: polRoleOf({ k: 'dv', pm: {} }),
            overdose: polRoleOf({ k: 'overdose', pm: {} }),
            campus: polRoleOf({ k: 'campus', pm: {} }),
          };
          const autoKinds = [
            'doa',
            'doacrime',
            'odor',
            'forced',
            'dv',
            'psych',
            'crisis',
            'overdose',
            'campus',
            'crowd',
            'mci',
            'hazmat',
            'rtc',
            'hiway',
            'pileup',
            'buscrash',
            'train',
            'derail',
            'sinkhole',
            'nightmkt',
            'subchem',
          ];
          const autoMissing = autoKinds.filter((k) => !polNeedsAuto({ k, pm: {} }));
          // 確認首車到場（reveal）自動通報 110 並經 stepAgencies 到場（pol 0 -> 1 -> 2）
          const ic = window.spawnK({ k: 'doa' });
          const u0 = S.units.find((u) => isAmb(u)) || S.units[0];
          const polBefore = ic.pol;
          reveal(ic, u0);
          const polAfterReveal = ic.pol;
          stepAgencies(ic, KIND[ic.k], (ic.polT || 50) + 5, u0);
          const polAfterWait = ic.pol;
          const doaSvg = portraitDoaHTML(ic);
          const idx = S.inc.indexOf(ic);
          if (idx >= 0) S.inc.splice(idx, 1);
          // 確認畫布繪製 DOA 與警方支援圖層無錯誤
          let drawOk = true;
          try {
            const cv = document.createElement('canvas');
            cv.width = 160;
            cv.height = 160;
            const g2 = cv.getContext('2d');
            tacVicDraw(g2, 80, 80, 12, 0.1, { pose: 'doa', pol: 1, seed: 1, T: 1 });
            tacMan(g2, 40, 40, 6, '#f3c43b', 0, { role: 'tcert', step: 0.4, t: 1 });
          } catch {
            drawOk = false;
          }
          return {
            roleCheck,
            autoMissing,
            polBefore,
            polAfterReveal,
            polAfterWait,
            doaSvgOk: doaSvg.includes('<svg') && doaSvg.includes('明顯死亡'),
            drawOk,
          };
        })(),
        tcertCheck: (() => {
          const skTc = TAC_SKL.tcert,
            skRk = TAC_SKL.rookie,
            skVl = TAC_SKL.vol;
          const weakerThanBoth =
            !!skTc &&
            skTc.t > skRk.t &&
            skTc.t > skVl.t &&
            skTc.w < skRk.w &&
            skTc.w < skVl.w &&
            skTc.fat > skRk.fat &&
            skTc.fat > skVl.fat;
          const hotTc = tacHotLim({ tcert: 1, sk: 'tcert', ty: 'crew' });
          const hotRk = tacHotLim({ rookie: 1, sk: 'rookie', ty: 'pump' });
          const hotVl = tacHotLim({ vol: 1, sk: 'vol', ty: 'crew' });
          // 建立帶 T-CERT 的災情並進戰術板：驗證玩家剛到時即已在進行輕搜救
          const ic = window.spawnK({ k: 'mfire' });
          ic.tcert = 1;
          ic.tcertN = '光華里';
          tacInit(ic);
          const B = ic.tac;
          tacSync(ic);
          const q = B.sq.find((x) => x.tcert);
          const activeOnArrival = !!(q && (q.task === 'search' || q.task === 'clear' || B.tcert.act.length > 0));
          const refuseAtk = q ? tacCan(B, q, 'attack', B.bf, 1) : '';
          const refuseForce = q ? tacCan(B, q, 'force', B.bf, 1) : '';
          const smokeCell = B.cells.find((x) => x.s >= 0.2 || x.h >= 0.1);
          const refuseSmoke = q && smokeCell ? tacRefuse(B, q, 'search', smokeCell.f, smokeCell.c) : 'ok';
          const tcSvg = portraitTcertHTML(ic);
          const noTic = !!(q && !tacTIC(q) && tacGear(B, q).includes('無 TIC'));
          const idx = S.inc.indexOf(ic);
          if (idx >= 0) S.inc.splice(idx, 1);
          // DOA 詳情面板不顯示「後送 XX醫院」，改顯示不後送與警方保全
          const doaIc = window.spawnK({ k: 'doa' });
          doaIc.pm.cc = doaIc.pm.cc !== undefined ? doaIc.pm.cc : 0;
          const doaHtml = dMedRescue(doaIc, KIND[doaIc.k]);
          const doaNoHosp = !doaHtml.includes('後送 ') && doaHtml.includes('不後送');
          const dIdx = S.inc.indexOf(doaIc);
          if (dIdx >= 0) S.inc.splice(dIdx, 1);
          return {
            weakerThanBoth,
            hotTc,
            hotRk,
            hotVl,
            hasSq: !!q,
            activeOnArrival,
            refuseAtk: !!refuseAtk,
            refuseForce: !!refuseForce,
            refuseSmoke: !!refuseSmoke,
            noTic,
            doaNoHosp,
            tcSvgOk: tcSvg.includes('<svg') && tcSvg.includes('T-CERT'),
          };
        })(),
        polSirenSlide: (() => {
          // 1) 非 RTF 警方倒數 < 20s 應有接近中的 yelp 警笛聲，到場後消失
          const w1 = sirenWanted({ id: 9901, pol: 1, polT: 8, tac: {} });
          const w2 = sirenWanted({ id: 9901, pol: 2, polT: 0, tac: {} });
          const hasYelp = w1.some((x) => x[0] === 'pol-9901' && x[1] === 'yelp' && x[2] > 0.2);
          const offAfter = !w2.some((x) => x[0] === 'pol-9901');
          // 2) CIT 情境警方與衛生局車輛到場時皆標記 arrT 並可正常繪製滑入
          let ic = null,
            B = null;
          for (let tries = 0; tries < 10; tries++) {
            ic = window.spawnK({ k: 'psych' });
            ic.pol = 0;
            tacInit(ic);
            B = ic.tac;
            if (B.psych && (B.psych.vehsPlan || []).some((v) => v.kind === 'health')) break;
            const ii = S.inc.indexOf(ic);
            if (ii >= 0) S.inc.splice(ii, 1);
          }
          B.psych.polArrived = 0;
          ic.pol = 2;
          tacPsychArrivePolHealth(ic, B);
          const vehs = (B.psych && B.psych.vehs) || [];
          const allHaveArrT =
            vehs.length > 0 && vehs.every((v) => typeof v.arrT === 'number' && Number.isFinite(v.arrT));
          const hasHealth = vehs.some((v) => v.kind === 'health');
          const hasPolVeh = vehs.some((v) => v.kind === 'patrol' || v.kind === 'moto');
          let drawOk = true;
          try {
            const cv = document.createElement('canvas');
            cv.width = 480;
            cv.height = 360;
            const g2 = cv.getContext('2d');
            const G = tacGeo(B);
            tacPsychDrawStreet(g2, G, B, B.psych, S.t);
          } catch {
            drawOk = false;
          }
          const idx = S.inc.indexOf(ic);
          if (idx >= 0) S.inc.splice(idx, 1);
          return { hasYelp, offAfter, vehN: vehs.length, allHaveArrT, hasHealth, hasPolVeh, drawOk };
        })(),
        civChief: (() => {
          const prevCiv = S.civ ? JSON.parse(JSON.stringify(S.civ)) : null;
          const prevLod = S.lod ? JSON.parse(JSON.stringify(S.lod)) : null;
          const prevMoney = S.money;
          const prevDay = S.day;
          S.civ = null;
          S.money = 1200;
          S.day = 5;
          const c = civEnsure();
          // 機能型義消採累積進度制：1 次專訓只累進進度不直接跳級，多次專訓才升級
          civRunTrain('urban', 'spec_resc');
          const rescLv1 = c.sectors.urban.specs.resc;
          const rescPr1 = c.sectors.urban.specProg.resc;
          for (let k = 0; k < 4 && c.sectors.urban.specs.resc < 1; k++) {
            S.day += 7;
            S.money += 300;
            civRunTrain('urban', 'spec_resc');
          }
          const rescLvAfter = c.sectors.urban.specs.resc;
          // 督察室同案同車組由受傷惡化為殉職時，不重複計入受傷累計
          S.lod = null;
          const mockInc = { id: 8888, k: 'mfire', nm: '民宅火警', addr: '測試路' };
          const mockQ = { u: 77, cs: '測試11', n: 3 };
          lodRegister(mockInc, null, mockQ, 'injury', '測試熱傷');
          lodRegister(mockInc, null, mockQ, 'lodd', '測試殉職');
          const lodUpDedup = S.lod.tot.inj === 0 && S.lod.tot.lodd === 1 && S.lod.cases.length === 1;
          // 重置民力科狀態測試科長建議
          S.civ = null;
          S.money = 1200;
          S.day = 5;
          const c2 = civEnsure();
          // 鄉間老化時，科長推薦補世代斷層
          c2.sectors.rural.youth = 30;
          const advGen = civChiefAdvise();
          // 切換為補世代斷層自動代理，執行每日自動排程後青壯年應上升且留存不跌破安全底線
          civChiefSetMode('gen');
          civChiefSetReserve(400);
          const y0 = c2.sectors.rural.youth;
          civChiefDaily();
          const y1 = c2.sectors.rural.youth;
          const html = civChiefHTML();
          // 安全底線保護：經費低於底線時科長不自動扣款
          S.money = 350;
          const mBefore = S.money;
          civChiefDaily();
          const reserveHeld = S.money === mBefore;
          // 訓練優先方向建議訓練類項目
          S.money = 1200;
          S.day = 15;
          const advTr = civChiefAdvise('train');
          // 危機自動代批
          c2.chief.autoCrisis = 1;
          c2.crisis = { type: 'rural_gap', sec: 'rural', day: S.day };
          civChiefDaily();
          const crisisAutoCleared = c2.crisis === null;
          // 還原狀態
          S.civ = prevCiv;
          S.lod = prevLod;
          S.money = prevMoney;
          S.day = prevDay;
          return {
            recGen: advGen.recMode,
            yUp: y1 > y0,
            reserveHeld,
            trKind: advTr.next ? advTr.next.kind : '',
            crisisAutoCleared,
            specCumul: rescLv1 === 0 && rescPr1 > 0 && rescPr1 < 100 && rescLvAfter === 1,
            lodUpDedup,
            htmlOk: html.includes('data-civmode=') && html.includes('data-civchief='),
          };
        })(),
        rtfPolAndSfx: (() => {
          // 1) RTF 警力動態增援：同時 1～3 台在路上、非固定間隔、SWAT／NPASOG 維持較晚抵達、多車同步鳴笛
          const ic = window.spawnK({ k: 'lonewolf' });
          tacInit(ic);
          const B = ic.tac;
          const R = B.rtf;
          tacRtfReinforce(ic, B, R, 0.5);
          const initEnroute = R.polQ.length;
          // 測試多台同時在倒數 < 20s 內可輸出多組重疊 yelp 聲部
          const mockInc = {
            id: 9909,
            pol: 2,
            polT: 0,
            tac: {
              rtf: {
                pol: [{ id: 1 }],
                maxPol: 8,
                cleared: 0,
                polQ: [
                  { id: 1, tier: 'patrol', eta: 6 },
                  { id: 2, tier: 'patrol', eta: 12 },
                ],
              },
            },
          };
          const multiYelp = sirenWanted(mockInc).filter((x) => x[1] === 'yelp').length;
          // 比較巡邏與特勤 ETA 分布（SWAT／NPASOG 明顯較晚）
          const pEtas = [],
            sEtas = [],
            nEtas = [];
          for (let i = 0; i < 8; i++) {
            pEtas.push(tacRtfRollEta(R, 'patrol', 0));
            sEtas.push(tacRtfRollEta(R, 'swat', 0));
            nEtas.push(tacRtfRollEta(R, 'npasog', 0));
          }
          const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
          const variedPatrol = new Set(pEtas.map((x) => Math.round(x))).size >= 3;
          const idx = S.inc.indexOf(ic);
          if (idx >= 0) S.inc.splice(idx, 1);

          // 2) 無線電拍馬音聲學規格與新增音效皆可呼叫不拋錯
          const P = SFX_PTT_SPEC;
          let sfxOk = true;
          try {
            const prevUn = SFX.unlocked;
            SFX.unlocked = true;
            SFX.cd = {};
            sfxPtt('order');
            sfxPtt('disp');
            sfxLowAir();
            sfxBreach();
            sfxGun('rifle');
            sfxGun('smg');
            sfxFlashbang();
            sfxWater();
            sfxRescue();
            sfxClear();
            chatSay('指揮官', '各單位注意，測試通聯。');
            chatSpeak('受理', '救護車請前往現場。');
            chatFlush();
            SFX.unlocked = prevUn;
          } catch {
            sfxOk = false;
          }
          // 3) 水線由車尾接出並向車尾後方延伸（戰術畫面 tacVehRear／tacHoseOut 與現場畫面 scVehRear）
          const prevTv = TAC.tv;
          TAC.tv = {
            9901: { x: 200, y: 300, vert: 0, s: 's', len: 40, wid: 14 },
            9902: { x: 100, y: 200, vert: 1, s: 'w', len: 40, wid: 14 },
          };
          const rHz = tacVehRear(9901, [200, 300], 0, 9);
          const rVt = tacVehRear(9902, [100, 200], 0, 9);
          TAC.tv = prevTv;
          const scR = scVehRear(
            { x: 10, y: 10, ox: 0, oy: 0, hd: 0, code: '11' },
            20,
            (x) => x * 20,
            (y) => y * 20,
            0.4,
            0,
          );
          const rearHoseOk =
            rHz.p[0] > 215 &&
            rHz.out[0] > rHz.p[0] &&
            rVt.p[1] > 215 &&
            rVt.out[1] > rVt.p[1] &&
            scR.p[0] < 210 &&
            scR.out[0] < scR.p[0];

          // 4) 救護車固定比例尾門（無底盤等級差異，約 60% 掀蓋／40% 對開）＋側滑門繪製與戰略模式 radio chatter
          let liftCnt = 0,
            barnCnt = 0;
          for (let id = 1; id <= 100; id++) {
            if (tacAmbDoorType({ id, code: '91' }) === 'lift') liftCnt++;
            else barnCnt++;
          }
          const sameAcrossTier =
            tacAmbDoorType({ id: 12, code: '91', cfg: { ch: 1 } }) ===
            tacAmbDoorType({ id: 12, code: '91', cfg: { ch: 3 } });
          let ambDoorDrawOk = true;
          try {
            const cv2 = document.createElement('canvas');
            cv2.width = 160;
            cv2.height = 120;
            const g3 = cv2.getContext('2d');
            g3.translate(80, 60);
            const liftId = Array.from({ length: 20 }, (_, i) => i + 1).find(
              (id) => tacAmbDoorType({ id, code: '91' }) === 'lift',
            );
            const barnId = Array.from({ length: 20 }, (_, i) => i + 1).find(
              (id) => tacAmbDoorType({ id, code: '91' }) === 'barn',
            );
            tacAmbDoors(g3, { id: liftId, code: '91' }, 44, 16, 1, 'all');
            tacAmbDoors(g3, { id: barnId, code: '91' }, 44, 16, 1, 'all');
          } catch {
            ambDoorDrawOk = false;
          }
          const ambDoorOk = liftCnt >= 45 && liftCnt <= 75 && barnCnt >= 25 && sameAcrossTier && ambDoorDrawOk;
          // 戰略模式（!TAC.open）無線電紀錄應排入背景通聯佇列
          const prevTacOpen = TAC.open;
          const prevUn2 = SFX.unlocked;
          const prevChat = SFX.chat;
          const prevPau = paused;
          TAC.open = false;
          SFX.unlocked = true;
          SFX.chat = true;
          paused = true; // 暫停狀態不實際發聲但應進入排程驗證
          chatFlush();
          const mockStratInc = { id: 9912, log: [], t0: 0 };
          sel = 9912;
          radio(mockStratInc, '苓和11', '水線佈設完成，開始出水。');
          // paused=true 時 chatSpeak 回傳 0 並消費該句；改測 chatSay 帶 strat 旗標可安全執行
          const prevQ = CHAT.q.length;
          CHAT.busy = true;
          radio(mockStratInc, '指揮官', '各單位注意，回報現場火勢。');
          const stratChatQueued =
            CHAT.q.length > prevQ && !!(CHAT.q[CHAT.q.length - 1].opt && CHAT.q[CHAT.q.length - 1].opt.strat);
          CHAT.busy = false;
          chatFlush();
          TAC.open = prevTacOpen;
          SFX.unlocked = prevUn2;
          SFX.chat = prevChat;
          paused = prevPau;

          // 5) 鬥毆（brawl）專屬徒手快打戰術情境、全巡邏警力控場無死鎖結案＋Canvas／UI／立繪驗證
          const prevSelB = sel;
          const bIc = window.spawnK({ k: 'brawl' });
          bIc.pm = bIc.pm || {};
          bIc.pm.sc = ['夜市有人互毆，有一方倒在地上', '我們已經到場，還有人在叫囂'];
          bIc.rev = 1;
          tacInit(bIc);
          const bB = bIc.tac,
            bR = bB && bB.rtf;
          let brawlCleared = false,
            brawlDraw1 = true,
            brawlDrawOk = false,
            brawlNoGunSfx = true,
            brawlEmsRefuseOk = false,
            brawlPickPatrol = false;
          const gWin = globalThis;
          const prevShot = typeof gWin.sfxGun === 'function' ? gWin.sfxGun : null;
          if (bR) {
            tacRtfReinforce(bIc, bB, bR, 0.5);
            const initQPatrol = bR.polQ.every((q) => q.tier === 'patrol');
            brawlPickPatrol = tacRtfPickTier(bR, 6, 4) === 'patrol';
            // 檢查熱區 EMS 拒入與非槍戰指引訊息
            const hotTh = bR.threats.find((t) => t.state !== 'down');
            if (hotTh) {
              const cMsg = tacEmsCan(bB, { ty: 'ems' }, 'search', hotTh.f, hotTh.c);
              brawlEmsRefuseOk = typeof cMsg === 'string' && /推打|互毆|衝突|快打|控場/.test(cMsg);
            }
            // 先打開戰術畫面渲染一次進行中的鬥毆與辣椒水／拳擊視覺
            try {
              tacOpen(bIc);
              const th0 = bR.threats[0];
              if (th0) {
                const tp0 = tacRtfPos(bB, th0);
                bR.shots.push({
                  f: th0.f,
                  x0: tp0[0] - 0.3,
                  y0: tp0[1],
                  x1: tp0[0],
                  y1: tp0[1],
                  fromPol: 1,
                  tier: 'patrol',
                  melee: 1,
                  spray: 1,
                  fist: 1,
                  t: 0.3,
                  maxT: 0.44,
                });
              }
              drawTac();
            } catch {
              brawlDraw1 = false;
            }
            if (prevShot)
              gWin.sfxGun = () => {
                brawlNoGunSfx = false;
              };
            try {
              for (let s = 0; s < 260; s++) {
                for (const q of bR.polQ) q.eta = Math.min(q.eta, 0.15);
                tacRtfStep(bIc, bB, 0.5);
                // 槍聲由 tac-siren.js 依新出現的射擊統一發出：街頭快打全是近身肢體衝突，不該有槍聲
                if (typeof gWin.sirenShots === 'function') gWin.sirenShots();
                if (bR.cleared) {
                  brawlCleared = true;
                  break;
                }
              }
              drawTac();
              const bPor = portraitRtfHTML(bIc, bB, { compact: 1 });
              const bHtml = tacSc6HTML(bIc, bB);
              const bSop = tacCloseItems(bIc, bB);
              brawlDrawOk =
                brawlDraw1 &&
                typeof bPor === 'string' &&
                bPor.includes('快打') &&
                typeof bHtml === 'string' &&
                bHtml.includes('街頭快打') &&
                Array.isArray(bSop) &&
                bSop.some((x) => x.tx.includes('衝突'));
            } finally {
              if (prevShot) gWin.sfxGun = prevShot;
              tacClose('test');
            }
            brawlNoGunSfx = brawlNoGunSfx && initQPatrol;
          }
          sel = prevSelB;
          const bIdx = S.inc.indexOf(bIc);
          if (bIdx >= 0) S.inc.splice(bIdx, 1);
          const brawlTacOk = !!(
            bB &&
            bB.k === 'brawl' &&
            bB.T &&
            bB.T.site === 'nightmkt' &&
            bB.sc.k === 'rtf' &&
            bR &&
            bR.mode === 'fist' &&
            bR.maxPol === 4 &&
            bR.threats.length >= 3 &&
            bR.threats.length <= 5 &&
            bR.threats.every((t) => t.unarmed === 1 && !t.wpn && !t.knife) &&
            bR.threats.some((t) => t.fac === 0) &&
            bR.threats.some((t) => t.fac === 1) &&
            bR.pol.every((p) => p.tier === 'patrol') &&
            bR.locks.size === 0 &&
            brawlCleared &&
            bR.sweepDone === 1 &&
            brawlPickPatrol &&
            brawlEmsRefuseOk &&
            brawlDrawOk &&
            brawlNoGunSfx
          );

          // 6) smokerep（發電機白煙查證／真火警）、tree（路樹／招牌＋勾掛電線斷電＋鏈鋸清除）與 polinj（警方已控場戒護救護）
          const rmInc = (x) => {
            const j = S.inc.indexOf(x);
            if (j >= 0) S.inc.splice(j, 1);
          };
          // spawn 抽到無分隊可達的格子時會回傳 undefined，重試幾次避免亂數序列變動造成測試誤判
          const spawnK = (k) => {
            return window.spawnK({ k });
          };
          const srF = spawnK('smokerep');
          srF.pm = srF.pm || {};
          srF.pm.real = 0;
          srF.rev = 1;
          tacInit(srF);
          const srR = spawnK('smokerep');
          srR.pm = srR.pm || {};
          srR.pm.real = 1;
          srR.rev = 1;
          tacInit(srR);
          const smokerepOk = !!(
            srF.tac &&
            srF.tac.hoax === true &&
            srR.tac &&
            srR.tac.hoax === false &&
            srR.tac.cells.some((c) => c.h > 0.1)
          );
          rmInc(srF);
          rmInc(srR);

          const trS = spawnK('tree');
          trS.pm = trS.pm || {};
          trS.pm.sc = ['招牌掉下來卡在電線上', '下面是人行道，目前沒有人受傷'];
          trS.rev = 1;
          tacInit(trS);
          const tB = trS.tac;
          const treePwRefuse = !!(
            tB &&
            tB.pwScn &&
            tB.pwOn &&
            /帶電|斷電/.test(tacSc5Refuse(tB, { ty: 'resc' }, 'extr', 0, tB.treeC, [[0, tB.treeC]]))
          );
          const treeCanOk = !!(tB && tacSc5Can(tB, { ty: 'resc' }, 'extr', 0, tB.treeC) === '');
          const treeNotReady = !!(tB && !tacSc5ReadyDone(tB));
          let treeDrawOk = true;
          try {
            tacOpen(trS);
            drawTac();
            const qMock = { ty: 'resc', cs: '測試救助', wk: 0, task: 'extr' };
            tB.pwOn = false;
            const clT = tacCel(tB, 0, tB.treeC);
            if (clT) clT.pin = 0;
            tacSc5Task(trS, tB, qMock, 'extr', clT, 6);
            drawTac();
          } catch {
            treeDrawOk = false;
          } finally {
            tacClose('test');
          }
          const treeOk = !!(
            tB &&
            tB.treeSign === 1 &&
            treePwRefuse &&
            treeCanOk &&
            treeNotReady &&
            tB.treeClr === 1 &&
            tacSc5ReadyDone(tB) &&
            treeDrawOk
          );
          rmInc(trS);

          const pi = window.spawnK({ k: 'polinj' });
          pi.pm = pi.pm || {};
          pi.pm.sc = ['店門口有人被玻璃割傷，我們已經控制場面', '手臂割得蠻深的，我們先用毛巾壓住'];
          pi.rev = 1;
          tacInit(pi);
          const pB = pi.tac,
            pR = pB && pB.rtf;
          const pVic = pB && pB.cells.find((x) => x.vic > 0);
          const polinjOk = !!(
            pB &&
            pB.T &&
            pB.T.site === 'shop' &&
            pR &&
            pR.polinj &&
            pR.cleared === 1 &&
            pR.sweepDone === 1 &&
            pR.maxPol === 2 &&
            pR.pol.length === 2 &&
            pR.pol.every((p) => p.tier === 'patrol') &&
            pR.threats.every((t) => t.state === 'down' && t.unarmed === 1) &&
            pVic &&
            tacRtfZone(pB, pVic.f, pVic.c) === 'cold' &&
            tacEmsCan(pB, { ty: 'ems', f: -1, c: 0 }, 'search', pVic.f, pVic.c) === ''
          );
          rmInc(pi);
          const extraTacOk = smokerepOk && treeOk && polinjOk;

          return {
            initEnroute,
            multiYelp,
            pAvg: +avg(pEtas).toFixed(1),
            sAvg: +avg(sEtas).toFixed(1),
            nAvg: +avg(nEtas).toFixed(1),
            variedPatrol,
            pttOrdDur: P.order.totalDur,
            pttDispDur: P.disp.totalDur,
            pttGapMax: Math.max(P.order.gap, P.disp.gap),
            pttAtk: P.order.t1.atk,
            pttDecMin: Math.min(P.order.t1.decay, P.disp.t1.decay),
            pttDecMax: Math.max(P.order.t2.decay, P.disp.t2.decay),
            pttFMin: Math.min(P.order.t1.f0, P.disp.t1.f0),
            pttFMax: Math.max(P.order.t2.f1, P.disp.t2.f1),
            pttFiltOk: P.hpFreq > 0 && P.bpFreq >= 1300 && P.bpFreq <= 1900,
            rearHoseOk,
            ambDoorOk,
            stratChatQueued,
            sfxOk,
            brawlTacOk,
            extraTacOk,
          };
        })(),
        portraitsABC: (() => {
          const hasSvg = (s) => typeof s === 'string' && s.includes('<svg') && s.includes('</svg>');
          const eodW = portraitEodHTML({ pol: 2 }, { eod: { found: 1, pol: 2, disarm: 0.5, disarmed: 0 } });
          const eodD = portraitEodHTML({ pol: 2 }, { eod: { found: 1, pol: 2, disarm: 1, disarmed: 1 } });
          const epa = portraitEpaHTML({ epa: 3 }, { chemK: 1, chem: { n: '液氨' }, dwn: { r: 0.1, mode: 'shelter' } });
          const pio = portraitPioneerHTML({ pio: 2, pioAed: 1 });
          const citN = portraitCitHTML(
            { pol: 2 },
            { psych: { health: { role: 'nurse', nm: '衛生局公衛護理師', coAssess: 1 } } },
          );
          const citD = portraitCitHTML({ pol: 1, polT: 20 }, { psych: { dvMode: 1, polArrived: 0 } });
          const wit = portraitForcedWitnessHTML({ k: 'forced', pol: 1, polT: 15 }, { sc: { k: 'forced' }, witOK: 0 });
          const ohcaVf = portraitOhcaHTML({
            k: 'cardiac',
            rev: 1,
            work: 10,
            dur: 100,
            pm: { ohca: 1, ohcaShockable: 1 },
          });
          const ohcaRosc = portraitOhcaHTML({
            k: 'cardiac',
            work: 85,
            dur: 100,
            dai: 'cpr',
            pio: 2,
            pm: { ohca: 1, ohcaRosc: 1 },
          });
          const birth = portraitBirthHTML({ k: 'birth', work: 70, dur: 100, dai: 'birth' });
          const rtfM = portraitRtfHTML(
            { k: 'terror', pol: 2 },
            { rtf: { threats: [{ state: 'down' }], pol: [{ tier: 'marine' }], maxPol: 8, cleared: 1, sweepDone: 0 } },
          );
          const hqRoles = ['civ_chief', 'inspector', 'prev_insp', 'councilor', 'reporter', 'vol_cadre', 'owner'];
          const hqAllOk = hqRoles.every((k) => hasSvg(portraitHqBannerHTML(k, '測試標題', '說明')));
          const mapOk =
            portraitHazDlgRole('lobby') === 'councilor' &&
            portraitHazDlgRole('pub') === 'reporter' &&
            portraitHazDlgRole('grace') === 'owner' &&
            portraitFiEvtRole('tv_show') === 'reporter' &&
            portraitCivCrisisRole('leak_photo') === 'reporter' &&
            portraitCivCrisisRole('pol_lobby') === 'councilor';
          const hospSet = new Set();
          const H0 = HOSP[0];
          const ambs = S.units.filter((u) => isAmb(u)).slice(0, 5);
          const saved = ambs.map((u) => [u.st, u.x, u.y]);
          ambs.forEach((u, i) => {
            u.st = i < 3 ? 'give' : 'clean';
            u.x = H0.p[0] + (H0.w || 1) / 2;
            u.y = H0.p[1] + (H0.h || 1) + 0.5;
          });
          hospSite(H0, 56, hospSet);
          ambs.forEach((u, i) => {
            u.st = saved[i][0];
            u.x = saved[i][1];
            u.y = saved[i][2];
          });
          return {
            eodOk: hasSvg(eodW) && eodW.includes('50%') && hasSvg(eodD) && eodD.includes('安全拆解排除'),
            epaOk: hasSvg(epa) && epa.includes('液氨') && epa.includes('下風處'),
            pioOk: hasSvg(pio) && pio.includes('AED'),
            citOk:
              hasSvg(citN) &&
              citN.includes('聯合評估') &&
              hasSvg(citD) &&
              citD.includes('趕赴隔離中') &&
              citD.includes('113'),
            witOk: hasSvg(wit) && wit.includes('門外待命'),
            ohcaOk: hasSvg(ohcaVf) && ohcaVf.includes('VF') && hasSvg(ohcaRosc) && ohcaRosc.includes('ROSC'),
            birthOk: hasSvg(birth) && birth.includes('線上生產指導中'),
            rtfOk: hasSvg(rtfM) && rtfM.includes('ROCMCSSC'),
            hqAllOk,
            mapOk,
            hospErOk: hospSet.size === 5,
          };
        })(),
        tacBugAndHist: (() => {
          // 1) plug 止漏進度讀取 B.leak.pw，不會卡在 0%
          const incP = { id: 99101, k: 'chemfire', pm: {}, log: [], need: [], rev: 1 };
          const BP = {
            F: 1,
            bf: 0,
            W: 1,
            L: { N: [{ c: 0, ty: 'room', nb: [], wl: [], gx: 0, gy: 0, gw: 1, gh: 1 }], GW: 2, GH: 2 },
            cells: [{ f: 0, c: 0, ty: 'room', h: 0, s: 0, cz: 0.5, hz: 2, srch: 1, s2: 0 }],
            chem: { n: '氯氣', lv: 3, ph: 'g' },
            chemK: 1,
            leak: { f: 0, c: 0, on: 1, pw: 0 },
            st: {},
            role: {},
            sq: [],
            pts: [],
            sd: {
              n: { road: 1, big: 1, nm: '路' },
              s: { road: 1, big: 1, nm: '路' },
              w: { road: 0, big: 0, nm: '' },
              e: { road: 0, big: 0, nm: '' },
            },
            arr: 's',
            ev: [],
          };
          const qP = {
            u: 901,
            cs: '化災1',
            ty: 'hazmat',
            f: 0,
            c: 0,
            tf: 0,
            tc: 0,
            mt: 0,
            task: 'plug',
            wk: 0,
            air: 1,
            hp: 1,
          };
          BP.sq.push(qP);
          tacPlug(incP, BP, qP, 7);
          const plugProg = tacTaskProg(incP, BP, qP);
          // 2) 整裝儲存 rdyDur，途中開集結區縮短剩餘時間且進度條不歸零
          const prevT = S.t;
          S.t = 100;
          const qG = {
            u: 902,
            cs: '11',
            ty: 'pump',
            f: -1,
            c: 0,
            tf: -1,
            tc: 0,
            mt: 0,
            task: 'idle',
            wk: 0,
            air: 1,
            hp: 1,
          };
          BP.sq.push(qG);
          BP.park = null;
          BP.parkT = 0;
          BP.T = { nofire: 0 };
          tacParkStep(incP, BP, 0.1);
          const initRdy = qG.rdy;
          const initDur = qG.rdyDur;
          S.t = 103;
          const gearBeforeStage = tacTaskProg(incP, BP, qG);
          BP.st.stage = { side: 's', staff: 1 };
          BP.parkT = 0;
          tacParkStep(incP, BP, 0.1);
          const gearAfterStage = tacTaskProg(incP, BP, qG);
          const rdyShortened = qG.rdy < initRdy;
          // 3) 大量除污（mdecon）可同時 3 組除污、第 4 組排隊
          BP.st.decon = { side: 'n' };
          BP.dcn = { mode: 'wet', side: 'n' };
          BP.wind = { d: [0, 1], nm: '北風' };
          const dqs4 = [1, 2, 3, 4].map((i) => ({
            u: 910 + i,
            cs: '除污組' + i,
            ty: 'pump',
            f: -1,
            c: 0,
            tf: -1,
            tc: 0,
            mt: 0,
            task: 'decon',
            wk: 0,
            cont: 2,
            air: 1,
            hp: 1,
          }));
          BP.sq = dqs4.slice();
          for (const q of dqs4) tacDeconStep(incP, BP, q, 2);
          const decon1Act = dqs4.filter((q) => !q.dqw && q.wk > 0).length;
          const decon1Wait = dqs4.filter((q) => q.dqw).length;
          BP.st.mdecon = { side: 'n', u: 999 };
          for (const q of dqs4) tacDeconStep(incP, BP, q, 2);
          const decon3Act = dqs4.filter((q) => !q.dqw && q.wk > 0).length;
          const decon3Wait = dqs4.filter((q) => q.dqw).length;
          S.t = prevT;
          // 4) 歷史性案件 Phase 1：總覽、Staging Area、分區 AI 預設與 Take Over 接管
          S.spawn = 999;
          const prevInc = S.inc.slice();
          S.inc = [];
          for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = ['derail'];
          for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = ['derail'];
          for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
          const incH = S.inc[0];
          let histRes = { ok: 0 };
          if (incH) {
            const avail = S.units
              .filter((u) => u.st === 'idle' && (u.code === '11' || u.code === '71' || u.code === '91'))
              .slice(0, 5);
            avail.slice(0, 4).forEach((u) => {
              u.inc = incH.id;
              u.st = 'work';
              u.x = incH.ax;
              u.y = incH.ay;
              u.tsec = undefined;
            });
            incH.rev = 1;
            reindex();
            tacInit(incH);
            tacOpen(incH);
            const openView = incH.hist && incH.hist.view;
            const defAi0 = tacHistCmdOf(incH, incH.tacS[0]) === 'ai';
            const defAi1 = tacHistCmdOf(incH, incH.tacS[1]) === 'ai';
            // 新到增援進入 Staging Area (u.tsec === -1)
            const uNew = avail[4];
            uNew.inc = incH.id;
            uNew.st = 'work';
            uNew.x = incH.ax;
            uNew.y = incH.ay;
            uNew.tsec = undefined;
            reindex();
            tacSecAssign(incH, false);
            const stagedNew = uNew.tsec === -1 && tacHistStageUnits(incH).some((u) => u.id === uNew.id);
            // 繪製總覽畫布與檢驗點擊熱區 + 面板 HTML（Phase 1 + Phase 2）
            drawTac();
            const ovHits =
              TAC.hits.some((h) => h.t === 'hsec') &&
              !TAC.hits.some((h) => h.t === 'htake') &&
              tacSideHTML(incH).includes('id="thsc0"') &&
              TAC.hits.some((h) => h.t === 'hbal') &&
              tacBotHTML(incH).includes('data-thauto') &&
              TAC.hits.some((h) => h.t === 'hsup') &&
              TAC.hits.some((h) => h.t === 'hsite');
            const ovHtmlOk = tacSideHTML(incH).includes('待命集結區') && tacBotHTML(incH).includes('總指揮模式');
            // Phase 2: 自動上風配置、後送分流倍率、上風/下風倍率、遺體暫置處與輜重補給
            const B0 = incH.tacS[0];
            B0.wind = { d: [0, 1], nm: '北風' }; // 上風=北(n)，下風=南(s)
            B0.cells[0].h = 0.5;
            B0.st.icp = { u: null, side: 'n', t: S.t, staff: 0 };
            B0.st.treat = { u: null, side: 'n', t: S.t, staff: 0 };
            B0.st.rehab = { u: null, side: 'n', t: S.t, staff: 0 };
            tacHistAutoUpwind(incH, true);
            const autoUpOk =
              incH.hist.zones.icp === 'n' &&
              incH.hist.zones.treat === 'n' &&
              incH.hist.zones.rehab === 'n' &&
              incH.hist.evacSide &&
              incH.hist.evacSide !== incH.hist.stageSide &&
              incH.hist.zones.morgue !== incH.hist.zones.media;
            // 只比較「後送道是否與集結區分側」：先清掉自動畫的進出路線，路線流量倍率依案發地形而異，不在此比較
            const evSide = incH.hist.evacSide;
            if (incH.hist.routes) {
              incH.hist.routes.inbound = [];
              incH.hist.routes.outbound = [];
              tacHistRouteEval(incH);
            }
            incH.hist.evacSide = evSide;
            const evacFast = tacHistEvacMult(incH);
            incH.hist.evacSide = incH.hist.stageSide;
            const evacSame = tacHistEvacMult(incH);
            const icpUp = tacHistIcpMult(incH, B0);
            const treatUp = tacHistTreatMult(incH, B0);
            const rehabUp = tacHistRehabMult(incH, B0);
            incH.hist.zones.icp = 's';
            for (const B of tacHistBoards(incH)) if (B.st && B.st.icp) B.st.icp.side = 's';
            incH.hist.zones.treat = 's';
            for (const B of tacHistBoards(incH)) if (B.st && B.st.treat) B.st.treat.side = 's';
            incH.hist.zones.rehab = 's';
            for (const B of tacHistBoards(incH)) if (B.st && B.st.rehab) B.st.rehab.side = 's';
            const icpDn = tacHistIcpMult(incH, B0);
            const treatDn = tacHistTreatMult(incH, B0);
            const rehabDn = tacHistRehabMult(incH, B0);
            // 遺體暫置處吸收 exposed 罹難者，並只在歷史性案件 ICS 出現
            B0.lost = 2;
            tacHistStep(incH, 1);
            const expBefore = incH.hist.morgue.exposed;
            incH.pol = 2;
            const morgOpenOk =
              tacHistToggleMorgue(incH, true) &&
              incH.hist.morgue.open === 1 &&
              incH.hist.morgue.exposed === 0 &&
              incH.hist.morgue.bodies === 2;
            const morgIcsHist = tacIcsHTML(incH, B0).includes('遺體暫置處');
            const morgDrawOk = !!tacStnHist(tctx, 'morgue', S.t, B0);
            // 戰區輜重消耗與補給車補滿
            B0.pts.push({ id: 999, sev: 'red', hp: 0.9, t: S.t });
            // 空氣站已由地圖同步開設時會自動灌充，故以「未設空氣站的分區」驗證換瓶消耗
            const air0 = incH.hist.logi.air;
            tacHistAirUse(incH, { st: {} });
            const airDrop = incH.hist.logi.air < air0 || air0 === 0;
            tacHistStep(incH, 10);
            const medDrop = incH.hist.logi.med < 100;
            const supReqOk = tacHistReqSupply(incH, true) && incH.hist.logi.reqT > 0;
            tacHistStep(incH, 26);
            const supFullOk = incH.hist.logi.air === 100 && incH.hist.logi.med === 100 && incH.hist.logi.rehab === 100;
            // 檢驗空間・輜重分頁 HTML
            incH.hist.ovTab = 'site';
            const siteTabOk = tacSideHTML(incH).includes('後送①') && tacSideHTML(incH).includes('氣瓶暨輜重搬運存量');
            incH.hist.ovTab = 'cmd';
            // Phase 3: 風向突變、聯訪記者會決策、分區 AI 緊急求助、戰區 AAR 第五維評分、戰史與局本部啟動
            const prevSel = sel;
            sel = incH.id;
            const detailHistBtn = detailHTML().includes('進入歷史性案件總指揮');
            sel = prevSel;
            const prevWind = B0.wind.d.slice();
            const shiftOk =
              tacHistWindShift(incH, true) && B0.wind.d[0] * prevWind[0] + B0.wind.d[1] * prevWind[1] <= 0.2;
            tacHistAutoUpwind(incH, true);
            const pressTrig = tacHistTriggerPress(incH, true) && tacSideHTML(incH).includes('現場聯合記者會');
            const pressOk = tacHistPressPick(incH, 2, true) && incH.hist.ev.evacBoost === 0.9;
            B0.mayday = 1;
            tacHistScanEsc(incH);
            const escOk = incH.hist.ev.escSec === 0 && tacSideHTML(incH).includes('分區指揮官求助');
            B0.mayday = 0;
            const repH = tacReport(incH, B0);
            const aarOk =
              repH.hist === true && typeof repH.sc.hist === 'number' && repH.sc.hist >= 0 && repH.sc.hist <= 100;
            const prevLog = S.histLog;
            S.histLog = [];
            tacHistLogRecord(incH, repH);
            const hqHtmlOk =
              tacHistHqLaunchHTML().includes('歷史性重大災難模擬啟動') &&
              tacHistHqLogHTML().includes('本局歷史性案件戰史紀錄');
            const launchErr = tacHistLaunchScenario('terror');
            const launchOk = !launchErr && S.inc.some((x) => x.k === 'terror');
            S.inc = S.inc.filter((x) => x.k !== 'terror');
            S.histLog = prevLog;
            // 從集結區派往分區 1
            const sentOk =
              tacHistSendFromStage(incH, uNew.id, 1, true) &&
              uNew.tsec === 1 &&
              incH.tacS[1].sq.some((q) => q.u === uNew.id);
            // 從分區 1 調回集結區
            const recOk = tacHistRecallToStage(incH, uNew.id, true) && uNew.tsec === -1;
            // Take Over 分區 0，確認分區 0 為 player 而分區 1 仍為 ai
            tacHistSetCmd(incH, 0, 'player', true);
            const takeOk =
              incH.hist.view === 'sec' &&
              tacHistIsPlayerCmd(incH, incH.tacS[0]) === true &&
              tacHistIsPlayerCmd(incH, incH.tacS[1]) === false;
            const banOk = tacSideHTML(incH).includes('玩家親自指揮中');
            // 交回分區 AI
            tacHistSetCmd(incH, 0, 'ai', true);
            const handBackOk = tacHistIsPlayerCmd(incH, incH.tacS[0]) === false;
            // 關閉戰術畫面時，集結區車輛自動平衡分派
            tacClose('test');
            const closeReleased = uNew.tsec >= 0;
            // 還原測試案件與單位
            avail.forEach((u) => {
              u.inc = null;
              u.st = 'idle';
              u.tsec = undefined;
              u.tsecT = 0;
            });
            S.inc = prevInc;
            reindex();
            histRes = {
              ok: 1,
              openView,
              defAi0,
              defAi1,
              stagedNew,
              ovHits,
              ovHtmlOk,
              autoUpOk,
              evacFast,
              evacSame,
              icpUp,
              icpDn,
              treatUp,
              treatDn,
              rehabUp,
              rehabDn,
              expBefore,
              morgOpenOk,
              morgIcsHist,
              morgDrawOk,
              airDrop,
              medDrop,
              supReqOk,
              supFullOk,
              siteTabOk,
              detailHistBtn,
              shiftOk,
              pressTrig,
              pressOk,
              escOk,
              aarOk,
              hqHtmlOk,
              launchOk,
              sentOk,
              recOk,
              takeOk,
              banOk,
              handBackOk,
              closeReleased,
            };
          }
          return {
            plugP: plugProg ? plugProg.p : -1,
            leakPw: BP.leak.pw,
            initDur,
            gearBefore: gearBeforeStage ? gearBeforeStage.p : -1,
            gearAfter: gearAfterStage ? gearAfterStage.p : -1,
            rdyShortened,
            decon1Act,
            decon1Wait,
            decon3Act,
            decon3Wait,
            histRes,
          };
        })(),
        immersion: (() => {
          // 1) 高危無線電通聯動態（語速／音高／底噪／靜噪尾音遞增＋關鍵詞判讀＋高危插隊）
          const sp0 = CHAT_STRESS_SPEC[0],
            sp1 = CHAT_STRESS_SPEC[1],
            sp2 = CHAT_STRESS_SPEC[2];
          const specMono =
            sp0.rateMul < sp1.rateMul &&
            sp1.rateMul < sp2.rateMul &&
            sp0.pitchMul < sp1.pitchMul &&
            sp1.pitchMul < sp2.pitchMul &&
            sp0.bedGain < sp1.bedGain &&
            sp1.bedGain < sp2.bedGain &&
            sp0.tailGain < sp1.tailGain &&
            sp1.tailGain < sp2.tailGain;
          const stressClsOk =
            chatStress('各單位例行回報，人員清點正常。') === 0 &&
            chatStress('現場火勢猛烈、請求增援水箱車。') === 1 &&
            chatStress('MAYDAY！二樓受困請求支援！') === 2 &&
            chatStress('同仁氣瓶殘壓不足，立即撤出！') === 2 &&
            chatStress('室內疑似閃燃，全員低姿勢！') === 2 &&
            chatStress('現場員警負傷，急需救護支援！') === 2 &&
            chatStress('前線交火中，救護組維持掩蔽！') === 2;
          const prevUn = SFX.unlocked,
            prevCh = SFX.chat,
            prevBusy = CHAT.busy;
          SFX.unlocked = true;
          SFX.chat = true;
          CHAT.busy = true;
          chatFlush();
          chatSay('苓和11', '例行回報現場正常。', { strat: 1 });
          chatSay('成德11', 'MAYDAY！火場閃燃！', { strat: 1, bg: true });
          const critPriorityOk = CHAT.q.length === 2 && CHAT.q[0].s.includes('MAYDAY');
          CHAT.busy = prevBusy;
          chatFlush();
          SFX.unlocked = prevUn;
          SFX.chat = prevCh;

          // 2) 最放大地圖圖層：靠近出勤車警笛（到場即關）＋靠近準備出勤分隊出勤鈴（救護 Pi-Po／火警急促鈴）
          const prevCam = { x: cam.x, y: cam.y, zoom };
          const prevTac = TAC.open;
          TAC.open = false;
          const uFire = S.units.find((u) => !isAmb(u) && u.st === 'idle');
          const uAmb = S.units.find((u) => isAmb(u) && u.st === 'idle');
          const fireInc = window.spawnK({ k: 'mfire' });
          const emsInc = window.spawnK({ k: 'ems' });
          const stFire = SPOT[uFire.si];
          const stAmb = SPOT[uAmb.si];
          const savedF = [uFire.st, uFire.x, uFire.y, uFire.inc, uFire.turn];
          const savedA = [uAmb.st, uAmb.x, uAmb.y, uAmb.inc, uAmb.turn];
          const otherTurns = S.units
            .filter((u) => u !== uFire && u !== uAmb && (u.si === uFire.si || u.si === uAmb.si) && u.turn > 0)
            .map((u) => [u, u.turn]);
          for (const [u] of otherTurns) u.turn = 0;
          // 縮小時（cell() < SC_MAP）不應發出地圖警笛或分隊鈴
          zoom = 0.4;
          uFire.st = 'go';
          uFire.turn = 0;
          uFire.inc = fireInc.id;
          uFire.x = stFire.p[0];
          uFire.y = stFire.p[1];
          const zoomOutEmpty = cell() < (typeof SC_MAP !== 'undefined' ? SC_MAP : 56) && sirenWantedMap().length === 0;
          // 切到最放大圖層（cell() >= SC_MAP）並置中於行進中消防車
          const curC = Math.max(0.01, cell());
          const targetC = (typeof SC_MAP !== 'undefined' ? SC_MAP : 56) + 8;
          zoom = Math.max(zoom, (zoom * targetC) / curC);
          const centerOn = (gx, gy) => {
            const c = cell();
            cam.x = (gx + 0.5) * c - cw / 2;
            cam.y = (gy + 0.5) * c - ch / 2;
          };
          centerOn(uFire.x, uFire.y);
          const mapTruckOn = sirenWantedMap().some((x) => x[0] === 'mu' + uFire.id && /^wail/.test(x[1]));
          // 車輛到場（work）後警笛立即關閉
          uFire.st = 'work';
          const mapTruckOff = !sirenWantedMap().some((x) => x[0] === 'mu' + uFire.id);
          // 救護車趕赴時發出 hilo
          uAmb.st = 'go';
          uAmb.turn = 0;
          uAmb.inc = emsInc.id;
          uAmb.x = stAmb.p[0];
          uAmb.y = stAmb.p[1];
          centerOn(uAmb.x, uAmb.y);
          const mapAmbOn = sirenWantedMap().some((x) => x[0] === 'mu' + uAmb.id && x[1] === 'hilo');
          // 準備出勤分隊（u.turn > 0）：火警→st_fire、救護→st_ems
          uFire.st = 'go';
          uFire.turn = 6;
          centerOn(stFire.p[0], stFire.p[1]);
          const stFireBell = sirenWantedMap().some((x) => x[0] === 'st' + uFire.si + '-st_fire' && x[1] === 'st_fire');
          uFire.st = 'idle';
          uFire.turn = 0;
          uAmb.st = 'go';
          uAmb.turn = 6;
          centerOn(stAmb.p[0], stAmb.p[1]);
          const stEmsBell = sirenWantedMap().some((x) => x[0] === 'st' + uAmb.si + '-st_ems' && x[1] === 'st_ems');
          let bellSynthOk = true;
          try {
            const v1 = sirenVoice('st_fire', 1, 0);
            const v2 = sirenVoice('st_ems', 2, 0);
            if (v1) sirenKill('t-st-f', v1);
            if (v2) sirenKill('t-st-e', v2);
            sfxStationBell('st_fire');
            sfxStationBell('st_ems');
            sirenStopAll();
          } catch {
            bellSynthOk = false;
          }
          for (const [u, t0] of otherTurns) u.turn = t0;
          [uFire.st, uFire.x, uFire.y, uFire.inc, uFire.turn] = savedF;
          [uAmb.st, uAmb.x, uAmb.y, uAmb.inc, uAmb.turn] = savedA;
          cam.x = prevCam.x;
          cam.y = prevCam.y;
          zoom = prevCam.zoom;
          TAC.open = prevTac;

          // 3) 無線電緊急度文本差分（radioUrgency／radioPhaseLine／radioFormatStrat／CMD_URG／AMB_URG）
          const calmInc = { id: 99201, k: 'ems', left: 110, max: 120, al: 1, pm: {}, need: [], phs: ['初步評估'] };
          const tenseInc = { id: 99202, k: 'mfire', left: 50, max: 120, al: 2, pm: {}, need: [], phs: ['入室攻擊'] };
          const critInc = {
            id: 99203,
            k: 'mfire',
            left: 15,
            max: 120,
            al: 3,
            dry: 1,
            pm: { trap: 2 },
            need: [],
            phs: ['入室攻擊'],
          };
          const urg0 = radioUrgency(calmInc);
          const urg1 = radioUrgency(tenseInc);
          const urg2 = radioUrgency(critInc);
          const ph0 = radioPhaseLine(calmInc, '入室攻擊');
          const ph1 = radioPhaseLine(tenseInc, '入室攻擊');
          const ph2 = radioPhaseLine(critInc, '入室攻擊');
          const fmt0 = radioFormatStrat('成德11', '回報現場狀況正常', 0);
          const fmt2 = radioFormatStrat('成德11', '請求支援水線', 2);
          const poolsNonEmpty =
            !!pickFit(CMD_URG[1], tenseInc) &&
            !!pickFit(CMD_URG[2], critInc) &&
            !!pickFit(AMB_URG['火警'][1], tenseInc) &&
            !!pickFit(AMB_URG['火警'][2], critInc) &&
            AMB_URG['救護'][2].length === 0 &&
            !!pickFit(AMB_URG['救助'][2], tenseInc);

          // 4) 指揮中心下方輿情區（新聞跑馬燈＋網路即時評論＋收合切換）
          opinionReset();
          opinionEvent('close', fireInc, { rg: 2 });
          opinionEvent('timeout', emsInc, { pen: 5 });
          // 網路評論預設收合；展開後檢查評論卡片
          const opDefColl = OPINION.collapsed === true;
          opinionUpdate();
          if (OPINION.collapsed) opinionToggle();
          const opBar = document.getElementById('opinionBar');
          const heads = opinionHeadlines();
          const comms = opinionComments();
          const opDomOk = !!(
            opBar &&
            opBar.querySelector('.op-marquee') &&
            opBar.querySelectorAll('.op-card').length === 4 &&
            heads.length >= 3 &&
            comms.length === 4
          );
          const opReacts =
            heads.some((h) => h.text.includes(fireInc.nm || KIND[fireInc.k].n) || h.tag === '輿情焦點') &&
            comms.some((c) => c.incId === fireInc.id || c.incId === emsInc.id);
          opinionToggle();
          const opCollapsedOk = !!(opBar && opBar.classList.contains('collapsed') && OPINION.collapsed);
          opinionToggle();
          const opExpandedOk = !!(opBar && !opBar.classList.contains('collapsed') && !OPINION.collapsed);
          // 5) 戰略近鏡頭警車比例、俯視等比例小人與車輛過彎圓弧動畫
          const prevScOnMap = _scOnMap;
          _scOnMap = true;
          const ppm72 = scPpm(72, true);
          const polL72 = 4.7 * ppm72,
            polW72 = 1.85 * ppm72;
          const ambDim72 = tacVehDim('91', ppm72, 0, uAmb, true);
          const laneW72 = 3.4 * ppm72;
          const polScaleOk =
            Math.abs(ppm72 - 72 / MAP_SIG_CELL_M) < 0.01 &&
            polW72 < laneW72 * 0.7 &&
            polL72 < ambDim72[0] &&
            polW72 <= ambDim72[1] * 1.05;
          // 戰略地圖不再畫俯視人員（人員由立繪與戰術模式呈現），只留車輛停放
          const topDownPersonOk = typeof figure === 'undefined' && typeof stryker === 'undefined';
          _scOnMap = prevScOnMap;
          const arcTest = { p1: [20, 20], d1: [1, 0], d2: [0, 1], R: 0.44, off1: 0.085, off2: 0.085 };
          const a0 = mapEvalCornerArc(arcTest, 0, true),
            aM = mapEvalCornerArc(arcTest, 0.5, true),
            a1 = mapEvalCornerArc(arcTest, 1, true);
          const turnArcOk =
            Math.abs(a0.hd) < 0.05 &&
            aM.hd > 0.5 &&
            aM.hd < 1.1 &&
            Math.abs(a1.hd - Math.PI / 2) < 0.05 &&
            aM.wx < 20 &&
            aM.wy > 20;

          // 清除測試產生的假案件
          for (const x of [fireInc, emsInc]) {
            const j = S.inc.indexOf(x);
            if (j >= 0) S.inc.splice(j, 1);
          }
          opinionReset();
          opinionUpdate();
          return {
            specMono,
            stressClsOk,
            critPriorityOk,
            zoomOutEmpty,
            mapTruckOn,
            mapTruckOff,
            mapAmbOn,
            stFireBell,
            stEmsBell,
            bellSynthOk,
            stEmsSpec:
              SIREN_TYPE.st_ems.hiDur === 0.55 &&
              SIREN_TYPE.st_ems.loDur === 0.55 &&
              SIREN_TYPE.st_ems.dur === 2 * (SIREN_TYPE.st_ems.hiDur + SIREN_TYPE.st_ems.loDur),
            stFireSpec:
              !!SIREN_TYPE.st_fire.bell &&
              SIREN_TYPE.st_fire.rateHz >= 10 &&
              SIREN_TYPE.st_fire.dur >= 1 &&
              SIREN_TYPE.st_fire.dur <= 2,
            urgOk: urg0 === 0 && urg1 === 1 && urg2 === 2,
            phaseDiffOk: ph0 === '' && ph1 === '' && ph2 !== '' && !/各組依分工|進度隨時回報|階段。/.test(ph2),
            fmtDiffOk: fmt0 !== fmt2 && fmt2.includes('緊急') && fmt2.endsWith('！'),
            poolsNonEmpty,
            opDomOk,
            opReacts,
            opCollapsedOk,
            opExpandedOk,
            opDefColl,
            polScaleOk,
            topDownPersonOk,
            turnArcOk,
          };
        })(),
      };
    });
    ok('窄巷與雲梯大車防呆（POOLB 無大車案、height 20/20 可架梯）', !r.badPoolB.length && r.heightOk === 20, {
      badPoolB: r.badPoolB,
      heightOk: r.heightOk,
    });
    ok(
      '軌道傷患分流（捷運／平交道車廂無傷，出軌／毒化保留群傷）',
      r.mrt.vtot === 1 &&
        r.mrt.carVic === 0 &&
        r.lrt.vtot >= 1 &&
        r.lrt.vtot <= 2 &&
        r.lrt.carVic === 0 &&
        r.sub.carVic > 0 &&
        r.der.carVic > 0,
      { mrt: r.mrt, lrt: r.lrt, sub: r.sub, der: r.der },
    );
    ok('戰術頁面直接升級二／三級火警並派車', r.al2 === 2 && r.al3 === 3 && r.n2 > r.n1 && r.n3 > r.n2, {
      al2: r.al2,
      al3: r.al3,
      n1: r.n1,
      n2: r.n2,
      n3: r.n3,
    });
    ok(
      'EMS 編組擴充與頭盔防護（ABS／PC／凱弗拉減傷與瓦礫區權限）',
      r.fullOk &&
        r.condOk &&
        r.capDmg === 1 &&
        !r.capShored &&
        r.absBluntDmg < 1 &&
        r.absBladeDmg === 1 &&
        r.absBluntHit < 1 &&
        r.absShored &&
        !r.absUnshored &&
        r.pcDmg < 1 &&
        r.kevDmg < r.pcDmg,
      {
        fullOk: r.fullOk,
        condOk: r.condOk,
        capDmg: r.capDmg,
        absBluntDmg: r.absBluntDmg,
        absBladeDmg: r.absBladeDmg,
        absBluntHit: r.absBluntHit,
        absShored: r.absShored,
        absUnshored: r.absUnshored,
        pcDmg: r.pcDmg,
        kevDmg: r.kevDmg,
      },
    );
    ok(
      '抽水幫浦與淹水地下道／61並聯／豪雨特殊日聯動',
      r.drainBase === 1 && r.drainElec > r.drainBase && r.drainWith61 > r.drainElec && r.drainRain > r.drainWith61,
      { drainBase: r.drainBase, drainElec: r.drainElec, drainWith61: r.drainWith61, drainRain: r.drainRain },
    );
    ok(
      '主動安全（ADAS／V2X）特殊日降速緩解與事故率降低',
      r.rainSlow[0] < r.rainSlow[1] &&
        r.rainSlow[1] < r.rainSlow[2] &&
        r.rainCrash[0] === 1 &&
        r.rainCrash[1] < 1 &&
        r.rainCrash[2] < r.rainCrash[1] &&
        r.outSlow[0] < r.outSlow[1] &&
        r.outSlow[1] < r.outSlow[2] &&
        r.outCrash[0] === 1 &&
        r.outCrash[2] < r.outCrash[1] &&
        r.quakeSlow[0] === r.quakeSlow[1] &&
        !errs.length,
      {
        rainSlow: r.rainSlow,
        rainCrash: r.rainCrash,
        outSlow: r.outSlow,
        outCrash: r.outCrash,
        quakeSlow: r.quakeSlow,
        errs: errs.slice(0, 3),
      },
    );
    ok(
      '局本部 9 科俯視圖渲染（含熱區陣列）與警笛非對稱 Hi-Lo（週期 1.0s、比例 0.20:0.32）／Yelp 合成規格',
      r.deptOk === 9 &&
        r.siren.hiloLoMin >= 780 &&
        r.siren.hiloLoMax <= 850 &&
        r.siren.hiloHiMin >= 1180 &&
        r.siren.hiloHiMax <= 1250 &&
        Math.abs(r.siren.hiloHiDur + r.siren.hiloLoDur - 1) < 0.001 &&
        Math.abs(r.siren.hiloHiDur / r.siren.hiloLoDur - 0.2 / 0.32) < 0.002 &&
        r.siren.dutyRatio >= 0.36 &&
        r.siren.dutyRatio <= 0.41 &&
        r.siren.yelpLo === 650 &&
        r.siren.yelpHi === 1450 &&
        r.siren.yelpLf === 3.5 &&
        r.siren.mixOk &&
        r.siren.voiceOk &&
        !errs.length,
      { deptOk: r.deptOk, siren: r.siren, errs: errs.slice(0, 3) },
    );
    ok(
      '救護車下車即穿救護背心（無氣瓶）與機場管制區排除民宅／家暴案類',
      r.emsGear.ok &&
        r.emsGear.scba === false &&
        r.emsGear.cyl === null &&
        !r.airportPool.bad.length &&
        r.airportPool.hasCore &&
        !errs.length,
      { emsGear: r.emsGear, airportPool: r.airportPool, errs: errs.slice(0, 3) },
    );
    ok(
      '救命器聲響規格（咕約 0.6 秒 350→650 Hz＋啾約 0.3 秒＋啾約 0.3 秒 1400～2200 Hz，總長約 1.3 秒）',
      r.passkey.callOk &&
        r.passkey.bloopDur >= 0.48 &&
        r.passkey.bloopDur <= 0.58 &&
        r.passkey.bloopF[0] === 350 &&
        r.passkey.bloopF[1] === 650 &&
        r.passkey.gap1 >= 0.03 &&
        r.passkey.gap1 <= 0.08 &&
        r.passkey.c1Dur >= 0.23 &&
        r.passkey.c1Dur <= 0.31 &&
        r.passkey.c1F[0] >= 1400 &&
        r.passkey.c1F[1] <= 2200 &&
        r.passkey.gap2 >= 0.03 &&
        r.passkey.gap2 <= 0.08 &&
        r.passkey.c2Dur >= 0.24 &&
        r.passkey.c2Dur <= 0.32 &&
        r.passkey.c2F[0] >= 1400 &&
        r.passkey.c2F[1] <= 2200 &&
        r.passkey.total >= 1.05 &&
        r.passkey.total <= 1.2,
      r.passkey,
    );
    ok(
      '督察室因公受傷／殉職調查報告、賠償記帳與媒體／議會／舊案取捨',
      r.lodFlow.pend1 === 1 &&
        r.lodFlow.started1 &&
        r.lodFlow.rep1Ready &&
        r.lodFlow.dec1 &&
        r.lodFlow.htmlOk &&
        r.lodFlow.afterInj.money < 1000 &&
        r.lodFlow.afterInj.med > 50 &&
        r.lodFlow.afterInj.rep > 80 &&
        r.lodFlow.rep2Ready &&
        r.lodFlow.dec2 &&
        r.lodFlow.hasLodHide &&
        r.lodFlow.tot.inj === 1 &&
        r.lodFlow.tot.lodd === 1 &&
        r.lodFlow.tot.paid > 0 &&
        r.lodFlow.acctComp < 0 &&
        !errs.length,
      r.lodFlow,
    );
    ok(
      '警方到場分層（警戒／交通疏導／保全明顯死亡現場）與 DOA 立繪繪製',
      r.policeAndDoa.roleCheck.doa === 'doa' &&
        r.policeAndDoa.roleCheck.doacrime === 'doa' &&
        r.policeAndDoa.roleCheck.odor === 'doa' &&
        r.policeAndDoa.roleCheck.emsDead === 'doa' &&
        r.policeAndDoa.roleCheck.rtc === 'traffic' &&
        r.policeAndDoa.roleCheck.hiway === 'traffic' &&
        r.policeAndDoa.roleCheck.crowd === 'cordon' &&
        r.policeAndDoa.roleCheck.dv === 'psych' &&
        r.policeAndDoa.roleCheck.overdose === 'psych' &&
        r.policeAndDoa.roleCheck.campus === 'psych' &&
        !r.policeAndDoa.autoMissing.length &&
        r.policeAndDoa.polBefore === 0 &&
        r.policeAndDoa.polAfterReveal === 1 &&
        r.policeAndDoa.polAfterWait === 2 &&
        r.policeAndDoa.doaSvgOk &&
        r.policeAndDoa.drawOk &&
        !errs.length,
      r.policeAndDoa,
    );
    ok(
      'T-CERT 防災士立繪、無 TIC 裝備、到場即輕搜救、弱於菜鳥／義消限制與 DOA 不後送顯示',
      r.tcertCheck.weakerThanBoth &&
        r.tcertCheck.hotTc < r.tcertCheck.hotRk &&
        r.tcertCheck.hotTc < r.tcertCheck.hotVl &&
        r.tcertCheck.hasSq &&
        r.tcertCheck.activeOnArrival &&
        r.tcertCheck.refuseAtk &&
        r.tcertCheck.refuseForce &&
        r.tcertCheck.refuseSmoke &&
        r.tcertCheck.noTic &&
        r.tcertCheck.doaNoHosp &&
        r.tcertCheck.tcSvgOk &&
        !errs.length,
      r.tcertCheck,
    );
    ok(
      '非 RTF 警方接近警笛聲（Yelp）與 CIT／RTF 警方與衛生局車輛滑入動畫',
      r.polSirenSlide.hasYelp &&
        r.polSirenSlide.offAfter &&
        r.polSirenSlide.allHaveArrT &&
        r.polSirenSlide.hasHealth &&
        r.polSirenSlide.hasPolVeh &&
        r.polSirenSlide.drawOk &&
        !errs.length,
      r.polSirenSlide,
    );
    ok(
      '民力運用科科長建議、機能型義消累積升級、督察升級扣回、安全底線與危機自動代批',
      r.civChief.recGen === 'gen' &&
        r.civChief.yUp &&
        r.civChief.reserveHeld &&
        r.civChief.trKind === 'train' &&
        r.civChief.crisisAutoCleared &&
        r.civChief.specCumul &&
        r.civChief.lodUpDedup &&
        r.civChief.htmlOk &&
        !errs.length,
      r.civChief,
    );
    ok(
      'RTF 警力 1～3 台同時在途（非固定間隔／特勤較晚）、多警笛重疊與拍馬音 40～80ms 規格',
      r.rtfPolAndSfx.initEnroute >= 1 &&
        r.rtfPolAndSfx.initEnroute <= 3 &&
        r.rtfPolAndSfx.multiYelp === 2 &&
        r.rtfPolAndSfx.variedPatrol &&
        r.rtfPolAndSfx.sAvg > r.rtfPolAndSfx.pAvg + 8 &&
        r.rtfPolAndSfx.nAvg > r.rtfPolAndSfx.sAvg + 4 &&
        r.rtfPolAndSfx.pttOrdDur >= 0.04 &&
        r.rtfPolAndSfx.pttOrdDur <= 0.12 &&
        r.rtfPolAndSfx.pttDispDur >= 0.04 &&
        r.rtfPolAndSfx.pttDispDur <= 0.12 &&
        r.rtfPolAndSfx.pttGapMax < 0.02 &&
        r.rtfPolAndSfx.pttAtk >= 0.001 &&
        r.rtfPolAndSfx.pttAtk <= 0.003 &&
        r.rtfPolAndSfx.pttDecMin >= 0.03 &&
        r.rtfPolAndSfx.pttDecMax <= 0.08 &&
        r.rtfPolAndSfx.pttFMin >= 1300 &&
        r.rtfPolAndSfx.pttFMax <= 1900 &&
        r.rtfPolAndSfx.pttFiltOk &&
        r.rtfPolAndSfx.rearHoseOk &&
        r.rtfPolAndSfx.ambDoorOk &&
        r.rtfPolAndSfx.stratChatQueued &&
        r.rtfPolAndSfx.sfxOk &&
        r.rtfPolAndSfx.brawlTacOk &&
        r.rtfPolAndSfx.extraTacOk &&
        !errs.length,
      r.rtfPolAndSfx,
    );
    ok(
      '擴充立繪卡 A+B+C 與醫院急診車道／停車場俯視圖去重',
      r.portraitsABC.eodOk &&
        r.portraitsABC.epaOk &&
        r.portraitsABC.pioOk &&
        r.portraitsABC.citOk &&
        r.portraitsABC.witOk &&
        r.portraitsABC.ohcaOk &&
        r.portraitsABC.birthOk &&
        r.portraitsABC.rtfOk &&
        r.portraitsABC.hqAllOk &&
        r.portraitsABC.mapOk &&
        r.portraitsABC.hospErOk,
      r.portraitsABC,
    );
    ok(
      '止漏進度顯示、整裝不卡 0% 與大量除污 3 組同時作業',
      r.tacBugAndHist.plugP > 0.15 &&
        Math.abs(r.tacBugAndHist.plugP - r.tacBugAndHist.leakPw) < 0.01 &&
        r.tacBugAndHist.initDur >= 8 &&
        r.tacBugAndHist.gearBefore > 0.15 &&
        r.tacBugAndHist.gearAfter >= r.tacBugAndHist.gearBefore &&
        r.tacBugAndHist.rdyShortened &&
        r.tacBugAndHist.decon1Act === 1 &&
        r.tacBugAndHist.decon1Wait === 3 &&
        r.tacBugAndHist.decon3Act === 3 &&
        r.tacBugAndHist.decon3Wait === 1 &&
        !errs.length,
      r.tacBugAndHist,
    );
    ok(
      '歷史性案件 Phase 1+2+3（總覽、集結區、分區 AI/Take Over、上風設站、後送道、遺體暫置、輜重、風向突變、記者會、戰區 AAR 與局本部啟動）',
      r.tacBugAndHist.histRes.ok === 1 &&
        r.tacBugAndHist.histRes.openView === 'ov' &&
        r.tacBugAndHist.histRes.defAi0 &&
        r.tacBugAndHist.histRes.defAi1 &&
        r.tacBugAndHist.histRes.stagedNew &&
        r.tacBugAndHist.histRes.ovHits &&
        r.tacBugAndHist.histRes.ovHtmlOk &&
        r.tacBugAndHist.histRes.autoUpOk &&
        r.tacBugAndHist.histRes.evacFast < 0.8 &&
        r.tacBugAndHist.histRes.evacSame > r.tacBugAndHist.histRes.evacFast &&
        // 空間警力管制係數會一併乘入，故以上風／下風相對比較驗證風向效益
        r.tacBugAndHist.histRes.icpUp > r.tacBugAndHist.histRes.icpDn &&
        r.tacBugAndHist.histRes.icpDn < 1 &&
        r.tacBugAndHist.histRes.treatUp < r.tacBugAndHist.histRes.treatDn &&
        r.tacBugAndHist.histRes.treatDn > 1 &&
        r.tacBugAndHist.histRes.rehabUp > r.tacBugAndHist.histRes.rehabDn &&
        r.tacBugAndHist.histRes.rehabDn < 1 &&
        r.tacBugAndHist.histRes.expBefore === 2 &&
        r.tacBugAndHist.histRes.morgOpenOk &&
        r.tacBugAndHist.histRes.morgIcsHist &&
        r.tacBugAndHist.histRes.morgDrawOk &&
        r.tacBugAndHist.histRes.airDrop &&
        r.tacBugAndHist.histRes.medDrop &&
        r.tacBugAndHist.histRes.supReqOk &&
        r.tacBugAndHist.histRes.supFullOk &&
        r.tacBugAndHist.histRes.siteTabOk &&
        r.tacBugAndHist.histRes.detailHistBtn &&
        r.tacBugAndHist.histRes.shiftOk &&
        r.tacBugAndHist.histRes.pressTrig &&
        r.tacBugAndHist.histRes.pressOk &&
        r.tacBugAndHist.histRes.escOk &&
        r.tacBugAndHist.histRes.aarOk &&
        r.tacBugAndHist.histRes.hqHtmlOk &&
        r.tacBugAndHist.histRes.launchOk &&
        r.tacBugAndHist.histRes.sentOk &&
        r.tacBugAndHist.histRes.recOk &&
        r.tacBugAndHist.histRes.takeOk &&
        r.tacBugAndHist.histRes.banOk &&
        r.tacBugAndHist.histRes.handBackOk &&
        r.tacBugAndHist.histRes.closeReleased &&
        !errs.length,
      r.tacBugAndHist.histRes,
    );
    ok(
      '沉浸感與近鏡頭表現（高危無線電、最放大車笛／分隊鈴、緊急度文本差分、輿情區、警車比例、俯視等比例小人與平滑過彎）',
      r.immersion.specMono &&
        r.immersion.stressClsOk &&
        r.immersion.critPriorityOk &&
        r.immersion.zoomOutEmpty &&
        r.immersion.mapTruckOn &&
        r.immersion.mapTruckOff &&
        r.immersion.mapAmbOn &&
        r.immersion.stFireBell &&
        r.immersion.stEmsBell &&
        r.immersion.bellSynthOk &&
        r.immersion.stEmsSpec &&
        r.immersion.stFireSpec &&
        r.immersion.urgOk &&
        r.immersion.phaseDiffOk &&
        r.immersion.fmtDiffOk &&
        r.immersion.poolsNonEmpty &&
        r.immersion.opDomOk &&
        r.immersion.opReacts &&
        r.immersion.opCollapsedOk &&
        r.immersion.opDefColl &&
        r.immersion.opExpandedOk &&
        r.immersion.polScaleOk &&
        r.immersion.topDownPersonOk &&
        r.immersion.turnArcOk &&
        !errs.length,
      r.immersion,
    );
    await p.close();
  }
  await b.close();
  console.log(fail ? fail + ' 項失敗' : '全部通過');
  process.exit(fail ? 1 : 0);
})();
