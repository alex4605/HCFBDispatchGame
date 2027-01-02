// 等待迫降的航空器案件：塔台先通報，車可以先派、到跑道外側待命；飛機落地、停妥後才揭露災情、開始計時與處置
// 案件資料 inc.ldg：at 觸地時刻、dir 進場方向（1 朝東、-1 朝西）、st 進度。飛機位置只由 S.t 換算，畫面在 render/map-landing.js
'use strict';
/** 報案內容是「還在天上」的說法 */
const LDG_WAIT_RE = /準備迫降|即將迫降|返航/; // 亂流、故障戒備的報案內容都有「返航」
/** 報案內容是已經停在停機坪上的飛機（其他都停在跑道旁） */
const LDG_APRON_RE = /停機坪/;
/** 從通報到觸地的秒數（和報案人說的時間一致） @type {Record<string, number>} */
const LDG_T = { airlanding: 90, aircraft: 120, cabinsmoke: 90, turbhurt: 90, precaut: 100, hijack: 90 };
const LDG_V = 3, // 進場速度（格／秒，約 60 m/s）
  LDG_TD = 4.5, // 觸地點離跑道頭幾格
  LDG_FINAL = 30, // 觸地前幾秒進入最後進場
  LDG_DOWN = 0.22, // 停妥時偏出跑道、壓在草地上的位置（格，由災點格中心往跑道側）
  LDG_ST = { wait: 0, final: 1, roll: 2, stop: 3 };

/** 正常落地、停在跑道上的返航客機（沒有擦地、沒有衝出跑道） @param {any} inc */
const ldgSoft = (inc) => inc.k === 'cabinsmoke' || ldgCalm(inc);
/** 飛機本身沒有冒煙：載著傷者、故障戒備或遭劫持 @param {any} inc */
const ldgCalm = (inc) => inc.k === 'turbhurt' || inc.k === 'precaut' || inc.k === 'hijack';
/** 面板上怎麼叫這架飛機 @param {any} inc */
const ldgNm = (inc) => (inc.k === 'hijack' ? '遭劫持' : ldgSoft(inc) ? '返航' : '迫降');
/** 塔台的通報：進場、觸地、停妥，以及還沒有車到場時的提醒 @param {any} inc */
const ldgSay = (inc) =>
  inc.k === 'hijack'
    ? {
        final: '遭劫持的客機進入最後進場',
        roll: '客機觸地，正常減速。',
        stop: '客機停在跑道上，跑道已關閉。現場由警方指揮，消防與救護在外圍待命，不要靠近飛機。',
        none: '遭劫持的客機已落地',
      }
    : ldgSoft(inc)
      ? {
          final: '返航客機進入最後進場',
          roll: ldgCalm(inc) ? '客機觸地，正常減速。' : '客機觸地，正常減速，客艙還在冒煙！',
          stop: ldgCalm(inc) ? '客機停妥，消防與救護可以靠近。' : '客機停在跑道上，跑道已關閉，消防與救護可以靠近！',
          none: '客機已落地',
        }
      : {
          final: '迫降客機進入最後進場',
          roll: '客機觸地，機腹擦出火花，正在減速！',
          stop: '客機偏出跑道停在草地上，跑道已關閉，消防與救護可以進場！',
          none: '客機已迫降',
        };

/** 飛機還沒停妥：現場車輛只能待命 @param {any} inc */
const ldgWait = (inc) => !!inc.ldg && inc.ldg.st < LDG_ST.stop;
/** 滑行幾秒停下來（等減速） @param {any} inc */
const ldgRollT = (inc) => (2 * Math.abs(inc.x + 0.5 - ldgTouchX(inc.ldg.dir))) / LDG_V;
/** 觸地點 @param {number} dir */
const ldgTouchX = (dir) => (AP ? AP.x0 : 0) + (dir > 0 ? AL.rx[0] + LDG_TD : AL.rx[1] + 1 - LDG_TD);
/** 離觸地還有幾秒 @param {any} inc */
const ldgLeft = (inc) => Math.max(0, inc.ldg.at - S.t);
/** 面板與地圖上的短句 @param {any} inc */
const ldgTxt = (inc) => (ldgLeft(inc) > 0 ? '落地 ' + fmt(ldgLeft(inc)) : '滑行中');

/**
 * 航空器案件先決定報案內容，再決定飛機停在哪：迫降與衝出跑道都停在跑道旁的草地，不會在航廈門口
 * @param {string} k @param {any} o spawn 的參數；o.ldg 指定一定是等待迫降，o.down 指定已經停在跑道旁
 * @returns {{ c?: number[], a?: number[], ov: any, ldg?: any } | null} 停在停機坪上的只有報案內容，位置照一般抽選
 */
function ldgPlan(k, o) {
  const down = !!(o && o.down),
    ov0 = (o && o.ov) || {};
  if (!LDG_T[k] || !AP || (o && o.ov && !down)) return null;
  const all = callPool(KIND[k].dlg),
    L = all.filter((/** @type {string[]} */ s) =>
      down ? !LDG_WAIT_RE.test(s[0]) && !LDG_APRON_RE.test(s[0]) : !(o && o.ldg) || LDG_WAIT_RE.test(s[0]),
    ),
    sc = pick(L.length ? L : all),
    txt = sc.join(' ');
  if (LDG_APRON_RE.test(txt)) return { ov: { ...ov0, sc } };
  const dir = rng() < 0.5 ? 1 : -1,
    bk = spawnBlocked(),
    y = AP.y0 + AL.runways[0] - 1,
    cs = [];
  // 停在跑道後半段，留出夠長的滑行距離；聯絡道是車要走、要停的路，和它隔開一格
  for (let i = 15; i <= 24; i++) {
    const x = dir > 0 ? AP.x0 + AL.rx[0] + i : AP.x0 + AL.rx[1] - i;
    if (!RD[K(x - 1, y)] && !RD[K(x, y)] && !RD[K(x + 1, y)] && RD[K(x, y - 1)] && !bk[K(x, y)]) cs.push([x, y]);
  }
  if (!cs.length) return { ov: { ...ov0, sc: all.find((/** @type {string[]} */ s) => LDG_APRON_RE.test(s[0])) || sc } };
  const c = pick(cs),
    wait = !down && LDG_WAIT_RE.test(txt);
  return {
    c,
    a: [c[0], y - 1],
    ov: { ...ov0, sc },
    ldg: { at: wait ? S.t + LDG_T[k] : S.t - 60, dir, st: wait ? LDG_ST.wait : LDG_ST.stop },
  };
}

/** 等待迫降時車到了：在跑道外側待命，先不揭露災情 @param {any} inc @param {Unit} u */
function ldgStage(inc, u) {
  radio(inc, u.cs, '到達機場，已在跑道外側待命，等候客機落地。');
}

/** 每一步推進；回傳 true 表示飛機還沒停妥，這件案子先不計時、不處置 @param {any} inc @param {number} dt @param {Unit | null} first */
function ldgStep(inc, dt, first) {
  const g = inc.ldg;
  if (!g || g.st >= LDG_ST.stop) return false;
  stepAgencies(inc, KIND[inc.k], dt, first);
  if (g.st === LDG_ST.wait && S.t >= g.at - LDG_FINAL) {
    g.st = LDG_ST.final;
    radio(inc, '塔台', ldgSay(inc).final + '，約 ' + Math.ceil(ldgLeft(inc)) + ' 秒後落地，各單位留在跑道外側。');
  }
  if (g.st === LDG_ST.final && S.t >= g.at) {
    g.st = LDG_ST.roll;
    radio(inc, '塔台', ldgSay(inc).roll);
  }
  if (g.st !== LDG_ST.roll || S.t < g.at + ldgRollT(inc)) return true;
  g.st = LDG_ST.stop;
  radio(inc, '塔台', ldgSay(inc).stop);
  const u = onScene(inc).find((/** @type {Unit} */ v) => v.st === 'work');
  if (u) reveal(inc, u);
  else msg = ldgSay(inc).none + '，' + inc.addr + '還沒有車到場，請盡快派遣';
  return false;
}
