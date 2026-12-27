// 核心互動自動化回歸測試（零外部相依，以 Node VM + 互動式 DOM/Canvas 測試殼執行真實 dist/app.bundle.js）
// 涵蓋：戰略路況車流與塞車改道、派遣與局本部／名冊／ROE／改裝、歷史性案件雙動線／警力增援／醫療站併車順位／防誤觸退出、Ctrl+K 指令面板、介面密度、通知中心、手機版分頁切換與確定性驗證
// 測試殼在 tests/interact/harness.js，各主題測試在 tests/interact/NN-*.js（自動找出，不必登記）；各檔互不相依，依 CPU 數同時執行
// 只跑部分檔案：node tests/interact.js 34 35；CI 分成幾台同時跑：SHARD=1/3 只跑第一份
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = path.join(__dirname, 'interact');
const only = process.argv.slice(2);
// 分片：依檔名排序後輪流分給各份，每份都不漏、不重複
const [shard, shards] = (process.env.SHARD || '1/1').split('/').map(Number);
const files = fs
  .readdirSync(dir)
  .filter((f) => /^\d+-.*\.js$/.test(f) && (!only.length || only.includes(f.split('-')[0])))
  .sort()
  .filter((_, i) => i % shards === shard - 1);
const jobs = Math.max(1, Number(process.env.JOBS) || os.availableParallelism());

let pass = 0,
  fail = 0,
  next = 0;
/** @type {string[]} */
const bad = [];

/** 執行一個測試檔：整檔跑完才印出，避免各檔輸出交錯 @param {string} f @returns {Promise<void>} */
function runFile(f) {
  return new Promise((done) => {
    const t0 = Date.now();
    let out = '';
    const p = spawn(process.execPath, [path.join(dir, f)], { stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      const ok = (out.match(/^PASS /gm) || []).length,
        ng = (out.match(/^FAIL /gm) || []).length;
      pass += ok;
      fail += ng;
      // 中途當掉，或一項都沒檢查到，也算失敗
      if (code || ng || !ok) bad.push(f + (ng ? '' : code ? '（中途錯誤）' : '（沒有任何檢查）'));
      console.log('── ' + f + '（' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒）\n' + out.trimEnd());
      done();
    });
  });
}

async function worker() {
  while (next < files.length) await runFile(files[next++]);
}

Promise.all(Array.from({ length: Math.min(jobs, files.length) }, worker)).then(() => {
  console.log('\n核心互動回歸測試完成：' + pass + ' PASS，' + fail + ' FAIL（' + files.length + ' 個檔案）');
  if (bad.length || !files.length) {
    console.error('未通過：' + (bad.join('、') || '找不到測試檔'));
    process.exitCode = 1;
  }
});
