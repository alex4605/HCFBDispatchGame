// 現場畫面：外部機關（警方、電力公司、環保署）到場車輛與現場標示
// 戰略地圖只畫車輛停放與管制區標示；人員與處置細節由案件立繪與戰術模式呈現
'use strict';

/** 外部機關車位：每案件每車固定一個車位（消救車輛後來佔用才改派），不每幀重選 */
const SC_AG_PK = new Map();

/**
 * 取得外部機關車輛的固定車位
 * @param {any} inc
 * @param {string} tag 車輛代號（同案件內唯一）
 */
function scAgSpot(inc, tag) {
  let E = SC_AG_PK.get(inc.id);
  if (!E) {
    // 尚未有消救車輛停靠時也要有停車點：以同一套停車點搜尋計算，但不寫回案件（不影響模擬狀態）
    let pk = inc.pk;
    if (!pk) {
      pk = parkArms(inc);
      inc.pk = undefined;
    }
    if (!pk || !pk.spots || !pk.spots.length) return null;
    E = { pk, m: new Map() };
    SC_AG_PK.set(inc.id, E);
    if (SC_AG_PK.size > 64) SC_AG_PK.delete(SC_AG_PK.keys().next().value);
  }
  const spots = inc.pk ? inc.pk.spots : E.pk.spots;
  const used = new Set();
  for (const u of onScene(inc)) if (u.arm) used.add(u.arm);
  const mine = E.m.get(tag);
  if (mine && !used.has(mine)) {
    const sp = spots.find((s) => s.key === mine);
    if (sp) return sp;
  }
  const taken = new Set(E.m.values());
  const free = (sp) => !used.has(sp.key) && !taken.has(sp.key);
  // 外圍優先：消救車輛由近而遠停靠，外部機關先找 6 格外、再找 3 格外一般車輛可進入的路段
  const ok = (sp, d) => sp.d >= d && free(sp) && canEnter(kcls(K(sp.x, sp.y), 0), 0);
  let best = spots.find((sp) => ok(sp, 6)) || spots.find((sp) => ok(sp, 3)) || spots.find(free);
  if (best) E.m.set(tag, best.key);
  return best || null;
}

/** 車位中心與車頭方向；side 為靠路側偏移（格寬倍數） */
function scAgPose(sp, c, X, Y, side) {
  const perp = [-sp.dir[1], sp.dir[0]];
  return {
    x: X(sp.x) + c / 2 + perp[0] * c * side,
    y: Y(sp.y) + c / 2 + perp[1] * c * side,
    a: Math.atan2(sp.dir[1], sp.dir[0]),
  };
}

/** 現場文字標籤 */
function scAgLabel(g, x, y, text, col, c) {
  if (c < 17) return;
  g.font = '600 ' + Math.max(8, c * 0.12) + 'px ' + FONT;
  const w = g.measureText(text).width + c * 0.12;
  g.fillStyle = 'rgba(15,23,42,.85)';
  scRR(g, x - w / 2, y - c * 0.09, w, c * 0.18, c * 0.04);
  g.fill();
  g.fillStyle = col;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

/** 黃黑相間封鎖線 */
function scAgTape(g, c, path) {
  g.lineWidth = Math.max(1.2, c * 0.045);
  g.strokeStyle = '#facc15';
  g.beginPath();
  path();
  g.stroke();
  g.strokeStyle = '#111827';
  g.setLineDash([c * 0.15, c * 0.15]);
  g.beginPath();
  path();
  g.stroke();
  g.setLineDash([]);
}

const SC_POL_TAC = ['armedfight', 'tactical', 'lonewolf', 'terror'];
const SC_POL_PSY = ['psych', 'crisis', 'suicall', 'selfharm', 'overdose', 'drunk', 'dv', 'campus'];

/** 依案件性質決定警方到場車種 */
function scPolFleet(inc, d, role) {
  if (d.z === 'hiway') return ['car', 'car']; // 國道警察：沒有機車
  if (d.tac) {
    if (SC_POL_TAC.includes(inc.k)) return ['car', 'car', 'car', 'car', 'van'];
    const f = ['car', 'car', 'car', 'car'];
    if (inc.id % 2 === 0) for (let i = 0; i < 4 + 2 * (inc.id % 3); i++) f.push('moto');
    return f;
  }
  if (role === 'doa') return inc.k === 'doacrime' ? ['car', 'car'] : ['car'];
  if (role === 'traffic' || role === 'cordon') return ['car', 'moto'];
  if (SC_POL_PSY.includes(inc.k)) return ['car'];
  return ['moto', 'moto'];
}

function scPolice(inc, g, d, c, X, Y, cx, cy) {
  if (!(inc.pol === POL_ST.here || d.police) || c < 12) return;
  const ppm = scPpm(c);
  const role = polRoleOf(inc);
  // 警用車輛：依真實車長車寬（巡邏車 4.7×1.85m、SUV 警車 4.9×1.95m、特勤廂型 5.5×2.05m、警用機車 2.15×0.88m）停在固定車位；各車閃燈模式不同
  const side = _scOnMap ? 0.14 : 0.22,
    hwy = d.z === 'hiway'; // 國道案件：國道警察塗裝
  scPolFleet(inc, d, role).forEach((type, i) => {
    const sp = scAgSpot(inc, 'pol' + i);
    if (!sp) return;
    const P = scAgPose(sp, c, X, Y, i % 2 ? side : -side);
    g.save();
    g.translate(P.x, P.y);
    g.rotate(P.a);
    if (type === 'moto') tacRtfMoto(g, 2.15 * ppm, 0.88 * ppm, (S.t * 7) | 0, i + 1);
    else if (type === 'van') tacRtfCar(g, 'swat', 5.5 * ppm, 2.05 * ppm, (S.t * 6) | 0, 0, i + 1, S.t);
    else {
      // 巡邏車約三分之一是 SUV 型（4.9×1.95m），山區、鄉間轄區多派 SUV
      const suv = (i + 1) % 3 === 2 || ((inc.z === 'forest' || inc.z === 'rural') && i % 2 === 0);
      tacRtfCar(
        g,
        'patrol',
        // 國道警察「紅斑馬」是 BMW 5 系列（4.96×1.87m）
        (hwy ? 4.96 : suv ? 4.9 : 4.7) * ppm,
        (hwy ? 1.87 : suv ? 1.95 : 1.85) * ppm,
        (S.t * 6) | 0,
        0,
        i + 1 + (inc.id | 0) * 7,
        S.t,
        hwy ? 'hwp' : suv ? 'suv' : 'sedan',
        1,
      );
    }
    g.restore();
  });
  // 管制區標示
  if (d.tac) {
    scAgLabel(g, cx, cy - c * 1.2, SC_POL_TAC.includes(inc.k) ? '警方特勤管制區' : '警方快打部隊', '#93c5fd', c);
  } else if (role === 'doa') {
    const hs = c * 0.85;
    scAgTape(g, c, () => g.rect(cx - hs, cy - hs * 0.85, hs * 2, hs * 1.7));
    scAgLabel(
      g,
      cx,
      cy + hs * 0.9 + c * 0.09,
      inc.k === 'doacrime' ? '警方封鎖・刑案保全' : '警方保全現場',
      '#facc15',
      c,
    );
  } else if (role === 'traffic' || d.road) {
    scAgLabel(g, cx, cy - c * 1.4, '警方交通疏導', '#c8f04a', c);
  } else if (role === 'cordon') {
    scAgTape(g, c, () => g.arc(cx, cy, c * 1.4, 0, TAU));
    scAgLabel(
      g,
      cx,
      cy - c * 1.53,
      inc.k === 'crowd' || inc.k === 'mci' ? '警方警戒疏導' : '警方外圍警戒',
      '#93c5fd',
      c,
    );
  }
}

/** 電力公司工程車（斷電確認後到場） */
function scPowerTruck(inc, g, c, X, Y) {
  if (inc.pow !== 2 || c < 12 || powWho(inc) !== 'tpc') return; // 廠方、行控中心、船方自己切電，不會有工程車
  const sp = scAgSpot(inc, 'tpc');
  if (!sp) return;
  const ppm = scPpm(c),
    L = 6.2 * ppm,
    W = 2.2 * ppm;
  const P = scAgPose(sp, c, X, Y, 0);
  g.save();
  g.translate(P.x, P.y);
  g.rotate(P.a);
  g.fillStyle = '#f2c21b';
  scRR(g, -L / 2, -W / 2, L, W, W * 0.16);
  g.fill();
  g.fillStyle = '#c79a10';
  g.fillRect(L * 0.18, -W / 2, L * 0.32, W);
  g.fillStyle = 'rgba(30,44,70,.6)';
  g.fillRect(L * 0.36, -W / 2, L * 0.1, W);
  g.strokeStyle = '#8a939d';
  g.lineWidth = Math.max(1.2, W * 0.18);
  g.beginPath();
  g.moveTo(-L * 0.3, 0);
  g.lineTo(L * 0.05, -W * 0.05);
  g.stroke();
  g.fillStyle = '#d8d4c8';
  g.fillRect(-L * 0.46, -W * 0.2, L * 0.18, W * 0.4);
  g.fillStyle = ((S.t * 5) | 0) % 2 ? '#ff9a3c' : '#8a5a1a';
  g.fillRect(L * 0.2, -W * 0.5, Math.max(1.2, L * 0.09), W);
  g.restore();
  scAgLabel(g, P.x, P.y - W * 0.9 - c * 0.08, '電力公司', '#f2c21b', c);
}

/** 環保署化災應變隊偵檢車（集結完成到場後） */
function scEpaTruck(inc, g, c, X, Y) {
  if (inc.epa !== EPA_ST.here || c < 12) return;
  const sp = scAgSpot(inc, 'epa');
  if (!sp) return;
  const ppm = scPpm(c),
    L = 6.8 * ppm,
    W = 2.3 * ppm;
  const P = scAgPose(sp, c, X, Y, 0);
  g.save();
  g.translate(P.x, P.y);
  g.rotate(P.a);
  g.fillStyle = '#ecebf2';
  scRR(g, -L / 2, -W / 2, L, W, W * 0.16);
  g.fill();
  g.fillStyle = '#7f77dd';
  g.fillRect(-L / 2, -W * 0.12, L, W * 0.24);
  g.fillStyle = 'rgba(30,44,70,.6)';
  g.fillRect(L * 0.3, -W / 2, L * 0.12, W);
  g.fillStyle = ((S.t * 4) | 0) % 2 ? '#ff9a3c' : '#6a4a8a';
  g.fillRect(L * 0.2, -W * 0.5, Math.max(1.2, L * 0.08), W);
  g.restore();
  scAgLabel(g, P.x, P.y - W * 0.9 - c * 0.08, '環保署化災隊', '#d8d4f6', c);
}

/** Doctor Car（醫院醫師車）與行動中風救護車：由分流護理師請求、到場後停在外圍 */
function scDoctorCar(inc, g, c, X, Y) {
  if (c < 12) return;
  /** @type {Array<{ on: boolean, tag: string, L0: number, body: string, band: string, lbl: string }>} */
  const cars = [
    { on: inc.dc === DOC_ST.here, tag: 'dcar', L0: 5.7, body: '#f5f5f4', band: '#be185d', lbl: 'Doctor Car' },
    { on: inc.msu === DOC_ST.here, tag: 'msu', L0: 7.4, body: '#f8fafc', band: '#7c3aed', lbl: '行動中風救護車' },
  ];
  for (const { on, tag, L0, body, band, lbl } of cars) {
    if (!on) continue;
    const sp = scAgSpot(inc, tag);
    if (!sp) continue;
    const ppm = scPpm(c),
      L = L0 * ppm,
      W = 1.9 * ppm;
    const P = scAgPose(sp, c, X, Y, 0);
    g.save();
    g.translate(P.x, P.y);
    g.rotate(P.a);
    if (tag === 'dcar') {
      // 派出醫院自己的塗裝
      g.scale(ppm, ppm);
      hospDocCarTop(g, inc.dcH || '', true, S.t);
      g.restore();
      scAgLabel(g, P.x, P.y - W * 0.9 - c * 0.08, lbl, '#f9a8d4', c);
      continue;
    }
    g.fillStyle = body;
    scRR(g, -L / 2, -W / 2, L, W, W * 0.2);
    g.fill();
    g.fillStyle = band;
    g.fillRect(-L / 2, -W * 0.14, L, W * 0.28);
    g.fillStyle = 'rgba(30,44,70,.6)';
    g.fillRect(L * 0.26, -W / 2, L * 0.13, W);
    g.fillStyle = ((S.t * 5) | 0) % 2 ? '#ef4444' : '#3b82f6';
    g.fillRect(L * 0.12, -W * 0.5, Math.max(1.2, L * 0.07), W);
    g.restore();
    scAgLabel(g, P.x, P.y - W * 0.9 - c * 0.08, lbl, '#c4b5fd', c);
  }
}
