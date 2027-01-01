// 戰術指揮：開窗、進門、爆燃、過早排煙等開口與通風效果，以及空間參數與位置名稱
'use strict';
// 初期搜索完成：每名受困者有一定機率被漏掉（煙越濃越容易漏），留給次級搜索
/** @param {TacticalState} B @param {Cell} x @param {number} extra */
function tacPrim(B, x, extra) {
  x.sl = Math.max(x.sl, 1);
  x.srch = 1;
  x.ps = Math.max(x.ps || 0, x.s + extra);
  const clear = !x.rub && x.s < 0.15 && (B.out || (B.T && B.T.nofire));
  const hd = x.ty === 'room' ? TAC_HIDE[tacK(B, x.f, x.c)] || 0 : 0;
  let m = 0;
  if (!clear) for (let i = 0; i < x.vic - (x.bedv || 0); i++) if (rng() < 0.08 + 0.25 * x.s + hd + extra) m++;
  // 事先知道這間有人（窗邊呼救、民眾指出）：找到至少一個才會離開
  if (x.rep) m = Math.min(m, Math.max(0, x.vic - 1));
  x.vic -= m;
  x.hid += m;
}
// 經窗排煙是否需要破壞（開窗為主、破壞為輔）：自外側雲梯／VEIS、固定幕牆窗、卡死或受高溫變形龜裂才改採破窗
/** @param {TacticalState} B @param {Cell | null} x @param {boolean | number} [ext] */
const tacWinBreakNeed = (B, x, ext) => !!(ext || !x || x.wFix || x.wcr || x.h >= 0.55);
// 打開窗戶（開窗或破窗）：缺氧的悶燒火場突然開口，可能發生爆燃（Backdraft）
/** @param {Incident} inc @param {TacticalState} B @param {Cell} x @param {string} cs @param {string} [how] */
function tacOpenWin(inc, B, x, cs, how) {
  if (x.v) return;
  x.v = 1;
  x.vHow = how || 'break';
  tacSfx(B, x.vHow === 'open' ? 'openW' : 'forceW');
  if (tacVL(x)) tacBackdraft(inc, B, x, 1, '開口瞬間');
  else tacEarlyVent(inc, B, x);
}
// 火場單發音效：只在玩家正看著這個戰術畫面時發聲（不用模擬亂數，不影響結果）
/** @type {Record<string, (a?: boolean) => void>} */
const TAC_SFX = {
  glassB: () => sfxGlassBurst(),
  forceW: () => sfxForceWin(),
  openW: () => sfxOpenWin(),
  forceD: (a) => sfxForceDoor(a),
  saw: () => sfxCutSaw(),
  fo: () => sfxFlashover(),
  bd: () => sfxBackdraft(),
  ambOpen: () => sfxAmbDoor(true),
  ambClose: () => sfxAmbDoor(false),
  doorOpen: () => sfxDoorOpen(),
  dpulse: () => sfxDoorPulse(TAC_DP.open),
};
/** @param {TacticalState} B @param {string} k @param {boolean} [a] */
function tacSfx(B, k, a) {
  if (!TAC.open || TAC.B !== B) return;
  const fn = TAC_SFX[k];
  if (fn) fn(a);
}
// 通風控制燃燒（悶燒缺氧）：突然進氣會爆燃
/** @param {Cell} x */
const tacVL = (x) => x.o2 < 13.5 && x.h > 0.2 && x.s > 0.6 && !x.wet;
// 爆燃（Backdraft）：dmg 為對附近小組的傷害倍率（門控開門較輕）；extra 小組為開門的小組（站在門口也會受傷）
/** @param {Incident} inc @param {TacticalState} B @param {Cell} x @param {number} dmg @param {string} [how] @param {Squad} [extra] */
function tacBackdraft(inc, B, x, dmg, how, extra) {
  x.h = 1;
  x.fl = 1;
  x.char = Math.max(x.char || 0, 0.72);
  x.soot = Math.max(x.soot || 0, 0.85);
  tacSfx(B, 'bd');
  radio(inc, '安全官', tacNm(B, x.f, x.c) + (how || '') + '發生爆燃（Backdraft）！');
  B.bdN = (B.bdN || 0) + 1;
  tacEvt(inc, B, 'danger', tacNm(B, x.f, x.c) + '爆燃（Backdraft）', 1, [x.f, x.c]);
  for (const q of B.sq) {
    const near = q === extra || (tacIn(q) && q.f === x.f && (q.c === x.c || tacNb(B, x.f, x.c).includes(q.c)));
    if (near && q.ty !== 'robot' && !q.down) {
      const hm = tacHelmetDmgMult(q);
      q.hp = Math.max(0.15, q.hp - 0.35 * dmg * hm);
      if (q.hp < 0.3) tacDown(inc, B, q, '遭遇爆燃');
    }
  }
}
// 開門進入某空間：破壞進入（門的開關不受控制，大量新鮮空氣湧入）在悶燒缺氧的空間很容易爆燃；
// 門控進入（控制門的開度、慢慢開、先觀察煙況與射水）較慢，但不容易爆燃、受傷也較輕
/** @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {Cell | null} x @param {string} mode */
function tacDoorIn(inc, B, q, x, mode) {
  if (!x || !tacVL(x)) return;
  if (mode === 'dctrl') {
    if (rng() < 0.12) tacBackdraft(inc, B, x, 0.4, '門控開門時', q);
    else if (!x.dcw) {
      x.dcw = 1;
      radio(inc, q.cs, '門控開門，' + tacNm(B, x.f, x.c) + '煙往內吸、門縫冒黑煙，悶燒缺氧！控制開度、先射水降溫。');
    }
  } else if (rng() < (mode === 'panel' ? 0.75 : 0.6)) {
    tacBackdraft(inc, B, x, mode === 'panel' ? 1.15 : 1, mode === 'panel' ? '破開門板瞬間' : '破門瞬間', q);
  }
}
// 過早排煙：火點還沒有水線壓制就開口或送風，給火充足的氧氣，火勢變大、更難撲滅
/** @param {Incident} inc @param {TacticalState} B @param {Cell} x */
function tacEarlyVent(inc, B, x) {
  const covered = B.sq.some(
    (q) =>
      q.line &&
      q.f === x.f &&
      (q.c === x.c || tacNb(B, x.f, x.c).includes(q.c)) &&
      (q.task === 'attack' || q.task === 'hold'),
  );
  if (x.h < 0.45 || x.wet || covered) return;
  const viol = B.viol || (B.viol = {});
  if (!viol.earlyV) {
    viol.earlyV = 1;
    tacEvt(inc, B, 'warn', '過早排煙：' + tacNm(B, x.f, x.c) + '火點尚無水線就開口');
  }
  radio(inc, '安全官', '注意：' + tacNm(B, x.f, x.c) + '還沒有水線壓制就開口排煙，火勢會因進氣變大！');
}
// 入口或房門的開門方式：指定任務優先，其餘依 ROE（預設破壞進入）
/** @param {TacticalState} B @param {Squad} q */
const tacEntryMode = (B, q) =>
  q.task === 'dctrl' ? 'dctrl' : q.task === 'force' ? 'force' : B.roe || tacRoe(B).entryMode;
// 對外窗戶狀態：無（沒有對外窗或地下室）／已開窗／已破窗或受熱爆裂／部分破損（受高溫龜裂）／完整（可開啟或固定窗）
/** @param {TacticalState} B @param {Cell} x @param {LayoutNode} n */
function tacWinSt(B, x, n) {
  if (!n.win || x.f < B.bf) return ['無', '#9d9a92'];
  if (x.v) return x.vHow === 'open' ? ['已開窗（排煙開口）', '#7cc9a0'] : ['已破窗／破裂（開口）', '#ff8a5a'];
  if (x.wcr) return ['部分破損（受熱龜裂）', '#e9a13b'];
  if (x.wFix) return ['完整（固定窗／需破壞）', '#7db3e8'];
  return ['完整（可開啟）', '#7db3e8'];
}
// 空間參數（換算成實際單位顯示）：溫度 °C、能見度 m、燃燒面積 ㎡、含氧量 %
function tacParam(B, x) {
  const n = B.L.N[x.c],
    area = Math.round(n.gw * n.gh * 25);
  // temp：煙層（天花板附近）溫度，火勢強度的主要指標；tlow：腰部（約 1 公尺，人員蹲低前進的高度）溫度，
  // 煙層越低越接近煙層溫度（閃燃時整個空間都是高溫）；露天沒有煙層，就是火焰附近的溫度
  const temp = Math.round(
      Math.max(25 + x.h ** 1.15 * 870, 25 + (x.gh || 0) * 580, 25 + x.s * 180, 25 + (x.rad || 0) * 230),
    ),
    lay = tacLayV(x);
  const tlow = tacOpenAir(B, x)
    ? temp
    : Math.round(25 + (temp - 25) * (x.fl ? 0.9 : 0.12 + 0.75 * Math.pow(1 - lay, 1.5)));
  const vis = x.s < 0.02 ? 30 : Math.max(0.2, 30 * (1 - x.s) ** 2.6);
  return {
    temp,
    tlow,
    vis: vis >= 10 ? Math.round(vis) : +vis.toFixed(1),
    area,
    burn: x.h > 0.05 && x.fu > 0 ? Math.min(area, Math.round(area * Math.min(1, x.h * 1.25))) : 0,
    o2: +x.o2.toFixed(1),
  };
}
const tacStair = (B, c) => B.L.N[c].ty === 'stair';
// 鄰接：地下停車場打通（nbO）、1F 騎樓店面打通（nb1）、個別樓層打通（nbF），其餘依平面門洞（nb）
const tacNb = (B, f, c) => {
  const n = B.L.N[c],
    nb = f < B.bf && n.nbO ? n.nbO : f === B.bf && n.nb1 ? n.nb1 : (n.nbF && n.nbF[f]) || n.nb;
  return B.gone ? tacGoneNb(B, f, c, nb) : nb;
};
// 位置名稱：3F-302 室、3F 走廊、3F 樓梯間
function tacNm(B, f, c) {
  if (f < 0) return B.ship ? '碼頭' : '屋外';
  if (B.out) return tacYardNm(B, c);
  if (B.ship && f < B.F) return tacShipNm(B, f, c);
  if (f === B.F && B.rfCells && B.rfCells[c])
    return '屋頂 ' + (TAC_RFK[B.rfCells[c].rfKind] ? TAC_RFK[B.rfCells[c].rfKind].n : '區域');
  const n = B.L.N[c];
  return (
    tacFlr(B, f) +
    (n.ty === 'stair'
      ? ' 樓梯間'
      : n.atr
        ? ' 挑空區'
        : n.ty === 'hall'
          ? ' 走廊'
          : n.court
            ? n.ev
              ? ' 電梯'
              : ' 天井'
            : '-' +
              tacRm(B, f, f < B.bf ? n.bi : n.no) +
              (n.u !== undefined || tacK(B, f, c) !== (n.kind || '') ? ' ' + TAC_RK[tacK(B, f, c)].n : ' 室'))
  );
}
