// 民意輿情（整體參數 0～100）：市民對消防局的整體觀感，由日常勤務的具體表現累積
// - 每案：準時結案、受困救出、OHCA 救回加分；逾時、出包扣分（重大案件放大）
// - 每日：依前一日結案成功率趨近表現分數（成功率 90% → 50、95% → 65、100% → 80），再依基層士氣加減服務態度（-10～+5）；弊案曝光、救護國賠等醜聞直接扣分
// - 議會關係每日往民意值回歸（民意 70 → 議會關係慢慢升到 70）
'use strict';

const PUB_START = 60;

/** 確保民意狀態存在 */
function pubEnsure() {
  if (!S.pub || typeof S.pub !== 'object') S.pub = { v: PUB_START, d: 0, why: {}, hist: [] };
  const P = S.pub;
  if (typeof P.v !== 'number') P.v = PUB_START;
  if (!P.why || typeof P.why !== 'object') P.why = {};
  if (!Array.isArray(P.hist)) P.hist = [];
  // 專責發言人每日僅 4 萬、效果明顯，預設開設（舊存檔保留原選擇）
  if (!PUB_SPK[P.spk]) P.spk = 1;
  if (!(P.rum >= 0)) P.rum = 0;
  return P;
}

/** 目前民意值 */
function pubGet() {
  return S.pub && typeof S.pub.v === 'number' ? S.pub.v : PUB_START;
}

/** 發言人政策（秘書室）：每日費用、謠言傷害倍率、負面消息放大減輕 */
const PUB_SPK = {
  0: {
    n: '不設專責發言人',
    cost: 0,
    rum: 1,
    neg: 1,
    d: '由現場指揮官兼任對外說明，重大案件若沒開設聯訪處，謠言滿天飛',
  },
  1: { n: '專責發言人', cost: 4, rum: 0.5, neg: 0.9, d: '秘書室派專責發言人主動說明：謠言傷害減半、負面消息放大減輕' },
};

/** 媒體放大倍率：媒體關係差時壞消息放大、好消息打折；關係好則相反（0.5～1.5／0.8～1.2） */
function pubMediaK(d) {
  const med = S.hz && S.hz.rel ? S.hz.rel.med : 50;
  if (d < 0) return (1 + (50 - med) / 100) * (PUB_SPK[pubEnsure().spk] || PUB_SPK[0]).neg;
  return 0.8 + med / 250;
}

/** 民意即時增減（經媒體放大；當日累計原因供面板顯示） */
function pubAdd(d, why) {
  const P = pubEnsure();
  d *= pubMediaK(d);
  // 期待落差：民意越高，好表現被視為理所當然（加分遞減）；民意跌到谷底時，壞消息邊際衝擊變小（避免無限下墜）
  if (d > 0) d *= Math.min(1, (100 - P.v) / 40);
  else if (P.v < 30) d *= Math.max(0.3, P.v / 30);
  P.v = Math.max(0, Math.min(100, P.v + d));
  P.d += d;
  if (why) P.why[why] = (P.why[why] || 0) + d;
}

/** 議會關係增減（0～100） */
function polAdd(d) {
  const H = typeof hazEnsure === 'function' ? hazEnsure() : S.hz;
  if (H && H.rel) H.rel.pol = Math.max(0, Math.min(100, H.rel.pol + d));
}

/** 案件結案／逾時對民意的影響 */
function pubOnCase(type, inc, pen) {
  if (!inc || inc.train) return;
  const Kd = KIND[inc.k];
  if (!Kd || inc.k === 'hoax') return;
  const amp = 1 + (Kd.lv || 0) * 0.5 + (Kd.big ? 1 : 0);
  if (type === 'timeout') {
    pubAdd(-(0.4 + (pen || 0) * 0.04) * amp, '案件逾時');
    return;
  }
  const pm = inc.pm || {};
  if (pm.ohcaRosc) pubAdd(0.3, 'OHCA 救回');
  else if ((pm.trap || 0) > 0) pubAdd(0.12 * amp, '受困救出');
  else if (Kd.lv && inc.max > 0 && (inc.left || 0) / inc.max >= 0.45) pubAdd(0.05 * amp, '重大案件迅速結案');
}

/** 民意等級文字 */
function pubLabel(v) {
  return v >= 80 ? '高度肯定' : v >= 65 ? '肯定' : v >= 45 ? '持平' : v >= 30 ? '不滿' : '強烈不滿';
}

/** 每日：依前一日結案成功率趨近表現分數，留下紀錄 */
function pubDaily() {
  const P = pubEnsure();
  const st = typeof statsEnsure === 'function' ? statsEnsure() : null;
  const row = st && st.days ? st.days.find((d) => d.day === S.day - 1) : null;
  const n = row ? row.ok + row.fail : 0;
  if (n > 0) {
    // 結案成功率為主，再加上基層服務態度（士氣長期低落或高昂，市民感受得到）
    const manner = typeof hrMoodPubBias === 'function' ? hrMoodPubBias() : 0;
    const perf = Math.max(0, Math.min(100, 50 + (row.ok / n - 0.9) * 300 + manner));
    const dv = (perf - P.v) * 0.12;
    P.v = Math.max(0, Math.min(100, P.v + dv));
    P.d += dv;
    P.why['結案成功率'] = (P.why['結案成功率'] || 0) + dv;
  }
  const spk = PUB_SPK[P.spk] || PUB_SPK[0];
  if (spk.cost) {
    if (S.money >= spk.cost) {
      S.money -= spk.cost;
      if (typeof acctLog === 'function') acctLog('pub', -spk.cost);
    } else P.spk = 0;
  }
  P.hist.push({ day: S.day - 1, v: Math.round(P.v * 10) / 10, d: Math.round(P.d * 10) / 10, why: P.why });
  if (P.hist.length > 30) P.hist.shift();
  P.d = 0;
  P.why = {};
}

// ── 民意不一定尊重專業：圍觀民眾看得到的畫面也會影響民意 ──
const PUB_WIN_T = 45; // 對外窗冒火煙、到場後遲遲沒有過渡射水的容忍秒數
const PUB_CIV_T = 50; // 臨窗呼救無人救援的容忍秒數
const PUB_REST_T = 60; // 多組人員同時休息輪替的容忍秒數
const PUB_RUM_T = 90; // 重大案件未開設聯訪處、謠言開始流傳的秒數

/** 謠言：重大案件沒有官方說法，網路流傳錯誤訊息（發言人政策減半） */
function pubRumor(inc, B) {
  const P = pubEnsure();
  const k = (PUB_SPK[P.spk] || PUB_SPK[0]).rum;
  P.rum++;
  pubAdd(-1.2 * k, '謠言流傳');
  if (typeof opinionViral === 'function') opinionViral('rumor', inc);
  if (S.hz && S.hz.rel) S.hz.rel.med = Math.max(0, S.hz.rel.med - Math.max(1, Math.round(2 * k)));
  const nm = (KIND[inc.k] && KIND[inc.k].n) || '重大案件';
  const txt = rng() < 0.5 ? '傷亡人數被誇大轉傳' : '「消防隊見死不救」的剪輯影片被轉傳';
  if (B) tacEvt(inc, B, 'warn', nm + '現場未開設聯訪處，媒體拿不到官方說法，謠言四起：' + txt + '，媒體關係與民意下滑');
  else msg = '⚠ ' + nm + '：' + txt + '，媒體關係與民意下滑';
}

/** 戰術現場：每 tick 檢查圍觀民眾看得到的「不作為」畫面 */
function pubTacStep(inc, B, dt) {
  if (!B || B.out || inc.train || !B.sq || !B.sq.length) return;
  const P = (B.pubT = B.pubT || { win: 0, rest: 0, nWin: 0, nRest: 0, rum: 0, nRum: 0 });
  // 1) 1F、2F 對外窗冒火煙，消防隊已到場但沒有人做過渡射水
  if (P.nWin < 2) {
    let show = false;
    for (const n of B.L.N) {
      if (!n.wins || !n.wins.length) continue;
      for (let f = B.bf; f < Math.min(B.F, B.bf + 2) && !show; f++) {
        const x = tacCel(B, f, n.c);
        if (x && (x.h > 0.3 || x.s > 0.55)) show = true;
      }
      if (show) break;
    }
    const trans = B.sq.some((q) => q.task === 'trans');
    P.win = show && !trans ? P.win + dt : Math.max(0, P.win - dt * 2);
    if (P.win >= PUB_WIN_T) {
      P.win = 0;
      P.nWin++;
      pubAdd(-0.8, '窗口火煙未射水');
      if (typeof opinionViral === 'function') opinionViral('win', inc);
      tacEvt(inc, B, 'warn', '圍觀民眾直播窗口冒火：「消防車到了怎麼還不射水？」民意下滑');
    }
  }
  // 2) 重大案件沒有開設聯訪處：媒體拿不到官方說法，謠言四起、媒體關係受損
  if (
    P.nRum < 2 &&
    ((KIND[inc.k] && (KIND[inc.k].lv || 0) >= 2) || (typeof tacIsHistoric === 'function' && tacIsHistoric(inc, B)))
  ) {
    if (B.st && B.st.media) P.rum = 0;
    else P.rum = (P.rum || 0) + dt;
    if (P.rum >= PUB_RUM_T) {
      P.rum = 0;
      P.nRum = (P.nRum || 0) + 1;
      pubRumor(inc, B);
    }
  }
  // 3) 民眾臨窗呼救太久沒人救
  if (B.civs)
    for (const cv of B.civs) {
      if (cv.state !== 'window' || cv.pubHit) continue;
      cv.pubT = (cv.pubT || 0) + dt;
      if (cv.pubT >= PUB_CIV_T) {
        cv.pubHit = 1;
        pubAdd(-0.7, '臨窗呼救久候');
        if (typeof opinionViral === 'function') opinionViral('civ', inc);
        tacEvt(inc, B, 'warn', '民眾在窗邊揮手呼救的畫面被拍下轉傳，民意下滑');
      }
    }
  // 4) 休息輪替的組數太多並持續一陣子（外界只看到「一堆消防員站著不動」）
  if (P.nRest < 2 && typeof tacCat === 'function') {
    let r = 0;
    for (const q of B.sq) if (tacCat(q) === 'rest') r++;
    const many = r >= 3 && r * 2 >= B.sq.length;
    P.rest = many ? P.rest + dt : Math.max(0, P.rest - dt);
    if (P.rest >= PUB_REST_T) {
      P.rest = 0;
      P.nRest++;
      pubAdd(-0.6, '現場人員閒置觀感');
      if (typeof opinionViral === 'function') opinionViral('rest', inc);
      tacEvt(inc, B, 'warn', '網路流傳「現場一堆消防員在休息」的照片，民意下滑');
    }
  }
}

/** 認定非緊急、轉報農業動保處：部分民眾不能接受（中機率扣民意） */
function pubOnRefer(kind) {
  if (rng() < 0.35) {
    pubAdd(kind === 'animal' ? -0.5 : -0.4, kind === 'animal' ? '轉報動保處' : '認定非緊急');
    if (typeof opinionViral === 'function') opinionViral('refer', null);
  }
}

/** 秘書室：設定發言人政策 */
function pubSetSpk(v) {
  const P = pubEnsure();
  if (!PUB_SPK[v]) return;
  P.spk = Number(v);
  msg =
    '發言人政策：' + PUB_SPK[P.spk].n + (PUB_SPK[P.spk].cost ? '（每日 ' + fmtMoney(PUB_SPK[P.spk].cost) + '）' : '');
}
