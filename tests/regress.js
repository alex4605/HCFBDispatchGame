// 回歸測試（Playwright，無頭 Chromium）：node tests/regress.js [all|lint|load|web|det|map|normal|dispatch|rules|tac|handoff|school|wall|sday|haz|fi|sec|mci|save|phone|soak|play|chaos|click|fast]
// det：固定劇本跑完後把整體狀態取雜湊，與 tests/golden.json 比對；重構／效能優化必須逐位元不變。刻意改動玩法時用 UPDATE_GOLDEN=1 更新
// 需要可 require('playwright') 的環境；直接開啟 index.html，不需要伺服器
// 亂數固定種子（預設 1，可用 SEED=123 指定），同一種子每次結果相同；失敗時會印出重現指令
// soak：每個戰術案類跑多個種子（SEEDS=5，從 SEED_FROM=1 起算；SOAK_STRICT=1 時有未結案即失敗），統計各案類結案率，用來找出「看運氣」的案類
// play、chaos、click：電腦代玩，抓卡關、洗版、壞掉的文字與數值，見 tests/regress/play.js
// fast：把不需要戰術通關的項目分給數個子行程同時跑（各自開瀏覽器、互不影響），結果依序印出；JOBS=1 可改回逐項
'use strict';
const { failN } = require('./regress/common');
const lint = require('./regress/lint');
const play = require('./regress/play');

const FAST = [
  'fire',
  'rules',
  'school',
  'sday',
  'haz',
  'det',
  'normal',
  'web',
  'load',
  'map',
  'dispatch',
  'wall',
  'fi',
  'sec',
  'mci',
  'handoff',
  'save',
  'phone',
];
const ALL = [
  'fire',
  'load',
  'web',
  'det',
  'map',
  'normal',
  'tac',
  'save',
  'handoff',
  'dispatch',
  'school',
  'wall',
  'sec',
  'mci',
  'haz',
  'fi',
  'sday',
  'rules',
  'phone',
];
const which = process.argv[2] || 'all';

/** 子行程並行跑快速回歸，回傳失敗的項目 */
async function runFast() {
  const { spawn } = require('child_process');
  const jobs = Math.max(1, Number(process.env.JOBS) || Math.min(3, require('os').cpus().length - 1));
  const queue = FAST.slice();
  const bad = [];
  const worker = async () => {
    for (let n = queue.shift(); n; n = queue.shift()) {
      const code = await new Promise((done) => {
        const c = spawn(process.execPath, [__filename, n], { stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '';
        c.stdout.on('data', (d) => (out += d));
        c.stderr.on('data', (d) => (out += d));
        c.on('close', (x) => {
          process.stdout.write('── ' + n + '\n' + out);
          done(x);
        });
      });
      if (code !== 0) bad.push(n);
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  console.log(bad.length ? '失敗項目：' + bad.join('、') : '快速回歸全部通過');
  return bad.length;
}

(async () => {
  if (which === 'fast') process.exit((await runFast()) ? 1 : 0);
  if (which !== 'all' && which !== 'lint' && which !== 'soak' && !(which in play) && !ALL.includes(which)) {
    console.error('沒有這個項目：' + which);
    process.exit(1);
  }
  if (which === 'all' || which === 'lint') lint();
  if (which !== 'lint') {
    // BROWSER=webkit：Safari 的核心；預設 chromium
    const b = await require('playwright')[process.env.BROWSER || 'chromium'].launch();
    for (const n of which === 'all' ? ALL : [which]) await (n in play ? play[n] : require('./regress/' + n))(b);
    await b.close();
  }
  console.log(failN() ? failN() + ' 項失敗' : '全部通過');
  process.exit(failN() ? 1 : 0);
})();
