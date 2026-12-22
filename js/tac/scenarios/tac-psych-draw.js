// 戰術指揮：精神急症 2D 俯視圖繪製（患者三軸狀態、敵意／說教激化／安撫三類家屬、自主警戒／昇階／CIT 員警、衛生局公衛護理師與兩段式引導標記）
'use strict';

function tacPsychBubble(g, x, y, txt, bg, fg, bd) {
  if (!txt) return;
  g.save();
  g.font = '600 10px ' + FONT;
  const maxW = 175;
  let s = String(txt);
  if (g.measureText(s).width > maxW) {
    while (s.length > 6 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    s += '…';
  }
  const w = g.measureText(s).width + 12,
    h = 17,
    bx = x - w / 2,
    by = y - h - 7;
  g.fillStyle = bg || 'rgba(250,248,240,.94)';
  scRR(g, bx, by, w, h, 5);
  g.fill();
  if (bd) {
    g.strokeStyle = bd;
    g.lineWidth = 1;
    g.stroke();
  }
  g.beginPath();
  g.moveTo(x - 4, by + h);
  g.lineTo(x + 4, by + h);
  g.lineTo(x, by + h + 5);
  g.fill();
  g.fillStyle = fg || '#14161a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(s, x, by + h / 2 + 0.5);
  g.restore();
}

// 精神急症現場員警：與 RTF 暴力現場統一外觀（制服外罩深色防彈背心），兩人一組；以手勢與臂章顏色區分行為
function tacPsychDrawPatrol(g, x, y, r, ang, beh, T) {
  const arm = { escalate: '#f97316', deesc: '#38bdf8', hold: '#a78bfa', watch: '#64748b' }[beh] || '#64748b';
  g.save();
  for (let i = 0; i < 2; i++) {
    const lat = (i === 0 ? -1 : 1) * r * 0.95;
    const px = x + Math.cos(ang + Math.PI / 2) * lat,
      py = y + Math.sin(ang + Math.PI / 2) * lat;
    g.save();
    g.translate(px, py);
    g.rotate(ang);
    {
      // 昇階：指著患者喝令；牽制：雙手前伸擋住家屬；CIT：掌心向下安撫；警戒：手扶腰帶
      const o =
        beh === 'escalate'
          ? i === 0
            ? { gun: 'baton' }
            : { hands: 1 }
          : beh === 'hold'
            ? { hands: 1 }
            : { step: beh === 'deesc' ? 0.3 * Math.sin(T * 2 + i) : 0 };
      tacRtfOfficer(g, 'patrol', r, o);
    }
    // 行為臂章（左臂）
    g.fillStyle = arm;
    g.beginPath();
    g.arc(-r * 0.05, -r * 0.92, r * 0.2, 0, TAU);
    g.fill();
    g.restore();
  }
  if (beh === 'escalate') {
    const pul = 0.45 + 0.35 * Math.sin(T * 7);
    g.strokeStyle = 'rgba(249,115,22,' + pul.toFixed(2) + ')';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(x, y, r * 2.45, 0, TAU);
    g.stroke();
  } else if (beh === 'deesc' || beh === 'hold') {
    g.strokeStyle = beh === 'hold' ? 'rgba(167,139,250,.6)' : 'rgba(56,189,248,.55)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(x, y, r * 2.25, 0, TAU);
    g.stroke();
  }
  g.restore();
}

// 精神急症現場民眾（家屬／患者）俯視：依情緒與角色畫出手勢姿態
// pose：point 指責（敵意）／lecture 比手畫腳說教（激化幫倒忙）／open 張開雙手安撫／headhold 抱頭（高情緒患者）／pace 踱步／sit 坐下（冷靜）
// prop：glass 碎玻璃、baby 懷抱嬰兒；old 長者（白髮、拐杖）
function tacPsychDrawCiv(g, x, y, r, ang, o) {
  g.save();
  g.translate(x, y);
  g.rotate(ang || 0);
  if (o.pose === 'sit') {
    g.fillStyle = '#57534e';
    scRR(g, -r * 1.25, -r * 1.0, r * 1.3, r * 2.0, r * 0.3);
    g.fill();
  } // 椅子／坐墊
  const arms = { point: 'point', lecture: 'lecture', open: 'open', headhold: 'headhold', sit: 'crouch' }[o.pose] || '';
  tacCivFig(g, r, {
    coat: o.coat,
    hair: o.hair,
    old: o.old,
    prop: o.prop,
    seed: o.seed,
    T: o.T,
    arms,
    pace: o.pose === 'pace',
    crouch: o.pose === 'sit',
  });
  g.restore();
  // 頭頂情緒記號（不旋轉）：💢 憤怒、說教碎念、♥ 安撫、汗滴焦慮
  if (o.mark) {
    g.save();
    g.font = '700 ' + Math.round(r * 1.25) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const mx = x + r * 0.95,
      my = y - r * 1.25;
    if (o.mark === 'anger') {
      g.fillStyle = '#ef4444';
      g.fillText('💢', mx, my);
    } else if (o.mark === 'lecture') {
      g.fillStyle = 'rgba(146,64,14,.92)';
      g.beginPath();
      g.ellipse(mx, my, r * 0.82, r * 0.56, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#fef3c7';
      g.font = '700 ' + Math.max(7, Math.round(r * 0.95)) + 'px ' + FONT;
      g.fillText('…!', mx, my + 0.5);
    } else if (o.mark === 'heart') {
      g.fillStyle = '#34d399';
      g.fillText('♥', mx, my);
    } else if (o.mark === 'sweat') {
      g.fillStyle = '#7dd3fc';
      g.fillText('💧', mx, my);
    }
    g.restore();
  }
}

function tacPsychDrawNurse(g, x, y, r, ang, col) {
  // 協同專業人員（衛生局公衛護理師等）：淺色制服＋角色色識別背心、識別證、手持評估板；不戴頭盔，一眼可與救護員區分
  const c = col || '#0d9488';
  g.save();
  g.translate(x, y);
  g.rotate(ang || 0);
  tacPShadow(g, r);
  tacPArm(g, r, 0, -r * 0.8, r * 0.95, -r * 0.42, '#e2e8f0', '#e8c6ad', 0.34);
  tacPArm(g, r, 0, r * 0.8, r * 0.85, r * 0.5, '#e2e8f0', '#e8c6ad', 0.34);
  g.fillStyle = '#f1f5f9';
  scRR(g, r * 0.72, r * 0.2, r * 0.5, r * 0.62, r * 0.08);
  g.fill();
  g.fillStyle = '#94a3b8';
  g.fillRect(r * 0.8, r * 0.3, r * 0.34, r * 0.06);
  g.fillRect(r * 0.8, r * 0.44, r * 0.34, r * 0.06); // 評估板
  tacPTorso(g, r, '#e2e8f0', 'rgba(15,23,42,.35)');
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(-r * 0.04, 0, r * 0.66, r * 1.0, 0, 0, TAU);
  g.fill(); // 識別背心
  g.fillStyle = '#f8fafc';
  g.fillRect(-r * 0.46, -r * 0.1, r * 0.4, r * 0.2);
  g.fillRect(-r * 0.36, -r * 0.2, r * 0.2, r * 0.4); // 背後十字
  g.strokeStyle = '#f8fafc';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.beginPath();
  g.moveTo(r * 0.1, -r * 0.5);
  g.lineTo(r * 0.48, 0);
  g.lineTo(r * 0.1, r * 0.5);
  g.stroke(); // 識別證掛繩
  tacCivHead(g, r, '#2b2118', 1);
  g.restore();
}
// 民眾式頭部（膚色＋髮型），給協同人員等不戴頭盔角色使用
function tacCivHead(g, r, hair, hs) {
  if (hs === 1) {
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(-r * 0.22, 0, r * 0.5, r * 0.6, 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#e8c6ad';
  g.beginPath();
  g.arc(r * 0.12, 0, r * 0.5, 0, TAU);
  g.fill();
  g.fillStyle = hair;
  g.beginPath();
  g.arc(r * 0.04, 0, r * 0.5, Math.PI * 0.52, Math.PI * 1.48);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(-r * 0.02, 0, r * 0.36, r * 0.47, 0, 0, TAU);
  g.fill();
}

function tacPsychDrawGuideRing(g, x, y, rad, selected, T) {
  g.save();
  const pul = 0.55 + 0.45 * Math.sin(T * 8);
  g.strokeStyle = selected ? '#22d3ee' : 'rgba(250,204,21,' + pul.toFixed(2) + ')';
  g.lineWidth = selected ? 2.4 : 1.6;
  g.setLineDash(selected ? [] : [4, 3]);
  g.beginPath();
  g.arc(x, y, rad + (selected ? 2 : pul * 2.5), 0, TAU);
  g.stroke();
  g.setLineDash([]);
  if (selected) {
    g.font = '700 9px ' + FONT;
    const tx = '✓ 引導對象';
    const tw = g.measureText(tx).width + 8;
    g.fillStyle = 'rgba(8,51,68,.92)';
    scRR(g, x - tw / 2, y + rad + 3, tw, 13, 3);
    g.fill();
    g.strokeStyle = '#22d3ee';
    g.lineWidth = 0.9;
    g.stroke();
    g.fillStyle = '#a5f3fc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(tx, x, y + rad + 9.5);
  }
  g.restore();
}

// 俯視一般民用公務車（衛生局車輛：白／銀／灰色普通轎車，無警燈；車門貼衛生局綠色識別貼）
// 車頭朝 +x；所有車窗／車頂以半寬 hw 為基準，不超出車身
function tacPsychDrawCivCar(g, len, wid, col) {
  const hl = len / 2,
    hw = wid / 2,
    body = col || '#e2e8f0';
  g.fillStyle = 'rgba(0,0,0,.34)';
  scRR(g, -hl + 1.4, -hw + 1.8, len, wid, wid * 0.3);
  g.fill();
  // 四輪微露
  g.fillStyle = '#0f172a';
  for (const wx of [hl * 0.56, -hl * 0.56])
    for (const sy of [-1, 1]) g.fillRect(wx - len * 0.1, sy < 0 ? -hw - 0.6 : hw - 1.2, len * 0.2, 1.8);
  // 主車身（引擎蓋、車頂、行李廂）
  g.fillStyle = body;
  scRR(g, -hl, -hw, len, wid, wid * 0.3);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.55)';
  g.lineWidth = 0.8;
  g.stroke();
  g.strokeStyle = 'rgba(15,23,42,.18)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(hl * 0.92, -hw * 0.5);
  g.lineTo(hl * 0.46, -hw * 0.6);
  g.moveTo(hl * 0.92, hw * 0.5);
  g.lineTo(hl * 0.46, hw * 0.6);
  g.stroke(); // 引擎蓋摺線
  // 前擋風玻璃（梯形）
  g.fillStyle = '#1e293b';
  g.beginPath();
  g.moveTo(hl * 0.16, -hw * 0.8);
  g.lineTo(hl * 0.44, -hw * 0.66);
  g.lineTo(hl * 0.44, hw * 0.66);
  g.lineTo(hl * 0.16, hw * 0.8);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(186,230,253,.25)';
  g.fillRect(hl * 0.22, -hw * 0.56, len * 0.04, hw * 0.5);
  // 後擋風玻璃
  g.fillStyle = '#1e293b';
  g.beginPath();
  g.moveTo(-hl * 0.44, -hw * 0.78);
  g.lineTo(-hl * 0.66, -hw * 0.64);
  g.lineTo(-hl * 0.66, hw * 0.64);
  g.lineTo(-hl * 0.44, hw * 0.78);
  g.closePath();
  g.fill();
  // 車頂（略亮）＋兩側車窗
  g.fillStyle = 'rgba(255,255,255,.2)';
  scRR(g, -hl * 0.44, -hw * 0.72, hl * 0.6, hw * 1.44, hw * 0.18);
  g.fill();
  g.fillStyle = 'rgba(30,41,59,.75)';
  g.fillRect(-hl * 0.4, -hw * 0.92, hl * 0.54, hw * 0.12);
  g.fillRect(-hl * 0.4, hw * 0.8, hl * 0.54, hw * 0.12);
  // 車門衛生局綠色識別貼
  g.fillStyle = '#0d9488';
  g.fillRect(-hl * 0.24, -hw, hl * 0.26, hw * 0.1);
  g.fillRect(-hl * 0.24, hw * 0.9, hl * 0.26, hw * 0.1);
  // 雙側後照鏡
  g.fillStyle = body;
  g.strokeStyle = 'rgba(15,23,42,.5)';
  g.lineWidth = 0.5;
  for (const sy of [-1, 1]) {
    const y = sy < 0 ? -hw - 1.6 : hw - 0.2;
    g.fillRect(hl * 0.3, y, len * 0.06, 1.8);
    g.strokeRect(hl * 0.3, y, len * 0.06, 1.8);
  }
  // 前大燈與尾燈（無任何警示燈）
  g.fillStyle = '#fef3c7';
  g.fillRect(hl - 1.4, -hw * 0.74, 1.4, hw * 0.36);
  g.fillRect(hl - 1.4, hw * 0.38, 1.4, hw * 0.36);
  g.fillStyle = '#dc2626';
  g.fillRect(-hl, -hw * 0.72, 1.4, hw * 0.34);
  g.fillRect(-hl, hw * 0.38, 1.4, hw * 0.34);
  skyCar(g, 'civ', len, wid, 0);
}

// 計算精神急症門外市道已停放車輛（警車／巡邏機車／衛生局公務車）之無重疊停放位置，避開已到場之救護／消防車輛、門外待命人員與站點帳篷
function tacPsychStreetLayout(G, B, P) {
  const out = [];
  if (!P || !P.vehs || !P.vehs.length || P.phase === 'rtf') return out;
  const bd = G.band,
    VS = G.vs || 8;
  if (!bd) return out;
  const roadSides = TAC_SIDES.filter((s) => B.sd[s] && B.sd[s].road);
  if (!roadSides.length) return out;
  const seg = {
    n: [bd.w[0] + bd.w[2], bd.e[0]],
    s: [bd.w[0] + bd.w[2], bd.e[0]],
    w: [bd.n[1] + bd.n[3], bd.s[1]],
    e: [bd.n[1] + bd.n[3], bd.s[1]],
  };
  const arr = roadSides.includes(B.arr) ? B.arr : roadSides[0];
  const otherSides = roadSides.filter((s) => s !== arr);
  // 1) 收集所有已佔用空間：到場救護／消防車停放位（以 tacParkPlan 目標車位為準，避免駛入動畫時跳動）、畫面外標示、出入口待命帶與角隅站點
  const occ = [];
  const inc = typeof S !== 'undefined' && S && S.inc ? S.inc.find((i) => i.id === TAC.id) : null;
  const PL = inc ? tacParkPlan(inc, B, G) : null;
  if (PL && PL.cars) {
    for (const c of PL.cars) {
      occ.push({ x: c.x, y: c.y, hw: (c.vert ? c.wid : c.len) / 2, hh: (c.vert ? c.len : c.wid) / 2 });
    }
    for (const s of TAC_SIDES) {
      if (PL.off && PL.off.some((o) => o.s === s) && PL.edge[s]) {
        occ.push({ x: PL.edge[s][0], y: PL.edge[s][1], hw: 42, hh: 14 });
      }
    }
  } else if (typeof TAC !== 'undefined' && TAC.tp) {
    for (const k of Object.keys(TAC.tp)) {
      const pt = TAC.tp[k];
      if (!Array.isArray(pt)) continue;
      occ.push({ x: pt[0], y: pt[1], hw: 2.8 * VS, hh: 2.8 * VS });
    }
  }
  // 到達側出入口人員通道（避免擋住大門與門外警戒員警／公衛護理師）
  {
    const dr = tacDoor(G, arr),
      dv = TAC_SDV[arr] || [0, 1];
    const hz = arr === 'n' || arr === 's';
    occ.push({ x: dr[0] + dv[0] * 24, y: dr[1] + dv[1] * 24, hw: hz ? 34 : 18, hh: hz ? 18 : 34 });
  }
  // 已開設之站點帳篷（ICP 等）
  if (B.st) {
    const stN = Object.keys(B.st).filter((k) => B.st[k]).length;
    const crs = tacCorners(G, arr);
    for (let i = 0; i < Math.min(stN, crs.length); i++) {
      const rc = crs[i];
      occ.push({ x: rc[0] + rc[2] / 2, y: rc[1] + rc[3] / 2, hw: rc[2] / 2, hh: rc[3] / 2 });
    }
  }

  const o0 = (2.5 * VS) / 2 + 4,
    drStep = 2.5 * VS + 8;
  const laneCoords = (s, hw2) => {
    const b = bd[s],
      hz = s === 'n' || s === 's';
    const out0 = s === 'n' ? b[1] + o0 : s === 's' ? b[1] + b[3] - o0 : s === 'w' ? b[0] + o0 : b[0] + b[2] - o0;
    const out1 = s === 'n' ? out0 + drStep : s === 's' ? out0 - drStep : s === 'w' ? out0 + drStep : out0 - drStep;
    // 內側車道貼近內緣（依實車寬度計算，窄路 72px 也能與外側車位保持間距不重疊）
    const inn =
      s === 'n'
        ? b[1] + b[3] - hw2 - 4
        : s === 's'
          ? b[1] + hw2 + 4
          : s === 'w'
            ? b[0] + b[2] - hw2 - 4
            : b[0] + hw2 + 4;
    const arrL = [out0];
    const lo = hz ? b[1] + hw2 + 3 : b[0] + hw2 + 3,
      hi = hz ? b[1] + b[3] - hw2 - 3 : b[0] + b[2] - hw2 - 3;
    if (out1 >= lo && out1 <= hi) arrL.push(out1);
    if (inn >= lo && inn <= hi && Math.abs(inn - out0) >= 8 && (!arrL[1] || Math.abs(inn - arrL[1]) >= 6))
      arrL.push(inn);
    return arrL;
  };
  const fits = (s, cx, cy, hw, hh, padA, padB) => {
    const b = bd[s],
      hz = s === 'n' || s === 's';
    const mX = hz ? 4 : 3,
      mY = hz ? 3 : 4;
    if (cx - hw < b[0] + mX || cx + hw > b[0] + b[2] - mX || cy - hh < b[1] + mY || cy + hh > b[1] + b[3] - mY)
      return false;
    const px = hz ? padA : padB,
      py = hz ? padB : padA;
    for (const o of occ) {
      if (Math.abs(cx - o.x) < hw + o.hw + px && Math.abs(cy - o.y) < hh + o.hh + py) return false;
    }
    return true;
  };
  const buildCandidates = (v, len, wid) => {
    const cands = [];
    const hl = len / 2,
      hw2 = wid / 2;
    const addLane = (s, cc, prefWing) => {
      const b = bd[s],
        hz = s === 'n' || s === 's',
        [A, Z] = seg[s];
      const bandLo = hz ? b[0] + hl + 6 : b[1] + hl + 6,
        bandHi = hz ? b[0] + b[2] - hl - 6 : b[1] + b[3] - hl - 6;
      if (bandHi < bandLo) return;
      const pts = [];
      if (prefWing) {
        // 到達側：優先停在建物兩側延伸路肩／外側路緣，避開中央救護車停放區，再由兩端向內細步掃描
        const leftEdge = Math.max(bandLo, A - hl - 10),
          rightEdge = Math.min(bandHi, Z + hl + 10);
        const leftIn = Math.min(bandHi, Math.max(bandLo, A + hl + 8)),
          rightIn = Math.max(bandLo, Math.min(bandHi, Z - hl - 8));
        pts.push([leftEdge, 1], [rightEdge, -1], [bandLo, 1], [bandHi, -1], [leftIn, 1], [rightIn, -1]);
        for (let al = bandLo; al <= bandHi; al += 8) {
          pts.push([al, al <= (A + Z) / 2 ? 1 : -1]);
        }
      } else {
        // 非到達側臨路：沿建物路緣均勻選位（不受救護車進場影響）
        const span = Math.max(10, Z - A);
        const fracs = v.kind === 'health' ? [0.5, 0.26, 0.74, 0.14, 0.86] : [0.26, 0.74, 0.5, 0.14, 0.86];
        for (const f of fracs) {
          const al = Math.max(bandLo, Math.min(bandHi, A + span * f));
          pts.push([al, f <= 0.5 ? 1 : -1]);
        }
        for (let al = bandLo; al <= bandHi; al += 14) pts.push([al, al <= (A + Z) / 2 ? 1 : -1]);
      }
      for (const [al, dir] of pts) {
        const cx = hz ? al : cc,
          cy = hz ? cc : al;
        const rot = hz ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        cands.push({ s, cx, cy, rot, hw: hz ? hl : hw2, hh: hz ? hw2 : hl });
      }
    };
    // 衛生局民用車優先停相鄰支道或到達側外側翼，警車優先停到達側兩側路肩／相鄰支道，再使用內側車道
    const ordSides = v.kind === 'health' ? otherSides.concat([arr]) : [arr].concat(otherSides);
    for (let li = 0; li < 3; li++) {
      for (const s of ordSides) {
        const lanes = laneCoords(s, hw2);
        if (lanes[li] !== undefined) addLane(s, lanes[li], s === arr);
      }
    }
    return cands;
  };

  for (const v of P.vehs) {
    const len = (v.kind === 'patrol' ? 4.9 : v.kind === 'moto' ? 2.55 : 4.5) * VS;
    const wid = (v.kind === 'patrol' ? 1.95 : v.kind === 'moto' ? 1.18 : 1.85) * VS;
    const cands = buildCandidates(v, len, wid);
    const pick =
      cands.find((c) => fits(c.s, c.cx, c.cy, c.hw, c.hh, 12, 10)) ||
      cands.find((c) => fits(c.s, c.cx, c.cy, c.hw, c.hh, 6, 5)) ||
      cands.find((c) => fits(c.s, c.cx, c.cy, c.hw, c.hh, 2, 2));
    if (!pick) continue;
    occ.push({ x: pick.cx, y: pick.cy, hw: pick.hw, hh: pick.hh });
    out.push({ v, len, wid, s: pick.s, cx: pick.cx, cy: pick.cy, rot: pick.rot, hw: pick.hw, hh: pick.hh });
  }
  return out;
}

// 精神急症門外市道已停放車輛：巡邏車、巡邏機車（重用 tacRtfCar / tacRtfMoto）與衛生局一般民用車（到場時沿道路滑入停妥）
function tacPsychDrawStreet(g, G, B, P, T) {
  const placed = tacPsychStreetLayout(G, B, P);
  if (!placed.length) return;
  const flash = Math.floor(tacLightClock() * 6) % 2;
  const bd = G.band;
  g.save();
  for (const sl of placed) {
    const v = sl.v;
    const hz = sl.s === 'n' || sl.s === 's';
    const ar = Math.min(1, Math.max(0, (S.t - (v.arrT ?? -99)) / 1.6));
    const ease = 1 - Math.pow(1 - ar, 3);
    // 依車頭方向決定從哪一端畫面外滑入：rot≈0 向東(由西進)、rot≈π 向西(由東進)、rot≈-π/2 向北(由南進)、rot≈π/2 向南(由北進)
    const dirX = Math.cos(sl.rot),
      dirY = Math.sin(sl.rot);
    const fromX = dirX >= 0 ? bd.w[0] - sl.len * 0.7 : bd.e[0] + bd.e[2] + sl.len * 0.7;
    const fromY = dirY >= 0 ? bd.n[1] - sl.len * 0.7 : bd.s[1] + bd.s[3] + sl.len * 0.7;
    const dx = hz ? fromX + (sl.cx - fromX) * ease : sl.cx;
    const dy = hz ? sl.cy : fromY + (sl.cy - fromY) * ease;
    g.save();
    g.translate(dx, dy);
    g.rotate(sl.rot);
    let lbl = '';
    if (v.kind === 'patrol') {
      tacRtfCar(g, 'patrol', sl.len, sl.wid, flash, 0, v.id, T);
      lbl = '巡邏車';
    } else if (v.kind === 'moto') {
      tacRtfMoto(g, sl.len, sl.wid, flash, v.id, T);
      lbl = '巡邏機車';
    } else if (v.kind === 'health') {
      tacPsychDrawCivCar(g, sl.len, sl.wid, v.col);
      lbl = '衛生局公務車';
    }
    g.restore();
    if (lbl && ar > 0.15) {
      g.save();
      g.globalAlpha = Math.min(1, ar);
      g.font = '600 8px ' + FONT;
      const tw = g.measureText(lbl).width + 7;
      // 標籤朝向路中空白處，避免超出畫布下緣或壓到鄰近車輛
      const ly = hz ? (sl.s === 's' ? dy - sl.hh - 8 : dy + sl.hh + 8) : dy + sl.hh + 8;
      g.fillStyle = v.kind === 'health' ? 'rgba(17,94,89,.86)' : 'rgba(15,23,42,.84)';
      scRR(g, dx - tw / 2, ly - 5.5, tw, 11, 3);
      g.fill();
      g.fillStyle = v.kind === 'health' ? '#99f6e4' : '#93c5fd';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lbl, dx, ly);
      g.restore();
    }
  }
  g.restore();
}
