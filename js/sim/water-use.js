// 用水紀錄：每一案累計打了多少水、最高流量、水從哪裡來。只做記錄，不影響模擬，不使用亂數
// 換算和供水面板相同：遊戲 1 秒＝現場 10 秒，所以公升＝L/min ÷ 6 × 模擬秒
'use strict';

/** 水的來源：消防栓、水庫車、天然水源、車上水箱（含幫浦車往返補的水） */
const WU_SRC = /** @type {const} */ ({ hyd: '消防栓', tender: '水庫車', draft: '天然水源', tank: '車上水箱' });
/** 統計保留用水最多的幾件火警 */
const WU_TOP = 5;

/** 一案的用水帳（公升）；fill 是補進水箱、還沒打出去的水 @param {Incident} inc @returns {WaterUse} */
const wuOf = (inc) =>
  inc.wu || (inc.wu = { L: 0, pk: 0, hyd: 0, tender: 0, draft: 0, tank: 0, fill: { hyd: 0, tender: 0, draft: 0 } });

/** 現在接進來的水，各種來源各占多少（合計 1） @param {Incident} inc @param {number} tkr 現場水庫車這一步送出的水量（L/s） */
function wuMix(inc, tkr) {
  const m = { hyd: 0, tender: 0, draft: 0 };
  if (tenderOn(inc)) {
    m.tender = 1;
    return m;
  }
  const w = wspOf(inc),
    v = w.chains.length > 1 ? wspFlows(inc) : [wspSupply(inc)];
  w.chains.forEach((c, i) => {
    const s = i ? w.src[c.src] : wspSrc(inc);
    m[s && s.kind === 'draft' ? 'draft' : 'hyd'] += v[i] || 0;
  });
  // 現場水庫車直接補水
  m.tender = tkr;
  const sum = m.hyd + m.draft + m.tender;
  if (sum > 0) for (const k of /** @type {const} */ (['hyd', 'tender', 'draft'])) m[k] /= sum;
  return m;
}

/**
 * 每步記帳（都是遊戲水量單位）
 * @param {Incident} inc @param {number} direct 接進來直接打出去的 @param {number} tank 由水箱打出去的
 * @param {number} fill 多餘的進水補進水箱的 @param {number} dt @param {number} [tkr] 進水裡由現場水庫車送的（L/s）
 */
function wuStep(inc, direct, tank, fill, dt, tkr = 0) {
  if (!(dt > 0) || !(direct + tank + fill > 0)) return;
  const U = wuOf(inc),
    F = U.fill,
    k = WS_LPM / 6,
    ks = /** @type {const} */ (['hyd', 'tender', 'draft']);
  if (direct + fill > 0) {
    const m = wuMix(inc, tkr);
    for (const s of ks) {
      U[s] += direct * k * m[s];
      F[s] += fill * k * m[s];
    }
  }
  // 水箱的水先算接水後補進去的，剩下才是車子自己載來的
  if (tank > 0) {
    const L = tank * k,
      had = F.hyd + F.tender + F.draft,
      r = had > 0 ? Math.min(1, L / had) : 0;
    for (const s of ks) {
      U[s] += F[s] * r;
      F[s] -= F[s] * r;
    }
    U.tank += Math.max(0, L - had * r);
  }
  U.L += (direct + tank) * k;
  // 沒開現場圖時每步記的是平均用水，最高流量換回瞄子全開的那一刻
  U.pk = Math.max(U.pk, (((direct + tank) / dt) * WS_LPM) / (inc.tac ? 1 : WAG_STRAT));
}

/** 公升寫成噸：10 噸以下留一位小數 @param {number} L */
const wuTon = (L) => (L < 9950 ? Math.round(L / 100) / 10 : Math.round(L / 1000).toLocaleString('en-US')) + ' 噸';
/** 各來源的水量與比例，多的在前 @param {WaterUse} U */
const wuSrcTxt = (U) =>
  /** @type {(keyof typeof WU_SRC)[]} */ (Object.keys(WU_SRC))
    .filter((s) => U[s] >= 50)
    .sort((a, b) => U[b] - U[a])
    .map((s) => WU_SRC[s] + ' ' + wuTon(U[s]) + '（' + Math.round((U[s] / U.L) * 100) + '%）')
    .join('、');
/** 有沒有用到水（不到 50 公升不列） @param {Incident} inc */
const wuHas = (inc) => !!inc.wu && inc.wu.L >= 50;

/** 面板的「累計用水」一行 @param {Incident} inc */
const wuRowHTML = (inc) =>
  wuHas(inc) && inc.wu
    ? '<div class="row"><span>累計用水</span><span title="' +
      wuSrcTxt(inc.wu) +
      '">' +
      wuTon(inc.wu.L) +
      '</span></div>'
    : '';

/** 結案報告的用水項目 @param {Incident} inc @returns {[string, string][]} */
function wuSum(inc) {
  const U = inc.wu;
  if (!U || !wuHas(inc)) return [];
  return [
    ['總用水量', wuTon(U.L)],
    ['最高流量', (Math.round(U.pk / 10) * 10).toLocaleString('en-US') + ' L/min'],
    ['水的來源', wuSrcTxt(U)],
  ];
}
/** 歸檔前把報告裡的用水換成最後的數字（分區先結案的，之後其他區還在用水） @param {Incident} inc @param {any[]} sum */
function wuFinal(inc, sum) {
  const now = new Map(wuSum(inc));
  return sum.map((r) => (now.has(r[0]) ? [r[0], now.get(r[0])] : r));
}

/** 結案：火警記進「用水最多的火警」 @param {Incident} inc @param {any} st 統計 @param {string} nm @param {boolean} fire */
function wuRecord(inc, st, nm, fire) {
  const U = inc.wu;
  if (!U || !fire || !wuHas(inc)) return;
  const top = st.wat || (st.wat = []);
  top.push({
    day: S.day,
    nm,
    addr: inc.addr || '',
    L: Math.round(U.L),
    pk: Math.round(U.pk),
    src: wuSrcTxt(U),
    tac: inc.tac ? 1 : 0,
  });
  top.sort((/** @type {any} */ a, /** @type {any} */ b) => b.L - a.L);
  if (top.length > WU_TOP) top.length = WU_TOP;
}
