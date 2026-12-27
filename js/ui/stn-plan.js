// 分隊平面圖：每一幀要畫的狀態與人員配置（stn-scene.js 只負責畫）
// stnState 每遊戲分鐘（或車輛狀態、經費、士氣改變時）才重算人力、擺設、日常、洽公與義消，避免每一幀重查火警與局務
// stnPlan 依當下時段排出待命的人、睡覺的床位、著裝區掛鉤與出勤人員的走位
'use strict';

/** 房間裡的小狀態：時段、煮飯、打電動；加菜金那天桌上多幾道菜；防火衣升級或開辦送洗後洗衣間有專用洗衣機 */
function stnRoomFlags(si, C) {
  const hr = civHourNow();
  const day = hr >= 8 && hr < 18;
  const G = stnGear();
  return {
    night: !day,
    cooking: (hr >= 10 && hr < 12) || (hr >= 16 && hr < 18),
    gaming: C.readyN >= 9,
    feast: stnMealInfo(si).today,
    extractor: G.fire.suit === 'blend_drd' || hrCareOn('wash'),
  };
}

/** @type {{ key: string, v: any }} */
let STN_CACHE = { key: '', v: null };

/** 分隊狀態快取（只讀） */
function stnState(si, us) {
  const mor = S.hr && typeof S.hr.morale === 'number' ? Math.round(S.hr.morale) : 0;
  const key = [
    si,
    S.day,
    gameMinOfDay(),
    S.money,
    mor,
    rbState(si),
    us.map((u) => u.id + u.st + (u.turn > 0 ? 't' : '')).join(','),
  ].join('|');
  if (STN_CACHE.key === key && STN_CACHE.v) return STN_CACHE.v;
  const C = stnCrew(si),
    D = stnDecor(si, C);
  const life = stnLife(si, null);
  const v = {
    C,
    D,
    Lr: stnLore(si),
    F: stnRoomFlags(si, C),
    life,
    visitor: stnVisitor(si, life),
    vols: stnVols(si, life),
  };
  STN_CACHE = { key, v };
  return v;
}

/** 人員配置：待命的人、床位與睡覺的人、著裝區掛鉤、出勤走位（會在 F 標記洗澡與空壓機運轉） */
function stnPlan(L, us, C, D, F, life, bays) {
  const seats = stnSeats(L);
  const LS = stnLifeSeats(L, life, C.readyN, bays, F.cooking);
  const restN = Math.max(0, C.inSt - C.deskN - C.readyN) + LS.toBed;
  const crewBeds = Math.min(16, Math.max(restN + D.vac + 2, Math.ceil((C.on || 0) * 0.5) + D.vac, 8));
  const beds = stnBedsAll(L, crewBeds);
  // 待命的人坐在哪：依座位優先序；不同時段有人在煮飯、洗澡、灌氣瓶
  const ready = LS.seats;
  F.shower = ready.some((s) => s[3] === 'shower');
  F.compOn = ready.some((s) => s[3] === 'fill') || us.some((u) => u.st === 'back');
  const free = seats.filter((s) => !ready.includes(s) && s[3] !== 'shower' && s[3] !== 'fill');
  // 睡覺的人：幹部寢室先、再隊員寢室
  const isVac = (k) => beds[k][5] === 'crew' && k >= beds.length - D.vac;
  const sleepIdx = [];
  for (let k = 0; k < beds.length && sleepIdx.length < restN; k++) if (!isVac(k)) sleepIdx.push(k);
  const freeBeds = beds.filter((b, k) => !sleepIdx.includes(k) && !isVac(k) && b[5] === 'crew');

  // ── 著裝區與出勤人員 ──
  const hooks = bays.map((b) => {
    const nC = stnCrewN(b.u),
      hs = [];
    // 兩層車庫時，前後兩台車的裝備櫃各佔一半寬
    const w = b.bw / L.lv;
    for (let k = 0; k < nC; k++) hs.push(b.x + b.r * w + (w * (k + 0.5)) / nC);
    return hs;
  });
  const walkers = [];
  const taken = new Set();
  let fk = 0,
    bk = 0;
  bays.forEach((b, bi) => {
    const u = b.u;
    if (!stnLeave(u)) {
      if (stnUnitWhere(u) === 'out') for (let k = 0; k < hooks[bi].length; k++) taken.add(bi + '|' + k);
      return;
    }
    const p = stnProg(u),
      duty = u.st === 'dgo',
      tier = duty ? 0 : u.turnTier || 0;
    hooks[bi].forEach((hx, i) => {
      // 全員約在整裝進度 84% 前上車坐好，之後車輛才開出車庫
      const q = (p - i * 0.035) * 1.17;
      if (q > 0.45) taken.add(bi + '|' + i);
      if (q > 0.82) return; // 已上車
      let pts;
      if (tier >= 2)
        pts = [
          [-6, 9],
          [b.x + 4, 9],
          [b.x + 4, L.gearY],
          [hx, L.gearY],
        ];
      else if (tier >= 1 && freeBeds.length) {
        const bd = freeBeds[bk++ % freeBeds.length];
        pts = stnPathFrom(L, [bd[0] + bd[2] / 2, bd[1] + bd[3] / 2], bd[5], hx);
      } else {
        const s = free[fk++ % Math.max(1, free.length)] || [L.desk.x + 40, L.yA + 40, 0, 'stand', 'desk'];
        pts = stnPathFrom(L, s, s[4], hx);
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
        [x, y] = [hx, L.gearY];
        a = -Math.PI / 2;
        gear = Math.min(1, (q - 0.42) / 0.2);
      } else {
        // 前層的車：沿著車格邊線穿過後層，不從別台車上走過去
        const way =
          L.lv > 1 && !b.r
            ? [[hx, L.gearY], [b.x + 1, L.cy0 - 4], [b.x + 1, b.gy + STN_GH - 4], cab]
            : [[hx, L.gearY], [hx + side * 3, L.cy0 - 2], cab];
        [x, y, a] = stnAlong(way, (q - 0.66) / 0.16);
        gear = 1;
        walk = true;
      }
      // 救護車第三人是役男：穿役男服、不著消防衣
      const sub = !!u.sub && i === hooks[bi].length - 1;
      walkers.push({
        id: duty ? '' : u.id + '|' + i,
        uid: u.id,
        x,
        y,
        a,
        gear: sub || duty ? 0 : gear,
        walk,
        i: i + u.id,
        kit: stnKitOf(u, i),
        sub,
      });
    });
  });
  return { ready, beds, isVac, sleepIdx, hooks, taken, walkers };
}

/** 此刻分隊在做什麼（平面圖下方一行文字，手機上圖小時用讀的） */
const STN_MODE_TXT = {
  night: '夜間：值宿留守，其他人休息',
  roll: '交接點名',
  brief: '勤前教育',
  check: '早上器材檢查：車輛保養、器材清點、氣瓶充填、救護車消毒補耗材',
  drill: '常訓',
  aar: 'AAR 火場檢討',
  clean: '內務打掃',
  gym: '體能訓練',
  day: '在隊待命',
};
function stnNowHTML(si, us) {
  if (us.some(stnPrep)) return '<div class="stn-now hot">🚨 出勤整裝中</div>';
  const st = stnState(si, us);
  // 公務與例行外出：寫在值班台白板上的去向
  const outs = [];
  for (const u of us) {
    if (u.duty == null || (u.st !== 'dgo' && u.st !== 'duty')) continue;
    const d = S.duties.find((x) => x.id === u.duty);
    if (d) outs.push(String(u.cs).slice(-4) + (d.rt ? ' 例行外出：' : ' 公務：') + d.n);
  }
  const L0 = st.life;
  const parts = [
    L0.gameNight
      ? '夜間：有人聚在電腦室打遊戲'
      : L0.mode === 'drill'
        ? STN_DRILL_TXT[L0.drill] || '常訓'
        : STN_MODE_TXT[L0.mode] || '',
  ];
  if (L0.tea) parts.push('交誼廳泡茶');
  if (L0.drink) parts.push('休假的人留下來喝兩杯');
  if (L0.stairRun) parts.push('有人穿消防衣自主走樓梯');
  if (st.life.afterFire) parts.push('火場衣物清洗、晾水帶');
  if (st.visitor) parts.push((st.visitor.k === 'fam' ? '家人來訪：' : '洽公：') + st.visitor.why);
  if (st.vols.length) parts.push('義消 ' + st.vols.length + ' 人協勤');
  parts.push(...outs);
  return '<div class="stn-now">' + parts.map(esc).join('・') + '</div>';
}
