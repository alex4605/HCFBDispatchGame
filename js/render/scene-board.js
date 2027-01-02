// 現場把病人推上車：推床由現場推回車尾，滑進車廂，組員再上車。時間跟著案件的處置進度走，和車內畫面的「上車固定」同一段
// 大地圖與現場畫面共用；只給畫面用，不影響送醫時間
'use strict';

/** 各段在「開始處置到出發」的幾成：由現場推回來、到車尾、推進車廂、關門 */
const SC_BOARD = { out: 0.58, tail: 0.83, in: 0.92, end: 0.99 };

/** 這輛車正在推病人上車：做到幾成；不是載病人的那一輛、還沒到或已出發是 0 @param {any} inc @param {any} u */
function scBoardQ(inc, u) {
  if (u.st !== 'work' || !isAmb(u) || u.load > 0 || !ambcCase(inc) || inc.pm.noTx || ambcCar(inc) !== u) return 0;
  const q = ((inc.work || 0) / (inc.dur || 1)) * (inc.phs.length / Math.max(1, inc.phs.indexOf('車內照護')));
  return q > SC_BOARD.out && q < SC_BOARD.end ? q : 0;
}

/**
 * @param {CanvasRenderingContext2D} g @param {any} inc @param {any[]} crew @param {number} c
 * @param {(x: number) => number} X @param {(y: number) => number} Y @param {number} cx @param {number} cy 案件位置 @param {boolean} onMap
 */
function scBoard(g, inc, crew, c, X, Y, cx, cy, onMap) {
  if (c < (onMap ? 40 : 20)) return;
  for (const u of crew) {
    const q = scBoardQ(inc, u);
    if (!q || scAlightOn(inc, u)) continue;
    // 急救中的病人本來就在車尾
    if (inc.pm.ohca && q < SC_BOARD.tail) continue;
    scAtCar(g, u, c, X, Y, cx, cy, onMap, (len, wid, ppm, to) => scBoardCrew(g, inc, u, q, len, wid, ppm, to));
  }
}

/** 推床與組員（車頭朝 +x） @param {CanvasRenderingContext2D} g @param {any} inc @param {any} u @param {number} q @param {number} len @param {number} wid @param {number} ppm @param {number[]} to 病人在哪裡 */
function scBoardCrew(g, inc, u, q, len, wid, ppm, to) {
  const W = scCotWay(len, wid, ppm, to),
    { fr, L, hl, bx } = W,
    T = tacLightClock(),
    k = hosp01((q - SC_BOARD.out) / (SC_BOARD.tail - 0.02 - SC_BOARD.out)),
    up = gateEase(hosp01((q - SC_BOARD.tail) / (SC_BOARD.in - SC_BOARD.tail))),
    on = hosp01((q - SC_BOARD.in) / (SC_BOARD.end - SC_BOARD.in)),
    v = scAlightAt(W.way.slice().reverse(), k),
    a = k >= 1 ? 0 : v.a,
    x = k >= 1 ? bx + up * L * 2.6 : v.x,
    y = k >= 1 ? 0 : v.y,
    mv = (k > 0 && k < 1) || (up > 0 && up < 1),
    seed = u.id * 7 + 3,
    arrest = !!inc.pm.ohca,
    // 現場處置過的病人本來就在推床上，做好的處置跟著走
    ords = scOrdList(inc);
  const rear = (/** @type {() => void} */ fn) => {
    // 進了車廂的部分不畫
    g.save();
    g.beginPath();
    g.rect(-hl - ppm * 60, -ppm * 60, ppm * 60 + (k < 1 ? ppm * 120 : 0), ppm * 120);
    g.clip();
    fn();
    g.restore();
  };
  g.save();
  g.globalAlpha *= Math.min(1, k * 6 + (arrest || ords.length ? 1 : 0));
  if (up < 1)
    rear(() =>
      scCot(g, u, L, x, y, a, () => {
        tacVicDraw(g, 0, 0, L, 0, { pose: 'carry', bed: 'none', vh: arrest ? 0.2 : 0.8, ...tacEmsWho(inc, seed), pack: emsPack(inc, seed, u.vstats), cpr: arrest ? 1 : 0, T }); // prettier-ignore
        scOrdGear(g, L, ords, ords.length, 0, T, true);
      }),
    );
  // 一人在腳端推、一人在側邊扶（急救中的是壓胸），推進去後駕駛走回駕駛座、其他人由後門上車
  const n = Math.max(2, Math.min(3, u.crew || 2)),
    step = Math.sin(T * 8);
  for (let i = 0; i < n; i++) {
    const h = [
        [-1.05 * L - fr, 0],
        [arrest ? L * 0.22 : 0, L * 0.5 + fr * 1.1],
        [L * 0.3, -L * 0.5 - fr * 1.1],
      ][i],
      hx = Math.min(k >= 1 && i ? -hl - fr * 1.2 : 1e9, x + Math.cos(a) * h[0] - Math.sin(a) * h[1]),
      hy = y + Math.sin(a) * h[0] + Math.cos(a) * h[1];
    let p = { x: hx, y: hy, a: i === 1 && arrest ? a - Math.PI / 2 : a, mv: mv ? 1 : 0 };
    if (on > 0) {
      if (on >= 1) continue;
      // 第一位是駕駛：沿左側走回駕駛座；其餘由後門上車
      p = scAlightAt(i ? [[hx, hy], [-hl - fr * 1.2, 0], [-hl + L, 0]] : [[hx, hy], [-hl - fr * 0.6, -W.off], [hl * 0.4, -W.off], [hl * 0.42, -W.hw * 0.9]], on); // prettier-ignore
    }
    const man = () =>
      tacMan(g, p.x, p.y, fr, '#f3c43b', p.a, { role: 'ems', emsR: u.mode === 'ALS' && i === 1 ? 'als' : '', step: p.mv ? step : 0, pose: on > 0 ? '' : 'hands', act: i === 1 && arrest && !on ? 'aid' : '', kit: undefined, t: T }); // prettier-ignore
    if (i && on > 0) rear(man);
    else man();
  }
  g.restore();
}
