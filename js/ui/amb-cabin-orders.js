// 車內畫面的預立醫囑：核定後，這件用得到的處置在「給藥處置」那一步一項一項做給玩家看
// 只讀 emsAppliedOrders 的結果，不用 rng()、不寫入案件；新增有適應症的醫囑時要在 AMBC_ORD 補一項（測試會擋）
'use strict';

/**
 * 單項醫囑 → 車內的動作；排列順序就是做的順序。k 為畫法（ambcOrdDraw），空的由別的步驟演、n 為說明、c 為藥袋或藥劑的顏色
 * @type {Record<string, { k: string, n: string, c?: string }>}
 */
const AMBC_ORD = {
  // 判讀與檢查
  poct: { k: 'lab', n: '床邊驗血' },
  stemi_read: { k: '', n: '判讀 12 導程' },
  efast: { k: 'us', n: 'eFAST 創傷超音波' },
  rush_pocus: { k: 'us', n: '超音波找休克原因' },
  blue_pocus: { k: 'us', n: '肺部超音波' },
  // 電氣治療
  manual_defib: { k: 'mon', n: '手動判讀電擊' },
  dsed: { k: 'mon2', n: '兩台電擊器依序放電' },
  sync_cardio: { k: 'sync', n: '同步電擊' },
  tcp: { k: 'pace', n: '經皮心律調節' },
  // 馬上會致命的先處理
  needle_decomp: { k: 'chest', n: '刺針胸腔減壓' },
  finger_decomp: { k: 'chest2', n: '手指胸腔減壓' },
  needle_cric: { k: 'neck', n: '環甲膜穿刺給氧' },
  surgical_cric: { k: 'neck2', n: '外科環甲膜切開' },
  epi_im: { k: 'im', n: '大腿注射腎上腺素', c: '#f97316' },
  // 呼吸道與呼吸
  combivent: { k: 'neb', n: '噴霧擴張支氣管' },
  cpap_bipap: { k: 'cpap', n: '戴上正壓呼吸面罩' },
  hfnc: { k: 'hfnc', n: '經鼻高流量氧氣' },
  ketamine: { k: 'push', n: 'Ketamine 止痛', c: '#fde68a' },
  rocuronium: { k: 'push', n: 'Rocuronium 輔助插管', c: '#f87171' },
  intub: { k: 'tube', n: '氣管插管' },
  vent_train: { k: 'vent', n: '接上呼吸機' },
  // 靜脈推注與肌肉注射
  epi_ohca: { k: 'push', n: 'Epinephrine 靜脈推注', c: '#c4b5fd' },
  amio_arr: { k: 'push', n: 'Amiodarone 靜脈推注', c: '#e5e7eb' },
  atropine_iv: { k: 'push', n: 'Atropine 靜脈推注', c: '#86efac' },
  adenosine_iv: { k: 'push', n: 'Adenosine 快速推注', c: '#bae6fd' },
  calcium_gluconate: { k: 'push', n: '葡萄糖酸鈣緩推', c: '#f8fafc' },
  sodium_bicarb: { k: 'push', n: '碳酸氫鈉緩推', c: '#fda4af' },
  ri_d50w: { k: 'push', n: '胰島素加葡萄糖', c: '#fdba74' },
  d50w_gluc: { k: 'push', n: '靜脈補葡萄糖', c: '#fed7aa' },
  glucagon: { k: 'im', n: '注射 Glucagon', c: '#fca5a5' },
  naloxone: { k: 'push', n: 'Naloxone 拮抗', c: '#93c5fd' },
  push_epi: { k: 'push', n: '小劑量升壓推注', c: '#c4b5fd' },
  labetalol: { k: 'push', n: 'Labetalol 降壓', c: '#d6bcfa' },
  midazolam: { k: 'im', n: '注射 Midazolam', c: '#fdba74' },
  haloperidol: { k: 'im', n: '注射 Haloperidol', c: '#a5f3fc' },
  dexamethasone: { k: 'push', n: '注射 Dexamethasone', c: '#ddd6fe' },
  metoclopramide: { k: 'im', n: '注射止吐藥', c: '#bbf7d0' },
  ondansetron: { k: 'push', n: 'Ondansetron 止吐', c: '#bbf7d0' },
  oxytocin: { k: 'im', n: '注射催產素止血', c: '#f9a8d4' },
  tramadol: { k: 'im', n: 'Tramadol 止痛', c: '#93c5fd' },
  fentanyl: { k: 'push', n: 'Fentanyl 止痛', c: '#60a5fa' },
  // 口服
  aspirin_po: { k: 'pill', n: '嚼服 Aspirin', c: '#f8fafc' },
  ntg_sl: { k: 'pill', n: '舌下含 NTG', c: '#fca5a5' },
  prasugrel: { k: 'pill', n: '口服 Prasugrel', c: '#fdba74' },
  // 點滴
  txa: { k: 'drip', n: 'TXA 點滴', c: '#a7f3d0' },
  ltowb: { k: 'blood', n: '輸注全血', c: '#b91c1c' },
  hydroxocobalamin: { k: 'drip', n: '氰化物解毒劑', c: '#be123c' },
  magnesium_sulfate: { k: 'drip', n: '硫酸鎂點滴', c: '#bef264' },
  hts: { k: 'drip', n: '高張食鹽水降腦壓', c: '#e0e7ff' },
  nicardipine: { k: 'pump', n: 'Nicardipine 幫浦', c: '#fef08a' },
  norepi: { k: 'pump', n: '升壓藥幫浦', c: '#ddd6fe' },
  alteplase: { k: 'pump', n: '溶栓治療', c: '#fef9c3' },
  ceftriaxone: { k: 'drip', n: '抗生素點滴', c: '#fde047' },
  cefazolin: { k: 'drip', n: '抗生素點滴', c: '#fef3c7' },
  acetaminophen: { k: 'drip', n: '止痛退燒點滴', c: '#f1f5f9' },
  // 長時間照護、醫師的外科介入與通報
  pfc_care: { k: 'warm', n: '保溫與長時間照護' },
  reboa: { k: 'groin', n: 'REBOA 止血' },
  ecpr_alert: { k: 'call', n: '通報葉克膜小組' },
  ecpr: { k: 'ecmo', n: '裝葉克膜' },
};
/** 病人上車以前就做完、車內看不到的 */
const AMBC_ORD_OUT = new Set(['drone_aed', 'prehosp_md']);
const AMBC_ORD_SEQ = Object.keys(AMBC_ORD);
/** 做完以後還留在病人身上的畫法；其餘做完就收走 */
const AMBC_ORD_STAY = new Set(['mon2', 'pace', 'neb', 'cpap', 'hfnc', 'tube', 'vent', 'drip', 'pump', 'blood', 'warm', 'ecmo', 'neck', 'neck2', 'groin']); // prettier-ignore
/** 線上醫療指導：這一項的前幾成在請示醫師 */
const AMBC_ORD_ASK = 0.4;

/** @typedef {{ id: string, nm: string, ask: boolean, doc: boolean }} AmbcOrd nm 藥名與劑量、ask 要先請示醫師、doc 由到場醫師執行 */

/** 這件在車上要做的處置，依執行順序 @param {any} inc @param {ReturnType<typeof emsAppliedOrders>} O @param {(n: string) => string} nm 劑量的寫法 @returns {AmbcOrd[]} */
function ambcOrds(inc, O, nm) {
  // 判讀漏看禁忌而給了的也照演，結案才知道對錯
  const ids = new Set([...O.ids, ...O.ciGiven.map((x) => x.id)]),
    olmc = new Set(O.olmc || []);
  if (emsProtoHas('poct') && O.lv >= 1 && (O.doc || emsCaseHasParamedic(onScene(inc)))) ids.add('poct');
  const byDoc = new Set(
    emsProtoIdx()
      .list.filter((x) => x.o.md || x.o.msu)
      .map((x) => x.o.id),
  );
  return AMBC_ORD_SEQ.filter((id) => ids.has(id) && AMBC_ORD[id].k).map((id) => ({
    id,
    nm: nm(emsOrderName(id)),
    ask: olmc.has(emsOrderName(id)),
    doc: !!O.doc && byDoc.has(id),
  }));
}

/** 做到第幾項：i 為正在做的（還沒開始是 -1、做完是清單長度）、p 為這一項的進度、o 為這一項 @param {AmbcState} s */
function ambcOrdAt(s) {
  const n = s.ords.length,
    q = ambcDone(s, 'rx');
  if (!n || (q <= 0 && s.k !== 'rx')) return { i: -1, p: 0, o: null, ask: false };
  const i = s.k === 'rx' ? Math.min(n - 1, Math.floor(q * n)) : n,
    o = s.ords[i] || null,
    p = o ? Math.min(1, q * n - i) : 0;
  return { i, p, o, ask: !!o && o.ask && p < AMBC_ORD_ASK };
}

/** 病人身上的處置：做完的留著，正在做的演出來；原點在推床中央 @param {CanvasRenderingContext2D} g @param {number} L @param {AmbcState} s @param {number} T */
function ambcOrdGear(g, L, s, T) {
  const q = ambcOrdAt(s),
    at = ambcMonAt(s),
    B = AMBC_BED,
    mon = [(B.x + 0.86 - at[0]) / 0.83, (B.y + B.h / 2 - at[1]) / 0.83],
    // 同一種器材只留一份；點滴並排掛
    seen = new Set();
  let bag = 0;
  s.ords.forEach((o, j) => {
    const d = AMBC_ORD[o.id],
      on = j === q.i;
    if (j > q.i || (on && q.ask) || (!on && !AMBC_ORD_STAY.has(d.k))) return;
    const isBag = /^(drip|pump|blood)$/.test(d.k);
    if (!isBag && !on && seen.has(d.k)) return;
    // 接上呼吸機以後，管子只畫一次
    if (d.k === 'tube' && !on && s.ords.some((x, n) => x.id === 'vent_train' && n <= q.i)) return;
    seen.add(d.k);
    const p = !on ? 1 : o.ask ? (q.p - AMBC_ORD_ASK) / (1 - AMBC_ORD_ASK) : q.p;
    ambcOrdDraw(g, L, d, p, T, { on, slot: isBag ? bag++ % 4 : 0, mon });
  });
}

/** 呼吸機接上了，不必再用甦醒球 @param {AmbcState} s */
function ambcOrdVent(s) {
  const i = ambcOrdAt(s).i;
  return s.ords.some((o, j) => o.id === 'vent_train' && j < i);
}

/** 主手站在哪裡（公尺）：顧呼吸道靠頭側，打針時站在針筒的腳側才不會擋住 @param {AmbcState} s */
function ambcOrdX(s) {
  const o = ambcOrdAt(s).o,
    k = o ? AMBC_ORD[o.id].k : '';
  if (/^(neb|cpap|hfnc|tube|vent|neck2?|pill)$/.test(k)) return 2.12;
  return k === 'push' ? 2.72 : k === 'im' ? 3.04 : /^(warm|ecmo|groin)$/.test(k) ? 2.78 : 2.42;
}

/** 到場的醫師：白袍 @param {any} P @param {number} x @param {number} y @param {number} t */
function ambcOrdDoc(P, x, y, t) {
  const { g } = P;
  g.save();
  g.translate(x * AMBC_M, y * AMBC_M);
  g.rotate(Math.PI / 2);
  tacCivFig(g, 0.235 * AMBC_M, { seed: 77, kid: 0, teen: 0, old: 0, T: t, arms: 'lap', gear: { vest: '#f8fafc', hat: '', kit: '' } }); // prettier-ignore
  g.restore();
}

/** 一項處置的畫法，座標同 civLie（頭朝 +x；畫面上轉了半圈，+y 是救護員那一側） @param {CanvasRenderingContext2D} g @param {number} L @param {{ k: string, c?: string }} d @param {number} p @param {number} T @param {{ on: boolean, slot: number, mon: number[] }} o on 正在做、slot 第幾袋點滴、mon 監視電擊器的位置 */
function ambcOrdDraw(g, L, d, p, T, o) {
  const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c, r = 0.03) => { g.fillStyle = c; scRR(g, x * L, y * L, w * L, h * L, r * L); g.fill(); }, // prettier-ignore
    C = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {string} */ c) => { g.fillStyle = c; g.beginPath(); g.arc(x * L, y * L, r * L, 0, TAU); g.fill(); }, // prettier-ignore
    Q = (/** @type {number[]} */ a, /** @type {string} */ c, /** @type {number} */ w) => { g.strokeStyle = c; g.lineWidth = Math.max(0.6, L * w); g.beginPath(); g.moveTo(a[0] * L, a[1] * L); g.quadraticCurveTo(a[2] * L, a[3] * L, a[4] * L, a[5] * L); g.stroke(); }, // prettier-ignore
    blink = (T * 2) % 1 < 0.6,
    c = d.c || '#e2e8f0',
    // 機器放在病人右側的器材櫃上
    my = -0.62,
    box = (/** @type {number} */ x, /** @type {string} */ col) => {
      R(x - 0.24, my - 0.2, 0.48, 0.4, '#1e293b', 0.05);
      R(x - 0.21, my - 0.17, 0.42, 0.34, col, 0.04);
      R(x - 0.16, my - 0.12, 0.22, 0.16, '#07130d', 0.02);
      R(x + 0.1, my - 0.1, 0.07, 0.07, blink ? '#4ade80' : '#14532d', 0.01);
    },
    syringe = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a) => {
      // 針尖在 (x, y)，藥液跟著進度推完
      const k = 1 - hosp01(p * 1.25);
      g.save();
      g.translate(x * L, y * L);
      g.rotate(a);
      g.scale(1.3, 1.3);
      R(0, -0.012, 0.14, 0.024, '#94a3b8', 0);
      R(0.14, -0.065, 0.34, 0.13, 'rgba(248,250,252,.96)', 0.02);
      R(0.15, -0.045, 0.31 * k, 0.09, c, 0.01);
      R(0.16 + 0.31 * k, -0.02, 0.2, 0.04, '#64748b', 0);
      R(0.34 + 0.31 * k, -0.07, 0.04, 0.14, '#475569', 0.01);
      g.restore();
    };
  switch (d.k) {
    case 'lab':
      // 手持分析儀：試片插好，螢幕由左往右跑
      R(-0.66, 0.66, 0.24, 0.42, '#e2e8f0', 0.05);
      R(-0.62, 0.7, 0.16, 0.18, '#0f172a', 0.02);
      R(-0.61, 0.77, 0.14 * p, 0.04, '#4ade80', 0);
      R(-0.57, 1.06, 0.06, 0.1, '#ef4444', 0);
      C(-0.14, 0.36, 0.03, '#dc2626');
      return;
    case 'us': {
      // 探頭在四個位置之間移動，平板上是扇形影像
      const P = [[0.3, -0.16], [0.3, 0.16], [0.02, 0.18], [-0.1, 0]], // prettier-ignore
        f = hosp01(p) * (P.length - 0.01),
        j = Math.floor(f),
        k = gateEase(hosp01((f - j) * 2 - 1)),
        a = P[j],
        b = P[Math.min(P.length - 1, j + 1)],
        x = a[0] + (b[0] - a[0]) * k,
        y = a[1] + (b[1] - a[1]) * k;
      Q([x, y, x - 0.2, 0.5, -0.62, 0.72], '#475569', 0.035);
      R(x - 0.05, y - 0.07, 0.1, 0.14, '#f1f5f9', 0.03);
      R(x - 0.05, y - 0.07, 0.1, 0.04, '#0ea5e9', 0.01);
      R(-0.98, 0.62, 0.46, 0.38, '#1e293b', 0.04);
      R(-0.95, 0.65, 0.4, 0.32, '#020617', 0.02);
      g.fillStyle = '#94a3b8';
      g.beginPath();
      g.moveTo(-0.75 * L, 0.67 * L);
      g.arc(-0.75 * L, 0.67 * L, 0.27 * L, 0.9, 2.24);
      g.fill();
      C(-0.75 + Math.sin(T * 5) * 0.02, 0.83, 0.05, '#0f172a');
      return;
    }
    case 'mon':
    case 'mon2':
    case 'sync':
    case 'pace': {
      // 貼片導線接到監視電擊器。電擊放一次電，雙重序貫電擊連放兩次；心律調節一下一下地跳
      const P = [[0.31, -0.15], [0.07, 0.2]], // prettier-ignore
        two = d.k === 'mon2',
        zap = o.on && (d.k === 'pace' ? (T * 1.17) % 1 < 0.14 : (p > 0.6 && p < 0.68) || (two && p > 0.74 && p < 0.82));
      if (two) {
        // 第二台電擊器放在器材櫃上，多一片前胸的貼片
        box(-0.35, '#b45309');
        Q([-0.35, my, -0.2, -0.3, 0.2, -0.26], '#334155', 0.03);
        R(0.13, -0.33, 0.14, 0.14, '#f8fafc', 0.03);
        R(0.17, -0.29, 0.06, 0.06, '#f97316', 0);
      }
      if (zap) {
        g.fillStyle = d.k === 'pace' ? 'rgba(250,204,21,.45)' : 'rgba(254,249,195,.8)';
        g.beginPath();
        g.ellipse(L * 0.2, 0, L * 0.34, L * 0.3, 0, 0, TAU);
        g.fill();
      }
      if (d.k === 'pace' || d.k === 'sync')
        for (const [x, y] of P) {
          Q([x, y, x + 0.3, 0.45, o.mon[0], o.mon[1]], '#334155', 0.03);
          R(x - 0.075, y - 0.075, 0.15, 0.15, '#f8fafc', 0.04);
          R(x - 0.03, y - 0.03, 0.06, 0.06, '#f59e0b', 0);
        }
      return;
    }
    case 'chest':
      // 針在鎖骨中線第二肋間，氣體洩出
      syringe(0.3, 0.13, 0.9);
      if (p > 0.35) for (let i = 0; i < 3; i++) { const k = (T * 1.4 + i / 3) % 1; C(0.3 + k * 0.1, 0.1 - k * 0.22, 0.025 + k * 0.04, 'rgba(226,232,240,' + (0.7 * (1 - k)).toFixed(2) + ')'); } // prettier-ignore
      return;
    case 'chest2':
      R(0.14, 0.21, 0.14, 0.05, '#991b1b', 0.02);
      R(0.04, 0.27, 0.34, 0.2, '#7dd3fc', 0.02);
      R(0.17, 0.3, 0.05, 0.3, '#94a3b8', 0.01);
      return;
    case 'neck':
      C(0.46, 0, 0.035, '#f97316');
      Q([0.46, 0, 0.6, -0.4, 1.0, my + 0.2], '#38bdf8', 0.035);
      R(0.92, my - 0.1, 0.34, 0.2, '#16a34a', 0.08);
      return;
    case 'neck2':
      R(0.4, -0.09, 0.1, 0.18, '#7dd3fc', 0.01);
      C(0.45, 0, 0.04, '#991b1b');
      Q([0.45, 0, 0.55, 0.05, 0.62, 0.0], '#f8fafc', 0.05);
      return;
    case 'neb':
      // 噴霧面罩：霧氣由兩側冒出來
      for (let i = 0; i < 4; i++) { const k = (T * 0.8 + i / 4) % 1; C(0.56 + (i % 2) * 0.06, (i % 2 ? -1 : 1) * (0.08 + k * 0.2), 0.04 + k * 0.05, 'rgba(241,245,249,' + (0.6 * (1 - k)).toFixed(2) + ')'); } // prettier-ignore
      C(0.56, 0, 0.1, 'rgba(134,239,172,.9)');
      C(0.5, 0, 0.045, '#15803d');
      Q([0.5, 0, 0.6, -0.4, 0.95, my + 0.1], '#4ade80', 0.03);
      R(0.8, my - 0.1, 0.44, 0.2, '#16a34a', 0.09);
      return;
    case 'cpap':
      R(0.62, -0.2, 0.05, 0.4, '#1d4ed8', 0.01);
      C(0.57, 0, 0.12, 'rgba(125,211,252,.95)');
      C(0.57, 0, 0.06, '#0369a1');
      Q([0.53, 0, 0.5, -0.5, 0.95, my + 0.1], '#e0f2fe', 0.07);
      Q([0.53, 0, 0.5, -0.5, 0.95, my + 0.1], 'rgba(14,116,144,.5)', 0.02);
      box(0.95, '#0e7490');
      return;
    case 'hfnc':
      Q([0.58, -0.07, 0.55, 0, 0.58, 0.07], '#38bdf8', 0.05);
      Q([0.57, -0.08, 0.5, -0.5, 0.95, my + 0.1], '#7dd3fc', 0.06);
      box(0.95, '#0369a1');
      return;
    case 'tube':
    case 'vent':
      // 氣管內管、固定帶與接頭；接上呼吸機時多兩條管路
      R(0.5, -0.11, 0.04, 0.22, '#f8fafc', 0);
      C(0.52, 0, 0.035, '#38bdf8');
      if (d.k === 'tube' && !o.on) return;
      if (d.k === 'tube') {
        // 喉頭鏡
        R(0.56, -0.025, 0.24, 0.05, '#cbd5e1', 0.01);
        R(0.78, -0.03, 0.06, 0.3, '#334155', 0.02);
        return;
      }
      Q([0.52, 0, 0.4, -0.55, 0.88, my + 0.1], '#93c5fd', 0.05);
      Q([0.52, 0, 0.55, -0.5, 1.0, my + 0.1], '#e2e8f0', 0.05);
      box(0.95, '#64748b');
      R(0.79, my - 0.12, 0.22 * (0.5 + 0.5 * Math.sin(T * 1.6)), 0.05, '#4ade80', 0);
      return;
    case 'push':
      // 手臂的靜脈留置針
      R(-0.02, 0.33, 0.1, 0.07, '#f8fafc', 0.01);
      syringe(0.04, 0.38, 1.0);
      return;
    case 'im':
      syringe(-0.38, 0.22, 1.1);
      if (p > 0.8) C(-0.38, 0.22, 0.04, '#fde68a');
      return;
    case 'pill': {
      // 手指捏著藥送到嘴邊
      const k = gateEase(hosp01(p * 1.3)),
        x = 0.2 + 0.32 * k,
        y = 0.62 - 0.56 * k;
      if (p > 0.85) return;
      Q([x + 0.02, y + 0.06, x + 0.06, y + 0.2, x, y + 0.34], '#60a5fa', 0.1);
      C(x, y, 0.08, 'rgba(15,23,42,.75)');
      C(x, y, 0.06, c);
      return;
    }
    case 'drip':
    case 'pump':
    case 'blood': {
      // 點滴架：一袋一袋並排，滴到手臂
      const x = -0.2 - o.slot * 0.26,
        y = -0.58;
      R(x - 0.11, y - 0.19, 0.22, 0.34, 'rgba(241,245,249,.95)', 0.05);
      R(x - 0.085, y - 0.08, 0.17, 0.2, c, 0.03);
      R(x - 0.05, y - 0.25, 0.1, 0.05, '#94a3b8', 0.01);
      Q([x, y + 0.15, x + 0.1, -0.42, 0.08, -0.34], d.k === 'blood' ? '#dc2626' : 'rgba(186,230,253,.95)', 0.03);
      if (d.k === 'pump') {
        R(x - 0.14, y + 0.17, 0.28, 0.17, '#1e3a8a', 0.03);
        R(x - 0.1, y + 0.2, 0.13, 0.08, '#0f172a', 0.01);
        R(x + 0.06, y + 0.21, 0.05, 0.05, blink ? '#4ade80' : '#14532d', 0);
      } else if (d.k === 'blood') R(x - 0.13, y + 0.17, 0.26, 0.15, '#f97316', 0.03);
      else {
        const k = (T * 0.9) % 1;
        C(x + 0.05 * k, y + 0.16 + k * 0.3, 0.022, '#f8fafc');
      }
      R(0.04, -0.38, 0.1, 0.07, '#f8fafc', 0.01);
      return;
    }
    case 'warm':
      // 保溫毯蓋到腰，邊緣反光
      R(-0.95, -0.36, 0.93 * hosp01(p * 2), 0.72, '#e3c766', 0.07);
      for (let i = 0; i < 4; i++)
        if (p * 2 > i * 0.25) R(-0.85 + i * 0.22, -0.34, 0.03, 0.68, 'rgba(255,255,255,.45)', 0);
      return;
    case 'groin':
    case 'ecmo':
      // 鼠蹊部置管；葉克膜另有主機，紅藍兩條管路
      R(-0.3, -0.16, 0.2, 0.32, '#7dd3fc', 0.02);
      C(-0.2, 0.08, 0.035, '#991b1b');
      if (d.k === 'groin') {
        Q([-0.2, 0.08, -0.3, 0.4, -0.55, 0.62], '#f8fafc', 0.03);
        R(-0.7, 0.58, 0.24, 0.12, '#e2e8f0', 0.02);
        return;
      }
      Q([-0.2, 0.08, -0.6, -0.4, -1.25, -0.5], '#dc2626', 0.055);
      Q([-0.2, -0.06, -0.4, -0.5, -1.15, -0.65], '#1d4ed8', 0.055);
      R(-1.62, -0.92, 0.56, 0.6, '#334155', 0.05);
      R(-1.57, -0.87, 0.28, 0.18, '#07130d', 0.02);
      C(-1.34, -0.52, 0.12, '#f8fafc');
      Q([-1.34 + Math.cos(T * 9) * 0.09, -0.52 + Math.sin(T * 9) * 0.09, -1.34, -0.52, -1.34 - Math.cos(T * 9) * 0.09, -0.52 - Math.sin(T * 9) * 0.09], '#dc2626', 0.05); // prettier-ignore
      return;
    case 'call':
      // 手持無線電
      R(-0.66, 0.66, 0.16, 0.34, '#0f172a', 0.03);
      R(-0.64, 0.5, 0.04, 0.18, '#0f172a', 0);
      g.strokeStyle = 'rgba(103,232,249,.8)';
      g.lineWidth = Math.max(0.7, L * 0.03);
      for (let i = 0; i < 2; i++) {
        g.beginPath();
        g.arc(-0.62 * L, 0.5 * L, (0.1 + ((T * 0.9 + i / 2) % 1) * 0.28) * L, -2.4, -0.7);
        g.stroke();
      }
  }
}
