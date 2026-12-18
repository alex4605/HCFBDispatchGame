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
    if (typeof tacRtfOfficer === 'function') {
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
    } else {
      g.fillStyle = '#1e3a8a';
      g.beginPath();
      g.ellipse(0, 0, r * 0.8, r * 1.1, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#252c38';
      g.fillRect(-r * 0.5, -r * 0.8, r, r * 1.6);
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
  const PL = inc && typeof tacParkPlan === 'function' ? tacParkPlan(inc, B, G) : null;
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
  if (typeof tacDoor === 'function') {
    const dr = tacDoor(G, arr),
      dv = TAC_SDV[arr] || [0, 1];
    const hz = arr === 'n' || arr === 's';
    occ.push({ x: dr[0] + dv[0] * 24, y: dr[1] + dv[1] * 24, hw: hz ? 34 : 18, hh: hz ? 18 : 34 });
  }
  // 已開設之站點帳篷（ICP 等）
  if (B.st && typeof tacCorners === 'function') {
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
      if (typeof tacRtfCar === 'function') tacRtfCar(g, 'patrol', sl.len, sl.wid, flash, 0, v.id, T);
      lbl = '巡邏車';
    } else if (v.kind === 'moto') {
      if (typeof tacRtfMoto === 'function') tacRtfMoto(g, sl.len, sl.wid, flash, v.id, T);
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

function tacPsychOverlay(g, G, B, vf, T) {
  const P = B.psych;
  if (!P) return;
  tacPsychDrawStreet(g, G, B, P, T);
  const toPx = (gx, gy) => [G.bx + gx * G.t, G.by + gy * G.t];
  const r = tacPR(G.t); // 與消防／警察／民眾統一人物尺寸
  const pat = P.pat;
  const patOnFloor = pat && pat.f === vf && pat.state !== 'boarded';
  const patPt = patOnFloor ? toPx(pat.vgx, pat.vgy) : null;
  const guideMode = TAC.ord === 'guide' && P.phase !== 'rtf' && !P.transported;
  const isSel = (kind, id) => !!(TAC.guideTgt && TAC.guideTgt.kind === kind && String(TAC.guideTgt.id) === String(id));

  // 1) 若處於「引導移動」第 2 步（已選對象），在到達側道路顯示屋外安全區提示
  if (guideMode && TAC.guideTgt) {
    const sd = B.arr || 's',
      bd = G.band && G.band[sd];
    if (bd) {
      g.save();
      const pul = 0.45 + 0.35 * Math.sin(T * 6);
      g.strokeStyle = 'rgba(52,211,153,' + pul.toFixed(2) + ')';
      g.lineWidth = 2;
      g.setLineDash([6, 4]);
      g.strokeRect(bd[0] + 3, bd[1] + 3, bd[2] - 6, bd[3] - 6);
      g.setLineDash([]);
      const lb =
        TAC.guideTgt.kind === 'pat'
          ? '點此引導患者自願步出上救護車'
          : '點此將【' + TAC.guideTgt.label + '】引導至屋外安全區';
      g.font = '700 10px ' + FONT;
      const tw = g.measureText(lb).width + 14;
      const cx = bd[0] + bd[2] / 2,
        cy = bd[1] + bd[3] / 2;
      g.fillStyle = 'rgba(6,78,59,.9)';
      scRR(g, cx - tw / 2, cy - 9, tw, 18, 5);
      g.fill();
      g.fillStyle = '#a7f3d0';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lb, cx, cy);
      g.restore();
    }
  }

  // 1b) 反鎖房門標示（於患者所在房間與走廊之門洞中點繪製醒目鎖頭徽章）
  if (P.doorLocked && patOnFloor && P.lockAdj && P.lockAdj.length) {
    const pn = B.L.N[pat.c];
    if (pn) {
      g.save();
      const pul = 0.55 + 0.45 * Math.sin(T * 6);
      for (const ac of P.lockAdj) {
        const an = B.L.N[ac];
        if (!an) continue;
        const x0 = Math.max(pn.gx, an.gx),
          x1 = Math.min(pn.gx + pn.gw, an.gx + an.gw);
        const y0 = Math.max(pn.gy, an.gy),
          y1 = Math.min(pn.gy + pn.gh, an.gy + an.gh);
        let dx, dy;
        if (Math.abs(x0 - x1) < 0.05 && y1 > y0) {
          dx = x0;
          dy = (y0 + y1) / 2;
        } else if (Math.abs(y0 - y1) < 0.05 && x1 > x0) {
          dx = (x0 + x1) / 2;
          dy = y0;
        } else {
          dx = (pn.gx + pn.gw / 2 + an.gx + an.gw / 2) / 2;
          dy = (pn.gy + pn.gh / 2 + an.gy + an.gh / 2) / 2;
        }
        const [lx, ly] = toPx(dx, dy);
        const lb = P.triedTalkUnresp ? '🚨反鎖無回應' : '🔒反鎖';
        g.font = '700 9px ' + FONT;
        const tw = g.measureText(lb).width + 8;
        g.fillStyle = P.triedTalkUnresp ? 'rgba(153,27,27,.95)' : 'rgba(120,53,15,.94)';
        scRR(g, lx - tw / 2, ly - 7, tw, 14, 4);
        g.fill();
        g.strokeStyle = P.triedTalkUnresp
          ? 'rgba(248,113,113,' + pul.toFixed(2) + ')'
          : 'rgba(251,191,36,' + pul.toFixed(2) + ')';
        g.lineWidth = 1.4;
        g.stroke();
        g.fillStyle = '#fef3c7';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(lb, lx, ly + 0.4);
      }
      g.restore();
    }
  }

  // 2) 家屬／施暴方／關係人（屋外 f<0 於所有樓層皆顯示）
  for (const f of P.fams) {
    if (f.boarded || (f.f >= 0 && f.f !== vf)) continue;
    if (f.type === 'perpetrator' && (P.perpCuffed || (P.phase === 'rtf' && P.rtfTarget === 'perp'))) continue;
    const [fx, fy] = toPx(f.vgx, f.vgy);
    const meta = TAC_PSYCH_FAM_META[f.type] || TAC_PSYCH_FAM_META.soothe;
    const near = patOnFloor && tacPsychSameOrAdj(B, f, pat) > 0 && P.phase !== 'rtf';
    const held = f.heldBy != null;
    // 與當事人互動連線（施暴方粗脈衝紅線／敵意鋸齒紅線／說教激化琥珀虛線／安撫柔和綠線）
    if (near && patPt) {
      g.save();
      if (f.type === 'perpetrator' && !held) {
        const pul = 0.5 + 0.45 * Math.sin(T * 10);
        g.strokeStyle = 'rgba(220,38,38,' + pul.toFixed(2) + ')';
        g.lineWidth = 2.2;
        g.beginPath();
        const segs = 6;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs,
            mx = fx + (patPt[0] - fx) * u,
            my = fy + (patPt[1] - fy) * u;
          const off = i > 0 && i < segs ? (i % 2 ? 1 : -1) * 4 * Math.sin(T * 18 + i) : 0;
          if (i === 0) g.moveTo(mx, my);
          else g.lineTo(mx + off, my - off);
        }
        g.stroke();
      } else if (f.type === 'hostile') {
        g.strokeStyle = 'rgba(239,68,68,.75)';
        g.lineWidth = 1.6;
        g.beginPath();
        const segs = 5;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs,
            mx = fx + (patPt[0] - fx) * u,
            my = fy + (patPt[1] - fy) * u;
          const off = i > 0 && i < segs ? (i % 2 ? 1 : -1) * 3.5 * Math.sin(T * 14 + i) : 0;
          if (i === 0) g.moveTo(mx, my);
          else g.lineTo(mx + off, my - off);
        }
        g.stroke();
      } else if (f.type === 'agitate') {
        const pul = 0.4 + 0.4 * Math.sin(T * 5 + f.id);
        g.strokeStyle = 'rgba(245,158,11,' + pul.toFixed(2) + ')';
        g.lineWidth = 1.5;
        g.setLineDash([3, 4]);
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(patPt[0], patPt[1]);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = 'rgba(245,158,11,' + (0.12 + 0.1 * pul).toFixed(2) + ')';
        g.beginPath();
        g.arc(fx, fy, r * 2.4 + pul * 3, 0, TAU);
        g.fill();
      } else if (f.type === 'soothe') {
        g.strokeStyle = 'rgba(52,211,153,.65)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(patPt[0], patPt[1]);
        g.stroke();
      }
      g.restore();
    }
    // 圓環與人物俯視
    g.save();
    if (f.type === 'perpetrator' && !held) {
      const pul = 0.45 + 0.45 * Math.sin(T * 9);
      g.fillStyle = 'rgba(220,38,38,' + (0.14 + 0.1 * pul).toFixed(2) + ')';
      g.beginPath();
      g.arc(fx, fy, r * (2.3 + pul * 0.35), 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(248,113,113,' + (0.6 + 0.35 * pul).toFixed(2) + ')';
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.arc(fx, fy, r * 2.2, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    g.strokeStyle = meta.col;
    g.lineWidth = f.type === 'perpetrator' ? 2.1 : 1.6;
    g.beginPath();
    g.arc(fx, fy, r * 1.65, 0, TAU);
    g.stroke();
    g.restore();
    const coat =
      f.type === 'perpetrator'
        ? '#7f1d1d'
        : f.type === 'hostile'
          ? '#991b1b'
          : f.type === 'agitate'
            ? '#92400e'
            : '#047857';
    const pose =
      f.type === 'perpetrator'
        ? held
          ? 'stand'
          : 'point'
        : f.type === 'hostile'
          ? near && !held
            ? 'point'
            : 'stand'
          : f.type === 'agitate'
            ? near && !held
              ? 'lecture'
              : 'stand'
            : 'open';
    tacPsychDrawCiv(g, fx, fy, r, f.ang || 0, {
      pose,
      coat,
      seed: f.seed || 31,
      T,
      mark:
        f.type === 'perpetrator' && !held
          ? 'anger'
          : f.type === 'hostile' && near && !held
            ? 'anger'
            : f.type === 'agitate' && near && !held
              ? 'lecture'
              : f.type === 'soothe' && (near || f.accompanying)
                ? 'heart'
                : null,
    });
    // 員警牽制連線
    if (held) {
      const hp = P.pol.find((p) => p.id === f.heldBy);
      if (hp && hp.f === f.f) {
        const [hx, hy] = toPx(hp.vgx, hp.vgy);
        g.save();
        g.strokeStyle = 'rgba(167,139,250,.8)';
        g.lineWidth = 1.6;
        g.setLineDash([2, 3]);
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(hx, hy);
        g.stroke();
        g.restore();
      }
    }
    // 標籤（施暴方永遠顯示，其餘緊貼患者時只在引導或陪同模式顯示）
    const crowd = patPt && Math.hypot(fx - patPt[0], fy - patPt[1]) < r * 6;
    if (f.type === 'perpetrator' || !crowd || guideMode || f.accompanying) {
      g.save();
      const lbl =
        (f.type === 'perpetrator'
          ? '⚠施暴方'
          : f.type === 'hostile'
            ? '敵意'
            : f.type === 'agitate'
              ? '激化（幫倒忙）'
              : '安撫') +
        (f.type === 'perpetrator' ? '' : '・' + f.nm) +
        (f.accompanying ? '・陪同就醫' : held ? '・👮牽制中' : '');
      g.font = '600 9px ' + FONT;
      const tw = g.measureText(lbl).width + 8;
      g.fillStyle = f.type === 'perpetrator' ? 'rgba(127,29,29,.92)' : 'rgba(15,18,24,.84)';
      scRR(g, fx - tw / 2, fy + r * 1.8, tw, 12.5, 3);
      g.fill();
      g.fillStyle = f.type === 'perpetrator' ? '#fecaca' : meta.col;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lbl, fx, fy + r * 1.8 + 6.3);
      g.restore();
    }
    if (f.speech && f.speechT > 0) {
      const bg =
        f.type === 'perpetrator' || f.type === 'hostile'
          ? 'rgba(127,29,29,.94)'
          : f.type === 'agitate'
            ? 'rgba(146,64,14,.94)'
            : 'rgba(6,78,59,.92)';
      const fg = f.type === 'agitate' ? '#fef3c7' : '#f8fafc';
      tacPsychBubble(g, fx, fy - r * 1.6, f.speech, bg, fg, meta.col);
    }
    if (P.phase !== 'rtf' && !P.transported) {
      const sel = isSel('fam', f.id);
      if (guideMode && (!TAC.guideTgt || sel)) tacPsychDrawGuideRing(g, fx, fy, r * 2.2, sel, T);
      TAC.hits.unshift({
        t: 'psychAct',
        kind: 'fam',
        id: f.id,
        label: f.nm + '（' + meta.nm + '）',
        f: f.f,
        c: f.c,
        x: fx - r * 2.5,
        y: fy - r * 2.5,
        w: r * 5,
        h: r * 5,
      });
    }
  }

  // 3) 自主警力（在 RTF 暴力爆發期間交由 tac-rtf-draw.js 繪製）
  if (P.phase !== 'rtf') {
    for (const p of P.pol) {
      if (p.boarded || (p.f >= 0 && p.f !== vf)) continue;
      const [px, py] = toPx(p.vgx, p.vgy);
      const pm = TAC_PSYCH_POL_META[p.behavior] || TAC_PSYCH_POL_META.watch;
      tacPsychDrawPatrol(g, px, py, r, p.ang || 0, p.behavior, T);
      if (!(patPt && Math.hypot(px - patPt[0], py - patPt[1]) < r * 6) || guideMode || p.accompanying) {
        g.save();
        const plb =
          p.cs +
          '·' +
          (p.accompanying
            ? '陪同護送'
            : p.behavior === 'escalate'
              ? '⚠昇階'
              : p.behavior === 'deesc'
                ? 'CIT降階'
                : p.behavior === 'hold'
                  ? '牽制隔離'
                  : p.f < 0
                    ? '門外警戒'
                    : '警戒');
        g.font = '600 9px ' + FONT;
        const tw = g.measureText(plb).width + 8;
        g.fillStyle = 'rgba(15,23,42,.88)';
        scRR(g, px - tw / 2, py + r * 1.9, tw, 12.5, 3);
        g.fill();
        g.fillStyle = pm.col;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(plb, px, py + r * 1.9 + 6.3);
        g.restore();
      }
      if (p.speech && p.speechT > 0) {
        tacPsychBubble(
          g,
          px,
          py - r * 1.9,
          p.speech,
          p.behavior === 'escalate'
            ? 'rgba(154,52,18,.94)'
            : p.behavior === 'hold'
              ? 'rgba(76,29,149,.92)'
              : 'rgba(30,58,138,.92)',
          '#f8fafc',
          pm.col,
        );
      }
      if (!P.transported) {
        const sel = isSel('pol', p.id);
        if (guideMode && (!TAC.guideTgt || sel)) tacPsychDrawGuideRing(g, px, py, r * 2.5, sel, T);
        TAC.hits.unshift({
          t: 'psychAct',
          kind: 'pol',
          id: p.id,
          label: p.cs + '（' + pm.nm + '）',
          f: p.f,
          c: p.c,
          x: px - r * 2.8,
          y: py - r * 2.6,
          w: r * 5.6,
          h: r * 5.2,
        });
      }
    }
  }

  // 4) 協同專業人員（衛生局公衛師／自殺防治訪視員／校護輔導老師）
  if (P.health && (P.health.f < 0 || P.health.f === vf)) {
    const h = P.health,
      cm = tacPsychCollabMeta(h),
      [hx, hy] = toPx(h.vgx, h.vgy);
    if (h.coAssess && patPt && h.f === pat.f) {
      g.save();
      g.strokeStyle = cm.col;
      g.lineWidth = 1.8;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(hx, hy);
      g.lineTo(patPt[0], patPt[1]);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    }
    tacPsychDrawNurse(g, hx, hy, r, h.ang || 0, cm.col);
    g.save();
    const hlb = cm.short + (h.coAssess ? '・會同評估中' : h.coDone ? '・已會同評估' : '');
    g.font = '600 9px ' + FONT;
    const tw = g.measureText(hlb).width + 8;
    g.fillStyle = cm.bg || 'rgba(17,94,89,.9)';
    scRR(g, hx - tw / 2, hy + r * 1.8, tw, 12.5, 3);
    g.fill();
    g.fillStyle = cm.fg || '#ccfbf1';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(hlb, hx, hy + r * 1.8 + 6.3);
    g.restore();
    if (h.speech && h.speechT > 0) {
      tacPsychBubble(g, hx, hy - r * 1.8, h.speech, cm.bg || 'rgba(17,94,89,.94)', cm.fg || '#f0fdfa', cm.col);
    }
  }

  // 5) 當事人（RTF 針對當事人壓制時由 tac-rtf-draw.js 繪製；家暴施暴方 RTF 時受害者仍保留顯示）
  if (patOnFloor && (P.phase !== 'rtf' || P.rtfTarget === 'perp')) {
    const [px, py] = patPt;
    const emoCol = P.unresponsive ? '#a855f7' : P.emo >= 75 ? '#ef4444' : P.emo >= 46 ? '#f59e0b' : '#34d399';
    const pul = 0.5 + 0.5 * Math.sin(T * (P.viol >= 70 ? 10 : 4.5));
    g.save();
    g.fillStyle = P.unresponsive
      ? 'rgba(168,85,247,.18)'
      : P.emo >= 75
        ? 'rgba(239,68,68,.18)'
        : P.emo >= 46
          ? 'rgba(245,158,11,.15)'
          : 'rgba(52,211,153,.14)';
    g.beginPath();
    g.arc(px, py, r * (2.2 + pul * 0.35), 0, TAU);
    g.fill();
    g.strokeStyle = emoCol;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(px, py, r * 1.9, 0, TAU);
    g.stroke();
    if (!P.dvMode && P.viol >= 68 && pat.state !== 'cuffed' && pat.state !== 'restrained') {
      g.strokeStyle = 'rgba(248,113,113,' + (0.5 + 0.45 * pul).toFixed(2) + ')';
      g.lineWidth = 1.8;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.arc(px, py, r * (2.65 + pul * 0.45), 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();

    const lk = pat.look || {};
    if (pat.state === 'injured') {
      g.save();
      g.fillStyle = 'rgba(153,27,27,.55)';
      g.beginPath();
      g.ellipse(px + r * 0.5, py + r * 0.6, r * 1.8, r * 1.2, 0.3, 0, TAU);
      g.fill();
      g.restore();
      tacVicDraw(g, px, py, tacVicSc(G.t), pat.ang || 0, {
        pose: 'lie',
        coat: lk.coat || '#7c3aed',
        seed: pat.seed || 13,
        vh: 0.4,
        T,
      });
    } else if (P.unresponsive || pat.state === 'unresponsive') {
      tacVicDraw(g, px, py, tacVicSc(G.t), pat.ang || 0, {
        pose: 'lie',
        coat: lk.coat || '#6366f1',
        seed: pat.seed || 13,
        vh: 0.55,
        T,
      });
    } else if (pat.state === 'restrained' || pat.state === 'cuffed') {
      tacVicDraw(g, px, py, pat.state === 'restrained' ? tacVicSc(G.t) : r * 2, pat.ang || 0, {
        pose: pat.state === 'restrained' ? 'carry' : 'crouch',
        coat: lk.coat || '#7c3aed',
        seed: pat.seed || 13,
        T,
      });
    } else {
      const pose = pat.state === 'walking' ? 'pace' : P.emo >= 75 ? 'headhold' : pat.state === 'calm' ? 'sit' : 'pace';
      tacPsychDrawCiv(g, px, py, r, pat.ang || 0, {
        pose,
        coat: lk.coat || '#7c3aed',
        hair: lk.hair,
        old: lk.old,
        prop:
          P.emo >= 45 || lk.prop === 'baby'
            ? lk.prop || (!P.dvMode && P.wpn && P.wpn !== 'fists' && P.wpn !== 'cane' && P.viol >= 55 ? P.wpn : null)
            : null,
        seed: pat.seed || 13,
        T,
        mark: P.emo >= 75 ? 'anger' : P.emo >= 45 ? 'sweat' : null,
      });
    }

    if (pat.state === 'cuffed') {
      g.save();
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(px - 3.5, py + 1, 3, 0, TAU);
      g.arc(px + 3.5, py + 1, 3, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (P.cog < 45 && !P.unresponsive && pat.state !== 'restrained' && pat.state !== 'cuffed') {
      g.save();
      g.fillStyle = '#c084fc';
      g.font = '700 11px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('?', px + r * 1.7, py - r * 1.6);
      g.restore();
    }

    // 患者上方三參數迷你指示條（情／認／暴）
    g.save();
    const bw = 48,
      bx = px - bw / 2,
      by = py - r * 2.4 - 21;
    g.fillStyle = 'rgba(12,14,18,.88)';
    scRR(g, bx - 3, by - 2, bw + 6, 21, 3);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = 0.8;
    g.stroke();
    const bars = [
      ['情', P.emo, P.emo >= 75 ? '#ef4444' : P.emo >= 46 ? '#f59e0b' : '#34d399'],
      ['認', P.cog, P.cog >= 45 ? '#38bdf8' : '#c084fc'],
      [P.dvMode ? '危' : '暴', P.viol, P.viol >= 75 ? '#ef4444' : P.viol >= 45 ? '#f97316' : '#94a3b8'],
    ];
    g.font = '600 7.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const y0 = by + 3 + i * 6;
      g.fillStyle = '#cbd5e1';
      g.fillText(bars[i][0], bx, y0);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.fillRect(bx + 11, y0 - 2, bw - 12, 3.6);
      g.fillStyle = bars[i][2];
      g.fillRect(bx + 11, y0 - 2, Math.max(1, (bw - 12) * Math.max(0, Math.min(1, bars[i][1] / 100))), 3.6);
    }
    g.restore();

    // 狀態標籤
    g.save();
    const patName = (P.prof && P.prof.patLbl) || '精神急症患者';
    const stTxt = P.declined
      ? '✅ 已結案'
      : pat.state === 'injured'
        ? P.bleedCtl
          ? '止血完成・擔架後送'
          : '🩸自傷出血・待止血'
        : P.unresponsive
          ? '⚠ 意識不清・急需救治'
          : (P.imp || 0) >= 60
            ? '⚠ 衝動高危'
            : pat.state === 'cuffed'
              ? '🔒警方已上銬・待約束'
              : pat.state === 'restrained'
                ? '擔架保護約束中'
                : pat.state === 'walking'
                  ? '自願步出就醫'
                  : P.doorLocked
                    ? '🔒 ' + patName + '（反鎖）'
                    : P.assessed
                      ? P.canDeclineNow
                        ? patName + '(可結案／送醫)'
                        : P.cog >= 45 && !P.legalMet
                          ? patName + '(可自願)'
                          : patName + '(需約束)'
                      : patName;
    g.font = '700 9.5px ' + FONT;
    const tw = g.measureText(stTxt).width + 10;
    g.fillStyle = pat.state === 'cuffed' ? 'rgba(30,58,138,.94)' : 'rgba(15,18,24,.88)';
    scRR(g, px - tw / 2, py + r * 2.1, tw, 13.5, 3);
    g.fill();
    g.fillStyle = pat.state === 'cuffed' ? '#93c5fd' : emoCol;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(stTxt, px, py + r * 2.1 + 6.8);
    g.restore();

    if (pat.speech && pat.speechT > 0) {
      tacPsychBubble(g, px, by - 2, pat.speech, 'rgba(30,27,75,.94)', '#f8fafc', emoCol);
    }

    if (!P.transported && !P.doorLocked && P.phase !== 'rtf') {
      const sel = isSel('pat', '0');
      if (guideMode && (!TAC.guideTgt || sel)) tacPsychDrawGuideRing(g, px, py, r * 2.6, sel, T);
      TAC.hits.unshift({
        t: 'psychAct',
        kind: 'pat',
        id: '0',
        label: patName,
        f: pat.f,
        c: pat.c,
        x: px - r * 2.8,
        y: py - r * 2.8,
        w: r * 5.6,
        h: r * 5.6,
      });
    }
  }
}
