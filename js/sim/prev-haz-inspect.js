// 危險物品：排班檢查、代派人員與檢查結果
'use strict';
/** 這個場所還有等局長裁示的事 @param {number} id */
const hazHasDlg = (id) => !!(S.hz && S.hz.dlg && S.hz.dlg.some((g) => g.site === id));
// 場所是否到期需檢查：待複查 > 合規低 > 超過例行週期；回傳排序分數（越大越優先），0 表示不需
function hazDue(s) {
  if (S.duties.some((d) => d.haz === s.id) || s.last === S.day || hazHasDlg(s.id)) return 0;
  if (s.re) return 3 + (S.day >= s.re - 1 ? 1 : 0);
  const age = s.last ? S.day - s.last : 99;
  if (s.comp < 0.5) return 2 + (1 - s.comp);
  return age >= HAZ_CYCLE ? 1 + Math.min(1, age / 60) : 0;
}
// 派車執行檢查（警備車優先）；回傳錯誤訊息，成功回傳 ''
function hazInspect(id) {
  const H = hazEnsure(),
    s = hazSite(id);
  if (!H || !s) return '找不到列管場所';
  if (S.duties.some((d) => d.haz === id)) return s.n + ' 已在檢查中';
  if (hazRun() >= HAZ_MAXRUN) return '檢查人力已滿（同時最多 ' + HAZ_MAXRUN + ' 件）';
  const d = /** @type {Duty} */ ({
    id: uid++,
    n: (s.re ? '危險物品複查：' : '危險物品檢查：') + s.n,
    code: '警',
    dur: 50,
    rep: 0.4,
    sc: 20,
    x: s.x,
    y: s.y,
    ax: s.ax,
    ay: s.ay,
    left: 1e9,
    unit: null,
    run: 0,
    addr: s.addr,
    haz: id,
  });
  const u = dutyNearest(d, HAZ_CODES);
  if (!u) return '沒有可執行檢查的待命警備車';
  dutyAssign(d, u);
  return '';
}
// 公務派車：依車種順序找最近、可到達的待命車
function dutyNearest(d, codes) {
  for (const code of codes) {
    let best = null,
      bp = null,
      bd = INF;
    for (const u of S.units) {
      if (u.st !== 'idle' || u.code !== code || u.temp) continue;
      const e = Math.abs(u.x - d.x) + Math.abs(u.y - d.y);
      if (e >= bd) continue;
      const p = chase(getF(d, modeOf(u.code)), u);
      if (p) {
        best = u;
        bp = p;
        bd = e;
      }
    }
    if (best) {
      best._dp = bp;
      return best;
    }
  }
  return null;
}
function dutyAssign(d, u) {
  d.code = u.code;
  d.unit = u.id;
  S.duties.push(d);
  u.path = u._dp;
  delete u._dp;
  u.st = 'dgo';
  u.turn = 5 + rng() * 4;
  u.duty = d.id;
  u.inc = null;
  reindex();
}
// 自動排程：每 8 秒（遊戲時間）檢查一次；每日最多 HAZ_DAYQ 件，同時最多 HAZ_MAXRUN 件
function hazAuto() {
  const H = S.hz;
  if (!H || TRAIN.inc) return;
  if (S.t < (H.nextT || 0)) return;
  H.nextT = S.t + 8;
  // 清理：執行車輛已被改派的檢查勤務
  for (let i = S.duties.length - 1; i >= 0; i--) {
    const d = S.duties[i];
    if (!d.haz) continue;
    const u = findUnit(d.unit);
    if (!u || u.duty !== d.id) {
      S.duties.splice(i, 1);
      if (u && u.duty === d.id) u.duty = null;
    }
  }
  if (!H.q || H.q.day !== S.day) H.q = { day: S.day, n: 0 };
  if (H.q.n >= HAZ_DAYQ || hazRun() >= HAZ_MAXRUN) return;
  let best = null,
    bs = 0;
  for (const s of H.sites) {
    const v = hazDue(s);
    if (v > bs) {
      bs = v;
      best = s;
    }
  }
  if (best && !hazInspect(best.id)) H.q.n++;
}
// 檢查完成：合格提升合規率；違規裁處罰鍰並限期改善（部分情況產生兩難事項，待局長裁示）
function hazInspDone(d) {
  const s = hazSite(d.haz);
  if (!s) return;
  const re = !!s.re;
  s.last = S.day;
  s.nInsp++;
  // 收過業者禮品：檢查人員睜一隻眼閉一隻眼，報告合格但實際未改善
  if (s.gift && S.day <= s.gift) {
    s.re = 0;
    hazLog(s, '檢查合格（合規 ' + Math.round(s.comp * 100) + '%）');
    return;
  }
  // 業者向檢查人員送禮（不論檢查結果，檢查照常進行）
  if (!re && !s.demo && rng() < 0.04 && hazDlgOK()) {
    hazDlg(
      'gift',
      s,
      0,
      '檢查結束後，業者硬塞' +
        pick(['中秋禮盒與商品禮券', '高級茶葉禮盒', '餐廳招待券', '加油禮券']) +
        '給檢查人員，表示「只是一點心意，以後還請多多關照」',
    );
    // 送禮另案處理，檢查結果照常判定
  }
  if (re) {
    if (rng() < 0.85) {
      s.re = 0;
      s.comp = +Math.min(0.97, 0.88 + rng() * 0.08).toFixed(2);
      hazLog(s, '複查合格，缺失均已改善（合規 ' + Math.round(s.comp * 100) + '%）');
      return;
    }
    const f = Math.round(6 + rng() * 4);
    // 複查未過：業者常以設備採購、施工期程為由請求寬限
    if (rng() < 0.35 && hazDlgOK()) {
      hazDlg(
        'grace',
        s,
        f,
        '複查仍未改善，業者以「' +
          pick(['改善工程需廠商排程', '防爆設備進口需時', '需停產才能施工', '主管機關審查中']) +
          '」為由，申請寬限 7 日',
      );
      return;
    }
    hazFine(s, f, '複查仍未改善：再處罰鍰 ' + f + ' 萬，重新限期 ' + HAZ_RE_D + ' 日改善');
    return;
  }
  if (rng() < (1 - s.comp) * 0.9) {
    const items = 1 + (rng() < 0.4 ? 1 : 0) + (rng() < (1 - s.comp) * 0.5 ? 1 : 0);
    const VI = [
      '儲存量超過核准量',
      '安全距離不足',
      '靜電接地失效',
      '緊急遮斷閥故障',
      '滅火設備未定期檢修',
      '未設置洩漏偵測警報',
      '管理人員未在場',
    ];
    const what = [];
    for (let i = 0; i < items; i++) {
      const v = VI[Math.floor(rng() * VI.length)];
      if (!what.includes(v)) what.push(v);
    }
    let f = 0;
    for (let i = 0; i < items; i++) f += 2 + Math.round(rng() * 8); // 消防法：公共危險物品違規處新臺幣 2 萬～10 萬元罰鍰（每項）
    s.nViol++;
    hazDemoLose(s, '查獲違規');
    const txt = '查獲違規 ' + items + ' 項（' + what.join('、') + '）';
    // 重罰時民代常出面關說；違規業者多時媒體會追問名單；重罰業者可能提起訴願
    const r = rng();
    if (f >= 8 && r < hazLobbyP() && hazDlgOK()) {
      const who = pick(['轄區市議員服務處', '地方里長', '業者所屬公會理事長', '某立委辦公室']);
      hazDlg('lobby', s, f, txt + '，擬罰鍰 ' + f + ' 萬；' + who + '來電，希望「從輕發落、給業者一次機會」', who);
      return;
    }
    hazFine(s, f, txt + '：罰鍰 ' + f + ' 萬，限期 ' + HAZ_RE_D + ' 日改善（第 ' + (S.day + HAZ_RE_D) + ' 日前複查）');
    msg = '危險物品檢查：' + s.n + ' 查獲違規，罰鍰 ' + f + ' 萬';
    if (f >= 10 && r < 0.4 && hazDlgOK())
      hazDlg(
        'appeal',
        s,
        f,
        '業者不服 ' +
          f +
          ' 萬罰鍰，委任律師提起訴願，主張「' +
          pick(['檢查程序未會同業者代表', '超量是盤點誤差', '設備已在檢查前報修']) +
          '」',
      );
    else if (r > 0.95 && hazDlgOK())
      hazDlg('pub', s, 0, '記者詢問本次查獲違規的' + HAZ_T[s.t].n + '名單，是否公布業者名稱？');
    return;
  }
  s.comp = +Math.min(0.97, s.comp + 0.3 + (S.trait === 'flame' ? FLAME_COMP : 0) + rng() * 0.1).toFixed(2);
  hazLog(s, '檢查合格（合規 ' + Math.round(s.comp * 100) + '%）');
  hazGood(s);
}
