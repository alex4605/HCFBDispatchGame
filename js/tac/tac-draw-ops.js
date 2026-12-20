// 戰術指揮繪製：車輛旁作業動畫
// (1) 停車整裝：器材箱捲門拉開，隊員在車側取器材、背氣瓶、戴面罩
// (2) 佈線出水：機關員在車尾幫浦操作面板前操作，面板儀表燈亮、引擎排氣
// (3) 充填換瓶：器材箱打開取備用瓶
'use strict';
// 會開器材箱的車種外型
const TAC_CMP_ST = { pump: 1, rescue: 1, tank: 1, hazmat: 1, fan: 1, aerial: 1, platform: 1 };
// 車輛位置與朝向（tacDrawVehicles 每幀寫入 TAC.tv）：bs 為建物方向在車輛座標系（車頭 +x）中的 y 符號
const TAC_BS = { n: -1, s: 1, w: 1, e: -1 };
// 整裝側：預設在建物那一側；那一側緊鄰別台車（例如救護車並排停）就改到另一側，隊員才不會疊在別台車上
function tacGearSides(cars) {
  const lat = (a, b) => (a.vert ? b.x - a.x : -(b.y - a.y)),
    lon = (a, b) => (a.vert ? -(b.y - a.y) : -(b.x - a.x));
  const busy = (a, sg) =>
    cars.some(
      (b) =>
        b !== a &&
        !b.ghost &&
        Math.sign(lat(a, b)) === sg &&
        Math.abs(lat(a, b)) < (a.wid + b.wid) / 2 + 16 &&
        Math.abs(lon(a, b)) < (a.len + b.len) / 2,
    );
  for (const a of cars) {
    const bs = TAC_BS[a.s] || 1;
    a.gs = busy(a, bs) && !busy(a, -bs) ? -bs : bs;
  }
}
function tacVehFrame(v) {
  const ax = v.vert ? 0 : -1,
    ay = v.vert ? -1 : 0,
    sx = v.vert ? 1 : 0,
    sy = v.vert ? 0 : -1,
    bs = v.gs || TAC_BS[v.s] || 1;
  return {
    x: v.x,
    y: v.y,
    len: v.len,
    wid: v.wid,
    ax,
    ay,
    sx,
    sy,
    bs,
    // 車輛座標 (fx,fy) → 畫面座標
    at: (fx, fy) => [v.x + ax * fx + sx * fy, v.y + ay * fx + sy * fy],
    ang: Math.atan2(ay, ax),
  };
}
// 小組是否在車旁整裝（尚未整裝完成、還沒入室）
const tacGearing = (B, q) =>
  !tacIn(q) &&
  (!tacReady(q) || tacKitNeed(q)) &&
  q.f < 0 &&
  !q.epa &&
  q.ty !== 'ladder' &&
  q.ty !== 'robot' &&
  q.ty !== 'boat';
// 整裝進度 0~1
function tacGearP(B, q) {
  if (!Number.isFinite(q.rdy)) return 1;
  const fb = Math.max(
    1,
    (typeof tacDressN === 'function' ? tacDressN(B, q) : 4) +
      (q.off ? Math.min(8, (q.offD || 18) / (B.st.stage ? 18 : 12)) : 0),
  );
  const dur = Math.max(1, Number.isFinite(q.rdyDur) && q.rdyDur > 0 ? q.rdyDur : fb);
  return Math.max(0, Math.min(1, 1 - (q.rdy - S.t) / dur));
}
// 車上幫浦是否運轉（有水線由此車供水、或佔用消防栓供水）
function tacPumping(B, u) {
  if (!CODE[u.code] || !CODE[u.code].cap) return false;
  if (B.sq.some((q) => q.line && q.lu === u.id && !q.down)) return true;
  return !!(
    B.hyd &&
    B.sq.some((q) => q.u === u.id && q.ty === 'pump' && q.tside === B.hyd.side && !q.tmv && B.sq.some((y) => y.line))
  );
}
// 小組整裝時在車側的中心位置（tacSqPos 用）
function tacGearCtr(q, fr) {
  const v = TAC.tv && TAC.tv[q.u];
  if (!v) return null;
  const F = tacVehFrame(v);
  return F.at(-v.len * 0.12, F.bs * (v.wid / 2 + fr * 1.8));
}
// 目前整裝／佈線準備的步驟（含動畫鍵 k 與本步進度 sp）
function tacGearStep(B, q) {
  if (!tacReady(q)) {
    if (!Number.isFinite(q.rdy)) return null;
    const dur = Math.max(1, Number.isFinite(q.rdyDur) && q.rdyDur > 0 ? q.rdyDur : 1);
    return tacDressStep(B, q, tacGearP(B, q) * dur, dur);
  }
  return tacKitNeed(q) ? tacKitProg(B, q) : null;
}
// 救護組各取器材步驟對應的隨身器材（0 急救包、1 AED／監視器、2 氧氣瓶、3 長背板）
const TAC_EMS_KIT = { bag: 0, aed: 1, o2: 2, board: 3 };
// 整裝中的第 i 名隊員：位置、朝向、動作（依目前步驟：下車清點、開側門、背氣瓶、戴面罩、交 passkey、取器材、拿水帶…）
function tacGearMember(B, q, i, n, fr, T) {
  const v = TAC.tv && TAC.tv[q.u];
  if (!v) return null;
  const F = tacVehFrame(v),
    st = tacGearStep(B, q),
    k = st ? st.k : 'mask',
    sp = st ? st.sp : 1,
    seed = tacUidN(q.u),
    isEms = q.ty === 'ems' || q.ty === 'med',
    scbaCase = !isEms && tacDressScba(B);
  const along = -v.len * 0.12 + (i - (n - 1) / 2) * Math.min(v.len * 0.2, fr * 3.2),
    lat = F.bs * (v.wid / 2 + fr * 1.6);
  // 每名隊員錯開一點，不會整組同步
  const u = Math.max(0, Math.min(1, sp * 1.35 - (i / Math.max(1, n)) * 0.35));
  const ph = (T * 0.35 + i * 0.37 + seed * 0.13) % 1;
  const toTruck = F.ang + (F.bs > 0 ? -Math.PI / 2 : Math.PI / 2),
    away = toTruck + Math.PI,
    rear = F.ang + Math.PI;
  const out = (al, la, a, o) => {
    const [x, y] = F.at(al, la);
    return Object.assign({ x, y, a, act: '', pose: '', scba: false, cyl: null }, o || {});
  };
  // 背氣瓶之後的步驟都已背上 SCBA
  const order = st ? tacGearOrder(B, q) : null;
  const geared = scbaCase && (!order || order.after('back', st));
  const wob = Math.sin(ph * TAU * 2) * fr * 0.3;
  // 車還在駛入：隊員在車上
  if (v.ar !== undefined && v.ar < 1) return { hide: 1 };
  if (k === 'muster' || k === 'walk') {
    // 由駕駛艙門下車走到車側列隊；隊長站到隊伍外側面向隊員清點（從車停妥才開始下車）
    const uu = S.units.find((x) => x.id === q.u),
      since = uu && Number.isFinite(uu.at) ? (S.t - uu.at - 1.5) / 1.2 : 1;
    const e = k === 'walk' ? 1 : Math.max(0, Math.min(1, Math.min(sp * 1.8, since) - i * 0.18));
    const cab = [v.len * 0.3, F.bs * (v.wid / 2 + fr * 0.4)];
    const al = cab[0] + (along - cab[0]) * e,
      la = cab[1] + (lat + (i === 0 ? F.bs * fr * 1.4 : 0) - cab[1]) * e;
    if (e < 1) return out(al + wob * 0.4, la, rear, { pose: isEms ? '' : 'carry' });
    if (i === 0) return out(along, la, toTruck, { act: 'radio' });
    return out(along, lat, away);
  }
  if (isEms) {
    // 救護組：輪流到後艙取器材，取到的器材一直帶在身上
    const kits = tacDressSteps(B, q)
      .filter(Boolean)
      .map((x) => x[3])
      .filter((x) => TAC_EMS_KIT[x] !== undefined);
    const cur = kits.indexOf(k);
    let kit = -1;
    for (let j = 0; j < kits.length; j++)
      if (j % n === i && (j < cur || cur < 0 || (j === cur && u > 0.55))) kit = TAC_EMS_KIT[kits[j]];
    if (cur >= 0 && cur % n === i && u <= 0.55) return out(-v.len * 0.45, lat * 0.9, rear, { pose: 'hands', kit: -1 }); // 在後艙門前取器材
    return out(along + (cur % n === i ? wob : 0), lat, away, { kit, act: i === 0 && kit < 0 ? 'radio' : '' });
  }
  if (k === 'open') {
    if (i === 0) return out(along, lat + F.bs * fr * 0.8, away, { act: 'radio', cyl: null });
    return out(along, lat - F.bs * fr * 0.3, toTruck, { pose: 'hands' }); // 拉開器材箱捲門
  }
  if (k === 'back') {
    // 先蹲下抓背架，再甩上背
    if (u < 0.5)
      return out(along, lat, toTruck, {
        pose: 'hands',
        cyl: F.at(along + fr * 0.9, F.bs * (v.wid / 2 + fr * 0.6)),
      });
    return out(along, lat, away, { act: 'dress', scba: true });
  }
  if (k === 'mask') return out(along, lat, away, { act: u < 0.7 ? 'mask' : 'dress', scba: geared || scbaCase });
  if (k === 'helm') return out(along, lat, away, { act: 'dress' });
  if (k === 'pass') {
    // 小隊長走向入口管制交 passkey，隊員互相檢查背架
    if (i === 0) return out(along, lat + F.bs * fr * (1 + u * 2.6), away, { act: 'radio', scba: geared });
    return out(along, lat, i % 2 ? toTruck + 0.6 : away, { act: 'dress', scba: geared });
  }
  if (k === 'outrig') {
    // 雲梯車放下四角外伸支撐腳
    const cx = i % 2 ? v.len * 0.32 : -v.len * 0.36;
    return out(cx, lat - F.bs * fr * 0.4, toTruck, { pose: 'hands', scba: geared });
  }
  if (k === 'tool' || k === 'detect') {
    // 前兩名到器材箱取器材，取出後拿在手上；其餘協助搬運
    const TL =
      q.ty === 'resc' && !q.usar ? ['cutter', 'spread'] : k === 'detect' ? ['detect', 'detect'] : ['tool', 'tool'];
    if (i < 2) {
      if (u < 0.5) return out(along, lat - F.bs * fr * 0.3, toTruck, { pose: 'hands', scba: geared });
      return out(along, lat, away, { act: TL[i], scba: geared });
    }
    return out(along + wob, lat, away, { pose: 'carry', scba: geared });
  }
  if (k === 'check') return out(along, lat, away, { act: i === 0 ? 'radio' : 'dress', scba: geared });
  // 佈線準備：隊長拿瞄子、其餘扛水帶；機關員到車尾幫浦出水口接水帶
  if (k === 'hose') {
    if (u < 0.45) return out(along, lat - F.bs * fr * 0.3, toTruck, { pose: 'hands', scba: true });
    return out(along, lat, away, { act: i === 0 ? 'nozzle' : 'hose', scba: true });
  }
  if (k === 'tic') return out(along, lat, away, { act: i === 0 ? 'search' : 'hose', scba: true });
  if (k === 'conn') {
    if (i === n - 1) return out(-v.len * 0.42, lat * 0.85, toTruck, { pose: 'hands', scba: true });
    return out(along, lat, away, { act: i === 0 ? 'nozzle' : 'hose', scba: true });
  }
  return out(along, lat, away, { act: ph < 0.5 ? 'mask' : 'dress', scba: scbaCase });
}
// 步驟先後（判斷某步驟是否已做完）
function tacGearOrder(B, q) {
  const ks = tacDressSteps(B, q)
    .filter(Boolean)
    .map((x) => x[3]);
  return {
    /** @param {string} key */
    after: (key, st) => {
      if (!tacReady(q)) {
        const a = ks.indexOf(key),
          c = ks.indexOf(st.k);
        return a >= 0 && c > a;
      }
      return true;
    },
  };
}
// 地上的空氣呼吸器（黃色氣瓶＋黑色背架）
function tacScbaProp(g, x, y, r, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-r * 0.9 + 1, -r * 0.32 + 1, r * 1.8, r * 0.64);
  g.fillStyle = '#1f2328';
  g.fillRect(-r * 0.95, -r * 0.36, r * 1.9, r * 0.72);
  g.fillStyle = '#facc15';
  scRR(g, -r * 0.85, -r * 0.26, r * 1.6, r * 0.52, r * 0.25);
  g.fill();
  g.fillStyle = '#9ca3af';
  g.fillRect(r * 0.75, -r * 0.12, r * 0.25, r * 0.24);
  g.restore();
}
// 救護車尾門樣式（不分底盤等級，依車輛固定比例：約 60% 掀蓋式 lift、40% 左右對開式 barn；95 大傷巴士為對開式）
function tacAmbDoorType(u) {
  if (u && u.code === '95') return 'barn';
  const id = (u && u.id | 0) || 0;
  return ((id * 2654435761) >>> 0) % 100 < 60 ? 'lift' : 'barn';
}

// 救護車到場自動開門繪製（車輛座標系內：車頭 +x、車尾 -x、右側副駕側 +y）
// stage: 'under'（側滑門＋車尾醫療艙口＋對開門扇）| 'over'（掀蓋式上掀尾門本體與撐桿，畫於擔架上方呈立體遮蓋）| 'all'
function tacAmbDoors(g, u, L, W, openP, stage) {
  const p = Math.max(0, Math.min(1, openP || 0));
  if (p <= 0.01) return;
  const ez = 1 - Math.pow(1 - p, 3);
  const hl = L / 2,
    hw = W / 2;
  const kind = tacAmbDoorType(u);
  const doUnder = stage !== 'over';
  const doOver = stage !== 'under';

  if (doUnder) {
    // 1) 右側（副駕駛側 +y）側滑門：敞開門洞＋銀色下踏步＋暖白車室微光＋向車尾平行滑開的外凸門板
    const sLen = L * 0.27;
    const sX0 = -hl + L * 0.37; // 駕駛艙後方中段
    const openW = sLen * ez;
    // 側門外溢車室燈光
    g.fillStyle = 'rgba(255,250,224,' + (0.28 * ez).toFixed(2) + ')';
    g.fillRect(sX0 + sLen - openW, hw, openW, W * 0.22 * ez);
    // 暗色敞開門洞與踏階
    g.fillStyle = '#121821';
    g.fillRect(sX0 + sLen - openW, hw - W * 0.14, openW, W * 0.14);
    g.fillStyle = '#94a3b8';
    g.fillRect(sX0 + sLen - openW + L * 0.01, hw - W * 0.02, Math.max(0, openW - L * 0.02), W * 0.05);
    // 外凸滑軌與向車尾方向（-x）滑開的白色側滑門板
    const pop = W * 0.08 * Math.min(1, ez * 2.4);
    const slideX = sX0 - sLen * 0.82 * ez;
    g.strokeStyle = 'rgba(71,85,105,.7)';
    g.lineWidth = Math.max(0.7, W * 0.04);
    g.beginPath();
    g.moveTo(sX0 - sLen * 0.85, hw + pop * 0.45);
    g.lineTo(sX0 + sLen * 0.2, hw + pop * 0.45);
    g.stroke();
    g.fillStyle = '#e8ecf2';
    g.fillRect(slideX, hw + pop * 0.4, sLen, Math.max(1.2, W * 0.1));
    g.fillStyle = '#334155';
    g.fillRect(slideX + sLen * 0.15, hw + pop * 0.45, sLen * 0.65, Math.max(0.7, W * 0.05));

    // 2) 車尾醫療艙入口、暖白照明光暈與擔架滑軌
    const glowD = L * (kind === 'lift' ? 0.34 : 0.24) * ez;
    const grd = g.createLinearGradient(-hl, 0, -hl - glowD, 0);
    grd.addColorStop(0, 'rgba(255,250,224,' + (0.52 * ez).toFixed(2) + ')');
    grd.addColorStop(1, 'rgba(255,250,224,0)');
    g.fillStyle = grd;
    g.fillRect(-hl - glowD, -hw * 0.78, glowD, W * 0.78);
    g.fillStyle = '#141a24';
    g.fillRect(-hl - L * 0.02, -hw * 0.78, L * 0.06, W * 0.78);
    // 雙擔架金屬滑軌
    g.fillStyle = 'rgba(203,213,225,' + (0.75 * ez).toFixed(2) + ')';
    g.fillRect(-hl - L * 0.04, -hw * 0.32, L * 0.08, Math.max(0.8, W * 0.05));
    g.fillRect(-hl - L * 0.04, hw * 0.27, L * 0.08, Math.max(0.8, W * 0.05));

    // 3a) 左右對開式尾門（兩片門扇自車尾兩角向外展開約 122° 成外張八字形）
    if (kind === 'barn') {
      const dw = W * 0.45;
      const th = Math.max(1.3, W * 0.1);
      const ang = Math.PI * 0.68 * ez;
      for (const sg of [-1, 1]) {
        g.save();
        g.translate(-hl, sg * hw * 0.88);
        g.rotate(-sg * ang);
        // 門扇陰影
        g.fillStyle = 'rgba(0,0,0,.28)';
        g.fillRect(-th * 0.5 + 0.8, sg < 0 ? 0.8 : -dw + 0.8, th, dw);
        // 白色門板本體
        g.fillStyle = '#f1f5f9';
        g.fillRect(-th * 0.5, sg < 0 ? 0 : -dw, th, dw);
        // 內側深灰門飾板與紅反光條
        g.fillStyle = '#475569';
        g.fillRect(0, sg < 0 ? dw * 0.12 : -dw * 0.88, th * 0.45, dw * 0.76);
        g.fillStyle = '#dc2626';
        g.fillRect(-th * 0.5, sg < 0 ? dw * 0.72 : -dw * 0.9, th * 0.45, dw * 0.18);
        g.restore();
      }
    }
  }

  // 3b) 掀蓋式（上掀尾門）：水平向車尾後方伸出的白色頂蓋＋懸空投影＋兩側油壓撐桿
  if (doOver && kind === 'lift') {
    const dep = L * 0.27 * ez;
    const wid = W * 0.88;
    const hw2 = wid / 2;
    g.save();
    // 裝載中微半透明以便看清下方進出擔架，一般待命時維持實體感
    const loading = !!(u && u.load > 0);
    g.globalAlpha = loading ? 0.74 : 0.96;
    // 懸空投影（偏移顯示尾門高於地面）
    g.fillStyle = 'rgba(0,0,0,.32)';
    scRR(g, -hl - dep - 1.5, -hw2 + 2.2, dep, wid, Math.max(1, W * 0.08));
    g.fill();
    // 左右兩側油壓撐桿（氣壓棒）
    g.strokeStyle = '#334155';
    g.lineWidth = Math.max(0.9, W * 0.055);
    for (const sg of [-1, 1]) {
      g.beginPath();
      g.moveTo(-hl, sg * hw * 0.72);
      g.lineTo(-hl - dep * 0.72, sg * hw2 * 0.88);
      g.stroke();
    }
    // 白色上掀門蓋本體
    g.fillStyle = '#f1f5f9';
    scRR(g, -hl - dep, -hw2, dep, wid, Math.max(1, W * 0.08));
    g.fill();
    g.strokeStyle = 'rgba(100,116,139,.65)';
    g.lineWidth = Math.max(0.6, W * 0.035);
    g.stroke();
    // 後擋風玻璃深色窗帶與尾門下緣紅反光飾條
    if (dep > 2.5) {
      g.fillStyle = '#1e293b';
      g.fillRect(-hl - dep * 0.66, -hw2 * 0.76, dep * 0.42, wid * 0.76);
      g.fillStyle = '#dc2626';
      g.fillRect(-hl - dep + 0.4, -hw2 * 0.82, Math.max(1, dep * 0.12), wid * 0.82);
    }
    g.restore();
  }
}

// 救護車門的開啟動畫狀態（僅供繪製，不寫入單位物件以免進入存檔）
/** @type {WeakMap<object, {r:number, k:number}>} */
const TAC_AMB_DS = new WeakMap();
// 打開中的救護車門：對開尾門（鉸鏈在車尾兩角，向後外翻約 100°）或掀蓋尾門的車廂開口（門板本體另於組員之後繪製）、
// 右側滑門（沿車身外側往後滑）
function tacAmbDoorsOpen(g, L, W, lv, AG, r, s, kind) {
  const hl = L / 2,
    hw = W / 2,
    body = lv === 0 ? '#c9c5b9' : '#eef2f6';
  if (r > 0.02) {
    // 車廂開口：內裝地板與擔架滑軌
    const th0 = Math.max(1.4, W * 0.075);
    g.fillStyle = '#1e293b';
    g.fillRect(-hl - 0.2, -hw * 0.9, th0 + 0.4, hw * 1.8);
    g.fillStyle = '#64748b';
    g.fillRect(-hl + th0 * 0.2, -hw * 0.36, th0 * 0.6, hw * 0.12);
    g.fillRect(-hl + th0 * 0.2, hw * 0.24, th0 * 0.6, hw * 0.12);
    if (kind === 'lift') {
      // 掀蓋尾門：車廂後方地面的暖白照明，門板本體畫在組員與擔架上方
      const gd = L * 0.3 * r,
        grd = g.createLinearGradient(-hl, 0, -hl - gd, 0);
      grd.addColorStop(0, 'rgba(255,250,224,' + (0.45 * r).toFixed(2) + ')');
      grd.addColorStop(1, 'rgba(255,250,224,0)');
      g.fillStyle = grd;
      g.fillRect(-hl - gd, -hw * 0.8, gd, hw * 1.6);
    }
  }
  if (r > 0.02 && kind !== 'lift') {
    const dl = hw * 0.9,
      th = Math.max(1.8, W * 0.16),
      a = r * (Math.PI / 2 + 0.18);
    for (const sy of [-1, 1]) {
      g.save();
      g.translate(-hl, sy * hw);
      g.rotate(sy < 0 ? Math.PI / 2 + a : -Math.PI / 2 - a);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(0.8, -th / 2 + 0.8, dl, th);
      g.fillStyle = body;
      g.fillRect(0, -th / 2, dl, th);
      g.strokeStyle = 'rgba(15,23,42,.6)';
      g.lineWidth = 0.6;
      g.strokeRect(0, -th / 2, dl, th);
      g.fillStyle = '#1e293b';
      g.fillRect(dl * 0.14, -th * 0.3, dl * 0.42, th * 0.6);
      g.fillStyle = 'rgba(191,219,254,.35)';
      g.fillRect(dl * 0.18, -th * 0.24, dl * 0.08, th * 0.48);
      g.fillStyle = '#dc2626';
      g.fillRect(dl * 0.64, -th / 2, dl * 0.2, th);
      g.fillStyle = '#f8fafc';
      g.fillRect(dl * 0.7, -th / 2, dl * 0.04, th);
      g.restore();
    }
  }
  if (s > 0.01) {
    const d = AG.sdL * 0.92 * s,
      th = Math.max(1.4, W * 0.08);
    // 側門開口：車廂內醫療櫃（AED 黃、氧氣綠、急救包紅）
    g.fillStyle = '#0f172a';
    g.fillRect(AG.sdX0 + AG.sdL - d, hw - W * 0.14, d, W * 0.14);
    const cols = ['#facc15', '#16a34a', '#dc2626'];
    for (let k = 0; k < 3; k++) {
      const cx = AG.sdX0 + AG.sdL * (0.18 + k * 0.3);
      if (cx < AG.sdX0 + AG.sdL - d) continue;
      g.fillStyle = cols[k];
      g.fillRect(cx, hw - W * 0.11, AG.sdL * 0.16, W * 0.06);
    }
    // 門片沿外側滑軌往後滑
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(AG.sdX0 - d + 0.6, hw + 0.6, AG.sdL, th);
    g.fillStyle = body;
    g.fillRect(AG.sdX0 - d, hw, AG.sdL, th);
    g.strokeStyle = 'rgba(15,23,42,.55)';
    g.lineWidth = 0.6;
    g.strokeRect(AG.sdX0 - d, hw, AG.sdL, th);
    g.fillStyle = '#1e293b';
    g.fillRect(AG.sdX0 - d + AG.sdL * 0.45, hw + th * 0.2, AG.sdL * 0.4, th * 0.6);
    g.fillStyle = '#dc2626';
    g.fillRect(AG.sdX0 - d + AG.sdL * 0.08, hw + th * 0.2, AG.sdL * 0.28, th * 0.6);
  }
}
// 救護車組員：站在車尾後門。BLS 2 人；ALS 3 人（第一員為高級救護技術員，金色肩章＋ALS 臂章）；
// 鳳凰救護義消協勤時最後一員為義消（比正職淡的藍色制服、攜鏟式擔架）。裝載傷患時兩人抬擔架上車
function tacAmbOps(g, u, v, T, fr) {
  const n = Math.max(2, Math.min(4, u.crew || 2)),
    hl = v.len / 2,
    hw = v.wid / 2,
    als = u.mode === 'ALS',
    load = u.load > 0;
  // 尾門（掀蓋或對開，依車固定）只在裝載時打開；右側滑門在需要拿 AED／氧氣時滑開
  const lv = tacVehLv(u),
    AG = tacAmbGeo(v.len, lv);
  const DS = TAC_AMB_DS.get(u) || { r: 0, k: tacLightClock() };
  const now = tacLightClock(),
    ddt = Math.max(0, Math.min(0.2, now - DS.k));
  DS.k = now;
  DS.r = load ? Math.min(1, DS.r + ddt * 1.6) : Math.max(0, DS.r - ddt * 1.6);
  TAC_AMB_DS.set(u, DS);
  // 側門取件循環（遊戲時間，16 秒一輪）：滑開 → 組員走到側門 → 取出器材 → 走回 → 關門
  const SP = 16,
    sp = (T + u.id * 3.1) % SP,
    sCyc = Math.floor((T + u.id * 3.1) / SP),
    sOn = !load && sp < 6.5,
    sOpen = !sOn ? 0 : sp < 0.6 ? sp / 0.6 : sp < 5.6 ? 1 : Math.max(0, 1 - (sp - 5.6) / 0.9),
    sKit = sCyc % 2 ? 2 : 1;
  tacAmbDoorsOpen(g, v.len, v.wid, lv, AG, DS.r, sOpen, tacAmbDoorType(u));
  // 擔架配備：std 傳統擔架（兩人抬）／elec 電動擔架（推床、液壓腿升降）／elec_lift 電動擔架＋舉升器（車尾滑軌自動送入）
  const cb = u.cfg && u.cfg.body,
    st = (cb && cb.stretcher) || 'std',
    L = Math.max(5.5, fr * 1.95), // 與倒地傷患同比例（tacVicSc）
    ph = (T * 0.11 + u.id * 0.37) % 1, // 裝載循環：0～.55 推近車尾、.55～.85 上車、.85～1 車內
    ease = (k) => k * k * (3 - 2 * k),
    app = ease(Math.min(1, ph / 0.55)),
    up = ph < 0.55 ? 0 : ease(Math.min(1, (ph - 0.55) / 0.3)),
    inside = ph >= 0.85,
    door = -hl - L * 1.15; // 擔架頭端貼近車尾時的中心
  // 擔架中心：遠處推近 → 車尾 → 送入車廂
  const sx = door - (1 - app) * fr * 5 + up * L * 2.3;
  // 站位（車尾後方，面向車尾）：待命時散開；裝載時依擔架種類分配
  const P = !load
    ? [
        [-hl - fr * 3.8, 0],
        [-hl - fr * 1.9, -fr * 1.7],
        [-hl - fr * 1.9, fr * 1.7],
        [-hl - fr * 3.8, fr * 2.6],
      ]
    : st === 'std'
      ? [
          [Math.min(sx, door), -L * 0.52 - fr * 0.9],
          [Math.min(sx, door), L * 0.52 + fr * 0.9],
          [-hl - fr * 3.6, -(L * 0.52 + fr * 3.2)],
          [-hl - fr * 3.6, L * 0.52 + fr * 3.2],
        ]
      : st === 'elec'
        ? [
            [Math.min(sx, door) - L * 1.05 - fr * 0.9, 0],
            [Math.min(sx, door) + L * 0.2, -L * 0.52 - fr * 0.9],
            [-hl - fr * 3.6, -(L * 0.52 + fr * 3.2)],
            [-hl - fr * 3.6, L * 0.52 + fr * 3.2],
          ]
        : [
            [Math.min(sx, door) - L * 1.05 - fr * 0.9, 0],
            [-hl - fr * 0.9, L * 0.52 + fr * 1.3],
            [-hl - fr * 3.6, -(L * 0.52 + fr * 3.2)],
            [-hl - fr * 3.6, L * 0.52 + fr * 3.2],
          ];
  // BLS 二人站兩側（i=0 不站中間）
  const pos = (i) => (n === 2 && !load ? P[i + 1] : P[i]);
  // 誰在出力：傳統擔架兩人抬；電動擔架一推一扶；舉升器只需一人推到滑軌、一人操作遙控
  const work = (i) => load && !inside && (st === 'std' ? i < 2 : i === 0 || (st === 'elec' && i === 1));
  if (load && st === 'elec_lift') {
    // 舉升器：車尾伸出的雙滑軌＋載台，載台隨擔架送入車廂；黃色警示燈閃爍
    const ext = 1 - up,
      rl = L * 2.3 * ext + fr * 0.4,
      cx = sx;
    g.fillStyle = '#475569';
    g.fillRect(-hl - rl, -L * 0.42, rl, L * 0.12);
    g.fillRect(-hl - rl, L * 0.3, rl, L * 0.12);
    g.fillStyle = '#334155';
    for (let k = 1; k < 4; k++) g.fillRect(-hl - (rl * k) / 4 - 1, -L * 0.42, 2, L * 0.84);
    if (!inside) {
      const c0 = cx - L * 0.55,
        c1 = Math.min(cx + L * 0.55, -hl); // 已進車廂的部分被車身遮住
      g.fillStyle = '#64748b';
      if (c1 > c0) g.fillRect(c0, -L * 0.48, c1 - c0, L * 0.96);
    }
    if ((T * 3) % 1 < 0.5) {
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(-hl - fr * 0.3, -hw + fr * 0.35, fr * 0.32, 0, TAU);
      g.fill();
    }
  }
  if (load && !inside) {
    // 擔架本體（呼叫端繪製）＋傷患（tacVicDraw carry、bed:'none'）
    const lift =
        st === 'std' ? 0.6 + 0.4 * Math.sin(T * 5 + u.id) * (1 - up) + up * 1.2 : st === 'elec' ? 1.8 - up * 1.4 : 0.8,
      wob = st === 'std' ? Math.sin(T * 6 + u.id) * 0.035 * (1 - up) : 0;
    // 車身遮住已送入車廂的部分：只畫車尾以外
    g.save();
    g.beginPath();
    g.rect(-hl - fr * 40, -hw * 2, fr * 40, hw * 4);
    g.clip();
    g.save();
    g.translate(sx, 0);
    g.rotate(wob);
    g.fillStyle = 'rgba(0,0,0,.36)';
    scRR(g, -L * 1.05 + lift, -L * 0.52 + lift, L * 2.1, L * 1.04, L * 0.2);
    g.fill();
    if (st === 'std') {
      // 傳統折疊擔架：鋁管框＋橘色帆布、兩端四支提把
      g.fillStyle = '#cbd5e1';
      for (const hx of [-1, 1])
        for (const hy of [-1, 1]) g.fillRect(hx > 0 ? L * 1.0 : -L * 1.32, hy * L * 0.42 - L * 0.05, L * 0.32, L * 0.1);
      g.fillStyle = '#ea580c';
      scRR(g, -L * 1.02, -L * 0.48, L * 2.04, L * 0.96, L * 0.08);
      g.fill();
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = Math.max(1, L * 0.08);
      g.stroke();
    } else {
      // 電動擔架：深灰底盤四輪、黃色床架、床墊；腿收起時輪子內縮
      const wy = L * (0.56 - up * 0.12),
        rot = (T * 4) % 1;
      g.fillStyle = '#111827';
      for (const wx of [-0.86, 0.78])
        for (const sy of [-1, 1]) {
          g.fillRect(L * wx - L * 0.12, sy * wy - L * 0.07, L * 0.24, L * 0.14);
          g.fillStyle = '#6b7280';
          g.fillRect(L * wx - L * 0.12 + L * 0.24 * rot, sy * wy - L * 0.07, L * 0.03, L * 0.14);
          g.fillStyle = '#111827';
        }
      g.fillStyle = '#facc15';
      scRR(g, -L * 1.06, -L * 0.52, L * 2.12, L * 1.04, L * 0.18);
      g.fill();
      g.fillStyle = '#1f2937';
      scRR(g, -L * 0.98, -L * 0.44, L * 1.96, L * 0.88, L * 0.14);
      g.fill();
      g.fillStyle = '#e2e8f0';
      scRR(g, -L * 0.94, -L * 0.4, L * 1.88, L * 0.8, L * 0.12);
      g.fill();
      // 尾端控制把手＋電源燈（升降中閃爍）
      g.fillStyle = '#374151';
      g.fillRect(-L * 1.2, -L * 0.36, L * 0.14, L * 0.72);
      g.fillStyle = up > 0 && up < 1 && (T * 4) % 1 < 0.5 ? '#f59e0b' : '#22c55e';
      g.fillRect(-L * 1.18, -L * 0.07, L * 0.1, L * 0.14);
    }
    g.restore();
    tacVicDraw(g, sx, 0, L, wob, { pose: 'carry', bed: 'none', seed: u.id * 7 + 3, T });
    g.restore();
  }
  const fj = 1; // 負責到側門取器材的組員
  for (let i = 0; i < n; i++) {
    const emsR = u.volEms && i === n - 1 ? 'vol' : als && i === 0 ? 'als' : '';
    let [x, y] = pos(i);
    const side = y < 0 ? -1 : y > 0 ? 1 : 0,
      w = work(i);
    let ang = !w ? side * -0.35 : y === 0 ? 0 : side * (Math.PI / 2) * -1,
      kit = w ? undefined : emsR === 'vol' ? 4 : emsR === 'als' ? 1 : i === 1 ? 0 : 2,
      step = 0;
    if (sOn && i === fj && sp >= 0.6 && sp < 5.6) {
      // 走到右側滑門 → 探身取件 → 帶著 AED／氧氣瓶走回
      // 沿車身外側繞行：起點 → 車尾右後角 → 側門（不穿越車身）
      const pts = [
          [x, y],
          [-hl - fr * 0.9, hw + fr * 0.75],
          [AG.sdX0 + AG.sdL * 0.5, hw + fr * 0.75],
        ],
        go = sp < 2.6 ? (sp - 0.6) / 2 : sp < 3.6 ? 1 : 1 - (sp - 3.6) / 2,
        e = go * go * (3 - 2 * go);
      const sl = [Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), 0];
      sl[1] = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
      let dd = e * (sl[0] + sl[1]),
        sg = 0;
      if (dd > sl[0]) {
        dd -= sl[0];
        sg = 1;
      }
      const A = pts[sg],
        Bp = pts[sg + 1],
        k = sl[sg] > 0 ? dd / sl[sg] : 1;
      x = A[0] + (Bp[0] - A[0]) * k;
      y = A[1] + (Bp[1] - A[1]) * k;
      const walking = sp < 2.6 || sp >= 3.6,
        fwd = sp < 2.6 ? 1 : -1;
      ang = walking ? Math.atan2((Bp[1] - A[1]) * fwd, (Bp[0] - A[0]) * fwd) : -Math.PI / 2;
      step = walking ? Math.sin(T * 9) : 0;
      kit = sp >= 3.1 ? sKit : undefined;
    }
    tacMan(g, x, y, fr, '#f3c43b', ang, {
      role: 'ems',
      emsR,
      step,
      kit,
      pose: w ? 'carry' : '',
      act: (!load && i === 0 && (T + u.id) % 6 < 2) || (load && st === 'elec_lift' && i === 1) ? 'radio' : '',
      t: T + i * 0.4 + u.id * 0.2,
    });
  }
}
// 車輛座標系內（已平移旋轉、車頭 +x）的作業繪製：救護車自動開門、器材箱、幫浦面板、機關員
function tacVehOps(g, inc, B, u, v, T, fr) {
  if (isAmb(u)) {
    // 已編成徒步救護組（精神急症）時由小組繪製，車門保持關閉
    if (!B.sq.some((q) => q.u === u.id)) {
      tacAmbOps(g, u, v, T, fr);
      // 掀蓋尾門本體畫在擔架與組員上方（裝載時才上掀）
      const DS = TAC_AMB_DS.get(u);
      if (DS && DS.r > 0.01 && tacAmbDoorType(u) === 'lift') tacAmbDoors(g, u, v.len, v.wid, DS.r, 'over');
    }
    return;
  }
  const st = TAC_VSTYLE[u.code];
  if (!TAC_CMP_ST[st]) return;
  const L = v.len,
    W = v.wid,
    hl = L / 2,
    hw = W / 2,
    bs = v.gs || TAC_BS[v.s] || 1;
  const qs = B.sq.filter((q) => q.u === u.id);
  const gear = qs.some((q) => tacGearing(B, q)),
    refill = qs.some((q) => !tacIn(q) && q.refill && q.air < 1 && q.f < 0);
  const pump = tacPumping(B, u);
  const R = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  // 器材箱捲門：駕駛艙後方到車尾分 3～4 門
  if (gear || refill) {
    const cabL = Math.min(L * 0.24, W * 1.15),
      x0 = -hl + L * 0.05,
      x1 = hl - cabL - L * 0.04,
      nd = L > W * 3.6 ? 4 : 3,
      dw = (x1 - x0) / nd,
      dep = W * 0.24;
    for (let k = 0; k < nd; k++) {
      if (refill && !gear && k !== nd - 1) continue; // 換瓶只開放備用瓶的最後一門
      const cx = x0 + k * dw,
        y0 = bs > 0 ? hw - dep : -hw;
      R(cx + dw * 0.06, y0, dw * 0.88, dep, '#11161d'); // 箱內
      const items = ['#f59e0b', '#cbd5e1', '#e11d48', '#facc15', '#64748b'];
      for (let j = 0; j < 3; j++)
        R(
          cx + dw * (0.12 + j * 0.27),
          y0 + dep * (bs > 0 ? 0.12 : 0.4),
          dw * 0.2,
          dep * 0.48,
          items[(k * 3 + j + u.id) % items.length],
        );
      R(cx + dw * 0.04, bs > 0 ? hw : -hw - W * 0.09, dw * 0.92, W * 0.09, '#a3abb5'); // 放下的踏板
      R(cx + dw * 0.04, bs > 0 ? hw + W * 0.09 : -hw - W * 0.11, dw * 0.92, W * 0.02, 'rgba(0,0,0,.35)');
    }
  }
  // 幫浦運轉：車尾操作面板、儀表燈、出水口水帶、引擎排氣
  if (pump) {
    const px = -hl,
      pw = W * 0.7;
    R(px - W * 0.05, -pw / 2, W * 0.08, pw, '#2b3038');
    for (let k = 0; k < 4; k++) {
      const on = (T * 3 + k * 0.27 + u.id * 0.1) % 1 < 0.7;
      g.fillStyle = k === 3 ? (on ? '#f59e0b' : '#5b4210') : on ? '#4ade80' : '#14532d';
      g.beginPath();
      g.arc(px - W * 0.01, -pw * 0.36 + k * pw * 0.24, Math.max(0.8, W * 0.05), 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(125,179,232,.9)';
    g.lineWidth = Math.max(1.2, W * 0.1);
    g.beginPath();
    g.moveTo(px, pw * 0.4);
    g.quadraticCurveTo(px - W * 0.35, pw * 0.55, px - W * 0.45, pw * 0.95);
    g.stroke();
    // 排氣（駕駛艙後方，略往外飄）
    for (let k = 0; k < 3; k++) {
      const ph = (T * 1.6 + k / 3) % 1;
      g.fillStyle = 'rgba(120,120,120,' + (0.28 * (1 - ph)).toFixed(2) + ')';
      g.beginPath();
      g.arc(hl * 0.35 - ph * W * 0.4, -bs * (hw + ph * W * 0.9), W * (0.12 + ph * 0.25), 0, TAU);
      g.fill();
    }
    // 機關員：站在面板後方面向車尾操作
    tacMan(g, px - fr * 1.6, 0, fr, '#f3c43b', 0, { role: 'fire', act: 'tool', t: T + u.id * 0.3 });
  }
}
// 排煙機（俯視，面向 a）：ppv 引擎式正壓送風機（框架、護網、高速葉片殘影、後方引擎）＋往前的送風氣流；
// npv 窗掛式負壓排風機（方框、電源線）＋往外抽出的煙流
function tacFanDraw(g, x, y, s, a, T, kind) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  if (kind === 'ppv') {
    // 送風氣流：錐形擴散、流動的氣流線
    for (let k = 0; k < 10; k++) {
      const u = (T * 1.6 + k / 10) % 1,
        sp = ((k * 7) % 5) / 4 - 0.5;
      g.strokeStyle = 'rgba(203,213,225,' + (0.45 * (1 - u)).toFixed(2) + ')';
      g.lineWidth = 1.2;
      g.beginPath();
      const x0 = s * 1.1 + u * s * 5.2,
        y0 = sp * s * (1.4 + u * 1.6);
      g.moveTo(x0, y0);
      g.lineTo(x0 + s * 0.9, y0 * 1.08);
      g.stroke();
    }
    // 後方引擎與握把
    g.fillStyle = '#ea580c';
    scRR(g, -s * 1.55, -s * 0.5, s * 0.6, s * 1.0, s * 0.15);
    g.fill();
    g.strokeStyle = '#111827';
    g.lineWidth = Math.max(1, s * 0.12);
    g.beginPath();
    g.moveTo(-s * 1.0, -s * 1.15);
    g.lineTo(-s * 1.6, -s * 1.15);
    g.lineTo(-s * 1.6, s * 1.15);
    g.lineTo(-s * 1.0, s * 1.15);
    g.stroke();
  }
  // 外框
  g.fillStyle = kind === 'ppv' ? '#1f2937' : '#374151';
  scRR(g, -s * 1.05, -s * 1.15, s * 2.1, s * 2.3, s * 0.25);
  g.fill();
  g.strokeStyle = kind === 'ppv' ? '#dc2626' : '#facc15';
  g.lineWidth = Math.max(1, s * 0.12);
  g.stroke();
  // 葉片殘影＋實體葉片
  g.fillStyle = 'rgba(203,213,225,.22)';
  g.beginPath();
  g.arc(0, 0, s * 0.9, 0, TAU);
  g.fill();
  g.fillStyle = '#cbd5e1';
  const sp2 = (kind === 'ppv' ? 26 : -18) * T;
  for (let k = 0; k < 5; k++) {
    g.save();
    g.rotate(sp2 + (k * TAU) / 5);
    g.beginPath();
    g.ellipse(s * 0.45, 0, s * 0.42, s * 0.13, 0.35, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#111827';
  g.beginPath();
  g.arc(0, 0, s * 0.18, 0, TAU);
  g.fill();
  // 護網
  g.strokeStyle = 'rgba(17,24,39,.6)';
  g.lineWidth = 0.6;
  for (const rr of [0.45, 0.85]) {
    g.beginPath();
    g.arc(0, 0, s * rr, 0, TAU);
    g.stroke();
  }
  if (kind === 'npv') {
    // 電源線（往室內拖）
    g.strokeStyle = '#111827';
    g.lineWidth = Math.max(1, s * 0.1);
    g.beginPath();
    g.moveTo(-s * 1.05, s * 0.8);
    g.quadraticCurveTo(-s * 2.2, s * 1.6, -s * 3.4, s * 1.1);
    g.stroke();
    // 往外抽出的濃煙流
    for (let k = 0; k < 6; k++) {
      const u = (T * 1.3 + k / 6) % 1,
        sp = ((k * 5) % 3) - 1;
      g.fillStyle = 'rgba(115,118,124,' + (0.6 * (1 - u)).toFixed(2) + ')';
      g.beginPath();
      g.arc(s * 1.3 + u * s * 5, sp * s * 0.4 * (1 + u * 2), s * (0.4 + u * 1.1), 0, TAU);
      g.fill();
    }
  }
  g.restore();
}
