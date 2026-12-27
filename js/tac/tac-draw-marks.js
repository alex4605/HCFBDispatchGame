// 樓層平面圖的門窗與現場標示：撒水、氣體偵測、瓦礫、防火門、房門、對外窗、民眾、梯子（由 tac-draw-walls.js 拆出）
'use strict';
/** 撒水頭動作的空間 */
function tacMarkSpk(g, B, G, L, vf, T) {
  // 撒水頭動作的空間：藍色水滴
  if (B.spk && B.spk.ok && vf < B.F)
    for (const n of L.N) {
      const x = tacCel(B, vf, n.c);
      if (!x.spkOn) continue;
      const r = G.r(n.c);
      for (let k = 0; k < 5; k++) {
        const ph = (T * 1.5 + k / 5) % 1;
        g.fillStyle = 'rgba(125,179,232,' + (0.7 * (1 - ph)).toFixed(2) + ')';
        g.beginPath();
        g.arc(
          r[0] + r[2] * (0.15 + 0.7 * (((k * 37 + n.c * 11) % 17) / 17)),
          r[1] + r[3] * (0.15 + ph * 0.7),
          2.2,
          0,
          TAU,
        );
        g.fill();
      }
    }
}
/** 氣體偵測標記 */
function tacMarkGas(g, B, G, L, vf) {
  // 氣體偵測標記：量過的空間角落顯示「偵」，超標為紅色
  if (vf < B.F)
    for (const n of L.N) {
      const x = tacCel(B, vf, n.c);
      if (!x.gm) continue;
      const r = G.r(n.c),
        bad = tacGasBad(x.gm).length;
      g.fillStyle = bad ? '#a8362f' : '#2f5f8a';
      g.fillRect(r[0] + 4, r[1] + r[3] - 20, 20, 16);
      g.fillStyle = '#eceae3';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('偵', r[0] + 14, r[1] + r[3] - 12);
    }
}
/** 氣爆瓦礫 */
function tacMarkRubble(g, B, G, L, vf) {
  // 氣爆瓦礫
  if (vf < B.F)
    for (const n of L.N) {
      const x = tacCel(B, vf, n.c);
      if (!x.rub) continue;
      const r = G.r(n.c);
      for (let k = 0; k < 14; k++) {
        const a = ((n.c * 17 + k * 31) % 97) / 97,
          b = ((n.c * 7 + k * 13) % 89) / 89,
          sz = 6 + ((k * 7) % 9);
        g.fillStyle = k % 3 ? '#5a5048' : '#6e6258';
        g.save();
        g.translate(r[0] + r[2] * (0.1 + 0.8 * a), r[1] + r[3] * (0.1 + 0.8 * b));
        g.rotate(k);
        g.fillRect(-sz / 2, -sz / 3, sz, sz * 0.66);
        g.restore();
      }
      g.fillStyle = 'rgba(233,161,59,.9)';
      g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('瓦礫', r[0] + r[2] / 2, r[1] + r[3] - 4);
    }
}
/** 外牆室外機火 */
function tacMarkExtFire(g, B, G, vf, t, T) {
  // 外牆室外機火
  if (B.ext && B.ext.h > 0 && (vf === B.ext.f || vf === B.ext.f + 1)) {
    const w = tacWinPt(G, B.ext.c, B.ext.side),
      dv = TAC_SDV[B.ext.side],
      up = vf === B.ext.f + 1;
    const fx = w[0] + dv[0] * 14,
      fy = w[1] + dv[1] * 14,
      fr = t * (up ? 0.12 : 0.2) * B.ext.h * (0.85 + 0.2 * Math.sin(T * 9));
    tacFlameGlow(g, fx, fy, fr * 1.8, up ? 0.55 : 1);
    g.fillStyle = '#ff8a6a';
    g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(
      up ? '下層外牆火往上竄' : '室外機火 ' + Math.round(B.ext.h * 100) + '%',
      fx + dv[0] * 30 + (dv[0] ? 0 : 0),
      fy + dv[1] * 22 + (dv[1] ? 0 : -18),
    );
  }
}
/** 防火門（樓梯間） */
function tacMarkFireDoor(g, B, G, vf) {
  // 防火門（樓梯間）：已知樓層才顯示狀態（非火災場景隱藏）
  if (vf < B.F && B.fd && !tacNoFire(B)) {
    g.font = '600 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [key, d] of B.fd) {
      if (d.f !== vf) continue;
      const co = G.ctr(d.o),
        [m0, m1] = tacDoorMid(G, d.s, d.o);
      // 標籤往走廊那側偏一點，避免蓋住樓梯間的文字
      const dl = Math.hypot(co[0] - m0, co[1] - m1) || 1,
        mx = m0 + ((co[0] - m0) / dl) * 12,
        my = m1 + ((co[1] - m1) / dl) * 12;
      const kn = B.fdK.has(vf),
        shut = B.cd.has(key),
        held = B.fdO.has(key) && B.fdO.get(key).w;
      const lb = !kn
        ? '防？'
        : d.t === 'gone'
          ? '拆除'
          : d.t === 'wedge'
            ? '卡住'
            : held
              ? '水帶卡'
              : shut
                ? '防火門'
                : d.t === 'mag'
                  ? '常開'
                  : '開';
      const col = !kn
        ? '#9d9a92'
        : d.t === 'gone' || d.t === 'wedge' || held
          ? '#e2564f'
          : shut
            ? '#d0a050'
            : '#7db3e8';
      g.fillStyle = 'rgba(20,18,16,.85)';
      g.fillRect(mx - 16, my - 7, 32, 14);
      g.strokeStyle = col;
      g.lineWidth = 1.2;
      g.strokeRect(mx - 16, my - 7, 32, 14);
      if (kn && d.t === 'gone') {
        g.setLineDash([2, 2]);
        g.strokeRect(mx - 16, my - 7, 32, 14);
        g.setLineDash([]);
      }
      g.fillStyle = col;
      g.fillText(lb, mx, my + 0.5);
    }
  }
}
/** 水線卡門 */
function tacMarkHoseDoor(g, B, G, vf) {
  // 水線卡門：帶水線通過的門關不起來（侷限失效），門上標示
  if (vf < B.F && B.hoseDoor && B.hoseDoor.size) {
    g.font = '600 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const W2 = B.W * B.W;
    for (const key of B.hoseDoor) {
      if (B.cd.has(key) || Math.floor(key / W2) !== vf || (B.fd && B.fd.has(key))) continue;
      const r = key % W2,
        [mx, my] = tacDoorMid(G, Math.floor(r / B.W), r % B.W);
      g.fillStyle = 'rgba(20,18,16,.85)';
      g.fillRect(mx - 9, my - 7, 18, 14);
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 1.2;
      g.strokeRect(mx - 9, my - 7, 18, 14);
      // 一小段扁平水帶壓在門縫上
      g.strokeStyle = '#d6ae4a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(mx - 6, my + 3);
      g.quadraticCurveTo(mx, my - 5, mx + 6, my + 3);
      g.stroke();
    }
  }
}
/** 房門狀態、開口與餘燼 */
function tacMarkDoors(g, B, G, L, vf, T) {
  // 上鎖的房門（紅叉）、門控位置
  if (vf < B.F) {
    for (const a of L.N)
      for (const bc of tacNb(B, vf, a.c)) {
        if (bc < a.c || tacOpn(B, a.c, bc, vf)) continue;
        const lk = B.lk.has(tacDK(B, vf, a.c, bc)) && !!B.lkK && B.lkK.has(tacDK(B, vf, a.c, bc)),
          dcx = B.dcN && (B.dcN.has(vf * B.W + a.c) || B.dcN.has(vf * B.W + bc));
        if (!lk && !dcx) continue;
        const [mx, my] = tacDoorMid(G, a.c, bc);
        if (lk) {
          g.strokeStyle = '#e2564f';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(mx - 5, my - 5);
          g.lineTo(mx + 5, my + 5);
          g.moveTo(mx + 5, my - 5);
          g.lineTo(mx - 5, my + 5);
          g.stroke();
        }
      }
    for (const x of B.cells) {
      if (x.f !== vf) continue;
      const r = G.r(x.c),
        key = vf * B.W + x.c;
      // 民眾提供的資訊：指稱有人、瓦斯桶、起火點
      if (x.rep && x.srch < 1) {
        g.fillStyle = 'rgba(233,161,59,.9)';
        g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        // 手機上格子窄，寫不下就用短的，免得和隔壁疊在一起
        const [long, short] = x.call ? ['窗邊呼救・' + tacWhyTag(x), '呼救'] : ['民眾指稱有人', '有人？'];
        g.fillText(g.measureText(long).width > r[2] ? short : long, r[0] + r[2] / 2, r[1] + r[3] - (x.gm ? 20 : 6));
      }
      if (B.gasK && !B.gasX && !B.gasOut && vf === B.gasF && x.c === B.gas) {
        const cx2 = r[0] + r[2] - 20,
          cy2 = r[1] + r[3] - 20,
          hot = x.h >= 0.25 || (x.gh || 0) >= 0.3 || (x.h >= 0.12 && !x.wet);
        tacGasCylDraw(g, cx2, cy2, 1, hot ? 'hot' : 'room', T);
      }
      if (B.ocKnown && vf === B.of && x.c === B.oc) {
        if (
          !tacNoFire(B) &&
          (B.peak > 0 || B.cells.some((y) => y.h > 0.02) || (B.ext && B.ext.h > 0) || (B.rf && B.rf.h > 0))
        ) {
          g.fillStyle = 'rgba(255,120,80,.95)';
          g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
          g.textAlign = 'left';
          g.textBaseline = 'top';
          g.fillText('🔥起火點', r[0] + 4, r[1] + 8 + 10 * tacCardK());
        } else if (
          tacNoFire(B) &&
          !B.water &&
          !B.rtf &&
          !B.out &&
          !(B.leak && B.leak.on && B.leak.f === vf && B.leak.c === x.c)
        ) {
          const sck = B.sc && B.sc.k,
            lb = sck === 'pit' ? '⬇人孔入口' : sck === 'lift' ? '🛗受困電梯' : '📍通報位置';
          g.fillStyle = 'rgba(125,179,232,.95)';
          g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
          g.textAlign = 'left';
          g.textBaseline = 'top';
          g.fillText(lb, r[0] + 4, r[1] + 18);
        }
      }
      if (B.dcN && B.dcN.has(key)) {
        g.fillStyle = '#e9a13b';
        g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        g.fillText('門控', r[0] + r[2] / 2, r[1] + r[3] - 4);
      }
      // 餘燼：閃爍的紅點（熱顯像可見）
      if (x.emb && x.h < 0.05) {
        for (let k = 0; k < 4; k++) {
          const a = ((x.c * 7 + k * 13) % 17) / 17,
            b2 = ((x.c * 5 + k * 11) % 13) / 13,
            pu = 0.5 + 0.5 * Math.sin(T * 6 + k * 2);
          g.fillStyle = 'rgba(255,' + ((70 + pu * 60) | 0) + ',30,' + (0.5 + 0.4 * pu).toFixed(2) + ')';
          g.beginPath();
          g.arc(r[0] + r[2] * (0.2 + 0.6 * a), r[1] + r[3] * (0.25 + 0.55 * b2), 2.5 + pu * 1.5, 0, TAU);
          g.fill();
        }
        g.fillStyle = 'rgba(255,140,60,.85)';
        g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
        g.textAlign = 'right';
        g.textBaseline = 'bottom';
        g.fillText('餘燼', r[0] + r[2] - 4, r[1] + r[3] - 4);
      }
      // 垂直排煙：頂樓房間天花板開孔
      if (x.vv) {
        g.fillStyle = 'rgba(7,8,10,.8)';
        g.fillRect(r[0] + r[2] * 0.4, r[1] + r[3] * 0.4, r[2] * 0.2, r[3] * 0.2);
        for (let k = 0; k < 3; k++) {
          const ph = (T * 0.7 + k / 3) % 1;
          g.fillStyle = 'rgba(140,142,148,' + ((1 - ph) * 0.5).toFixed(2) + ')';
          g.beginPath();
          g.arc(r[0] + r[2] / 2, r[1] + r[3] / 2 - ph * r[3] * 0.3, 4 + ph * 8, 0, TAU);
          g.fill();
        }
      }
      // 負壓排煙：窗口掛排風機，把煙往外抽
      if (B.npvS && B.npvS.has(key) && B.L.N[x.c].wins) {
        const w = tacWinPt(G, x.c, B.L.N[x.c].wins[0]),
          dv = TAC_SDV[B.L.N[x.c].wins[0]];
        tacFanDraw(g, w[0] - dv[0] * 6, w[1] - dv[1] * 6, 6.5, Math.atan2(dv[1], dv[0]), T, 'npv');
      }
    }
  }
}
/** 對外窗、窗口冒煙與鐵窗 */
function tacMarkWins(g, B, G, L, vf, T) {
  // 對外窗（各方向）與鐵窗標記（突出式鐵籠／一般平面鐵窗／已剪除）
  for (const n of L.N) {
    if (!n.wins || vf < B.bf || B.out) continue;
    const x = tacCel(B, vf, n.c);
    for (const w of n.wins) {
      const p = tacWinPt(G, n.c, w),
        hz = w === 'n' || w === 's',
        ww = (hz ? G.r(n.c)[2] : G.r(n.c)[3]) * 0.4,
        dv = TAC_SDV[w];
      const rx = hz ? p[0] - ww / 2 : p[0] - 3,
        ry = hz ? p[1] - 3 : p[1] - ww / 2,
        rw = hz ? ww : 6,
        rh = hz ? 6 : ww;
      TAC.hits.push({ t: 'cell', f: vf, c: n.c, x: rx - 4, y: ry - 4, w: rw + 8, h: rh + 8 });
      if (x.v) {
        g.fillStyle = '#07080a';
        g.fillRect(rx, ry, rw, rh);
        // 有正壓送風時，出風口的煙被推出：流速更快、噴得更遠、煙柱更集中
        const pushed = !!B.ppv,
          nP = pushed ? 5 : 3,
          rng2 = pushed ? 52 : 30;
        const puff = tacSmokeCol(x).puff;
        if (x.s > 0.05 || x.h > 0.2)
          for (let k = 0; k < nP; k++) {
            const ph = (T * (pushed ? 1.5 : 0.6) + k / nP) % 1;
            g.fillStyle =
              x.h > 0.5 && k === 0
                ? 'rgba(255,120,40,' + (0.6 * (1 - ph)).toFixed(2) + ')'
                : 'rgba(' + puff + ',' + ((x.s * 0.6 + 0.1) * (1 - ph)).toFixed(3) + ')';
            g.beginPath();
            const spr = pushed ? 0.12 : 0.3;
            g.arc(
              p[0] + dv[0] * ph * rng2 + (hz ? ((k % 3) - 1) * ww * spr : 0),
              p[1] + dv[1] * ph * rng2 + (hz ? 0 : ((k % 3) - 1) * ww * spr),
              (pushed ? 3 : 4) + ph * (pushed ? 11 : 9),
              0,
              TAU,
            );
            g.fill();
          }
      } else {
        g.fillStyle = x.h > 0.3 ? 'rgba(255,160,70,.9)' : '#5d86a8';
        g.fillRect(rx, ry, rw, rh);
      }
      // 鐵窗繪製
      const bar = tacWinBar(B, vf, n.c, w);
      if (bar && bar.type === 'protruding') {
        // 突出式外推鐵籠（禁止架梯）
        const dOut = 9;
        g.strokeStyle = '#e2564f';
        g.lineWidth = 1.6;
        const cx0 = hz ? p[0] - ww * 0.55 : p[0],
          cy0 = hz ? p[1] : p[1] - ww * 0.55,
          cw = hz ? ww * 1.1 : dOut * dv[0],
          ch = hz ? dOut * dv[1] : ww * 1.1;
        g.strokeRect(Math.min(cx0, cx0 + cw), Math.min(cy0, cy0 + ch), Math.abs(cw), Math.abs(ch));
        g.strokeStyle = 'rgba(245,158,11,.7)';
        g.lineWidth = 1;
        g.beginPath();
        for (let k = 1; k <= 3; k++) {
          if (hz) {
            const xx = p[0] - ww * 0.55 + (ww * 1.1 * k) / 4;
            g.moveTo(xx, p[1]);
            g.lineTo(xx, p[1] + dOut * dv[1]);
          } else {
            const yy = p[1] - ww * 0.55 + (ww * 1.1 * k) / 4;
            g.moveTo(p[0], yy);
            g.lineTo(p[0] + dOut * dv[0], yy);
          }
        }
        g.stroke();
        g.fillStyle = '#ff8a6a';
        g.font = '600 ' + 8.5 * tacCardK() + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('鐵籠', p[0] + dv[0] * 15, p[1] + dv[1] * 13);
      } else if (bar && bar.type === 'flat' && !bar.cut) {
        // 一般平面鐵窗（可架梯但須剪除才能入室）
        g.strokeStyle = '#cbd5e1';
        g.lineWidth = 1.4;
        g.beginPath();
        for (let k = 1; k <= 4; k++) {
          if (hz) {
            const xx = rx + (rw * k) / 5;
            g.moveTo(xx, ry - 1);
            g.lineTo(xx, ry + rh + 1);
          } else {
            const yy = ry + (rh * k) / 5;
            g.moveTo(rx - 1, yy);
            g.lineTo(rx + rw + 1, yy);
          }
        }
        g.stroke();
        g.strokeStyle = '#64748b';
        g.lineWidth = 1;
        g.strokeRect(rx - 1, ry - 1, rw + 2, rh + 2);
      } else if (bar && bar.type === 'flat' && bar.cut) {
        // 已剪除的鐵窗殘端
        g.strokeStyle = '#5dcaa5';
        g.lineWidth = 1.8;
        g.beginPath();
        if (hz) {
          g.moveTo(rx, p[1]);
          g.lineTo(rx + 4, p[1]);
          g.moveTo(rx + rw - 4, p[1]);
          g.lineTo(rx + rw, p[1]);
        } else {
          g.moveTo(p[0], ry);
          g.lineTo(p[0], ry + 4);
          g.moveTo(p[0], ry + rh - 4);
          g.lineTo(p[0], ry + rh);
        }
        g.stroke();
      }
    }
  }
}
/** 自行移動與臨窗呼救的民眾 */
function tacMarkCivs(g, B, G, L, vf, t, T) {
  // 未起火樓層自行移動民眾（嚴格遵守迷霧規則：僅臨窗呼救或搜索／進房後顯示）
  for (const cv of B.civs || []) {
    if (cv.f !== vf || cv.state === 'rescued' || cv.state === 'dead' || (!cv.revealed && !cv.atWin)) continue;
    const n2 = L.N[cv.c];
    if (!n2) continue;
    const who = tacCivPerson(B, cv),
      go = cv.state === 'evac';
    if (cv.atWin && n2.wins && n2.wins.length) {
      const ws = cv.winSide || n2.wins[0],
        wp = tacWinPt(G, cv.c, ws),
        dv = TAC_SDV[ws];
      const px = wp[0] - dv[0] * 9,
        py = wp[1] - dv[1] * 9,
        ang = Math.atan2(dv[1], dv[0]);
      tacVicDraw(g, px, py, tacPR(t), ang, {
        pose: who.aid === 'chair' ? 'sit' : 'stand',
        wave: 1,
        ...who,
        chair: who.aid === 'chair' ? 1 : 0,
        T,
      });
      const wv = Math.sin(T * 10) * 4;
      g.strokeStyle = '#fde047';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(px + dv[0] * 4, py + dv[1] * 4);
      g.lineTo(px + dv[0] * 12 + (dv[1] ? wv : 0), py + dv[1] * 12 + (dv[0] ? wv : 0));
      g.stroke();
      if ((T * 2.5) % 1 < 0.75) {
        g.fillStyle = '#fbbf24';
        g.font = '600 ' + 9.5 * tacCardK() + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('👋呼救・' + tacWhyTag(cv), wp[0] + dv[0] * 24, wp[1] + dv[1] * 16);
      }
    } else {
      const ct = G.ctr(cv.c);
      tacVicDraw(g, ct[0] + t * 0.12, ct[1] + t * 0.1, tacPR(t), 0, {
        ...who,
        pose: go || who.aid === 'walker' ? 'stand' : who.aid ? 'sit' : 'crouch',
        chair: who.aid === 'chair' ? 1 : 0,
        walk: go ? Math.sin(T * 8 + who.seed) : 0,
        arms: go ? '' : who.aid === 'walker' ? 'walker' : who.aid ? 'lap' : '',
        T,
      });
      g.fillStyle = '#7dd3fc';
      g.font = '600 ' + 9.5 * tacCardK() + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(cv.state === 'evac' ? '自行離開' : '待救・' + tacWhyTag(cv), ct[0] + t * 0.12, ct[1] + t * 0.1 - 8);
    }
  }
}
/** 雙節梯、雲梯與攻堅梯出入口 */
function tacMarkLadders(g, B, G, vf, t) {
  // 已架設之雙節梯與雲梯固定出入口（各非機器人小組皆可進出）
  for (const l of B.ladders || []) {
    if (vf > l.f || vf < B.bf) continue;
    const wp = tacWinPt(G, l.c, l.side),
      dv = TAC_SDV[l.side],
      isTgt = vf === l.f,
      len = l.kind === 'aerial' ? 40 : l.kind === 'assault' ? 34 : 26;
    const ex = wp[0] + dv[0] * len,
      ey = wp[1] + dv[1] * len,
      nx = -dv[1] * 4.2,
      ny = dv[0] * 4.2,
      hz = l.side === 'n' || l.side === 's';
    g.save();
    g.globalAlpha = isTgt ? 1 : 0.42;
    g.strokeStyle = l.kind === 'aerial' ? '#facc15' : l.kind === 'assault' ? '#60a5fa' : '#e2e8f0';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(wp[0] + nx, wp[1] + ny);
    g.lineTo(ex + nx, ey + ny);
    g.moveTo(wp[0] - nx, wp[1] - ny);
    g.lineTo(ex - nx, ey - ny);
    for (let k = 5; k < len; k += 6) {
      const u = k / len;
      g.moveTo(wp[0] + dv[0] * len * u + nx, wp[1] + dv[1] * len * u + ny);
      g.lineTo(wp[0] + dv[0] * len * u - nx, wp[1] + dv[1] * len * u - ny);
    }
    g.stroke();
    if (isTgt) {
      const bar = tacWinBar(B, l.f, l.c, l.side),
        blocked = !l.ready || (bar && bar.type === 'flat' && !bar.cut);
      if (!blocked) {
        // 固定出入口標示條（翠綠色門檻，一眼識別為全隊可進出的固定出入口）
        g.fillStyle = '#5dcaa5';
        if (hz) g.fillRect(wp[0] - t * 0.16, wp[1] - 3, t * 0.32, 6);
        else g.fillRect(wp[0] - 3, wp[1] - t * 0.16, 6, t * 0.32);
      }
      const tag = blocked
        ? '✂️自動剪鐵窗'
        : l.kind === 'aerial'
          ? '🪜雲梯出入口'
          : l.kind === 'assault'
            ? '🪜攻堅梯'
            : l.pol
              ? '🪜警方借用雙節梯'
              : '🪜雙節梯出入口';
      const ck = tacCardK();
      g.font = '600 ' + 9 * ck + 'px ' + FONT;
      const tw3 = g.measureText(tag).width + 8 * ck,
        mx = ex + dv[0] * 12,
        my = ey + dv[1] * 10;
      g.fillStyle = 'rgba(15,18,22,.88)';
      scRR(g, mx - tw3 / 2, my - 6.5 * ck, tw3, 13 * ck, 3 * ck);
      g.fill();
      g.fillStyle = blocked ? '#f59e0b' : '#5dcaa5';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(tag, mx, my);
    }
    g.restore();
  }
}
