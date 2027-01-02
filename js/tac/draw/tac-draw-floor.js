// 戰術指揮繪製：樓層平面（隔間、牆門、標記、鐵窗、民眾與架梯出入口）；屋頂在 tac-draw-roof.js
'use strict';

/** 房間不會動的底：地板、焦痕與家具 @param {any} g @param {any} B @param {any} G @param {any} n @param {any} x @param {number[]} r @param {number} vf @param {string} kd @param {boolean} burnt 燒毀 */
function tacFloorBase(g, B, G, n, x, r, vf, kd, burnt) {
  const gone = burnt && !n.court; // 露天的天井、卸貨場沒有東西可燒，不算燒毀
  // 焦黑與煙燻分級：燃燒中每一幀只差一點點，分級後存好的圖可以沿用
  const q20 = (/** @type {number} */ v) => Math.round((v || 0) * 20) / 20,
    ch = q20(x.char),
    soot = q20(x.soot),
    empty = gone || (x.fu < 0.3 && ch >= 0.25),
    // 在這裡算才會知道門改在哪裡（隔間打通）
    doors = n.ty === 'stair' ? [] : fnDoors(B, G, vf, n),
    out = Math.max(0, 44 - r[2] / 2); // 窄的空間（天井等），名稱會寫到左右兩邊
  tacSprite(
    g,
    'fl' + vf + ',' + n.c,
    [r, n.ty, n.kind, kd, gone, empty, ch, soot, doors.join(';')].join(),
    [r[0] - out, r[1], r[0] + r[2] + out, r[1] + r[3]],
    (q) => {
      const M = fnScale(Math.min(r[2], r[3]), G.t, n.ty === 'room' ? kd : ''),
        seed = n.c * 7 + vf * 3 + 1,
        st = hsh(fnSite(B) + seed * 31, 53);
      q.fillStyle = fnFloorCol(B, vf, n, { char: ch }, kd, gone);
      q.fillRect(r[0], r[1], r[2], r[3]);
      if (n.court && kd === 'court') return fnCourtDraw(q, r, M, seed, gone);
      if (ch < 0.72) fnFloorPat(q, r, fnFloorOf(B, vf, n, kd), M, seed);
      if (n.ty === 'stair') fnStairDraw(q, r, M);
      tacCharFloor(q, r, n, { char: ch, soot }, n.c * 11 + vf * 5 + 3);
      if (n.ty === 'stair') return;
      const b = Math.max(ch, gone ? 0.9 : empty ? 0.62 : 0, soot * 0.45);
      if (n.ty === 'hall') {
        // 挑空的走廊中間是電扶梯
        if (!n.atr) fnRoomDraw(q, r, fnHallOf(B, vf), Math.floor(st * 9973), b, G.t, doors);
        return;
      }
      if (B.cine && n.c === B.cine.c && vf === B.cine.f) return; // 座位與觀眾由 tacCineDraw 畫
      if (!fnRoomDraw(q, r, kd, Math.floor(st * 9973), b, G.t, doors)) tacFurn(q, r, kd, seed, empty, ch);
    },
    true,
  );
}
/** 這個房間的門口（含通往屋外的），家具不會擋在前面 @param {any} B @param {any} G @param {number} f @param {any} n @returns {number[][]} */
function fnDoors(B, G, f, n) {
  const out = tacNb(B, f, n.c).map((/** @type {number} */ c) => tacDoorMid(G, n.c, c));
  if (f === B.bf) for (const e of B.ents) if (e.n === n.c || e.c === n.c) out.push(tacEDoor(G, e));
  return out.map((/** @type {number[]} */ p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
}
function tacDrawFloorCells(g, inc, B, G, L, vf, t, T, burnt) {
  // 已安全搬離至屋外的桶裝瓦斯
  if (B.gas !== undefined && B.gasOut === 2) {
    const sd = B.gasOutSide || B.arr,
      e = B.ents.find((x) => x.side === sd) || B.ents[0],
      d = tacDoor(G, e.side),
      dv = TAC_SDV[e.side];
    const gx = d[0] + dv[0] * 34 - (dv[0] ? 0 : G.t * 0.65),
      gy = d[1] + dv[1] * 34 - (dv[1] ? 0 : G.t * 0.65);
    tacGasCylDraw(g, gx, gy, 1, 'safe', T);
  }
  // 傷患轉運交接口（歷史性案件：轉送至總覽集中醫療站登記後送）；一般案件的傷患集結處見 tac-stn-spots.js
  const histMedQ = inc && inc.hist ? tacHistTotalMedQueue(inc) : 0;
  if (!G.rs && inc && inc.hist && (B.pts.length || histMedQ > 0 || onScene(inc).some((u) => (u.load || 0) > 0))) {
    const e = B.ents.find((x) => x.side === B.arr) || B.ents[0],
      d = tacDoor(G, e.side),
      dv = TAC_SDV[e.side];
    const bx = d[0] + dv[0] * 34 + (dv[0] ? 0 : G.t * 0.6),
      by = d[1] + dv[1] * 34 + (dv[1] ? 0 : G.t * 0.6);
    g.fillStyle = 'rgba(16,185,129,.18)';
    scRR(g, bx - 44, by - 14, 118, 28, 5);
    g.fill();
    g.strokeStyle = 'rgba(52,211,153,.6)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#a7f3d0';
    g.font = '600 9.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('🚑 轉送總覽醫療站 (' + (histMedQ + B.pts.length) + ')', bx - 38, by);
  }
  // 建物外牆底與 1F 騎樓
  const air = airYard(B);
  // 飛機跨好幾格：鋪面與整架飛機先畫完，再逐格畫火光與受困者
  if (air) airSceneDraw(g, G, B);
  else if (G.rs)
    void 0; // 路面已經由 tacRoadSurface 畫好
  else if (B.out) tacYardBase(g, G, B);
  else if (B.ship) tacShipHull(g, G, B, T);
  else {
    g.fillStyle = '#4a463f';
    g.fillRect(G.bx - 5, G.by - 5, G.bw + 10, G.bh + 10);
    tacArcadeDraw(g, G, B, vf);
  }
  for (const n of L.N) {
    const x = tacCel(B, vf, n.c),
      r = G.r(n.c);
    TAC.hits.push({ t: 'cell', f: vf, c: n.c, x: r[0], y: r[1], w: r[2], h: r[3] });
    const kd = vf < B.F ? tacK(B, vf, n.c) : n.kind;
    if (n.ev) {
      tacLiftDraw(g, B, n, r, vf);
      if (!B.lift) continue;
    } else if (air) tacScPostDraw(g, B, x, r);
    else if (B.out) tacYardCell(g, G, B, n, x, r);
    else {
      tacFloorBase(g, B, G, n, x, r, vf, kd, burnt(x));
      if (B.duct && n.c === B.duct.c) tacDuctDraw(g, B, r, vf);
      if (B.hoist && n.c === B.hoist.c && vf === B.bf) tacHoistDraw(g, B, r);
      if (B.mrow && n.c === B.mrow.c && vf === B.bf) tacMrowDraw(g, B, r);
      if (B.sand) tacSandDraw(g, B, r, n.c);
      if (B.cine && n.c === B.cine.c && vf === B.cine.f) tacCineDraw(g, B, r, burnt(x));
      if (B.T.lay === 'term' && n.ty === 'room') tacTermDraw(g, B, r, kd, vf, n.c, burnt(x), t);
      if (B.pop && n.c === B.pop.c && vf === B.bf) tacPopDraw(g, B, r);
      if (B.barn && !burnt(x)) tacBarnDraw(g, B, r, n.c);
      tacWaterFloor(g, r, x, n.c * 13 + vf * 7 + 2);
      if (B.sc && n.ty === 'room') tacScPostDraw(g, B, x, r);
      if (n.atr) tacAtr(g, r, vf === B.F - 1);
      if (n.sky) tacCourtDraw(g, r, n);
    }
    if (B.fmOn || x.foam) tacFoamCell(g, r, x, n.c * 17 + vf * 5, t);
    if (n.ty === 'stair') {
      g.fillStyle = 'rgba(240,238,232,.9)';
      g.font = '600 11px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      tacHaloTxt(
        g,
        '▲ ' + (vf < B.F - 1 ? tacFlr(B, vf + 1) : B.ship ? '頂甲板' : B.roof ? '屋頂 開' : '屋頂'),
        r[0] + r[2] / 2,
        r[1] + 14,
      );
      tacHaloTxt(
        g,
        vf === B.bf ? '▼ 出口' + (B.bf ? '／' + tacFlr(B, B.bf - 1) : '') : vf > 0 ? '▼ ' + tacFlr(B, vf - 1) : '',
        r[0] + r[2] / 2,
        r[1] + r[3] - 14,
      );
      if (B.sp && !tacNoFire(B)) {
        g.fillStyle = B.sp.on ? '#7db3e8' : '#b5b2a8';
        g.font = '10px ' + FONT;
        tacHaloTxt(g, B.sp.on ? '出水口 ●' : '出水口', r[0] + r[2] / 2, r[1] + r[3] * 0.32);
      }
      // 多座樓梯：編號與攻擊梯／避難梯
      const sts = L.N.filter((m) => m.ty === 'stair');
      if (sts.length > 1) {
        const no = sts.indexOf(n) + 1,
          nf2 = tacNoFire(B),
          ev = !nf2 && (B.evS !== undefined ? n.c === B.evS : !!(B.atkS && B.atkS.size && !B.atkS.has(n.c))),
          atk = !nf2 && !ev && (B.evS !== undefined || (B.atkS && B.atkS.has(n.c)));
        g.font = '600 10px ' + FONT;
        g.fillStyle = atk ? '#e9a13b' : ev ? '#5dcaa5' : 'rgba(236,234,227,.45)';
        const full = no + '號梯' + (atk ? '・攻擊' : ev ? '・避難' : '');
        // 樓梯間窄（手機）時改用短的，不要被牆蓋掉半個字
        tacHaloTxt(
          g,
          g.measureText(full).width <= r[2] - 6 ? full : atk ? '攻擊梯' : ev ? '避難梯' : no + '梯',
          r[0] + r[2] / 2,
          r[1] + r[3] * (r[3] < 90 ? 0.5 : 0.68),
        );
      }
    }
    const lit = air ? airCellRect(G, B, n, r) : r; // 室外飛機旁邊沒有牆：不把整格塗成煙或火的顏色
    if (x.h > 0.02 && lit) {
      g.fillStyle = 'rgba(255,' + ((110 - x.h * 60) | 0) + ',30,' + (x.h * 0.45).toFixed(3) + ')';
      g.fillRect(lit[0], lit[1], lit[2], lit[3]);
    }
    if (x.h > 0.15) {
      const nF = Math.ceil(x.h * 6);
      for (let k = 0; k < nF; k++) {
        const [fx, fy] = tacFlamePt(n.c, lit || r, k),
          fr = t * (0.06 + 0.1 * x.h) * (0.8 + 0.25 * Math.sin(T * 9 + k * 2));
        tacFlameGlow(g, fx, fy, fr * 1.6);
      }
    }
    if (n.ty === 'room') {
      if (x.srch >= 1) {
        if (x.vic > 0) {
          const cols = Math.min(x.vic, x.vic > 2 ? 2 : x.vic),
            rows = Math.ceil(x.vic / cols),
            sc = tacVicSc(t);
          let odd = '';
          for (let k = 0; k < x.vic; k++) {
            const key = tacVicKey(x, k),
              who = tacWho(B, key),
              ps = tacVicPose(B, x, key, who),
              up = /^(sit|stand|crouch)$/.test(ps.pose);
            odd = odd || tacWhoTag(who);
            const ci = k % cols,
              ri = Math.floor(k / cols),
              isBed = ps.pose === 'bed' || ps.pose === 'crib';
            const vx = r[0] + r[2] * (((ci + 0.5) / cols) * 0.68 + 0.16),
              vy = r[1] + r[3] * (rows === 1 ? 0.62 : 0.34 + ((ri + 0.5) / rows) * 0.46);
            const ang = isBed ? 0 : (((n.c * 11 + k * 17) % 5) - 2) * 0.28;
            tacVicDraw(g, vx, vy, up ? tacPR(t) : sc, up ? ang + Math.PI / 2 : ang, { ...who, ...ps, vh: x.vh, T });
          }
          if ((T * 2) % 1 < 0.75) {
            if (x.triT) {
              tacTriDrawTag(g, x, r[0] + r[2] / 2, r[1] + r[3] - 11);
            } else {
              const lb = '受困 ' + x.vic + (x.bedv ? '（臥床 ' + x.bedv + '）' : x.why && !x.comp && !(x.why === 'leg' && odd) ? '（' + TAC_WHY[x.why] + '）' : odd ? '（' + odd + '）' : ''); // prettier-ignore
              const ck = tacCardK();
              g.font = '600 ' + 10 * ck + 'px ' + FONT;
              const tw = g.measureText(lb).width + 8 * ck,
                tx = r[0] + r[2] / 2,
                ty = r[1] + r[3] - 11 * ck;
              g.fillStyle = 'rgba(16,12,12,.82)';
              scRR(g, tx - tw / 2, ty - 7 * ck, tw, 14 * ck, 3 * ck);
              g.fill();
              g.fillStyle = x.vh < 0.5 ? '#ff5a4a' : '#fbbf24';
              g.textAlign = 'center';
              g.textBaseline = 'middle';
              g.fillText(lb, tx, ty);
            }
          }
        }
        if (x.doa) {
          const dcx = r[0] + r[2] * 0.5,
            dcy = r[1] + r[3] * 0.55;
          tacVicDraw(g, dcx, dcy, tacVicSc(t), 0.12, { pose: 'doa', pol: inc.pol >= POL_ST.here, seed: n.c, T });
          if (inc.pol >= POL_ST.here) {
            g.save();
            g.strokeStyle = '#facc15';
            g.lineWidth = 2;
            g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
            g.strokeStyle = '#111827';
            g.setLineDash([4, 4]);
            g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
            g.restore();
            // 警方進入現場：員警守在門側、鑑識人員（白色防護衣）蹲在遺體旁拍照採證
            const ur = tacPR(t),
              VL = tacVicSc(t);
            g.save();
            g.translate(r[0] + Math.max(ur * 1.6, r[2] * 0.16), r[1] + r[3] * 0.3);
            g.rotate(0.5);
            tacRtfOfficer(g, 'patrol', ur * 0.92, { id: n.c + inc.id, step: 0, gun: null });
            g.restore();
            tacForensic(g, dcx + VL * 0.4, dcy - VL * 0.95, ur, T + n.c);
          }
          const dlb = inc.pol >= POL_ST.here ? '明顯死亡・警方保全' : '明顯死亡・待警保全';
          const ck = tacCardK();
          g.font = '600 ' + 9.5 * ck + 'px ' + FONT;
          const dtw = g.measureText(dlb).width + 8 * ck;
          g.fillStyle = 'rgba(15,23,42,.88)';
          scRR(g, dcx - dtw / 2, r[1] + r[3] - 18 * ck, dtw, 14 * ck, 3 * ck);
          g.fill();
          g.fillStyle = inc.pol >= POL_ST.here ? '#facc15' : '#e2e8f0';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(dlb, dcx, r[1] + r[3] - 11 * ck);
        }
        if (!x.vic && !x.doa && !B.wild && !(B.sc && B.out) && !n.court) {
          g.fillStyle = x.sl >= 2 ? 'rgba(105,222,182,.95)' : 'rgba(245,176,72,.95)';
          g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
          g.textAlign = 'left';
          g.textBaseline = 'top';
          const s2 = x.sl >= 2,
            lb = s2 ? '次搜✓' : '初搜';
          // 房間很小時只打勾，不要蓋住半間
          tacHaloTxt(g, g.measureText(lb).width > r[2] * 0.4 ? (s2 ? '✓✓' : '✓') : lb, r[0] + 4, r[1] + 4);
        }
        if (x.sl === 1 && x.s2 > 0 && x.s2 < 1) {
          g.fillStyle = 'rgba(93,202,165,.85)';
          g.fillRect(r[0] + 4, r[1] + r[3] - 6, (r[2] - 8) * x.s2, 3);
        }
      } else {
        if (x.srch > 0) {
          g.fillStyle = 'rgba(125,179,232,.85)';
          g.fillRect(r[0] + 4, r[1] + r[3] - 6, (r[2] - 8) * x.srch, 3);
        }
        g.fillStyle = 'rgba(236,234,227,.34)';
        g.font = '600 ' + Math.max(12, (t * 0.22) | 0) + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('?', r[0] + r[2] / 2, r[1] + r[3] / 2);
      }
      g.fillStyle = 'rgba(236,234,227,.72)';
      g.font = 10 * tacCardK() + 'px ' + FONT;
      g.textAlign = 'right';
      g.textBaseline = 'top';
      if (G.rs && /^(shopf|slope|verge|edge)$/.test(n.kind) && !(x.vic > 0))
        void 0; // 道路現場：路外不是作業的地方，不寫名稱
      else if (B.out) {
        g.textAlign = 'left';
        g.fillStyle = 'rgba(240,238,232,.8)';
        // 左上角已經寫了「初搜」而旁邊放不下名稱時，名稱移到第二行
        const nm = tacYardNm(B, n.c),
          yx = x.srch >= 1 && !x.vic ? 36 : 5,
          tight = yx > 5 && g.measureText(nm).width > r[2] - yx - 4,
          low = tight && r[3] > 32;
        // 連第二行都放不下的小格子（手機的停車格）搜完就不寫名稱，免得只剩一個字母
        if (!tight || low)
          tacHaloTxt(g, tacYardFit(g, nm, r[2] - (low ? 5 : yx) - 4), r[0] + (low ? 5 : yx), r[1] + (low ? 17 : 4));
      } else if (!n.court) {
        // 房間縮得很小（手機、抽屜展開）時：放不下就只留房號，再小連房號也不畫，避免文字疊在一起
        const rmT = B.ship ? '' : tacRm(B, vf, vf < B.bf ? n.bi : n.no),
          kdT = B.ship ? tacShipRm(B, vf, n.c) : TAC_RK[kd].n;
        const rmW = g.measureText(rmT).width;
        const kx = x.srch >= 1 && !x.vic ? 36 : 5;
        const kW = g.measureText(kdT).width;
        if (rmW + 10 <= r[2]) tacHaloTxt(g, rmT, r[0] + r[2] - 5, r[1] + 4);
        if (kx + kW + rmW + 12 <= r[2]) {
          g.textAlign = 'left';
          g.fillStyle = 'rgba(240,238,232,.82)';
          tacHaloTxt(g, kdT, r[0] + kx, r[1] + 4);
        }
      }
    }
    if (x.s > 0.03) {
      const sc = tacSmokeCol(x);
      g.fillStyle = 'rgba(' + sc.base + ',' + (0.12 + (0.68 - 0.2 * sc.w) * x.s).toFixed(3) + ')';
      if (lit) g.fillRect(lit[0], lit[1], lit[2], lit[3]);
      for (let k = 0; k < 3; k++) {
        const ph = (T * 0.15 + k / 3 + n.c * 0.13) % 1;
        g.fillStyle = 'rgba(' + sc.puff + ',' + (x.s * (0.18 + 0.14 * sc.w)).toFixed(3) + ')';
        g.beginPath();
        g.arc(
          r[0] + r[2] * (0.2 + 0.6 * ph),
          r[1] + r[3] * (0.3 + 0.4 * ((k * 0.37 + n.c * 0.21) % 1)),
          t * 0.18,
          0,
          TAU,
        );
        g.fill();
      }
    }
    tacSteamDraw(g, r, x, t, n.c + vf * 31);
  }
}
