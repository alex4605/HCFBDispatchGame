// 支援外縣市的車隊在戰略地圖上的行程：
// 整裝（出車庫）→ 沿道路開到地圖邊界（北邊國道或東邊港屏溪橋，依請求縣市方位）→ 離開轄區執行支援 →
// 支援結束由同一處邊界回到轄區、開回分隊待命。
// 狀態一律是 st='away'，以 awPh 區分：'out' 前往邊界、'far' 在外縣市、'in' 返回分隊；
// 沒有 awPh 的舊存檔或找不到道路時維持原本「派出即離開轄區」的行為。
'use strict';
const MR_TURN_S = 40; // 跨縣市支援整裝（不是緊急出勤：清點裝備、加滿油水）約 40～60 秒
/** 請求縣市在本轄的哪個方向：東部與南屏走東界，其餘走北界（國道） */
function mrSide(from) {
  const r = typeof MA_ROT !== 'undefined' ? MA_ROT.find((x) => x[0] === from) : null;
  if (r) return r[2] === 'e' ? 'e' : 'n';
  return /南屏|洄瀾|後山/.test(from || '') ? 'e' : 'n';
}
/** 邊界出入口的路徑場（不存檔；地圖重建後重算） @type {Record<string, {x:number[], F?:object}>} */
let MR_EDGE = {};
let MR_EDGE_N = -1;
function mrEdge(side) {
  if (MR_EDGE_N !== N) {
    MR_EDGE = {};
    MR_EDGE_N = N;
  }
  if (!MR_EDGE[side]) {
    const e = typeof maEntry === 'function' ? maEntry(side) : null;
    if (!e) return null;
    MR_EDGE[side] = { x: e };
  }
  return MR_EDGE[side];
}
function mrPathTo(u, place) {
  const m = modeOf(u.code);
  let p = chase(baseF(place, m), u);
  if ((!p || !p.length) && m !== 0) p = chase(baseF(place, 0), u);
  return p && p.length ? p : null;
}
/** 派出支援：由分隊整裝後開往邊界；找不到路就直接離開轄區（舊行為） */
function mrDepart(u, from) {
  u.st = 'away';
  u.awSide = mrSide(from);
  const E = mrEdge(u.awSide);
  const p = E && mrPathTo(u, E);
  if (!p) {
    u.awPh = 'far';
    u.path = [];
    return;
  }
  u.awPh = 'out';
  u.path = p;
  orientUnitToPath(u, p);
  u.turn = MR_TURN_S + rng() * 20;
  u.parked = 0;
}
// 沿路徑前進（一般道路速度，不鳴笛、不搶號誌）；回傳是否已走完
function mrMove(u, dt) {
  while (u.path.length && dt > 0) {
    const t = u.path[0],
      tk = K(t[0], t[1]),
      tc = t[2] ? 4 : kcls(tk, modeOf(u.code)) || (HWL[tk] ? 4 : 2);
    const sp = CODE[u.code].s * MULT[tc] * (u.vstats ? u.vstats.speedMult : 1) * 0.85 * dt;
    const dx = t[0] - u.x,
      dy = t[1] - u.y,
      d = Math.hypot(dx, dy);
    if (d > 1e-4) u.hd = Math.atan2(dy, dx);
    if (d <= sp) {
      u.x = t[0];
      u.y = t[1];
      u.path.shift();
      dt -= sp > 0 ? (dt * d) / sp : dt;
    } else {
      u.x += (dx / d) * sp;
      u.y += (dy / d) * sp;
      dt = 0;
    }
  }
  return !u.path.length;
}
/** 每一步：處理支援車隊的三段行程；回傳 true 表示已處理（stepUnit 直接返回） */
function mrAwayStep(u, dt) {
  if (u.awPh === 'out') {
    if (u.turn > 0) {
      u.turn -= dt;
      return true;
    }
    if (mrMove(u, dt)) {
      u.awPh = 'far';
      u.path = [];
    }
    return true;
  }
  if (u.awPh === 'in') {
    if (mrMove(u, dt)) {
      const st = SPOT[u.si];
      u.x = st.x[0];
      u.y = st.x[1];
      mrHome(u);
    }
    return true;
  }
  // 在外縣市：支援時間到才回來
  u.awayT -= dt;
  if (u.awayT > 0) return true;
  const E = u.awPh === 'far' && u.awSide ? mrEdge(u.awSide) : null;
  if (E) {
    u.x = E.x[0];
    u.y = E.x[1];
    const p = mrPathTo(u, SPOT[u.si]);
    if (p) {
      u.awPh = 'in';
      u.path = p;
      orientUnitToPath(u, p);
      return true;
    }
    const st = SPOT[u.si];
    u.x = st.x[0];
    u.y = st.x[1];
  }
  mrHome(u);
  return true;
}
function mrHome(u) {
  u.st = 'idle';
  u.awayTo = null;
  u.awPh = undefined;
  u.awSide = undefined;
  u.path = [];
  u.turn = 0;
  crewDown(u);
  u.tank = CODE[u.code].cap || 0;
}
/** 支援車隊此刻在轄區道路上（地圖要畫出來）：整裝完成後往邊界、或回程途中 */
const mrOnRoad = (u) => u.st === 'away' && ((u.awPh === 'out' && !(u.turn > 0)) || u.awPh === 'in');
/** 支援車隊在分隊整裝（分隊平面圖畫出車庫門打開、人員上車） */
const mrPrep = (u) => u.st === 'away' && u.awPh === 'out' && u.turn > 0;
