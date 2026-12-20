// 分隊平面圖繪製（stn-view.js 的接續檔）：俯視圖
// 上方是馬路與車庫鐵捲門，車頭朝門（向上）；車庫後方是著裝區（每台車乘員一組頭盔防火衣），
// 再往後一樓是值班台、起居室（備勤）與樓梯間，最下方是二樓寢室（以虛線樓層帶表示）
// 出勤時（u.st === 'go' 且整裝倒數未完）：牆上燈號依案件類別亮起、播派遣音、馬路上方廣播案件與地址；
// 人員從起居室起身（被喚醒的從二樓寢室下樓、召回的從馬路騎車回來）、到著裝區穿防火衣戴頭盔、走到駕駛室旁上車，
// 倒數最後 2 秒車輛駛出。時間全部取自模擬（u.turn 隨戰略時間倒數），畫面只讀不寫
'use strict';

/** 各車本次整裝倒數的起始秒數（只供畫面算進度） */
const STN_T0 = new Map();
/** 已播過派遣音的出勤（車號｜案件） */
const STN_TONED = new Set();

const STN_LIGHT = { red: '#ef4444', blue: '#3b82f6', yellow: '#f5b81f' };
const STN_HAIR = ['#1f1a17', '#3b2f2a', '#111111', '#4a3b2c', '#2a2522'];
const STN_DUTY = '#2b4a7a'; // 勤務服（深藍）
const STN_GEAR = '#b8935a'; // 防火衣（卡其）

/** 整裝進度 0～1（開啟平面圖時已經在倒數的，以至少 7 秒估算起點） */
function stnProg(u) {
  const t0 = Math.max(STN_T0.get(u.id) || 0, u.turn, 7);
  STN_T0.set(u.id, t0);
  return Math.max(0, Math.min(1, 1 - u.turn / t0));
}

function stnIncOf(u) {
  return u.inc == null ? null : S.inc.find((i) => i.id === u.inc) || null;
}

// ── 人物（俯視） ──

/**
 * 俯視的人：肩膀橢圓、雙臂、頭（髮色）；ang 為面向角度（0 朝右、-π/2 朝上）
 * o.gear 0～1：防火衣與頭盔；o.walk：走路時腳步交替；o.sit：坐著（手臂前伸）
 */
function stnPerson(g, x, y, ang, o) {
  const i = o.i || 0,
    gear = o.gear || 0;
  g.save();
  g.translate(x, y);
  g.rotate(ang + Math.PI / 2); // 本地座標：-y 為面向
  if (o.walk) {
    // 腳步
    const s = Math.sin((o.t || 0) * 12 + i) * 1.6;
    g.fillStyle = '#1a1a1a';
    g.beginPath();
    g.ellipse(-1.5, -s, 1, 1.5, 0, 0, Math.PI * 2);
    g.ellipse(1.5, s, 1, 1.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 手臂
  const body = gear > 0.5 ? STN_GEAR : o.col || STN_DUTY;
  g.fillStyle = body;
  // 坐著雙手前伸；走路時前後擺動；站著自然下垂
  const sw = o.walk ? Math.sin((o.t || 0) * 12 + i) * 1.2 : 0;
  const armL = o.sit ? -2.4 : 0.4 + sw,
    armR = o.sit ? -2.4 : 0.4 - sw;
  g.beginPath();
  g.ellipse(-3.6, armL, 1.1, 2, 0, 0, Math.PI * 2);
  g.ellipse(3.6, armR, 1.1, 2, 0, 0, Math.PI * 2);
  g.fill();
  // 肩膀
  g.beginPath();
  g.ellipse(0, 0.4, 3.9, 2.3, 0, 0, Math.PI * 2);
  g.fill();
  if (gear > 0.05) {
    // 防火衣反光條：先出現在肩上，再整件換成卡其色
    g.strokeStyle = 'rgba(214,255,110,' + (0.35 + 0.6 * gear).toFixed(2) + ')';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-3.6, 1.2);
    g.lineTo(3.6, 1.2);
    g.stroke();
  }
  // 頭／頭盔
  if (gear > 0.7) {
    g.fillStyle = o.helmet || '#f2c230';
    g.beginPath();
    g.ellipse(0, -0.2, 2.9, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-0.4, -2.8, 0.8, 5);
  } else {
    g.fillStyle = '#d8b08c';
    g.beginPath();
    g.arc(0, -0.5, 2.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = STN_HAIR[i % STN_HAIR.length];
    g.beginPath();
    g.arc(0, 0, 2.1, -0.1, Math.PI + 0.1);
    g.fill();
  }
  g.restore();
}

/** 床上睡覺的人：頭在枕頭上，棉被蓋到肩膀 */
function stnSleeper(g, x, y, w, h, headTop, i) {
  const hx = x + w / 2,
    hy = headTop ? y + 4 : y + h - 4;
  g.fillStyle = '#d8b08c';
  g.beginPath();
  g.arc(hx, hy, 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = STN_HAIR[i % STN_HAIR.length];
  g.beginPath();
  g.arc(hx, hy + (headTop ? -0.6 : 0.6), 2, headTop ? Math.PI : 0, headTop ? Math.PI * 2 : Math.PI);
  g.fill();
  // 棉被下的身體起伏
  g.fillStyle = 'rgba(125,160,205,.55)';
  const by = headTop ? y + 7 : y + 2,
    bh = h - 9;
  scRR(g, x + 1.5, by, w - 3, bh, 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.12)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x + 2, by + bh * 0.4);
  g.lineTo(x + w - 2, by + bh * 0.45);
  g.stroke();
}

// ── 房間與家具 ──

function stnRoom(g, x, y, w, h, title, floor, dash) {
  g.fillStyle = floor || 'rgba(255,255,255,.035)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(203,213,225,.28)';
  g.lineWidth = 1.4;
  if (dash) g.setLineDash([4, 3]);
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.setLineDash([]);
  if (title) {
    g.fillStyle = 'rgba(203,213,225,.78)';
    g.font = '600 8.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(title, x + 4, y + 3);
  }
}

/** 牆上的門洞（在房間上牆挖一段） */
function stnDoor(g, x, y, w) {
  g.fillStyle = '#12161c';
  g.fillRect(x, y - 1, w, 3);
  g.strokeStyle = 'rgba(203,213,225,.25)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.arc(x, y + 1, w, 0, Math.PI / 2);
  g.stroke();
}

function stnBox(g, x, y, w, h, fill, r) {
  g.fillStyle = fill;
  scRR(g, x, y, w, h, r || 1.5);
  g.fill();
}

/** 牆上燈號：平時暗綠，出勤時依案件類別閃爍 */
function stnLamp(g, x, y, col, t) {
  const on = col && Math.sin(t * 9) > -0.2;
  g.fillStyle = col ? (on ? col : 'rgba(80,80,80,.6)') : 'rgba(34,197,94,.35)';
  g.beginPath();
  g.arc(x, y, 2.6, 0, Math.PI * 2);
  g.fill();
  if (on) {
    g.fillStyle = col + '40';
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
}

// ── 車輛 ──

/** 車位內的車身尺寸（戰術模式同比例，縮到車位大小） */
function stnVehSize(u, maxL, maxW) {
  if (typeof tacVehDim !== 'function') return { L: maxL * 0.8, W: maxW * 0.6 };
  const [l1, w1] = tacVehDim(u.code, 1, 0, u, true);
  const k = Math.min(maxL / l1, maxW / w1);
  return { L: l1 * k, W: w1 * k };
}

/** 停在車位的車：戰術模式同款車輛圖（車頭朝上、在隊時警示燈不亮）；新式車接廢氣排除管 */
function stnDrawVeh(g, u, cx, cy, sz, t, out, rail) {
  const { L, W: Wd } = sz;
  const y = cy - out;
  if (stnNewVeh(u) && rail !== undefined && out < 2) {
    // 廢氣排除管：天花板滑軌垂下，接在車尾右後方的排氣管
    const tx = cx + Wd * 0.3,
      ty = y + L / 2;
    g.strokeStyle = '#d97706';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx + Wd * 0.3, rail);
    g.quadraticCurveTo(cx + Wd * 0.75, (rail + ty) / 2, tx, ty + 1);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.8;
    g.setLineDash([1.5, 1.5]);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#111';
    g.fillRect(tx - 2, ty - 1, 4, 3);
  }
  g.save();
  g.translate(cx, y);
  g.rotate(-Math.PI / 2);
  if (typeof tacVeh === 'function') tacVeh(g, u, S.t || t, L, Wd, out > 0 ? 1 : 0);
  else {
    g.fillStyle = '#c0392b';
    g.fillRect(-L / 2, -Wd / 2, L, Wd);
  }
  g.restore();
}

/** 新一筆出勤：播派遣音（只在平面圖開著時） */
function stnTone(u, inc, p) {
  const key = u.id + '|' + u.inc;
  if (STN_TONED.has(key)) return;
  STN_TONED.add(key);
  if (STN_TONED.size > 200) STN_TONED.clear();
  if (p < 0.6 && typeof sfxStation === 'function') sfxStation(inc ? ccCallLight(inc) : 'yellow');
}

// ── 路徑 ──

/** 沿折線走到比例 k（0～1）的位置與面向 */
function stnAlong(pts, k) {
  let tot = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    tot += d;
  }
  let r = Math.max(0, Math.min(1, k)) * tot;
  for (let i = 0; i < seg.length; i++) {
    if (r <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, r / seg[i]) : 1,
        a = pts[i],
        b = pts[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
    }
    r -= seg[i];
  }
  const z = pts[pts.length - 1];
  return [z[0], z[1], -Math.PI / 2];
}

// ── 主繪製 ──

function drawStnView() {
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('stnView'));
  if (!cv || selStn === null) return;
  const si = selStn;
  const W = cv.clientWidth || 340,
    H = STN_H;
  const d = window.devicePixelRatio || 1;
  const pw = Math.round(W * d),
    ph = Math.round(H * d);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = performance.now() / 1000;
  const us = stnUnits(si),
    C = stnCrew(si),
    L = stnLore(si),
    D = stnDecor(si, C);
  const preps = us.filter(stnPrep);
  // 整裝倒數結束的車不再追蹤
  for (const id of STN_T0.keys()) if (!us.some((u) => u.id === id && stnPrep(u))) STN_T0.delete(id);
  // 最新一筆出勤決定燈號顏色與廣播內容
  let lead = null,
    leadP = 2;
  for (const u of preps) {
    const p = stnProg(u);
    stnTone(u, stnIncOf(u), p);
    if (p < leadP) {
      leadP = p;
      lead = u;
    }
  }
  const leadInc = lead ? stnIncOf(lead) : null;
  const lampCol = lead ? STN_LIGHT[leadInc ? ccCallLight(leadInc) : 'yellow'] : null;
  const floor = D.fresh ? 'rgba(148,197,255,.06)' : 'rgba(255,255,255,.035)';

  g.fillStyle = '#12161c';
  g.fillRect(0, 0, W, H);

  // ── 版面 ──
  const gy = 20,
    gh = 112,
    cy0 = gy + gh + 2, // 著裝區
    ch0 = 16,
    r1 = cy0 + ch0 + 2, // 一樓房間
    r1h = 98,
    r2 = r1 + r1h + 6, // 二樓寢室
    r2h = H - r2 - 3;
  const stairW = Math.max(46, W * 0.17),
    stairX = W - 6 - stairW,
    deskW = Math.max(92, (W - 12 - stairW) * 0.36),
    deskX = 6,
    liveX = deskX + deskW,
    liveW = stairX - liveX,
    bedX = 6,
    bedW = stairX - 6;

  // 0) 馬路
  g.fillStyle = '#23272e';
  g.fillRect(0, 0, W, 18);
  g.strokeStyle = 'rgba(250,204,21,.45)';
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(0, 9);
  g.lineTo(W, 9);
  g.stroke();
  g.setLineDash([]);

  // 1) 車庫：每輛配屬車一格，車頭朝鐵捲門
  const n = Math.max(1, us.length),
    rows = n > 10 ? 2 : 1,
    perRow = Math.ceil(n / rows),
    bw = (W - 16) / perRow,
    bh = (gh - 16) / rows,
    rail = gy + gh - 6;
  stnRoom(g, 6, gy, W - 12, gh, '', floor);
  // 地坪排水溝
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(10, gy + gh - 2);
  g.lineTo(W - 10, gy + gh - 2);
  g.stroke();
  if (D.hose) {
    // 天花板廢氣排除滑軌
    g.strokeStyle = 'rgba(148,163,184,.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(10, rail);
    g.lineTo(W - 10, rail);
    g.stroke();
  }
  const bays = us.map((u, i) => {
    const r = Math.floor(i / perRow),
      c = i % perRow;
    const x = 8 + c * bw,
      y = gy + 6 + r * bh;
    const sz = stnVehSize(u, bh - 14, Math.min(bw - 10, 26));
    return { u, x, y, cx: x + bw / 2, cy: y + bh / 2 + 2, sz };
  });
  for (const b of bays) {
    const { u, x, y, cx, cy, sz } = b;
    const w = stnUnitWhere(u),
      prep = stnPrep(u);
    // 鐵捲門（第一排才有門）：出勤準備時捲起
    if (y < gy + 10) {
      const up = prep ? Math.min(1, stnProg(u) * 3.3) : w === 'out' ? 1 : 0;
      g.fillStyle = '#8a8a84';
      g.fillRect(x + 3, gy - 2, bw - 6, 4 * (1 - up) + 1);
    }
    g.strokeStyle = 'rgba(250,204,21,.32)';
    g.setLineDash([3, 3]);
    g.strokeRect(x + 2, y + 2, bw - 4, bh - 4);
    g.setLineDash([]);
    if (w !== 'out' || prep) {
      const out = prep && u.turn < 2 ? (1 - u.turn / 2) * (cy + bh) : 0;
      g.save();
      g.beginPath();
      g.rect(0, 0, W, gy + gh);
      g.clip();
      stnDrawVeh(g, u, cx, cy, sz, t, out, D.hose ? rail : undefined);
      g.restore();
    }
    g.fillStyle = 'rgba(226,232,240,.85)';
    g.font = '700 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    if (w === 'fix') {
      g.fillStyle = 'rgba(15,23,42,.6)';
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      g.fillStyle = '#fbbf24';
      g.font = '700 9px ' + FONT;
      g.textBaseline = 'middle';
      g.fillText('🔧 維修', cx, cy);
    } else if (w === 'out' && !prep) {
      g.fillStyle = 'rgba(148,163,184,.75)';
      g.font = '600 8.5px ' + FONT;
      g.textBaseline = 'middle';
      g.fillText(String(u.cs).slice(-4), cx, cy - 6);
      g.fillStyle = '#7db3e8';
      g.fillText(stnUnitState(u), cx, cy + 6);
      if (stnNewVeh(u) && D.hose) {
        // 車不在：排除管收回掛在滑軌
        g.strokeStyle = '#d97706';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx + 6, rail);
        g.lineTo(cx + 6, rail - 8);
        g.stroke();
      }
    } else g.fillText(String(u.cs).slice(-4), cx, y + bh - 3);
  }
  stnLamp(g, W - 14, gy + 8, lampCol, t);
  if (L.dog) {
    // 門口的黑狗「水帶」：警鈴一響就衝到車庫門口
    const dx = lead ? W - 30 + Math.sin(t * 6) * 2 : W - 20 + Math.sin(t * 0.7) * 2,
      dy = lead ? gy + 8 : r1 + r1h - 10;
    g.fillStyle = '#0b0b0b';
    scRR(g, dx - 6, dy - 2.5, 12, 5, 2.5);
    g.fill();
    g.beginPath();
    g.arc(dx + 6, dy - 1, 2.8, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(dx - 6, dy);
    g.lineTo(dx - 9, dy + Math.sin(t * (lead ? 14 : 3)) * 2);
    g.lineWidth = 1;
    g.strokeStyle = '#0b0b0b';
    g.stroke();
  }

  // 2) 著裝區：每台車乘員一組頭盔與防火衣（車出勤時空著）
  stnRoom(g, 6, cy0, W - 12, ch0, '', 'rgba(255,255,255,.02)');
  const hooks = []; // 每台車的掛鉤位置
  for (const b of bays) {
    const nC = stnCrewN(b.u),
      hs = [];
    for (let k = 0; k < nC; k++) hs.push([b.x + (bw * (k + 0.5)) / nC, cy0 + 5]);
    hooks.push(hs);
  }
  // 出勤中的人員：從起居室或二樓寢室走到著裝區穿裝備、再走到駕駛室旁上車
  const walkers = [];
  const taken = new Set(); // 已被取走的掛鉤「車序|第幾組」
  // 一樓與二樓座位（先算好給待命的人與出勤起身的人共用）
  const seats = stnLiveSeats(liveX, r1, liveW, r1h);
  const beds = stnBeds(
    bedX,
    r2,
    bedW,
    r2h,
    Math.min(16, Math.max(C.inSt - C.deskN - C.readyN + D.vac + 2, Math.ceil((C.on || 0) * 0.5) + D.vac, 8)),
  );
  const restN = Math.max(0, C.inSt - C.deskN - C.readyN);
  let seatK = C.readyN,
    bedK = restN;
  const doorLive = [liveX + liveW * 0.5, r1],
    doorStair = [stairX + stairW / 2, r1],
    stairFoot = [stairX + stairW / 2, r2 + r2h * 0.5];
  bays.forEach((b, bi) => {
    const u = b.u;
    if (!stnPrep(u)) {
      if (stnUnitWhere(u) === 'out') for (let k = 0; k < hooks[bi].length; k++) taken.add(bi + '|' + k);
      return;
    }
    const p = stnProg(u),
      tier = u.turnTier || 0;
    const nC = hooks[bi].length;
    for (let i = 0; i < nC; i++) {
      const q = p - i * 0.035;
      const hk = hooks[bi][i];
      if (q > 0.45) taken.add(bi + '|' + i);
      if (q > 0.82) continue; // 已上車
      // 起點與路線
      let pts;
      if (tier >= 2)
        pts = [
          [-6, 9],
          [b.x + 4, 9],
          [b.x + 4, cy0 + 9],
          [hk[0], cy0 + 10],
        ];
      else if (tier >= 1) {
        const bd = beds[bedK++ % Math.max(1, beds.length)] || [bedX + 20, r2 + 20];
        pts = [
          [bd[0] + bd[2] / 2, bd[1] + bd[3] / 2],
          [bd[0] + bd[2] / 2, r2 + r2h / 2],
          stairFoot,
          doorStair,
          [doorStair[0], cy0 + 10],
          [hk[0], cy0 + 10],
        ];
      } else {
        const st = seats[seatK++ % Math.max(1, seats.length)] || [liveX + 20, r1 + 30, 0];
        pts = [[st[0], st[1]], [doorLive[0], st[1]], doorLive, [doorLive[0], cy0 + 10], [hk[0], cy0 + 10]];
      }
      const side = i % 2 ? -1 : 1,
        cab = [b.cx + side * (b.sz.W / 2 + 4), b.cy - b.sz.L * 0.28];
      let x,
        y,
        a,
        gear = 0,
        walk = false;
      if (q < 0.05) {
        [x, y] = pts[0];
        a = -Math.PI / 2;
      } else if (q < 0.42) {
        [x, y, a] = stnAlong(pts, (q - 0.05) / 0.37);
        walk = true;
      } else if (q < 0.66) {
        [x, y] = [hk[0], cy0 + 10];
        a = -Math.PI / 2;
        gear = Math.min(1, (q - 0.42) / 0.2);
      } else {
        [x, y, a] = stnAlong([[hk[0], cy0 + 10], [hk[0] + side * 3, cy0 - 2], cab], (q - 0.66) / 0.16);
        gear = 1;
        walk = true;
      }
      walkers.push({ x, y, a, gear, walk, i: i + u.id });
    }
  });
  hooks.forEach((hs, bi) =>
    hs.forEach(([hx, hy], k) => {
      g.fillStyle = 'rgba(148,163,184,.35)';
      g.fillRect(hx - 0.5, hy - 4, 1, 3);
      if (taken.has(bi + '|' + k)) return;
      // 防火衣（掛著，俯視為梯形）與頭盔
      g.fillStyle = STN_GEAR;
      g.beginPath();
      g.moveTo(hx - 3.2, hy - 1);
      g.lineTo(hx + 3.2, hy - 1);
      g.lineTo(hx + 2.4, hy + 4);
      g.lineTo(hx - 2.4, hy + 4);
      g.fill();
      g.fillStyle = 'rgba(214,255,110,.8)';
      g.fillRect(hx - 2.8, hy + 1.6, 5.6, 0.8);
      g.fillStyle = k === 0 && hs.length >= 3 ? '#dc2626' : '#f2c230'; // 帶隊官紅頭盔
      g.beginPath();
      g.arc(hx, hy + 7, 2.2, 0, Math.PI * 2);
      g.fill();
    }),
  );
  if (D.vol) {
    // 義消的橘色防火衣掛在最後一格
    const hx = W - 14,
      hy = cy0 + 5;
    g.fillStyle = '#f97316';
    g.beginPath();
    g.moveTo(hx - 3.2, hy - 1);
    g.lineTo(hx + 3.2, hy - 1);
    g.lineTo(hx + 2.4, hy + 5);
    g.lineTo(hx - 2.4, hy + 5);
    g.fill();
    g.fillStyle = 'rgba(214,255,110,.9)';
    g.fillRect(hx - 2.8, hy + 2, 5.6, 0.9);
  }

  // 3) 一樓：值班台
  stnRoom(g, deskX, r1, deskW, r1h, '值班台', floor);
  stnDoor(g, deskX + deskW - 18, r1, 12);
  stnLamp(g, deskX + deskW - 7, r1 + 7, lampCol, t);
  stnDrawDesk(g, deskX, r1, deskW, r1h, C, L, D, lead, leadP, lampCol, t);
  // 一樓：起居室（備勤）
  stnRoom(g, liveX, r1, liveW, r1h, '起居室', floor);
  stnDoor(g, doorLive[0] - 6, r1, 12);
  stnLamp(g, liveX + liveW - 7, r1 + 7, lampCol, t + 0.05);
  stnDrawLiving(g, liveX, r1, liveW, r1h, D, lead, t);
  // 餐椅（沙發座位不畫）
  for (const [sx, sy, sa] of seats.slice(3)) stnBox(g, sx - 3.5, sy - 3.5 + Math.sin(sa) * 1.5, 7, 7, '#4b3a2a', 1.5);
  for (let k = 0; k < Math.min(C.readyN, seats.length); k++) {
    const [sx, sy, sa] = seats[k];
    stnPerson(g, sx, sy, sa, { i: k + 1, sit: true, t });
  }
  // 起居室坐不下的人：站在沙發後看電視、在餐桌邊聊天、倚著冰箱
  const stand = stnLiveStand(liveX, r1, liveW, r1h);
  for (let k = seats.length; k < C.readyN; k++) {
    const sp = stand[(k - seats.length) % stand.length];
    stnPerson(g, sp[0], sp[1], sp[2], { i: k, t });
  }
  // 樓梯間（一、二樓）
  stnRoom(g, stairX, r1, stairW, r2 + r2h - r1, '樓梯', floor);
  stnDoor(g, doorStair[0] - 6, r1, 12);
  g.strokeStyle = 'rgba(203,213,225,.22)';
  g.lineWidth = 1;
  for (let yy = r1 + 18; yy < r2 + r2h - 8; yy += 6) {
    g.beginPath();
    g.moveTo(stairX + 8, yy);
    g.lineTo(stairX + stairW - 8, yy);
    g.stroke();
  }
  g.fillStyle = 'rgba(203,213,225,.5)';
  g.font = '8px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('▲ 2F', stairX + stairW / 2, r2 + r2h - 8);
  stnLamp(g, stairX + stairW - 7, r1 + 7, lampCol, t + 0.1);

  // 4) 二樓寢室：雙層床位、置物櫃；缺額的床墊捲起來掛「缺」
  stnRoom(g, bedX, r2, bedW, r2h, '寢室（二樓）', floor, true);
  stnLamp(g, bedX + bedW - 7, r2 + 7, lampCol, t + 0.15);
  beds.forEach(([bx, by, bW, bH, top], k) => {
    const vac = k >= beds.length - D.vac;
    stnBox(g, bx, by, bW, bH, vac ? '#2a1d1d' : '#1e2530', 2);
    // 雙層床的四根床柱
    g.fillStyle = '#4b5563';
    for (const [ox, oy] of [
      [0, 0],
      [bW - 2, 0],
      [0, bH - 2],
      [bW - 2, bH - 2],
    ])
      g.fillRect(bx + ox, by + oy, 2, 2);
    g.strokeStyle = vac ? 'rgba(245,158,11,.55)' : 'rgba(255,255,255,.14)';
    g.lineWidth = 0.8;
    g.strokeRect(bx + 0.5, by + 0.5, bW - 1, bH - 1);
    if (vac) {
      // 捲起來的床墊
      stnBox(g, bx + 1.5, top ? by + 1.5 : by + bH - 6.5, bW - 3, 5, '#5b4a3a', 2.5);
      g.fillStyle = '#f59e0b';
      g.font = '700 6.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('缺', bx + bW / 2, by + bH / 2);
      return;
    }
    // 枕頭
    stnBox(g, bx + 2, top ? by + 1.5 : by + bH - 5, bW - 4, 3.5, '#cbd5e1', 1.5);
    if (k < restN) stnSleeper(g, bx, by, bW, bH, top, k + 20);
    else {
      // 摺好的棉被
      stnBox(g, bx + 2, top ? by + bH - 7 : by + 2, bW - 4, 5, 'rgba(125,160,205,.45)', 1.5);
    }
  });
  // 寢室右側牆邊的個人置物櫃
  const lockN = Math.max(2, Math.floor((r2h - 22) / 8));
  for (let k = 0; k < lockN; k++) {
    stnBox(g, bedX + bedW - 12, r2 + 16 + k * 8, 7, 6.5, '#3b4452', 1);
    g.fillStyle = '#94a3b8';
    g.fillRect(bedX + bedW - 7, r2 + 18.5 + k * 8, 0.8, 1.5);
  }

  // 5) 出勤的人畫在最上層
  for (const w of walkers) stnPerson(g, w.x, w.y, w.a, { i: w.i, gear: w.gear, walk: w.walk, t });

  // 6) 派遣廣播：牆上喇叭報案件類別與地址
  if (lead) {
    const kn = leadInc && KIND[leadInc.k] ? KIND[leadInc.k].n : '出勤';
    const addr = leadInc
      ? typeof addrKnown === 'function' && !addrKnown(leadInc)
        ? '位置確認中'
        : leadInc.addr || ''
      : '';
    const who = preps.map((u) => String(u.cs).slice(-4)).join('、');
    const txt = '📢 ' + kn + (addr ? '・' + addr : '') + '　' + who + ' 出勤';
    g.font = '700 9.5px ' + FONT;
    const tw = Math.min(W - 12, g.measureText(txt).width + 14);
    const bx = (W - tw) / 2,
      by = 1;
    g.fillStyle = 'rgba(8,10,14,.88)';
    scRR(g, bx, by, tw, 16, 4);
    g.fill();
    g.strokeStyle = lampCol || '#f5b81f';
    g.lineWidth = 1.2;
    g.stroke();
    g.save();
    g.beginPath();
    g.rect(bx + 4, by, tw - 8, 16);
    g.clip();
    g.fillStyle = '#f8fafc';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const over = g.measureText(txt).width - (tw - 10);
    const sx = over > 0 ? -((t * 22) % (over + 30)) : 0; // 太長時捲動
    g.fillText(txt, bx + 6 + sx, by + 8.5);
    g.restore();
  }
}

/** 起居室座位：沙發（面向電視）與餐桌椅；回傳 [x, y, 面向角度] */
function stnLiveSeats(x, y, w, h) {
  const s = [];
  // 沙發在左下，面向上方牆上的電視
  const sofaX = x + 8,
    sofaY = y + h - 20;
  for (let k = 0; k < 3; k++) s.push([sofaX + 7 + k * 10, sofaY + 5, -Math.PI / 2]);
  // 餐桌在右側，上下兩排椅子
  const tx = x + w * 0.52,
    tw = Math.max(30, w * 0.34),
    ty = y + 26;
  const per = Math.max(2, Math.floor(tw / 10));
  for (let k = 0; k < per; k++) {
    s.push([tx + 5 + k * (tw / per), ty - 4, Math.PI / 2]);
    s.push([tx + 5 + k * (tw / per), ty + 20, -Math.PI / 2]);
  }
  return s;
}

/** 起居室站位（座位坐滿時用）：沙發後、餐桌旁、冰箱前，位置與面向固定 */
function stnLiveStand(x, y, w, h) {
  const s = [];
  const sofaY = y + h - 20;
  for (let k = 0; k < 4; k++) s.push([x + 12 + k * 9, sofaY - 26 + (k % 2) * 3, -Math.PI / 2]); // 看電視
  const tx = x + w * 0.52,
    tw = Math.max(30, w * 0.34);
  s.push([tx - 6, y + 30, 0], [tx + tw + 6, y + 30, Math.PI]); // 餐桌兩端
  for (let k = 0; k < 4; k++) s.push([tx + 4 + k * 11, y + h - 34 + (k % 2) * 4, -Math.PI / 2 + (k - 1.5) * 0.4]); // 聊天
  s.push([x + w - 20, y + h - 24, Math.PI / 2], [x + w - 30, y + h - 22, 0]); // 冰箱前
  return s;
}

/** 二樓床位：沿上下兩面牆各排一列（雙層床俯視只看得到上鋪），回傳 [x, y, 寬, 高, 枕頭在上] */
function stnBeds(x, y, w, h, n) {
  const per = Math.max(2, Math.ceil(n / 2)),
    gap = 3,
    bw = Math.max(9, Math.min(15, (w - 60) / per - gap)),
    bh = Math.max(16, Math.min(28, (h - 26) / 2));
  const out = [];
  for (let k = 0; k < n; k++) {
    const row = Math.floor(k / per),
      c = k % per;
    if (row > 1) break;
    out.push([x + 6 + c * (bw + gap), row ? y + h - bh - 4 : y + 14, bw, bh, !row]);
  }
  return out;
}

/** 值班台：L 型櫃台、雙螢幕、無線電、電話、派遣單印表機、杯子、證照白板，值班的人 */
function stnDrawDesk(g, x, y, w, h, C, L, D, lead, leadP, lampCol, t) {
  // 櫃台（上牆一長條＋左牆一段）
  stnBox(g, x + 4, y + 14, w - 8, 12, '#2a313b', 2);
  stnBox(g, x + 4, y + 14, 12, h * 0.55, '#2a313b', 2);
  // 雙螢幕（出勤時顯示案件色）
  for (let k = 0; k < 2; k++) {
    const mx = x + 20 + k * 16;
    stnBox(g, mx, y + 15, 13, 4, '#0d1117', 1);
    g.fillStyle = lead ? lampCol : k ? 'rgba(52,211,153,.7)' : 'rgba(125,179,232,.8)';
    g.fillRect(mx + 1, y + 15.8, 11, 2.2);
  }
  // 無線電主機與手持麥克風
  stnBox(g, x + 54, y + 16, 10, 7, '#111827', 1);
  g.fillStyle = lead && Math.sin(t * 7) > 0 ? '#22c55e' : '#14532d';
  g.fillRect(x + 56, y + 18, 2, 2);
  // 電話
  stnBox(g, x + 6, y + 30, 7, 5, '#0f172a', 1.5);
  // 派遣單印表機：出勤時吐出派遣單
  if (w > 80) {
    stnBox(g, x + w - 22, y + 15, 14, 9, '#cbd5e1', 1.5);
    const paper = lead ? Math.min(1, leadP * 3) : 0;
    if (paper > 0) {
      g.fillStyle = '#f8fafc';
      g.fillRect(x + w - 19, y + 24, 8, 1 + paper * 9);
      g.fillStyle = 'rgba(15,23,42,.6)';
      for (let k = 0; k < 3; k++) if (paper > 0.3 + k * 0.2) g.fillRect(x + w - 18, y + 26 + k * 2.6, 6, 0.8);
    }
  }
  // 杯子（老局長的杯子在旁邊）
  const cups = L.cup ? 2 : 1;
  for (let k = 0; k < cups; k++) {
    g.fillStyle = k === 1 ? '#e9a13b' : '#e2e8f0';
    g.beginPath();
    g.arc(x + w - 32 - k * 7, y + 20, 2.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(120,72,30,.8)';
    g.beginPath();
    g.arc(x + w - 32 - k * 7, y + 20, 1.3, 0, Math.PI * 2);
    g.fill();
  }
  // 椅子與值班的人（面向螢幕）
  const px = x + 36,
    py = y + 34;
  g.fillStyle = '#334155';
  g.beginPath();
  g.arc(px, py + 1, 5, 0, Math.PI * 2);
  g.fill();
  if (C.deskN) stnPerson(g, px, py, -Math.PI / 2, { i: 0, sit: true, t, col: '#2b4a7a' });
  else {
    g.fillStyle = 'rgba(239,68,68,.85)';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('無人留守', px, py + 12);
  }
  // 牆上勤務表與證照白板
  stnBox(g, x + 20, y + h - 18, 26, 13, '#e5e7eb', 1);
  g.fillStyle = '#64748b';
  for (let k = 0; k < 3; k++) g.fillRect(x + 23, y + h - 15 + k * 3.4, 20, 0.9);
  if (D.board) {
    stnBox(g, x + 50, y + h - 18, Math.min(30, w - 56), 13, '#f1f5f9', 1);
    g.fillStyle = '#1d4ed8';
    for (let k = 0; k < 3; k++) g.fillRect(x + 53, y + h - 15 + k * 3.4, Math.min(22, w - 64) - k * 5, 1.2);
    g.fillStyle = '#f59e0b';
    g.font = '8px ' + FONT;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText('★', x + 50 + Math.min(30, w - 56) - 2, y + h - 11.5);
  }
}

/** 起居室：電視、沙發、茶几、餐桌椅、冰箱飲水機；士氣高有小孩的畫和植物，低落時便當盒紙箱 */
function stnDrawLiving(g, x, y, w, h, D, lead, t) {
  // 電視（上牆左側）
  stnBox(g, x + 10, y + 13, 30, 3.5, '#0b0f14', 1);
  g.fillStyle = lead ? 'rgba(239,68,68,.25)' : 'rgba(96,165,250,' + (0.35 + 0.15 * Math.sin(t * 3)).toFixed(2) + ')';
  g.fillRect(x + 11, y + 13.6, 28, 2.2);
  // 沙發（左下，面向電視）與茶几
  const sofaX = x + 8,
    sofaY = y + h - 20;
  stnBox(g, sofaX, sofaY, 34, 13, '#475569', 3);
  stnBox(g, sofaX, sofaY + 8, 34, 5, '#334155', 2);
  stnBox(g, sofaX + 6, sofaY - 16, 22, 8, '#6b4f36', 1.5);
  // 茶几上的遙控器與飲料
  g.fillStyle = '#111';
  g.fillRect(sofaX + 9, sofaY - 13, 5, 1.6);
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.arc(sofaX + 22, sofaY - 12, 1.6, 0, Math.PI * 2);
  g.fill();
  // 餐桌
  const tx = x + w * 0.52,
    tw = Math.max(30, w * 0.34),
    ty = y + 26;
  stnBox(g, tx, ty, tw, 12, '#7c5a3c', 2);
  // 餐桌上的便當／碗
  for (let k = 0; k < 3; k++) {
    g.fillStyle = D.mess ? '#d6d3d1' : '#e2e8f0';
    g.fillRect(tx + 4 + k * (tw / 3), ty + 3, 5, 4);
  }
  // 冰箱與飲水機（右下角）
  stnBox(g, x + w - 14, y + h - 16, 10, 12, '#cbd5e1', 1.5);
  g.fillStyle = '#94a3b8';
  g.fillRect(x + w - 13, y + h - 11, 8, 0.8);
  stnBox(g, x + w - 26, y + h - 12, 8, 8, '#e0f2fe', 1.5);
  g.fillStyle = '#38bdf8';
  g.beginPath();
  g.arc(x + w - 22, y + h - 8, 2, 0, Math.PI * 2);
  g.fill();
  if (D.poster) {
    // 牆上小孩畫的消防車、角落的盆栽
    const px = x + 46,
      py = y + 12;
    stnBox(g, px, py, 14, 9, '#fef3c7', 0.5);
    g.fillStyle = '#dc2626';
    g.fillRect(px + 2, py + 3, 9, 3.5);
    g.fillStyle = '#111';
    g.fillRect(px + 3, py + 6.5, 2, 1.4);
    g.fillRect(px + 8, py + 6.5, 2, 1.4);
    g.fillStyle = '#16a34a';
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      g.beginPath();
      g.ellipse(x + w - 38 + Math.cos(a) * 2.5, y + h - 8 + Math.sin(a) * 2.5, 2.4, 1.3, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#92400e';
    g.beginPath();
    g.arc(x + w - 38, y + h - 8, 1.6, 0, Math.PI * 2);
    g.fill();
  } else if (D.mess) {
    // 牆角疊著紙箱，地上有沒收的便當盒
    stnBox(g, x + w - 44, y + h - 16, 11, 9, '#8b6b3d', 1);
    stnBox(g, x + w - 41, y + h - 22, 9, 7, '#a07c48', 1);
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x + w - 44, y + h - 12);
    g.lineTo(x + w - 33, y + h - 12);
    g.stroke();
    stnBox(g, sofaX + 38, sofaY + 2, 6, 4, '#d6d3d1', 1);
    stnBox(g, sofaX + 46, sofaY + 6, 6, 4, '#d6d3d1', 1);
  }
}
