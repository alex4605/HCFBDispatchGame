// 現場的預立醫囑：核定後，這件用得到的處置會在現場一項一項做給玩家看（推床旁；OHCA 在車尾的急救旁）
// 只讀 emsAppliedOrders 的結果，不用 rng()、不寫入案件；新增有適應症的醫囑時要在 SC_ORD 補一項（測試會擋）
'use strict';

/** 演到「開始處置到出發」的幾成：起點、推床開始推回去、OHCA 推上車 */
const SC_ORD_T = { on: 0.08, end: 0.56, arrest: 0.8 };

/**
 * 單項醫囑 → 現場的動作；排列順序就是現場做的順序。k 為畫法（scOrdDraw）、n 為說明、c 為藥袋或藥劑的顏色
 * @type {Record<string, { k: string, n: string, c?: string }>}
 */
const SC_ORD = {
  drone_aed: { k: 'drone', n: '無人機送來 AED' },
  prehosp_md: { k: 'doc', n: '醫師到場接手' },
  // 判讀與檢查
  poct: { k: 'lab', n: '床邊驗血' },
  stemi_read: { k: 'ecg', n: '判讀 12 導程' },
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
  ecpr: { k: 'ecmo', n: '現場裝葉克膜' },
};
/** 主手要站到頭側、腿側的畫法 */
const SC_ORD_AIR = /^(neb|cpap|hfnc|tube|vent|neck2?|pill)$/,
  SC_ORD_LOW = /^(im|warm|push)$/;
const SC_ORD_SEQ = Object.keys(SC_ORD);
/** 做完以後還留在病人身上的畫法；其餘做完就收走 */
const SC_ORD_STAY = new Set(['drone', 'doc', 'mon', 'mon2', 'pace', 'neb', 'cpap', 'hfnc', 'tube', 'vent', 'drip', 'pump', 'blood', 'warm', 'ecmo', 'neck', 'neck2', 'groin']); // prettier-ignore
/** 有 5G 車內畫面時改在車上做的胸痛處置（先貼 12 導程、上傳、判讀再給藥，見 amb-cabin-case.js） */
const SC_ORD_CAR = new Set(['stemi_read', 'aspirin_po', 'ntg_sl', 'prasugrel']);

/** @typedef {{ id: string, ask: boolean, doc: boolean }} ScOrdItem ask 要先請示醫師、doc 由到場醫師執行 */
/** 每件案件的清單，每秒重算一次 @type {WeakMap<object, { key: string, L: ScOrdItem[] }>} */
const SC_ORD_MEMO = new WeakMap();

/** 這件在現場看得到的處置，依執行順序；還沒查明、沒有病人在場時是空的 @param {any} inc @returns {ScOrdItem[]} */
function scOrdList(inc) {
  // 還沒核定過任何醫囑：不呼叫會補存檔欄位的計算，畫面不動存檔
  if (!S.emsProto || !ambcCase(inc)) return [];
  const key = Math.floor(S.t) + '/' + (inc.pm.ohcaRosc ? 1 : 0) + (inc.pm.ohca ? 1 : 0),
    old = SC_ORD_MEMO.get(inc);
  if (old && old.key === key) return old.L;
  const O = emsAppliedOrders(inc),
    cab = ambcHas(ambcCar(inc)),
    acs = O.tags.includes('acs'),
    // 判讀漏看禁忌而給了的也照演，結案才知道對錯
    ids = new Set([...O.ids, ...O.ciGiven.map((x) => x.id)]),
    olmc = new Set(O.olmc || []);
  if (emsProtoHas('poct') && O.lv >= 1 && (O.doc || emsCaseHasParamedic(onScene(inc)))) ids.add('poct');
  if (!O.doc) ids.delete('prehosp_md');
  const byDoc = new Set(
      emsProtoIdx()
        .list.filter((x) => x.o.md || x.o.msu)
        .map((x) => x.o.id),
    ),
    // 急產在車上接生；有車內畫面時，車上做的就不在車外重複
    L =
      cab && inc.k === 'birth'
        ? []
        : SC_ORD_SEQ.filter((id) => ids.has(id) && !(cab && acs && SC_ORD_CAR.has(id))).map((id) => ({
            id,
            ask: olmc.has(emsOrderName(id)),
            doc: !!O.doc && byDoc.has(id),
          }));
  SC_ORD_MEMO.set(inc, { key, L });
  return L;
}

/** 現在做到第幾項：i 為正在做的（做完是清單長度）、p 為這一項的進度 @param {any} inc @param {number} n */
function scOrdAt(inc, n) {
  const q = ((inc.work || 0) / (inc.dur || 1)) * (inc.phs.length / Math.max(1, inc.phs.indexOf('車內照護'))),
    end = inc.pm.ohca ? SC_ORD_T.arrest : SC_ORD_T.end,
    f = hosp01((q - SC_ORD_T.on) / (end - SC_ORD_T.on)) * n,
    i = Math.min(n, Math.floor(f));
  return { q, i, p: f - i };
}

/** 說明文字：線上醫療指導階段先請示醫師 @param {ScOrdItem} o @param {number} p */
const scOrdSay = (o, p) =>
  o.ask && p < 0.4 ? '請示醫師：' + SC_ORD[o.id].n : (o.doc ? '醫師執行：' : '') + SC_ORD[o.id].n;

/** 病人旁的現場處置：做完的留在身上，正在做的演出來。座標同 civLie（頭朝 +x）
 * @param {CanvasRenderingContext2D} g @param {number} L @param {ScOrdItem[]} list @param {number} i @param {number} p @param {number} T @param {boolean} [ride] 推著走，只畫身上與床邊的 */
function scOrdGear(g, L, list, i, p, T, ride) {
  // 同一種器材只留一份；點滴並排掛
  const seen = new Set();
  let bag = 0;
  list.forEach((o, j) => {
    const d = SC_ORD[o.id];
    if (j > i || (j === i && (ride || (o.ask && p < 0.4)))) return;
    if (j < i && (!SC_ORD_STAY.has(d.k) || (ride && /^(drone|doc|mon2?|ecmo)$/.test(d.k)))) return;
    const isBag = /^(drip|pump|blood)$/.test(d.k);
    if (!isBag && j < i && seen.has(d.k)) return;
    seen.add(d.k);
    scOrdDraw(g, L, d, j < i ? 1 : o.ask ? (p - 0.4) / 0.6 : p, T, { on: j === i, slot: isBag ? bag++ % 4 : 0, ride: !!ride }); // prettier-ignore
  });
}

/** 救護車車內：現場戴上的呼吸道器材與保溫毯還在病人身上，機器收進器材櫃 @param {CanvasRenderingContext2D} g @param {number} L @param {string[]} ids @param {number} T */
function scOrdCabin(g, L, ids, T) {
  const seen = new Set();
  for (const id of SC_ORD_SEQ) {
    const d = SC_ORD[id];
    if (!ids.includes(id) || seen.has(d.k) || !/^(neb|cpap|hfnc|tube|vent|neck2?|warm)$/.test(d.k)) continue;
    seen.add(d.k);
    scOrdDraw(g, L, d, 1, T, { on: false, slot: 0, ride: true, cab: true });
  }
}

/** 一項處置的畫法 @param {CanvasRenderingContext2D} g @param {number} L @param {{ k: string, c?: string }} d @param {number} p @param {number} T @param {{ on: boolean, slot: number, ride: boolean, cab?: boolean }} o cab 在車內，不畫機器 */
function scOrdDraw(g, L, d, p, T, o) {
  const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c, r = 0.03) => { g.fillStyle = c; scRR(g, x * L, y * L, w * L, h * L, r * L); g.fill(); }, // prettier-ignore
    C = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {string} */ c) => { g.fillStyle = c; g.beginPath(); g.arc(x * L, y * L, r * L, 0, TAU); g.fill(); }, // prettier-ignore
    Q = (/** @type {number[]} */ a, /** @type {string} */ c, /** @type {number} */ w) => { g.strokeStyle = c; g.lineWidth = Math.max(0.6, L * w); g.beginPath(); g.moveTo(a[0] * L, a[1] * L); g.quadraticCurveTo(a[2] * L, a[3] * L, a[4] * L, a[5] * L); g.stroke(); }, // prettier-ignore
    blink = (T * 2) % 1 < 0.6,
    c = d.c || '#e2e8f0',
    // 機器放在頭側的地上；推著走時掛在床邊
    my = o.ride ? -0.78 : -1.12,
    box = (/** @type {number} */ x, /** @type {string} */ col) => {
      if (o.cab) return;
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
    case 'drone': {
      // 停在腳邊的無人機，旁邊是它帶來的 AED
      const x = -1.55,
        y = -0.95;
      Q([x - 0.24, y - 0.24, x, y, x + 0.24, y + 0.24], '#334155', 0.06);
      Q([x - 0.24, y + 0.24, x, y, x + 0.24, y - 0.24], '#334155', 0.06);
      for (const a of [-1, 1]) for (const b of [-1, 1]) C(x + a * 0.26, y + b * 0.26, 0.15, o.on ? 'rgba(226,232,240,.5)' : 'rgba(226,232,240,.28)'); // prettier-ignore
      R(x - 0.14, y - 0.11, 0.28, 0.22, '#dc2626', 0.05);
      R(x - 0.02, y - 0.07, 0.04, 0.14, '#fff', 0);
      R(x - 0.07, y - 0.02, 0.14, 0.04, '#fff', 0);
      return;
    }
    case 'lab':
      // 手持分析儀：試片插好，螢幕由左往右跑
      R(-0.66, 0.66, 0.24, 0.42, '#e2e8f0', 0.05);
      R(-0.62, 0.7, 0.16, 0.18, '#0f172a', 0.02);
      R(-0.61, 0.77, 0.14 * p, 0.04, '#4ade80', 0);
      R(-0.57, 1.06, 0.06, 0.1, '#ef4444', 0);
      C(-0.14, 0.36, 0.03, '#dc2626');
      return;
    case 'ecg': {
      // 胸前電極、導線與印出來的心電圖
      const P = [[0.34, 0.04], [0.28, 0.08], [0.22, 0.13], [0.17, 0.18], [0.16, 0.22], [0.15, 0.27], [0.36, -0.2], [0.36, 0.2], [-0.1, -0.16], [-0.1, 0.16]], // prettier-ignore
        n = Math.ceil(hosp01(p * 2) * P.length);
      for (const [x, y] of P.slice(0, n)) {
        Q([x, y, x - 0.1, -0.5, 0.5, -0.92], 'rgba(51,65,85,.75)', 0.018);
        C(x, y, 0.035, '#f8fafc');
        C(x, y, 0.02, '#ef4444');
      }
      R(0.3, -1.22, 0.44, 0.34, '#334155', 0.04);
      R(0.34, -1.18, 0.28, 0.16, '#07130d', 0.02);
      R(0.0, -1.2, 0.3 * hosp01(p * 2 - 0.8) + 0.01, 0.26, '#ffe4e6', 0);
      return;
    }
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
      // 手動電擊器蓋過原本的 AED；雙重序貫電擊再多一台與前後貼片
      for (const x of d.k === 'mon2' ? [0.1, -0.5] : [0.1]) {
        R(x - 0.25, -1.26, 0.5, 0.42, '#334155', 0.05);
        R(x - 0.2, -1.21, 0.3, 0.2, '#07130d', 0.02);
        Q([x - 0.18, -1.11, x - 0.06, -1.11 + Math.sin(T * 17) * 0.12, x + 0.08, -1.11], '#4ade80', 0.02);
        C(x + 0.17, -1.14, 0.04, blink ? '#f97316' : '#7c2d12');
      }
      if (d.k === 'mon2') {
        Q([-0.5, -0.86, -0.3, -0.5, 0.2, -0.26], '#334155', 0.03);
        R(0.13, -0.33, 0.14, 0.14, '#f8fafc', 0.03);
        R(0.17, -0.29, 0.06, 0.06, '#f97316', 0);
      }
      return;
    case 'sync':
    case 'pace': {
      // 貼片與監視器；同步電擊放一次電，心律調節一下一下地跳
      const P = [[0.31, -0.15], [0.07, 0.2]], // prettier-ignore
        zap = d.k === 'sync' ? p > 0.62 && p < 0.72 : (T * 1.17) % 1 < 0.14;
      if (zap) {
        g.fillStyle = d.k === 'sync' ? 'rgba(254,249,195,.8)' : 'rgba(250,204,21,.45)';
        g.beginPath();
        g.ellipse(L * 0.2, 0, L * 0.34, L * 0.3, 0, 0, TAU);
        g.fill();
      }
      for (const [x, y] of P) {
        Q([x, y, x, my * 0.6, 0.72, my + 0.1], '#334155', 0.03);
        R(x - 0.075, y - 0.075, 0.15, 0.15, '#f8fafc', 0.04);
        R(x - 0.03, y - 0.03, 0.06, 0.06, '#f59e0b', 0);
      }
      box(0.72, '#475569');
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
      if (!o.cab) R(0.92, my - 0.1, 0.34, 0.2, '#16a34a', 0.08);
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
      if (!o.ride) R(0.8, my - 0.1, 0.44, 0.2, '#16a34a', 0.09);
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
      if (!o.cab) R(0.79, my - 0.12, 0.22 * (0.5 + 0.5 * Math.sin(T * 1.6)), 0.05, '#4ade80', 0);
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
      // 點滴架（推著走時在床邊）：一袋一袋並排，滴到手臂
      const x = -0.2 - o.slot * 0.26,
        y = o.ride ? -0.72 : -1.12;
      R(x - 0.11, y - 0.19, 0.22, 0.34, 'rgba(241,245,249,.95)', 0.05);
      R(x - 0.085, y - 0.08, 0.17, 0.2, c, 0.03);
      R(x - 0.05, y - 0.25, 0.1, 0.05, '#94a3b8', 0.01);
      Q([x, y + 0.15, x + 0.1, -0.6, 0.08, -0.4], d.k === 'blood' ? '#dc2626' : 'rgba(186,230,253,.95)', 0.03);
      if (d.k === 'pump') {
        R(x - 0.14, y + 0.17, 0.28, 0.17, '#1e3a8a', 0.03);
        R(x - 0.1, y + 0.2, 0.13, 0.08, '#0f172a', 0.01);
        R(x + 0.06, y + 0.21, 0.05, 0.05, blink ? '#4ade80' : '#14532d', 0);
      } else if (d.k === 'blood') R(x - 0.13, y + 0.17, 0.26, 0.15, '#f97316', 0.03);
      else {
        const k = (T * 0.9) % 1;
        C(x + 0.05 * k, y + 0.16 + k * 0.3, 0.022, '#f8fafc');
      }
      R(0.04, -0.44, 0.1, 0.07, '#f8fafc', 0.01);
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
      Q([-0.2, 0.08, -0.6, -0.5, -1.25, -0.85], '#dc2626', 0.055);
      Q([-0.2, -0.06, -0.4, -0.7, -1.15, -1.0], '#1d4ed8', 0.055);
      R(-1.62, -1.3, 0.56, 0.6, '#334155', 0.05);
      R(-1.57, -1.25, 0.28, 0.18, '#07130d', 0.02);
      C(-1.34, -0.9, 0.12, '#f8fafc');
      Q([-1.34 + Math.cos(T * 9) * 0.09, -0.9 + Math.sin(T * 9) * 0.09, -1.34, -0.9, -1.34 - Math.cos(T * 9) * 0.09, -0.9 - Math.sin(T * 9) * 0.09], '#dc2626', 0.05); // prettier-ignore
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

/** 病人旁的說明文字，不跟著車子的方向轉；選取的案件改用放大框（scOrdZoom） @param {CanvasRenderingContext2D} g @param {any} inc @param {number} L 地圖上的傷患比例尺 @param {number} hd 目前畫布轉了多少 @param {number} c @param {{ L: ScOrdItem[], i: number, p: number }} q */
function scOrdLabel(g, inc, L, hd, c, q) {
  const o = q.L[q.i];
  if (!o || c < 70 || inc.id === sel) return;
  g.save();
  g.rotate(-hd);
  scCprSay(g, 0, L * 2.1 + 8, scOrdSay(o, q.p), o.ask && q.p < 0.4 ? '#fde68a' : '#bbf7d0');
  g.restore();
}

/** 放大框的大小（px）與裡面的傷患比例尺 */
const SC_ORD_BOX = { w: 184, h: 150, cap: 20, L: 42 };

/**
 * 選取的案件：開一個放大框，看得到正在做的處置。放在案件離馬路的那一側，畫面太窄就放到上下，不擋救護車
 * @param {CanvasRenderingContext2D} g @param {any} inc @param {any[]} crew @param {number} c @param {number} cx @param {number} cy 案件位置 @param {boolean} onMap
 */
function scOrdZoom(g, inc, crew, c, cx, cy, onMap) {
  if (c < 40 || inc.id !== sel || !inc.rev || !inc.pm || inc.pm.dead) return;
  const u = inc.pm.ohca
    ? crew.find((v) => v.st === 'work' && isAmb(v) && !v.load)
    : crew.find((v) => scOrdOn(inc, v) && S.t - (v.at || 0) >= SC_ALIGHT.end);
  if (!u || S.t - (u.at || 0) < SC_ALIGHT.go) return;
  const list = scOrdList(inc),
    q = { L: list, ...scOrdAt(inc, list.length) };
  if (!q.L[q.i]) return;
  const { w, h } = SC_ORD_BOX,
    [x0, y0, vw, vh] = onMap ? [cam.x, cam.y, cw, ch] : [0, 0, scW, scH],
    gap = c * 0.5 + 34,
    side = vw > 2 * (gap + w),
    dx = inc.ax > inc.x ? -1 : 1,
    dy = inc.ay > inc.y ? -1 : 1,
    lim = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v)),
    bx = side ? cx + dx * (gap + w / 2) : lim(cx, x0 + w / 2 + 6, x0 + vw - w / 2 - 6),
    by = side ? cy - h / 2 : lim(cy + dy * (gap + h / 2) - h / 2, y0 + 6, y0 + vh - h - 6);
  g.save();
  g.translate(bx, by);
  scOrdBox(g, inc, u, q, !inc.pm.ohcaRosc && !!inc.pm.ohca && crew.some((v) => v.vstats && v.vstats.lucasOn), tacLightClock()); // prettier-ignore
  g.restore();
}

/** 放大框的內容：推床上的病人、已經做好的與正在做的處置、主手；原點在框的上緣中央 @param {CanvasRenderingContext2D} g @param {any} inc @param {any} u @param {{ L: ScOrdItem[], i: number, p: number }} q @param {boolean} luc @param {number} T */
function scOrdBox(g, inc, u, q, luc, T) {
  const { w, h, cap, L } = SC_ORD_BOX,
    o = q.L[q.i],
    ask = o.ask && q.p < 0.4,
    seed = u.id * 7 + 3,
    arrest = inc.pm.ohca ? 1 : 0,
    fr = L / 1.95;
  g.fillStyle = 'rgba(15,23,42,.94)';
  scRR(g, -w / 2, 0, w, h, 8);
  g.fill();
  g.save();
  g.beginPath();
  g.rect(-w / 2 + 4, 4, w - 8, h - cap - 6);
  g.clip();
  g.fillStyle = '#3f4a59';
  g.fillRect(-w / 2, 0, w, h);
  g.translate(12, 61);
  const pack = emsPack(inc, seed, u.vstats);
  scCot(g, u, L, 0, 0, 0, () => {
    tacVicDraw(g, 0, 0, L, 0, { pose: 'carry', bed: 'none', vh: arrest && !inc.pm.ohcaRosc ? 0.2 : 0.8, ...tacEmsWho(inc, seed), cpr: arrest, pack, T }); // prettier-ignore
    if (luc) tacLucasDraw(g, L, T);
    scOrdGear(g, L, q.L, q.i, q.p, T);
    const air = SC_ORD_AIR.test(SC_ORD[o.id].k),
      x = L * (air ? 0.45 : arrest || SC_ORD_LOW.test(SC_ORD[o.id].k) ? -0.75 : 0.05),
      y1 = L * 0.48 + fr * 1.1;
    if (o.doc || o.id === 'prehosp_md') scOrdDoc(g, x, y1, -Math.PI / 2, fr, T);
    else tacMan(g, x, y1, fr, '#f3c43b', -Math.PI / 2, { role: 'ems', t: T, kit: undefined, emsR: u.mode === 'ALS' ? 'als' : '', pose: 'hands', act: ask ? '' : 'aid' }); // prettier-ignore
  });
  g.restore();
  // 說明與第幾項
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = '700 11px ' + FONT;
  g.fillStyle = ask ? '#fde68a' : '#bbf7d0';
  g.fillText(scOrdSay(o, q.p), -w / 2 + 7, h - cap / 2 - 1, w - 44);
  g.textAlign = 'right';
  g.font = '600 10px ' + FONT;
  g.fillStyle = '#94a3b8';
  g.fillText(q.i + 1 + '/' + q.L.length, w / 2 - 7, h - cap / 2 - 1);
}

/** 到場的醫師：白袍，站在推床另一側 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} fr @param {number} T */
function scOrdDoc(g, x, y, a, fr, T) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  tacCivFig(g, fr, { seed: 77, kid: 0, teen: 0, old: 0, T, arms: 'lap', gear: { vest: '#f8fafc', hat: '', kit: '' } });
  g.restore();
}

/** 這輛車的組員現在留在現場的推床旁處置：回傳清單與進度；沒有要演的醫囑是 null @param {any} inc @param {any} u */
function scOrdOn(inc, u) {
  if (u.st !== 'work' || !isAmb(u) || u.load > 0 || !inc.pm || inc.pm.ohca || !ambcCase(inc) || ambcCar(inc) !== u) return null; // prettier-ignore
  const L = scOrdList(inc);
  return L.length ? { L, ...scOrdAt(inc, L.length) } : null;
}

/**
 * OHCA 以外：推床停在病人那裡，組員在旁邊照醫囑處置，之後由 scene-board.js 推回車上
 * @param {CanvasRenderingContext2D} g @param {any} inc @param {any[]} crew @param {number} c
 * @param {(x: number) => number} X @param {(y: number) => number} Y @param {number} cx @param {number} cy 案件位置 @param {boolean} onMap
 */
function scOrders(g, inc, crew, c, X, Y, cx, cy, onMap) {
  if (c < 40) return;
  for (const u of crew) {
    if (u.st !== 'work' || scAlightOn(inc, u) || S.t - (u.at || 0) < SC_ALIGHT.end) continue;
    const q = scOrdOn(inc, u);
    if (!q || q.q > SC_BOARD.out) continue;
    const hd = onMap ? mapUnitVisual(u, c).hd : u.hd || 0;
    scAtCar(g, u, c, X, Y, cx, cy, onMap, (len, wid, ppm, to) => scOrdCrew(g, inc, u, q, len, wid, ppm, to, hd, c));
  }
}

/** 推床旁的病人、處置與組員（車頭朝 +x） @param {CanvasRenderingContext2D} g @param {any} inc @param {any} u @param {{ L: ScOrdItem[], i: number, p: number }} q @param {number} len @param {number} wid @param {number} ppm @param {number[]} to @param {number} hd @param {number} c */
function scOrdCrew(g, inc, u, q, len, wid, ppm, to, hd, c) {
  const { fr, L, way } = scCotWay(len, wid, ppm, to),
    T = tacLightClock(),
    // 位置與方向同「推回車上」的起點，接得起來
    v = scAlightAt(way.slice().reverse(), 0),
    seed = u.id * 7 + 3,
    o = q.L[q.i],
    k = o ? SC_ORD[o.id].k : '',
    ask = !!o && o.ask && q.p < 0.4,
    air = SC_ORD_AIR.test(k),
    low = SC_ORD_LOW.test(k);
  scCot(g, u, L, v.x, v.y, v.a, () => {
    const pack = emsPack(inc, seed, u.vstats);
    tacVicDraw(g, 0, 0, L, 0, { pose: 'carry', bed: 'none', vh: 0.8, ...tacEmsWho(inc, seed), pack, T });
    scOrdGear(g, L, q.L, q.i, q.p, T);
    const n = Math.max(2, Math.min(3, u.crew || 2)),
      man = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {any} */ e) =>
        tacMan(g, x, y, fr, '#f3c43b', a, { role: 'ems', t: T, kit: undefined, ...e });
    // 主手：依處置站頭側或腿側；第二位扶著頭，第三位在腳端
    man(L * (air ? 0.5 : low ? -0.42 : 0.05), L * 0.48 + fr * 1.25, -Math.PI / 2, { emsR: u.mode === 'ALS' ? 'als' : '', pose: 'hands', act: o && !ask && !o.doc ? 'aid' : '' }); // prettier-ignore
    man(L * 1.1 + fr * 1.35, 0, Math.PI, { pose: 'hands' });
    if (n > 2) man(-L * 1.1 - fr * 1.3, L * 0.2, 0, {});
    if (q.L.some((x) => x.id === 'prehosp_md' || x.doc)) scOrdDoc(g, L * (air ? 0.3 : -0.3), -L * 0.48 - fr * 1.25, Math.PI / 2, fr, T); // prettier-ignore
  });
  g.save();
  g.translate(v.x, v.y);
  scOrdLabel(g, inc, L, hd, c, q);
  g.restore();
}
