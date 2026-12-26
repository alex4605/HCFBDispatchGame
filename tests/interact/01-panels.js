// 核心互動測試：介面面板與確定性
'use strict';
const crypto = require('node:crypto');
const { check, createAppSandbox } = require('./harness');
const sb = createAppSandbox({ seed: 5 });

// ============================================================
// 測試 5：第三階段現代化 UI（Ctrl+K 指令面板、介面密度、速查表、通知中心、手機版分頁）
// ============================================================
const uiCheck = (() => {
  // Ctrl+K 開啟指令面板、搜尋、執行與關閉
  sb.fireKey('k', { ctrlKey: true });
  const openedByShortcut = sb.run('cmdPaletteOn') === true;
  const inp = sb.elsById.get('cmdInput');
  inp.value = '路況';
  sb.elsById.get('cmdPalette').dispatchEvent({ type: 'input', target: inp });
  const filteredHasTraffic = sb.elsById.get('cmdList').innerHTML.includes('路況');
  // 按 Enter 執行切換路況
  sb.fireKey('Enter');
  const closedAfterEnter = sb.run('cmdPaletteOn') === false;
  const trafficToggledByCmd = sb.run('mapTrafficOn') === true;
  // 恢復關閉路況
  sb.run('toggleMapTrafficOn()');

  // 介面密度切換與持久化
  const d0 = sb.run('uiDensityGet()');
  const d1 = sb.run('uiDensityToggle()');
  const appHasCompact = sb.elsById.get('app').getAttribute('data-density') === 'compact';
  const storedDensity = sb.storage.get('hcfb.ui.density') === 'compact';
  sb.run('uiDensityToggle()');
  // 改名 Harbor City：舊 kcfb.* 鍵搬到 hcfb.*，既有新鍵不被覆蓋
  const migOk =
    sb.run(`(() => {
    const m = new Map([['kcfb.save', 'A'], ['kcfb.sfx', 'old'], ['hcfb.sfx', 'new'], ['other', 'x']]);
    const st = { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    const n = migrateStorageKeys(st);
    return n === 1 && m.get('hcfb.save') === 'A' && m.get('hcfb.sfx') === 'new' && !m.has('kcfb.save') && !m.has('kcfb.sfx') && m.get('other') === 'x';
  })()`) === true;
  const appCleared = sb.elsById.get('app').getAttribute('data-density') === null;

  // 快捷鍵速查表（含 TAC_GRP 與密度鈕）
  sb.run('helpOpen()');
  const helpHtml = sb.elsById.get('helpModal').innerHTML;
  const helpOk =
    sb.run('helpOn') === true &&
    helpHtml.includes('Ctrl+K') &&
    helpHtml.includes('hlpc') &&
    helpHtml.includes('data-uidensity');
  sb.run('helpClose()');

  // 通知堆疊上限（最多 3 則）與點擊關閉
  const stack = sb.elsById.get('toastStack');
  stack.replaceChildren();
  sb.run(
    `uiToast('通知1','細節1','info',0); uiToast('通知2','細節2','ok',0); uiToast('通知3','細節3','warn',0); uiToast('通知4','細節4','err',0);`,
  );
  const toastCapOk = stack.children.length === 3 && stack.children[2].className.includes('err');
  stack.children[0].click();
  const toastDismissOk = stack.children.length === 2;

  // 行動版（<= 820px）底部 4 分頁切換驗證
  sb.ctx.innerWidth = 390;
  sb.run(`setMobTab('calls')`);
  const mobCalls = sb.elsById.get('app').dataset.mobtab === 'calls';
  sb.run(`setMobTab('hq')`);
  const mobHq = sb.elsById.get('app').dataset.mobtab === 'detail' && sb.run('sel === HQ_ID');
  sb.run(`setMobTab('map')`);
  const mobMap = sb.elsById.get('app').dataset.mobtab === 'map';
  sb.ctx.innerWidth = 1440;

  return {
    openedByShortcut,
    filteredHasTraffic,
    closedAfterEnter,
    trafficToggledByCmd,
    densityOk: d0 === 'comfortable' && d1 === 'compact' && appHasCompact && storedDensity && appCleared,
    migOk,
    helpOk,
    toastCapOk,
    toastDismissOk,
    mobOk: mobCalls && mobHq && mobMap,
  };
})();
check(
  '5. 第三階段 UI 與行動版互動（Ctrl+K 搜尋執行、密度持久化、速查表、通知堆疊與手機分頁）',
  Object.values(uiCheck).every(Boolean),
  uiCheck,
);

// ============================================================
// 測試 6：含戰略交通系統之雙次獨立確定性驗證（同種子逐位元一致）
// ============================================================
function runDetHash(seed) {
  const s = createAppSandbox({ seed });
  const raw = s.run(`(() => {
    for (let i = 0; i < 600; i++) step(0.05);
    const ts = trafficSnapshot();
    return JSON.stringify({
      t: +S.t.toFixed(4), day: S.day, money: S.money, rep: +S.rep.toFixed(4),
      rng: RNG_ST, trfAvg: +ts.avgDensity.toFixed(5), trfCong: +ts.congestedRatio.toFixed(5),
      jams: ts.jams.map(j => [j.x, j.y, j.kind, +j.severity.toFixed(3), +j.buildup.toFixed(3)]),
      inc: S.inc.map(x => [x.id, x.k, x.x, x.y, +x.work.toFixed(3)]),
      u: S.units.map(u => [u.id, u.st, +u.x.toFixed(2), +u.y.toFixed(2), u.jam || 0]),
    });
  })()`);
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}
const hA = runDetHash(7);
const hB = runDetHash(7);
check('6. 含動態車流之雙次獨立模擬完全確定性一致', hA === hB, { hashA: hA, hashB: hB });
