// 局本部・救災救護指揮中心（119 CAD）室內俯視圖繪製（6 席派遣員＋紅黃藍三色柱狀燈號＋指揮科長席＋2 席分流護理師）
// 背景（docs/lore.md）：派遣席編制六席，這幾年出缺沒補，空桌掛「出缺」牌；局長坐鎮時站在指揮科長身後拍板
'use strict';

// 繪製單一俯視坐姿人員（面向北方螢幕牆；role: 'chief' | 'disp' | 'nurse'）
function ccDrawPerson(g, x, y, role, t, idx, busy, compact) {
  const s = compact ? 0.86 : 1;
  const sway = Math.sin(t * (busy ? 3.6 : 1.3) + idx * 1.7) * (busy ? 0.08 : 0.03);
  const typeL = busy ? Math.sin(t * 11 + idx * 2.3) * 1.8 : 0;
  const typeR = busy ? Math.cos(t * 11 + idx * 2.3) * 1.8 : 0;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.rotate(sway);
  // 旋轉椅背（在人員身後）
  g.fillStyle = role === 'chief' ? '#3b2f1d' : '#232933';
  g.strokeStyle = role === 'chief' ? '#c9963a' : '#485466';
  g.lineWidth = 1;
  scRR(g, -11, 4, 22, 7, 3);
  g.fill();
  g.stroke();
  // 雙手前伸操作鍵盤／話機
  const sleeve = role === 'chief' ? '#1f3454' : role === 'nurse' ? '#165c52' : '#224066';
  g.strokeStyle = sleeve;
  g.lineWidth = 3.6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-8, -1);
  g.lineTo(-6, -11 + typeL);
  g.moveTo(8, -1);
  g.lineTo(6, -11 + typeR);
  g.stroke();
  g.fillStyle = '#e8c4a2';
  g.beginPath();
  g.arc(-6, -11.5 + typeL, 2.1, 0, TAU);
  g.arc(6, -11.5 + typeR, 2.1, 0, TAU);
  g.fill();
  // 肩膀與制服
  g.fillStyle = sleeve;
  scRR(g, -10.5, -5, 21, 10, 5);
  g.fill();
  g.strokeStyle = role === 'chief' ? '#e9a13b' : role === 'nurse' ? '#5dcaa5' : '#60a5fa';
  g.lineWidth = 1.1;
  g.stroke();
  // 主管肩章／護理師十字標記
  if (role === 'chief') {
    g.fillStyle = '#f3c43b';
    g.fillRect(-9.5, -2.5, 3, 5);
    g.fillRect(6.5, -2.5, 3, 5);
  } else if (role === 'nurse') {
    g.fillStyle = '#ecfdf5';
    g.fillRect(5.2, -1.5, 3.2, 1);
    g.fillRect(6.3, -2.6, 1, 3.2);
  }
  // 頭部與耳麥
  g.fillStyle = '#242220';
  g.beginPath();
  g.arc(0, -1.5, 5.4, 0, TAU);
  g.fill();
  g.fillStyle = '#e5c09e';
  g.beginPath();
  g.arc(0, -4.6, 3.4, Math.PI * 0.15, Math.PI * 0.85, true);
  g.fill();
  // 耳麥頭箍與話筒
  g.strokeStyle = role === 'chief' ? '#f3c43b' : '#cbd5e1';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(0, -1.5, 5.9, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
  g.beginPath();
  g.moveTo(5.6, -2);
  g.lineTo(3.2, -7.5);
  g.stroke();
  g.restore();
}

// 繪製派遣席旁「紅・黃・藍」三色柱狀燈號（紅＝火災、黃＝救助、藍＝救護）
function ccDrawStackLight(g, lx, ly, state, t, idx) {
  const pw = 5.6,
    segH = 4.4,
    gap = 0.9,
    totH = segH * 3 + gap * 2 + 2;
  const topY = ly - totH / 2;
  g.save();
  // 底座與金屬圓柱背板
  g.fillStyle = '#141922';
  g.strokeStyle = 'rgba(203,213,225,.28)';
  g.lineWidth = 0.8;
  scRR(g, lx - pw / 2 - 0.8, topY - 0.8, pw + 1.6, totH + 1.6, 2.6);
  g.fill();
  g.stroke();

  const pulse = 0.76 + 0.24 * Math.sin(t * 7.2 + idx * 1.5);
  const segs = [
    { key: 'red', on: '#ef4444', glow: 'rgba(239,68,68,', off: 'rgba(239,68,68,.18)' },
    { key: 'yellow', on: '#facc15', glow: 'rgba(250,204,21,', off: 'rgba(250,204,21,.18)' },
    { key: 'blue', on: '#38bdf8', glow: 'rgba(56,189,248,', off: 'rgba(56,189,248,.18)' },
  ];
  for (let s = 0; s < 3; s++) {
    const sy = topY + 1 + s * (segH + gap);
    const active = state === segs[s].key;
    if (active) {
      // 外層光暈
      const cx = lx,
        cy = sy + segH / 2;
      const rg = g.createRadialGradient(cx, cy, 1, cx, cy, 11.5);
      rg.addColorStop(0, segs[s].glow + (0.62 * pulse).toFixed(2) + ')');
      rg.addColorStop(0.55, segs[s].glow + (0.24 * pulse).toFixed(2) + ')');
      rg.addColorStop(1, segs[s].glow + '0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(cx, cy, 11.5, 0, TAU);
      g.fill();
    }
    g.fillStyle = active ? segs[s].on : segs[s].off;
    scRR(g, lx - pw / 2 + 0.3, sy, pw - 0.6, segH, 1.3);
    g.fill();
    if (active) {
      // 燈芯亮白高光
      g.fillStyle = 'rgba(255,255,255,.72)';
      g.fillRect(lx - pw / 2 + 1.2, sy + 0.9, pw - 2.4, 1.4);
    }
  }
  g.restore();
}

// 繪製單一作業席位（空席或有人入座；派遣席附掛三色柱狀燈號）
function ccDrawDesk(g, x, y, w, h, opt) {
  const { label, occ, role, t, idx, busy, accent, light, compact, vac } = opt;
  const lightTint =
    light === 'red'
      ? 'rgba(239,68,68,.18)'
      : light === 'yellow'
        ? 'rgba(250,204,21,.16)'
        : light === 'blue'
          ? 'rgba(56,189,248,.18)'
          : null;
  // 桌面
  g.fillStyle = occ ? '#242c36' : '#181c22';
  g.strokeStyle =
    light === 'red'
      ? '#f87171'
      : light === 'yellow'
        ? '#facc15'
        : light === 'blue'
          ? '#38bdf8'
          : occ
            ? accent
            : 'rgba(255,255,255,.12)';
  g.lineWidth = occ ? 1.25 : 1;
  scRR(g, x - w / 2, y - h / 2, w, h, 4);
  g.fill();
  if (lightTint) {
    g.fillStyle = lightTint;
    scRR(g, x - w / 2, y - h / 2, w, h, 4);
    g.fill();
  }
  g.stroke();
  // 雙螢幕（面向南方人員）
  const mw = w * 0.34,
    mh = compact ? 3.8 : 4.5,
    my = y - h / 2 + 3.2;
  for (const dx of [-w * 0.21, w * 0.21]) {
    g.fillStyle = '#0d1117';
    g.fillRect(x + dx - mw / 2, my, mw, mh);
    if (occ) {
      const pulse = 0.68 + 0.28 * Math.sin(t * 3.5 + idx + dx);
      g.fillStyle =
        light === 'red'
          ? `rgba(248,113,113,${pulse.toFixed(2)})`
          : light === 'yellow'
            ? `rgba(250,204,21,${pulse.toFixed(2)})`
            : light === 'blue'
              ? `rgba(56,189,248,${pulse.toFixed(2)})`
              : role === 'chief'
                ? `rgba(233,161,59,${pulse.toFixed(2)})`
                : role === 'nurse'
                  ? `rgba(93,202,165,${pulse.toFixed(2)})`
                  : `rgba(125,179,232,${pulse.toFixed(2)})`;
      g.fillRect(x + dx - mw / 2 + 1, my + 1, mw - 2, mh - 2);
      // 螢幕投射在桌面上的微光
      g.fillStyle =
        lightTint ||
        (role === 'chief'
          ? 'rgba(233,161,59,.10)'
          : role === 'nurse'
            ? 'rgba(93,202,165,.10)'
            : 'rgba(125,179,232,.10)');
      g.fillRect(x + dx - mw / 2 - 1, my + mh, mw + 2, compact ? 4.5 : 6);
    } else {
      g.fillStyle = 'rgba(255,255,255,.06)';
      g.fillRect(x + dx - mw / 2 + 1, my + 1, mw - 2, mh - 2);
    }
  }
  // 鍵盤與話機
  g.fillStyle = occ ? '#333c48' : '#20252d';
  g.fillRect(x - w * 0.18, y + 0.8, w * 0.36, 3.4);
  g.fillStyle =
    light === 'red'
      ? '#ef4444'
      : light === 'yellow'
        ? '#facc15'
        : light === 'blue'
          ? '#38bdf8'
          : occ && busy
            ? '#e2564f'
            : '#2a313b';
  g.fillRect(x + w * 0.24, y, 4.5, 4.5);

  // 派遣席旁三色柱狀燈號（紅火／黃救／藍護）
  if (role === 'disp') ccDrawStackLight(g, x + w / 2 + 5.2, y, occ ? light || 'off' : 'off', t, idx);

  // 席位後方空椅或入座人員
  const seatOff = compact ? 9.5 : 11;
  if (occ) {
    ccDrawPerson(g, x, y + h / 2 + seatOff, role, t, idx, busy, compact);
    if (busy && Math.sin(t * 5 + idx * 2) > 0.2) {
      g.strokeStyle =
        light === 'red' ? '#f87171' : light === 'yellow' ? '#facc15' : light === 'blue' ? '#38bdf8' : accent;
      g.lineWidth = 1;
      g.globalAlpha = 0.55;
      g.beginPath();
      g.arc(
        x,
        y + h / 2 + seatOff - 1,
        (compact ? 11.5 : 14) + ((t * 14 + idx * 4) % 6),
        Math.PI * 1.15,
        Math.PI * 1.85,
      );
      g.stroke();
      g.globalAlpha = 1;
    }
  } else {
    g.fillStyle = '#1b2028';
    g.strokeStyle = 'rgba(255,255,255,.10)';
    g.lineWidth = 1;
    scRR(g, x - 8, y + h / 2 + 4.5, 16, 8.5, 3.5);
    g.fill();
    g.stroke();
    g.fillStyle = '#232830';
    scRR(g, x - 9, y + h / 2 + 10.5, 18, 3.5, 2);
    g.fill();
  }
  // 席位標籤
  g.font = '600 ' + (compact ? '8.5px ' : '9px ') + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillStyle = occ ? accent : 'rgba(157,154,146,.52)';
  g.fillText(label + (occ ? '' : vac ? '' : '·空'), x, y + h / 2 + (compact ? 19.5 : 23));
  // 出缺牌：有編制、沒人補的派遣席，桌上立一張小牌
  if (!occ && vac) {
    const pw = 15,
      ph = 7.5,
      py = y - h / 2 - ph + 1.5;
    g.fillStyle = 'rgba(233,161,59,.22)';
    g.strokeStyle = 'rgba(233,161,59,.7)';
    g.lineWidth = 0.8;
    scRR(g, x - pw / 2, py, pw, ph, 1.5);
    g.fill();
    g.stroke();
    g.fillStyle = '#f0b55e';
    g.font = '700 5.6px ' + FONT;
    g.textBaseline = 'middle';
    g.fillText('出缺', x, py + ph / 2 + 0.3);
  }
}

// 依案件分類對應三色柱狀燈（火警→紅、救護→藍、救助與其他→黃）
function ccCallLight(inc) {
  const k = KIND[inc.k];
  const cls = k ? k.cls : '';
  if (cls === '火警') return 'red';
  if (cls === '救護') return 'blue';
  return 'yellow';
}

function drawCCView() {
  const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('ccView'));
  if (!cv) return;
  const W = cv.clientWidth || 340,
    H = 252;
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
  const cc = S.cc || { disp: 1, nurse: 0, dispOn: 1, nurseOn: 1 };
  const activeCalls = S.inc.length;
  const hasUrg = S.inc.some((i) => i.req || KIND[i.k].cls === '火警');
  const hasEms = S.inc.some((i) => KIND[i.k].cls === '救護' || i.pm.ohca || i.pm.trap > 0);
  let idleN = 0;
  for (let i = 0; i < S.nst; i++) idleN += S.ix && S.ix.idle ? S.ix.idle[i] : 0;

  // 將現有進線案件依急迫度配對至已聘任的派遣席三色燈號
  const sortedInc = S.inc
    .slice()
    .sort((a, b) => (b.req ? 1 : 0) - (a.req ? 1 : 0) || (a.rev ? 1 : 0) - (b.rev ? 1 : 0) || a.left - b.left);
  let fireN = 0,
    rescN = 0,
    emsN = 0;
  for (const inc of S.inc) {
    const l = ccCallLight(inc);
    if (l === 'red') fireN++;
    else if (l === 'blue') emsN++;
    else rescN++;
  }

  // 室地板與格線
  g.fillStyle = '#10141a';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.035)';
  g.lineWidth = 1;
  for (let x = 16; x < W; x += 20) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 16; y < H; y += 20) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }

  // 外牆邊框
  g.strokeStyle = 'rgba(125,179,232,.25)';
  g.lineWidth = 2;
  g.strokeRect(4, 4, W - 8, H - 8);

  // 北側 119 巨幅勤務電子螢幕牆
  const wx = 12,
    wy = 9,
    ww = W - 24,
    wh = 30;
  g.fillStyle = '#0a0f17';
  g.strokeStyle = hasUrg ? 'rgba(226,86,79,.65)' : 'rgba(125,179,232,.45)';
  g.lineWidth = 1.4;
  scRR(g, wx, wy, ww, wh, 4);
  g.fill();
  g.stroke();
  const seg = ww / 3;
  g.strokeStyle = 'rgba(255,255,255,.08)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(wx + seg, wy + 3);
  g.lineTo(wx + seg, wy + wh - 3);
  g.moveTo(wx + seg * 2, wy + 3);
  g.lineTo(wx + seg * 2, wy + wh - 3);
  g.stroke();
  // 迷你地圖點位（依案件類型著色）
  g.fillStyle = 'rgba(125,179,232,.14)';
  g.fillRect(wx + 5, wy + 4, seg - 10, wh - 8);
  g.strokeStyle = 'rgba(125,179,232,.22)';
  g.lineWidth = 0.7;
  for (let gx = wx + 14; gx < wx + seg - 6; gx += 12) {
    g.beginPath();
    g.moveTo(gx, wy + 4);
    g.lineTo(gx, wy + wh - 4);
    g.stroke();
  }
  for (let gy = wy + 11; gy < wy + wh - 4; gy += 8) {
    g.beginPath();
    g.moveTo(wx + 5, gy);
    g.lineTo(wx + seg - 5, gy);
    g.stroke();
  }
  g.font = '600 7.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillStyle = 'rgba(158,203,242,.65)';
  g.fillText('GIS', wx + 8, wy + 6);
  for (let i = 0; i < Math.min(8, sortedInc.length); i++) {
    const inc = sortedInc[i];
    const l = ccCallLight(inc);
    const ix = wx + 10 + ((inc.id * 23 + 11) % Math.max(12, seg - 20)),
      iy = wy + 8 + ((inc.id * 13 + 5) % (wh - 16));
    g.fillStyle = l === 'red' ? '#ef4444' : l === 'blue' ? '#38bdf8' : '#facc15';
    g.beginPath();
    g.arc(ix, iy, 2.2, 0, TAU);
    g.fill();
  }
  g.font = '600 9.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#eceae3';
  g.fillText('119 勤務指揮態勢牆', wx + ww / 2, wy + 11);
  g.font = '600 8.8px ' + FONT;
  g.fillStyle = activeCalls ? '#e9a13b' : '#5dcaa5';
  g.fillText(activeCalls ? '火 ' + fireN + ' · 救 ' + rescN + ' · 護 ' + emsN : '全市平穩待命', wx + ww / 2, wy + 22);
  g.fillStyle = '#9ecbf2';
  g.fillText('待命 ' + idleN + '/' + S.units.length + ' 輛', wx + seg * 2.5, wy + 11);
  g.fillStyle = '#9d9a92';
  g.fillText('第 ' + S.day + ' 日 ' + gameClock(), wx + seg * 2.5, wy + 22);

  // 區域地板標線：左翼（6 席派遣席）、中央（主管高台）、右翼（2 席護理分流席）
  const leftX = 9,
    leftW = Math.round(W * 0.44),
    midX = Math.round(W * 0.625),
    rightX0 = Math.round(W * 0.76),
    rightW = W - rightX0 - 9,
    rightCx = rightX0 + rightW / 2;

  // 左翼派遣區底色
  g.fillStyle = 'rgba(125,179,232,.045)';
  scRR(g, leftX, 44, leftW, 183, 5);
  g.fill();
  // 中央主管高台地毯
  g.fillStyle = 'rgba(233,161,59,.07)';
  g.strokeStyle = 'rgba(233,161,59,.28)';
  g.lineWidth = 1;
  scRR(g, midX - 34, 88, 68, 86, 6);
  g.fill();
  g.stroke();
  // 右翼護理分流區底色
  g.fillStyle = 'rgba(93,202,165,.045)';
  scRR(g, rightX0, 44, rightW, 183, 5);
  g.fill();

  // 分區標頭字樣
  g.font = '600 8.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillStyle = 'rgba(125,179,232,.8)';
  g.fillText('派遣席 (' + cc.disp + '/6)', leftX + leftW / 2, 47);
  g.fillStyle = 'rgba(233,161,59,.88)';
  g.fillText('指揮科長席', midX, 92);
  g.fillStyle = 'rgba(93,202,165,.8)';
  g.fillText('護理席 (' + cc.nurse + '/2)', rightCx, 47);

  // 1) 左翼 6 席派遣員（2×3 配置，每席右側附三色柱狀燈號）
  const dw = Math.min(40, Math.max(32, leftW * 0.31)),
    dh = 14.5;
  const dCols = [leftX + leftW * 0.24, leftX + leftW * 0.72],
    dRows = [69, 121, 173];
  for (let i = 0; i < 6; i++) {
    const col = i % 2,
      row = i >> 1;
    const occ = i < cc.disp;
    const call = occ && i < sortedInc.length ? sortedInc[i] : null;
    const light = call ? ccCallLight(call) : 'off';
    ccDrawDesk(g, dCols[col], dRows[row], dw, dh, {
      label: '派' + (i + 1),
      occ,
      role: 'disp',
      t,
      idx: i + 1,
      busy: occ && (!!call || (!!cc.dispOn && activeCalls > 0)),
      accent: '#7db3e8',
      light,
      compact: true,
      vac: !occ,
    });
  }

  // 派遣區底部柱燈圖例
  const legY = 219;
  const items = [
    ['#ef4444', '火警'],
    ['#facc15', '救助'],
    ['#38bdf8', '救護'],
  ];
  g.font = '600 8px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  let lx = leftX + 10;
  g.fillStyle = 'rgba(157,154,146,.78)';
  g.fillText('柱燈', lx, legY);
  lx += 22;
  for (const [col, txt] of items) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(lx, legY, 2.7, 0, TAU);
    g.fill();
    g.fillStyle = '#cbd5e1';
    g.fillText(txt, lx + 5, legY);
    lx += 33;
  }

  // 2) 中央指揮科長席（局長坐鎮時在其身後拍板）
  ccDrawDesk(g, midX, 122, Math.min(54, Math.max(46, W * 0.16)), 17, {
    label: '指揮科長',
    occ: true,
    role: 'chief',
    t,
    idx: 0,
    busy: activeCalls > 0,
    accent: '#e9a13b',
  });

  // 3) 右翼 2 席分流護理師（上下兩席，購買即入座）
  const nw = Math.min(48, Math.max(38, rightW * 0.72)),
    nh = 16;
  const nRows = [84, 158];
  for (let i = 0; i < 2; i++) {
    ccDrawDesk(g, rightCx, nRows[i], nw, nh, {
      label: '護' + (i + 1),
      occ: i < cc.nurse,
      role: 'nurse',
      t,
      idx: 10 + i,
      busy: i < cc.nurse && !!cc.nurseOn && hasEms,
      accent: '#5dcaa5',
    });
  }

  ccDrawAmb(g, W, midX, sortedInc, t);
  if (!ccDrawDispatch(g, W, cc, sortedInc, dCols, dRows, midX, t))
    ccDrawTalk(g, W, cc, sortedInc, dCols, dRows, midX, rightCx, nRows, t);

  // 底部狀態列
  g.fillStyle = 'rgba(12,15,20,.9)';
  g.fillRect(5, H - 20, W - 10, 15);
  g.font = '500 9px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#9d9a92';
  g.fillText('在席：指揮科長 1 · 派遣員 ' + cc.disp + '/6 · 護理師 ' + cc.nurse + '/2', 11, H - 12.5);
  g.textAlign = 'right';
  g.fillStyle = cc.dispOn ? '#5dcaa5' : '#e9a13b';
  g.fillText(cc.dispOn ? '自動派遣 運作中' : '自動派遣 已暫停', W - 11, H - 12.5);
}
