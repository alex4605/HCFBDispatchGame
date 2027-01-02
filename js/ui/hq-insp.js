// 局本部 · 督察室：勤務戰情考評（歷史檔案・AAR 回看・分隊負荷）與系統異常診斷（卡關偵測・效能・督察報告）
'use strict';
let inspSub = 'stats';

/** 督察室業務分類按鈕 */
const hqInspSegHTML = () =>
  hqSegHTML(
    'insp',
    '督察室',
    inspSub,
    [
      ['stats', '📊 勤務戰情', ''],
      ['lod', '⚖️ 職安撫卹', segN(lodPending()), 1],
      ['diag', '🔎 系統診斷', segN(INSP.err.length + INSP.stuck.length), 1],
    ],
    'inspsub',
  );

const hqInspHTML = () => (inspSub === 'lod' ? hqLodHTML() : inspSub === 'stats' ? hqStatsHTML() : hqInspDiagHTML());

/** 一次卡頓的說明 @param {SlowFrame} r */
const inspTopTxt = (r) =>
  Math.round(r.ms) + ' ms（' + r.where + (r.why ? '・' + r.why : '') + '，第 ' + r.day + ' 日）';

function hqInspDiagHTML() {
  const F = INSP.fr,
    avg = F.n ? F.sum / F.n : 0,
    etc = Object.keys(F.etc)
      .sort((a, b) => F.etc[b] - F.etc[a])
      .map((k) => k + ' ' + F.etc[k])
      .join('・');
  const st = {};
  for (const u of S.units) st[u.st] = (st[u.st] || 0) + 1;
  const STN = {
    idle: '待命',
    go: '出勤途中',
    work: '現場作業',
    tx: '送醫',
    hosp: '前往醫院',
    give: '醫院交接',
    clean: '清消',
    back: '返隊',
    fill: '前往補水',
    filling: '補水',
    duty: '公務',
    dgo: '前往公務',
    oos: '報停',
    away: '外縣市支援',
  };
  let h =
    '<div class="sub" style="margin:4px 0 6px">彙整遊戲執行中的系統異常與疑似卡關案件。遇到問題時請按「匯出督察報告」，回報時附上下載的 JSON 檔。</div>';
  h +=
    '<div class="row" style="justify-content:flex-start;gap:6px;padding:0 0 6px"><button data-inspexp="1" class="on">📄 匯出督察報告</button><button data-inspclr="1">清除紀錄</button></div>';
  h +=
    '<div class="kv">' +
    '<div><b>系統異常</b><span style="color:' +
    (INSP.err.length ? 'var(--red)' : 'var(--grn)') +
    '">' +
    INSP.err.reduce((a, e) => a + e.n, 0) +
    ' 次（' +
    INSP.err.length +
    ' 種）</span></div>' +
    '<div><b>疑似卡關案件</b><span style="color:' +
    (INSP.stuck.length ? 'var(--amb)' : 'var(--grn)') +
    '">' +
    INSP.stuck.length +
    ' 件</span></div>' +
    '<div><b>平均畫格</b>' +
    avg.toFixed(1) +
    ' ms（約 ' +
    (avg ? Math.round(1000 / avg) : 0) +
    ' fps）</div>' +
    '<div><b>最慢畫格／卡頓</b>' +
    F.max.toFixed(0) +
    ' ms／' +
    F.slow +
    ' 次</div>' +
    '<div><b>其中遊戲運算造成</b>' +
    F.own +
    ' 次，單格最久 ' +
    F.ownMax.toFixed(0) +
    ' ms' +
    (F.own
      ? '（' +
        Object.keys(F.by)
          .sort((a, b) => F.by[b] - F.by[a])
          .map((k) => {
            const p = Object.values(INSP_PART)
              .filter((w) => F.part[k + '|' + w])
              .map((w) => w + ' ' + F.part[k + '|' + w]);
            return k + ' ' + F.by[k] + (p.length ? '（' + p.join('、') + '）' : '');
          })
          .join('・') +
        '）'
      : '') +
    '</div>' +
    (etc ? '<div><b>其餘卡頓</b>' + etc + '</div>' : '') +
    (F.top.length ? '<div><b>最慢的幾次</b>' + F.top.map(inspTopTxt).join('、') + '</div>' : '') +
    '<div><b>地圖種子・日數</b><span class="mono">' +
    S.seed +
    ' · 第 ' +
    S.day +
    ' 日</span></div>' +
    '<div><b>進行中案件</b>' +
    S.inc.length +
    ' 件（戰術 ' +
    S.inc.filter((i) => i.tac).length +
    '）</div>' +
    '<div><b>進線頻率</b>×' +
    spawnFreq().toFixed(2) +
    '（' +
    S.nst +
    '/' +
    SPOT.length +
    ' 分隊）</div>' +
    '<div><b>車輛</b>' +
    S.units.length +
    ' 輛</div>' +
    '</div>';
  h +=
    '<div class="sub" style="margin:2px 0 6px">車輛狀態：' +
    Object.keys(st)
      .sort((a, b) => st[b] - st[a])
      .map((k) => (STN[k] || k) + ' ' + st[k])
      .join('・') +
    '</div>';
  // 疑似卡關
  h +=
    '<div class="shopg">疑似卡關案件 <span class="sub">（現場有車作業、進度停滯超過 ' +
    INSP_STALL +
    ' 秒）</span></div>';
  if (!INSP.stuck.length) h += '<div class="sub" style="padding:4px 8px">目前沒有偵測到卡關。</div>';
  else {
    h += '<div class="sec-log">';
    for (const s of INSP.stuck.slice(0, 10))
      h +=
        '<div class="sec-lr"><span>第 ' +
        s.day +
        ' 日 · <b>' +
        esc(s.n) +
        '</b> <span class="sub">' +
        esc(s.k) +
        (s.sc ? '／' + esc(s.sc) : '') +
        ' · 進度 ' +
        s.work +
        '% · 停滯 ' +
        s.stall +
        ' 秒 · 現場 ' +
        s.on +
        ' 車' +
        (s.tac
          ? ' · 待命小組 ' + s.idle + ' · 剩餘受困 ' + s.vic + ' · 火點 ' + s.fire + '<br>任務：' + esc(s.tasks || '—')
          : '') +
        '</span></span></div>';
    h += '</div>';
  }
  // 系統異常
  h += '<div class="shopg">系統異常紀錄 <span class="sub">（相同錯誤只累計次數）</span></div>';
  if (!INSP.err.length) h += '<div class="sub" style="padding:4px 8px">本次遊玩尚無系統異常。</div>';
  else {
    h += '<div class="sec-log">';
    for (const e of INSP.err.slice(0, 12))
      h +=
        '<div class="sec-lr insp-err"><span><b style="color:var(--red)">' +
        esc(e.m) +
        '</b>' +
        (e.n > 1 ? ' <span class="tag" style="background:var(--red)">×' + e.n + '</span>' : '') +
        '<br><span class="sub mono">' +
        esc(e.where.trim()) +
        '</span><br><span class="sub">第 ' +
        (e.first.day || '?') +
        ' 日' +
        (e.first.tac ? ' · 戰術畫面（' + esc(e.first.tac) + '）' : '') +
        (e.src ? ' · ' + esc(e.src) : '') +
        '</span></span></div>';
    h += '</div>';
  }
  if (INSP.seen.length)
    h +=
      '<div class="sub" style="margin-top:6px;color:var(--amb)">上次遊玩留下 ' +
      INSP.seen.length +
      ' 筆未清除的異常紀錄，會一併寫入督察報告。</div>';
  return h;
}
