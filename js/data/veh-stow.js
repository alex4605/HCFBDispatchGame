// 車體收納系統：各車系器材櫃收納方式升級（擴充器材櫃網格），救護車系另可加裝管制藥品櫃（器材櫃內 1×1）
'use strict';

/**
 * 收納系統家族：三階收納方式，第二階加寬一欄，第三階再加高一列
 * @type {Record<string, { label: string, codes: string[], tiers: Array<[string, string, string]> }>}
 */
const VEH_STOW_FAM = {
  ems: {
    label: '救護艙收納系統',
    codes: ['91', '95', '99'],
    tiers: [
      ['acrylic', '塑膠玻璃收納格', '出廠標準：艙壁壓克力透明收納格，器材一目了然但取放需逐格開啟'],
      ['quickbag', '快拆式裝備袋', '魔鬼氈／扣環快拆分色裝備袋，整袋提下車：器材櫃加寬一欄'],
      ['case', '裝備攜行箱', '分區模組化硬殼攜行箱，現場整箱攜行、回隊整箱補給：器材櫃加寬一欄並加高一列'],
    ],
  },
  fire: {
    label: '器材櫃收納系統',
    codes: ['11', '16', '57', '61', '機'],
    tiers: [
      ['shelf', '捲門固定層板', '出廠標準：鋁捲門＋固定鋁層板，器材堆疊須先移開外側物件'],
      ['slide', '滑軌抽拉層板＋旋轉工具架', '重型滑軌抽拉層板與旋轉工具架，深處器材拉出即取：器材櫃加寬一欄'],
      ['tall', '加高側櫃＋車頂器材箱', '車身側櫃加高並增設車頂電動下降器材箱：器材櫃加寬一欄並加高一列'],
    ],
  },
  aerial: {
    label: '梯車收納系統',
    codes: ['21', '31'],
    tiers: [
      ['turret', '轉台下方固定櫃', '出廠標準：轉台下方左右固定器材櫃，空間受支撐腳限制'],
      ['slide', '滑軌抽拉櫃', '支撐腳間改裝滑軌抽拉櫃，善用車架空間：器材櫃加寬一欄'],
      ['boom', '車身側箱＋梯臂掛架', '加長車身側箱並於梯臂基座增設掛架（救助氣墊、排煙管）：器材櫃加寬一欄並加高一列'],
    ],
  },
  rescue: {
    label: '救助器材收納系統',
    codes: ['71', '搜'],
    tiers: [
      ['shelf', '層板器材櫃', '出廠標準：固定層板器材櫃，破壞器材與油壓工具混放'],
      ['shadow', '滑軌托盤＋工具定位影板', '滑軌抽拉托盤與工具定位影板（缺件一眼可見）：器材櫃加寬一欄'],
      ['pod', '模組化貨櫃抽盤', '貨櫃式模組抽盤，依災型整盤抽換（倒塌／車禍／水域）：器材櫃加寬一欄並加高一列'],
    ],
  },
  haz: {
    label: '化災器材收納系統',
    codes: ['51'],
    tiers: [
      ['shelf', '固定層板櫃', '出廠標準：固定層板器材櫃'],
      ['sealed', '防腐蝕密封分艙', '耐酸鹼不鏽鋼密封分艙，污染與潔淨器材分區：器材櫃加寬一欄'],
      ['pod', '可卸式化災模組箱', '車架可卸式化災模組箱，現場卸下作為前進除污站：器材櫃加寬一欄並加高一列'],
    ],
  },
  cmd: {
    label: '指揮車收納系統',
    codes: ['41', '指'],
    tiers: [
      ['trunk', '後廂收納盒', '出廠標準：後車廂收納盒，通訊與指揮器材堆放'],
      ['rack', '抽拉式指揮台＋19 吋機架', '抽拉式指揮台與 19 吋標準機架，器材上架固定：器材櫃加寬一欄'],
      ['roof', '車頂器材箱＋側掛收納', '車頂器材箱與車側掛載收納（空拍機、照明桿）：器材櫃加寬一欄並加高一列'],
    ],
  },
  duty: {
    label: '勤務車收納系統',
    codes: ['43', '警'],
    tiers: [
      ['trunk', '後廂收納盒', '出廠標準：後車廂收納盒'],
      ['molle', 'MOLLE 掛板＋快拆收納袋', '後廂與椅背 MOLLE 掛板加快拆收納袋：器材櫃加寬一欄'],
      ['roof', '車頂行李架＋拖車勾掛箱', '車頂行李架與拖車勾後掛器材箱：器材櫃加寬一欄並加高一列'],
    ],
  },
};
// 三階收納的格數擴充、重量與費用（萬元）
const VEH_STOW_STEP = [
  { addW: 0, addH: 0, w: 0, cost: 0 },
  { addW: 1, addH: 0, w: 30, cost: 45 },
  { addW: 1, addH: 1, w: 75, cost: 110 },
];

// 註冊為車體本體升級：鍵名 stow_<家族>，加到各車系 bodyKeys 最前面，出廠為第一階
for (const fk in VEH_STOW_FAM) {
  const F = VEH_STOW_FAM[fk];
  const key = 'stow_' + fk;
  /** @type {Record<string, any>} */
  const tiers = {};
  F.tiers.forEach(([id, n, d], i) => {
    const st = VEH_STOW_STEP[i];
    tiers[id] = { n, short: n, w: st.w, p: 0, cost: st.cost, addW: st.addW, addH: st.addH, desc: d };
  });
  VEH_BODY[key] = { label: F.label, tiers, order: F.tiers.map((t) => t[0]) };
  for (const c of F.codes) {
    const cls = VEH_CLASSES[c];
    if (!cls || cls.noGrid) continue;
    if (!cls.bodyKeys.includes(key)) cls.bodyKeys.unshift(key);
    cls.factory.body[key] = F.tiers[0][0];
    cls.stowKey = key;
  }
}

/**
 * 依收納系統計算實際器材櫃大小
 * @param {string} code
 * @param {Record<string, any> | null | undefined} [body]
 * @returns {{ w: number, h: number }}
 */
function vehGrid(code, body) {
  const cls = VEH_CLASSES[code];
  if (!cls || cls.noGrid) return { w: 0, h: 0 };
  let w = cls.gridW,
    h = cls.gridH;
  if (cls.stowKey && body) {
    const t = VEH_BODY[cls.stowKey].tiers[body[cls.stowKey]];
    if (t) {
      w += t.addW || 0;
      h += t.addH || 0;
    }
  }
  return { w, h };
}
