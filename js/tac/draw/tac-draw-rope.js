// 戰術現場繪圖：照明索（導光索）。一般住宅循水線就能退出，不拉；只有常常伸手不見五指的場合才用：
// RIT 進場救隊員、濃煙中的大面積廠房／倉庫／賣場、濃煙的地下室。進門（或下地下室、接到 RIT 任務）當下就決定，
// 之後煙才變濃也不會半路補拉；拉設後留到該組離開建物才收。燈以白色為主，每五顆一組，紅綠相鄰：綠燈那側是出口、紅燈那側往裡走。
// 只畫圖，不影響模擬
'use strict';
const TAC_ROPE_SMK = 0.45; // 那一層有這麼濃的煙才拉
const TAC_ROPE_SKIP = { rit: 1, station: 1, fwdgo: 1 };
const TAC_ROPE_COL = { g: '74,222,128', w: '248,250,252', r: '248,72,66' };
const TAC_ROPE_SEQ = ['r', 'w', 'w', 'w', 'g']; // 由入口往裡：綠燈的下一顆是紅燈
/** @type {WeakMap<Squad, { on: boolean, from: [number, number] | null, f: number }>} 在建物內的小組：有沒有拉索、從哪裡綁起（null 是入口）、上次所在樓層 */
const TAC_ROPE_SET = new WeakMap();

/** 這個小組能不能用照明索：在建物內、車上有配 @param {TacticalState} B @param {Squad} q */
function tacRopeHas(B, q) {
  if (B.rtf || B.psych || B.out || !tacIn(q) || q.vol || q.mil || q.tcert || TAC_ROPE_SKIP[q.task]) return false;
  if (q.ty === 'ladder' || q.ty === 'robot' || q.ty === 'boat' || q.ty === 'ems' || q.ty === 'med') return false;
  const u = findUnit(q.u);
  return !!u && carries(u).includes('照明索');
}

/** 照明索經過的節點 [樓層, 格]，由綁索處（通常是入口）到人員 @param {TacticalState} B @param {Squad} q */
function tacRopePath(B, q) {
  const st = TAC_ROPE_SET.get(q),
    e = q.inEnt || q.ent;
  if (st && st.from) return [st.from].concat(tacPath(B, st.from[0], st.from[1], q.f, q.c, { noLad: true }));
  if (!e) return [];
  const f0 = tacEF(B, e);
  return [[f0, e.c]].concat(tacPath(B, f0, e.c, q.f, q.c, { noLad: true }));
}

/** 這一層有沒有濃煙 @param {TacticalState} B @param {number} f */
const tacRopeSmk = (B, f) => B.cells.some((x) => x.f === f && x.s >= TAC_ROPE_SMK);
/** 大面積開放空間：廠房、倉庫、賣場（農舍、鐵皮屋這類小型的不算） @param {TacticalState} B */
const tacRopeWide = (B) => !!B.T && B.T.lay === 'open' && !B.thin;

/** 這個小組現在有沒有拉著照明索 @param {TacticalState} B @param {Squad} q */
function tacRopeOn(B, q) {
  if (!tacRopeHas(B, q)) {
    TAC_ROPE_SET.delete(q);
    return false;
  }
  let st = TAC_ROPE_SET.get(q);
  const rit = q.task === 'ritgo',
    base = q.f < B.bf;
  if (!st) {
    // 剛進門
    st = { on: rit || ((base || tacRopeWide(B)) && tacRopeSmk(B, q.f)), from: null, f: q.f };
    TAC_ROPE_SET.set(q, st);
  } else if (!st.on && (rit || (base && st.f >= B.bf && tacRopeSmk(B, q.f)))) {
    // 已經在裡面才接到 RIT 任務，或剛從樓梯下到地下室：從現在的位置綁起
    st.on = true;
    st.from = [q.f, q.c];
  }
  st.f = q.f;
  return st.on;
}

/** 沿折線（由入口往裡）每隔 gap 放一顆燈；從入口端數色序，人員移動時燈色不會跟著滑動 @param {CanvasRenderingContext2D} g @param {number[][]} pts */
function tacRopeLamps(g, pts, gap, T) {
  let k = 0,
    left = gap * 0.6;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1],
      len = Math.hypot(x1 - x0, y1 - y0);
    for (; left <= len; left += gap, k++) {
      const c = TAC_ROPE_SEQ[k % TAC_ROPE_SEQ.length],
        x = x0 + ((x1 - x0) * left) / len,
        y = y0 + ((y1 - y0) * left) / len,
        // 亮度由裡往外一波一波過去
        on = 0.55 + 0.45 * Math.max(0, Math.sin(T * 5 + k * 0.7)),
        r = c === 'w' ? 1.5 : 2.1;
      g.fillStyle = 'rgba(' + TAC_ROPE_COL[c] + ',' + (0.22 * on).toFixed(2) + ')';
      g.beginPath();
      g.arc(x, y, r * 2.7, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(' + TAC_ROPE_COL[c] + ',' + on.toFixed(2) + ')';
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    left -= len;
  }
}

/** 畫本層的照明索：每輛車一條（人員分組時跟著第一組） @param {CanvasRenderingContext2D} g @param {TacticalState} B */
function tacDrawRopes(g, B, G, vf, T) {
  if (vf > B.F) return;
  const done = new Set();
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const q of B.sq) {
    const on = tacRopeOn(B, q);
    if (!on || done.has(q.u)) continue;
    done.add(q.u);
    const st = TAC_ROPE_SET.get(q),
      e = q.inEnt || q.ent,
      path = tacRopePath(B, q).filter((p) => p[0] === vf);
    if (!path.length) continue;
    // 與水帶錯開，貼著另一側走
    const o = 5 + (done.size % 3) * 2.5,
      pts = path.map((p) => {
        const c = G.ctr(p[1]);
        return [c[0] - o, c[1] + o];
      });
    const door = !(st && st.from) && vf === tacEF(B, e); // 從門口拉進來的才接到門外
    if (door) pts.unshift(tacEDoor(G, e));
    if (q.f === vf) {
      const pp = tacSqPos(B, G, q, 0);
      if (pp) pts.splice(pts.length > 1 ? -1 : pts.length, 1, [pp[0], pp[1]]); // 最後一格直接拉到人員手上
    }
    if (pts.length < 2) continue;
    for (const [w, col] of [
      [7, 'rgba(226,232,240,.12)'],
      [1.3, 'rgba(203,213,225,.75)'],
    ]) {
      g.strokeStyle = String(col);
      g.lineWidth = Number(w);
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
    }
    tacRopeLamps(g, pts, 8, T);
  }
  g.restore();
}
