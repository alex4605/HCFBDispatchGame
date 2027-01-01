// 戰術指揮：CBRNE（化學、生物、放射、核、爆炸）共用核心——防護等級、管制區（熱／暖／冷區）、風向與下風處民眾
// 除污在 cbrne-decon.js、任務與偵測在 cbrne-orders.js、化學品資料在 data/chem-props.js
'use strict';
// 快速救援（Snatch and Grab）：背空氣呼吸器的小組可短時間進入比本身防護高一級的危害區，抓了人就出來（重度污染、會受傷）
// 消防衣＋空氣呼吸器可到 2 級、B 級可到 3 級；C 級沒有空氣呼吸器不能做
const tacPPEx = (q, k) => {
  const lv = q.ppe || 'F',
    p = TAC_PPE[lv].p;
  return lv !== 'C' && (k === 'snatch' || q.task === 'snatch' || (q.carry && q.snG)) ? Math.min(3, p + 1) : p;
};
const TAC_PHN = { g: '氣體', l: '液體', s: '固體／粉末' };
const tacCbOn = (B) => !!(B.chem && !B.chem.fuel && !B.chem.nochem && B.chem.lv > 0);
// ===== 物理：蒸氣沉降或上升、水霧稀釋、遇水反應、廢水 =====
// tacChemStep 擴散後呼叫：樓梯間上下層的蒸氣交換、室外依比重散去的快慢、射水的效果、受困者的暴露
function tacCbStep(inc, B, dt) {
  if (!B.chem) return;
  const P = tacCP(B.chem),
    W = B.W;
  // 比空氣重：經樓梯間往下一層（地下室）沉；比空氣輕：往上一層散
  if (!B.out && B.F > 1 && (P.vd > 1.15 || P.vd < 0.85))
    for (const n of B.L.N) {
      if (n.ty !== 'stair') continue;
      for (let f = 0; f < B.F; f++) {
        const a = B.cells[f * W + n.c],
          t = P.vd > 1.15 ? f - 1 : f + 1;
        if (t < 0 || t >= B.F || !(a.cz > 0.02)) continue;
        const b = B.cells[t * W + n.c];
        const m = dt * 0.015 * Math.max(0, a.cz - (b.cz || 0) * 0.6) * Math.min(2, Math.abs(P.vd - 1));
        if (m > 0) {
          a.cz -= m;
          b.cz = Math.min(1, (b.cz || 0) + m);
        }
      }
    }
  for (const x of B.cells) {
    if (!(x.cz > 0)) continue;
    // 室外：比空氣輕的散得快、重的貼地停留
    if (B.out) x.cz = Math.max(0, x.cz - dt * 0.003 * (P.vd < 0.9 ? 1 : P.vd > 1.5 ? -0.4 : 0));
    // 射水：溶於水的才有稀釋效果（原本的消散已含一部分，不溶的扣回去）
    if (x.wet) {
      x.cz = Math.max(0, x.cz - dt * 0.012 * P.sol + dt * 0.008 * (1 - P.sol));
      if (P.wr && x.cz > 0.12 && !x.cover && !x.neu) {
        // 禁水性物質（金屬鈉、電石等）：未以乾砂覆蓋前，每次射水都會持續劇烈反應並復燃，不會因第二次射水就失效
        x.h = Math.min(1, Math.max(x.h, 0.45) + dt * 0.16);
        x.fu = Math.max(x.fu, 0.6);
        x.cz = Math.min(1, x.cz + dt * 0.035);
        (B.viol || (B.viol = {})).wr = 1;
        if (!x.wrWT || S.t - x.wrWT >= 14) {
          x.wrWT = S.t;
          radio(
            inc,
            '安全官',
            tacNm(B, x.f, x.c) +
              (x.wrW ? '再次射水引發劇烈復燃！' : '遇水反應！') +
              B.chem.n +
              '碰到水持續產生可燃氣體起火，嚴禁射水，改用乾砂覆蓋（中和／覆蓋）！',
          );
          if (!x.wrW) {
            x.wrW = 1;
            tacEvt(inc, B, 'danger', '遇水反應（' + tacNm(B, x.f, x.c) + '）', 1);
          }
        }
      }
      if (P.hw && !x.hwW && x.cz > 0.3) {
        x.hwW = 1;
        for (const q of B.sq) if (q.f === x.f && q.c === x.c && !q.down && q.ty !== 'robot') q.hp -= 0.12;
        radio(inc, '安全官', tacNm(B, x.f, x.c) + '直接灌水，' + B.chem.n + '放熱噴濺！改用中和劑，水只能大量稀釋。');
      }
      // 含化學品的廢水：沒有圍堵就流進排水溝
      if (!x.dike && x.cz > 0.08 && !B.chem.util && !(B.spill && B.spill.fo)) {
        B.runoff = (B.runoff || 0) + dt * x.cz * (B.sea ? 24 : 12);
        if (B.runoff > 120 && !(B.viol || {}).env) {
          (B.viol || (B.viol = {})).env = 1;
          radio(
            inc,
            '環保局',
            '含化學品的廢水流入' +
              (B.sea ? '港區海域' : '排水溝') +
              '，造成環境污染！請先圍堵（沙包、吸附棉、導水板）再射水。',
          );
          tacEvt(inc, B, 'warn', '化學廢水流入排水溝');
        }
      }
    }
    // 圍堵、覆蓋、中和：減少本區往外擴散與蒸發
    if (x.foam || x.cover) x.cz = Math.max(0, x.cz - dt * 0.004);
    if (x.neu && !(B.leak && B.leak.on && B.leak.f === x.f && B.leak.c === x.c)) x.cz = Math.max(0, x.cz - dt * 0.02);
    if (x.vic > 0 && x.hz) x.vcz = Math.max(x.vcz || 0, x.hz);
  }
  tacZoneStep(inc, B);
  tacDwStep(inc, B, dt);
  tacDkPat(inc, B, dt);
}
// 擴散時的阻隔係數：圍堵（液體）、泡沫覆蓋、乾砂覆蓋的區域較不會往外擴散
const tacCbBar = (B, x) => (x.dike && tacCP(B.chem).ph === 'l' ? 0.3 : x.foam || x.cover ? 0.4 : 1);
// ===== 管制區 =====
// 熱區：有危害的區域（hz>0）；暖區：緊鄰熱區、除污站所在的緩衝帶；冷區：其餘（指揮站、集結區）
// 劃設管制區後畫出三區；化學品辨識後 60 秒還沒劃設，記缺失
function tacZoneStep(inc, B) {
  if (!tacCbOn(B)) return;
  if (!B.zone && B.chemK && B.chemKT === undefined) B.chemKT = S.t;
  if (!B.zone && B.chemKT !== undefined && S.t - B.chemKT > 60 && !(B.viol || {}).noZone) {
    (B.viol || (B.viol = {})).noZone = 1;
    tacEvt(inc, B, 'warn', '化物辨識後未劃設管制區');
    radio(inc, '安全官', '還沒劃設管制區（熱區、暖區、冷區）！人員與民眾可能誤入危害區。');
  }
}
const tacHot = (x) => x.hz > 0 || (x.cz || 0) > 0.06;
function tacZoneSet(inc, B, q) {
  if (B.zone) return;
  B.zone = { t: S.t, by: q ? q.cs : '指揮站' };
  const P = tacCP(B.chem);
  tacEvt(inc, B, 'milestone', '劃設管制區');
  radio(
    inc,
    q ? q.cs : '指揮站',
    '管制區劃設完成：熱區以三角錐與警戒帶圍起，暖區留給除污走廊，冷區設在' +
      (tacUpNm(B) ? tacUpNm(B) + '（上風處）' : '外圍') +
      '；初始隔離約 ' +
      P.iso +
      ' 公尺。',
  );
}
// 戶外風向：室外場景用場區風向；建物案件另給一個屋外風向（只用來判斷上下風，不影響室內擴散）
function tacOWind(B) {
  if (B.wind) return B.wind;
  if (!B.owind) B.owind = tacWind();
  return B.owind;
}
/** 上風側的中文；四面都沒有就是空字串 @param {TacticalState} B */
const tacUpNm = (B) => {
  const s = tacUpSide(B);
  return s ? TAC_SDN[s] + '側' : '';
};
// 上風側：四個方向中最逆風的（風從那裡吹來）；除污站、指揮站是帳篷，不一定要臨路（同樣逆風時臨路的優先）
function tacUpSide(B) {
  const w = tacOWind(B);
  let best = null,
    bd = 1e9;
  for (const s of ['n', 's', 'w', 'e']) {
    const v = TAC_SDV[s],
      d = v[0] * w.d[0] + v[1] * w.d[1] - (B.sd && B.sd[s] && B.sd[s].road ? 0.05 : 0);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}
// 某側是否在下風處
const tacDownSide = (B, s) => {
  const w = tacOWind(B),
    v = TAC_SDV[s] || [0, 0];
  return v[0] * w.d[0] + v[1] * w.d[1] > 0.3;
};
