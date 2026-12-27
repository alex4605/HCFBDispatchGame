// 戰術畫面：樓層側欄與滑鼠懸停資訊卡（自 tac-draw-hud.js 拆出）
'use strict';

/** 某層看得到、還沒救出的待救民眾：win 在窗邊呼救、n 總數（沒被發現的不算，不破壞戰場迷霧） */
function tacCivFloor(B, f) {
  let n = 0,
    win = 0;
  for (const v of B.civs || [])
    if (v.f === f && v.state !== 'evac' && v.state !== 'rescued' && v.state !== 'dead' && (v.atWin || v.revealed)) {
      n++;
      if (v.atWin) win++;
    }
  return { n, win };
}

function tacDrawFloorSidebar(g, B, G, vf, T) {
  if (!G.sw || G.sw <= 0) return;
  const slim = G.sw < 90;
  // 樓層概況：桌面為完整側欄，手機窄螢幕縮為精簡 44px 樓層條，不遮蔽平面圖
  const railW = G.sx + G.sw + (slim ? 4 : 10);
  g.fillStyle = '#161615';
  g.fillRect(0, 0, railW, tH);
  if (slim) {
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(railW - 0.5, 0);
    g.lineTo(railW - 0.5, tH);
    g.stroke();
  }
  g.fillStyle = '#9d9a92';
  g.font = (slim ? '10px ' : '11px ') + FONT;
  g.textAlign = slim ? 'center' : 'left';
  g.textBaseline = 'top';
  g.fillText(tacShipWords(B, slim ? '樓層' : '樓層概況'), slim ? G.sx + G.sw / 2 : G.sx, slim ? 5 : 8);
  const ry = G.fy(B.F),
    rh = G.sh - 3;
  if (!B.out) {
    let rmh = 0,
      rms = 0,
      rfTag = '';
    if (B.rfCells)
      for (const x of B.rfCells) {
        rmh = Math.max(rmh, x.h);
        rms = Math.max(rms, x.s);
        if (x.h > 0.04 && !rfTag) rfTag = x.rfKind === 'solar' ? '光電火' : x.rfKind === 'ac' ? '空調火' : '屋頂火';
      }
    const rns = B.sq.filter((q) => q.f === B.F).length;
    g.fillStyle = B.roof ? '#2a2d33' : '#24211d';
    g.fillRect(G.sx, ry, G.sw, rh);
    if (rms > 0.05) {
      g.fillStyle = 'rgba(90,92,98,' + (rms * 0.55).toFixed(2) + ')';
      g.fillRect(G.sx, ry, G.sw, rh);
    }
    if (rmh > 0.05) {
      g.fillStyle = 'rgba(255,' + ((120 - rmh * 70) | 0) + ',40,' + (0.35 + rmh * 0.6).toFixed(2) + ')';
      g.fillRect(G.sx, ry + rh - 4, G.sw * Math.min(1, rmh * 1.2), 4);
    }
    if (vf >= B.F) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.strokeRect(G.sx - 1, ry - 1, G.sw + 2, rh + 2);
    }
    g.fillStyle = rmh > 0.05 ? '#ff8a6a' : '#eceae3';
    g.font = (slim ? '600 10.5px ' : '600 11px ') + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const rty = slim && rh >= 26 ? ry + 9 : ry + rh / 2;
    g.fillText(B.ship ? '頂甲板' : 'RF', G.sx + (slim ? 3 : 4), rty);
    if (rns) {
      g.fillStyle = '#f3c43b';
      g.textAlign = 'right';
      g.font = (slim ? '600 9.5px ' : '600 11px ') + FONT;
      g.fillText(slim ? '●' + rns : '●' + rns + ' 組', G.sx + G.sw - (slim ? 2 : 4), rty);
    }
    if (slim) {
      if (rh >= 26) {
        const badges = [];
        if (rmh > 0.05 || (B.rf && B.rf.h > 0)) badges.push(['火', '#ff8a5a']);
        if (B.roofV) badges.push(['人', '#e9a13b']);
        if (B.roof) badges.push(['排', '#5dcaa5']);
        if (badges.length) {
          g.font = '600 9px ' + FONT;
          g.textAlign = 'left';
          let bx0 = G.sx + 3;
          for (const [bt, bc] of badges) {
            if (bx0 > G.sx + G.sw - 9) break;
            g.fillStyle = bc;
            g.fillText(bt, bx0, ry + rh - 9);
            bx0 += 12;
          }
        }
      }
      TAC.hits.push({ t: 'flr', scr: 1, f: B.F, x: 0, y: ry, w: railW, h: rh });
    } else {
      g.textAlign = 'left';
      g.font = '10px ' + FONT;
      g.fillStyle = rmh > 0.05 || (B.roofV && (T * 2) % 1 < 0.6) ? '#ff8a6a' : '#9d9a92';
      g.fillText(
        (rfTag ? rfTag + ' ' : B.rf && B.rf.h > 0 ? '光電火 ' : '') +
          (B.roof ? '排煙開 ' : '') +
          (B.roofV ? (B.roofS ? '避難 ' + B.roofV : '通報有人') : ''),
        G.sx + (B.ship ? 44 : 26),
        ry + rh / 2,
      );
      TAC.hits.push({ t: 'flr', scr: 1, f: B.F, x: G.sx, y: ry, w: G.sw, h: rh });
    }
  }
  const smk = (v) => (v > 0.7 ? '濃煙' : v > 0.4 ? '中煙' : v > 0.15 ? '薄煙' : '');
  for (let f = 0; f < B.F; f++) {
    const y = G.fy(f),
      h = G.sh - 3;
    let mh = 0,
      ms = 0,
      vic = 0,
      un = 0,
      emb = 0,
      tmax = 25;
    for (let c = 0; c < B.W; c++) {
      const x = tacCel(B, f, c);
      mh = Math.max(mh, x.h);
      ms = Math.max(ms, x.s);
      if (x.srch >= 1) vic += x.vic;
      if (x.ty === 'room' && x.sl < 1) un++;
      if (x.emb) emb++;
      tmax = Math.max(tmax, tacParam(B, x).temp);
    }
    g.fillStyle = f < B.bf ? '#1d1c1a' : '#24211d';
    g.fillRect(G.sx, y, G.sw, h);
    if (ms > 0.05) {
      g.fillStyle = 'rgba(90,92,98,' + (ms * 0.6).toFixed(2) + ')';
      g.fillRect(G.sx, y, G.sw, h);
    }
    if (mh > 0.05) {
      g.fillStyle = 'rgba(255,' + ((120 - mh * 70) | 0) + ',40,' + (0.35 + mh * 0.6).toFixed(2) + ')';
      g.fillRect(G.sx, y + h - 4, G.sw * Math.min(1, mh * 1.2), 4);
    }
    if (f === vf) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.strokeRect(G.sx - 1, y - 1, G.sw + 2, h + 2);
    }
    if (f === B.bf && B.bf) {
      g.strokeStyle = '#5dcaa5';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(G.sx - 2, y + h + 1.5);
      g.lineTo(G.sx + G.sw + 2, y + h + 1.5);
      g.stroke();
    }
    const ns = B.sq.filter((q) => q.f === f).length,
      dn = B.sq.some((q) => q.f === f && q.down);
    const hasHint =
      (f === B.hint && B.cells.some((x) => x.f === f && (x.vic || x.hid) && x.srch < 1)) ||
      B.cells.some((x) => x.f === f && x.rep && x.srch < 1);
    const civ = tacCivFloor(B, f);
    const hasLad = !!(B.ladders && B.ladders.some((l) => l.ready && l.f === f));
    const hasCz = !!(B.cz && B.cz.has(f)),
      hasGone = !!B.gone && f > B.bf;

    if (slim) {
      const twoRow = h >= 26;
      const ty = twoRow ? y + 9 : y + h / 2;
      g.fillStyle = f === B.of && !B.hoax ? (tacNoFire(B) ? '#7db3e8' : '#ff8a6a') : '#eceae3';
      g.font = '600 10.5px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      // 船的層名較長：窄條只寫「駕駛、上住艙」，組數放到下一行
      g.fillText(B.ship ? tacFlr(B, f).replace(/^(.{2,})甲板$/, '$1') : tacFlr(B, f), G.sx + 3, ty);
      if (ns) {
        g.fillStyle = dn && (T * 3) % 1 < 0.5 ? '#ff5a4a' : '#f3c43b';
        g.font = '600 9.5px ' + FONT;
        g.textAlign = 'right';
        g.fillText((dn ? '!' : '●') + ns, G.sx + G.sw - 2, B.ship && twoRow ? y + h - 9 : ty);
      }
      if (twoRow) {
        const dots = [];
        if (hasCz || hasGone) dots.push([hasCz ? '坍' : '缺', '#ff5a4a']);
        if (civ.win) dots.push(['呼', '#fbbf24']);
        if (mh > 0.05) dots.push(['火', '#ff8a5a']);
        else if (emb) dots.push(['燼', '#f08a3c']);
        if (vic || civ.n > civ.win) dots.push(['困', '#ff6a5a']);
        else if (hasHint) dots.push(['人', '#e9a13b']);
        if (hasLad) dots.push(['梯', '#5dcaa5']);
        if (dots.length) {
          g.font = '600 9px ' + FONT;
          g.textAlign = 'left';
          let dx = G.sx + 3;
          for (const [dt, dc] of dots) {
            if (dx > G.sx + G.sw - 9) break;
            g.fillStyle = dc;
            g.fillText(dt, dx, y + h - 9);
            dx += 12;
          }
        }
      }
      TAC.hits.push({ t: 'flr', scr: 1, f, x: 0, y, w: railW, h });
      continue;
    }

    const big = h >= 30,
      ty = big ? y + 11 : y + h / 2;
    g.fillStyle = f === B.of && !B.hoax ? (tacNoFire(B) ? '#7db3e8' : '#ff8a6a') : '#eceae3';
    g.font = '600 11px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(tacFlr(B, f), G.sx + 4, ty);
    if (ns) {
      g.fillStyle = dn && (T * 3) % 1 < 0.5 ? '#ff5a4a' : '#f3c43b';
      g.textAlign = 'right';
      g.fillText((dn ? 'MAYDAY ' : '') + '●' + ns + ' 組', G.sx + G.sw - 4, ty);
    }
    // 摘要：火勢與溫度、煙、受困、未搜索、餘燼
    const parts = [];
    if (hasGone) parts.push(['部分塌落', '#ff8a5a']);
    if (civ.win) parts.push(['👋呼救 ' + civ.win, '#fbbf24']);
    if (mh > 0.05) parts.push(['火 ' + tmax + '°C', '#ff8a5a']);
    else if (ms > 0.15) parts.push([smk(ms), '#b5b2aa']);
    const trap = vic + civ.n - civ.win;
    if (trap) parts.push(['受困 ' + trap, '#ff6a5a']);
    else if (f === B.hint && B.cells.some((x) => x.f === f && (x.vic || x.hid) && x.srch < 1))
      parts.push(['通報有人', '#e9a13b']);
    if (B.cells.some((x) => x.f === f && x.rep && x.srch < 1)) parts.push(['民眾指稱', '#e9a13b']);
    if (hasLad) parts.push(['🪜梯口', '#5dcaa5']);
    if (un && (mh > 0.05 || f === B.hint || ns)) parts.push(['未搜 ' + un, '#7db3e8']);
    if (emb) parts.push(['餘燼 ' + emb, '#f08a3c']);
    if (hasCz) parts.unshift(['坍塌', '#ff5a4a']);
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    let px = big ? G.sx + 4 : G.sx + 30;
    const py = big ? y + h - 12 : y + h / 2;
    for (const pr of parts) {
      const w = g.measureText(pr[0]).width;
      if (px + w > G.sx + G.sw - (big ? 2 : 44)) break;
      g.fillStyle = pr[1];
      g.fillText(pr[0], px, py);
      px += w + 6;
    }
    TAC.hits.push({ t: 'flr', scr: 1, f, x: G.sx, y, w: G.sw, h });
  }
}

function tacDrawHoverCard(g, inc, B, G, L, vf) {
  tacFocusDraw(g, G, vf);
  if (tacDrHover(g, B, G, vf)) return;
  // 空間參數提示框（滑鼠停留或釘選查看的空間，支援 RF 屋頂分區）
  if (TAC.mnu && TAC.mnu.f === vf) {
    const r = G.r(TAC.mnu.c);
    g.strokeStyle = 'rgba(243,196,59,.95)';
    g.lineWidth = 2;
    g.strokeRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
  }
  const hv = TAC.pin && TAC.pin.f === vf ? TAC.pin : TAC.hov;
  if (hv && (vf < B.F || (vf === B.F && B.rfCells))) {
    const h0 =
      TAC.pin && TAC.pin.f === vf
        ? { f: TAC.pin.f, c: TAC.pin.c }
        : TAC.hits.find((h) => h.t === 'cell' && hv.x >= h.x && hv.x <= h.x + h.w && hv.y >= h.y && hv.y <= h.y + h.h);
    if (h0) {
      if (TAC.pin && TAC.pin.f === vf) {
        const pr = G.r(h0.c);
        g.strokeStyle = 'rgba(125,179,232,.9)';
        g.lineWidth = 2;
        g.strokeRect(pr[0] + 2, pr[1] + 2, pr[2] - 4, pr[3] - 4);
      }
      const x = tacCel(B, h0.f, h0.c),
        P = tacParam(B, x),
        n = L.N[h0.c],
        nf = tacNoFire(B),
        oa = tacOpenAir(B, x),
        isRf = h0.f === B.F;
      const nm0 = tacNm(B, h0.f, h0.c),
        kn = !isRf && n.ty === 'room' ? TAC_RK[tacK(B, h0.f, h0.c)].n : '';
      const rows = [[nm0 + (kn && !nm0.includes(kn) ? '　' + kn : ''), '#eceae3']];
      if (tacGone(B, h0.f, h0.c)) {
        rows.push(['樓板已塌落，看下去是地面層的瓦礫', '#ff8a5a'], ['沒有地方可以站，不能派人上來', '#9d9a92']);
      } else if (isRf) {
        rows.push([
          '火勢強度　' + Math.round((x.h || 0) * 100) + '% · 煙量 ' + Math.round((x.s || 0) * 100) + '%',
          x.h > 0.3 ? '#ff6a5a' : x.h > 0.02 ? '#e9a13b' : '#9d9a92',
        ]);
        if (x.rfKind === 'solar')
          rows.push([
            inc.pow >= 2
              ? '✓ 太陽能光電板：電力公司已斷電，可正常射水'
              : '⚡ 帶電限制：未斷電水柱受限（0.28×），建議斷電或滅火器',
            inc.pow >= 2 ? '#5dcaa5' : '#fbbf24',
          ]);
        else if (x.rfKind === 'ac') rows.push(['空調機組：可燃機電負載，燃燒會產生濃煙並波及鄰區', '#e9a13b']);
        else if (x.rfKind === 'tank') rows.push(['蓄水塔區：不燃物理遮蔽，阻擋屋頂橫向延燒（繞行稍慢）', '#7db3e8']);
        else if (x.rfKind === 'stair')
          rows.push([
            '屋頂出入口：' + (B.roof ? '開著，樓梯間往上排煙' : '關著（小組上屋頂就會打開）'),
            B.roof ? '#5dcaa5' : '#9d9a92',
          ]);
        else rows.push(['屋頂空地：露天開放空間，可作為登頂集結或避難區', '#9d9a92']);
        if (x.emb) rows.push(['餘燼未處理（須殘火處理）', '#ff8a5a']);
      } else {
        if (!nf) {
          rows.push(
            [
              '溫度　煙層 ' + P.temp + ' °C · 腰部 ' + P.tlow + ' °C',
              P.temp > 500 ? '#ff6a5a' : P.temp > 150 ? '#e9a13b' : '#9d9a92',
            ],
            ['能見度　' + P.vis + ' m', P.vis < 1 ? '#ff6a5a' : P.vis < 5 ? '#e9a13b' : '#9d9a92'],
            ['燃燒面積　' + P.burn + ' / ' + P.area + ' ㎡', P.burn ? '#ff8a5a' : '#9d9a92'],
            ['含氧量　' + P.o2 + ' %', P.o2 < 14 ? '#ff6a5a' : P.o2 < 18 ? '#e9a13b' : '#9d9a92'],
            [
              '煙層下緣　約 ' + tacLayM(x) + ' m' + (tacLayV(x) < 0.45 ? '（低姿）' : ''),
              tacLayV(x) < 0.25 ? '#ff6a5a' : tacLayV(x) < 0.45 ? '#e9a13b' : '#9d9a92',
            ],
          );
          if (oa)
            rows.splice(rows.length - 1, 1, [
              '露天：煙順' + (B.wind ? B.wind.nm.slice(0, B.wind.nm.indexOf('風') + 1) : '風') + '往下風處飄散',
              '#9d9a92',
            ]);
          else {
            const ws = tacWinSt(B, x, n);
            rows.push(['對外窗戶　' + ws[0], ws[1]]);
          }
        } else {
          if ((B.sc && B.sc.k === 'pit') || P.o2 < 19.5)
            rows.push(['含氧量　' + P.o2 + ' %', P.o2 < 14 ? '#ff6a5a' : P.o2 < 18 ? '#e9a13b' : '#9d9a92']);
          if (!oa && (B.chem || (B.sc && /^(gas|co|ledge|chem|lab)$/.test(B.sc.k)))) {
            const ws = tacWinSt(B, x, n);
            rows.push(['對外窗戶　' + ws[0], ws[1]]);
          }
        }
        const bs = tacRoomBarSummary(B, h0.f, h0.c);
        if (bs) {
          if (bs.hasProt) rows.push(['鐵窗　突出式外推鐵籠（禁止架梯，極度危險）', '#ff6a5a']);
          if (bs.hasFlat) rows.push(['鐵窗　一般平面鐵窗（架設雙節梯／雲梯時自動剪除）', '#f59e0b']);
          if (bs.hasCut && !bs.hasFlat) rows.push(['鐵窗　已剪除（窗口可出入）', '#5dcaa5']);
        }
        const lads = tacLadderAt(B, h0.f, h0.c);
        if (lads.length) {
          const openL = tacLadderOpenAt(B, h0.f, h0.c).length > 0;
          rows.push([
            '固定出入口　' +
              lads.map((l) => (l.kind === 'aerial' ? '直線雲梯' : '雙節梯')).join('／') +
              (openL ? '（各組皆可進出・機器人禁行）' : '（剪除鐵窗中）'),
            openL ? '#5dcaa5' : '#f59e0b',
          ]);
        }
        const visCivs = (B.civs || []).filter(
          (v) =>
            v.f === h0.f &&
            v.c === h0.c &&
            v.state !== 'evac' &&
            v.state !== 'rescued' &&
            v.state !== 'dead' &&
            (v.atWin || v.revealed),
        );
        if (visCivs.length)
          rows.push([
            '待救民眾　' +
              visCivs.length +
              ' 名（' +
              (visCivs.some((v) => v.atWin) ? '臨窗呼救・' : '關門待救・') +
              [...new Set(visCivs.map(tacWhyTag))].join('、') +
              '）',
            '#fbbf24',
          ]);
        {
          let dn = 0;
          for (const o of tacNb(B, h0.f, h0.c)) {
            if (tacOpn(B, h0.c, o, h0.f)) continue;
            const dt2 = tacDoorTxt(B, h0.f, h0.c, o);
            if (!dt2) continue;
            if (++dn > 5) break;
            rows.push(['往' + tacNm(B, h0.f, o) + '：' + dt2[0], dt2[1]]);
          }
        }
        for (const rr of tacWallRows(B, x)) rows.push(rr);
        if (!nf && ((x.char || 0) >= 0.15 || (x.soot || 0) >= 0.35)) {
          const ch = x.char || 0,
            st = x.soot || 0;
          const lb =
            ch >= 0.75
              ? '重度焦炭 ' + Math.round(ch * 100) + '%'
              : ch >= 0.35
                ? '中度炭化 ' + Math.round(ch * 100) + '%'
                : ch >= 0.15
                  ? '輕度燒灼 ' + Math.round(ch * 100) + '%'
                  : '煙燻痕跡 ' + Math.round(st * 100) + '%';
          rows.push(['火場痕跡　' + lb, ch >= 0.6 ? '#c99a78' : '#9d9a92']);
        }
        for (const rr of tacLossRows(x)) rows.push(rr);
        if (!nf && B.fp && B.fp.hotNodes && B.fp.hotNodes.has(h0.f * B.W + h0.c))
          rows.push(['⚠ 通風路徑（Flow Path）：熱煙正被拉往排煙口', '#f08a3c']);
        if (x.gm) {
          const a = Math.round((S.t - x.gm.t) / 60);
          rows.push(['氣體偵測（' + (a ? a + ' 分鐘前' : '剛剛') + '）', '#7db3e8']);
          for (const gk of TAC_GAS)
            rows.push(['　' + gk[1] + '　' + x.gm[gk[0]] + ' ' + gk[2], tacGasCol(gk[0], x.gm[gk[0]])]);
        }
        if (x.rub && B.sc && B.sc.k === 'collapse') {
          const rk = tacRubKind(B, h0.c);
          rows.push(['倒塌型態　' + TAC_RUB_NM[rk] + '：' + TAC_RUB_TIP[rk], '#e9a13b']);
        }
        if (x.emb) rows.push(['餘燼未處理（可能復燃）', '#ff8a5a']);
        if (B.gasK && !B.gasX && !B.gasOut && h0.f === B.gasF && h0.c === B.gas) {
          const hot = x.h >= 0.25 || (x.gh || 0) >= 0.3 || (x.h >= 0.12 && !x.wet);
          rows.push([
            hot ? '🛢️ 桶裝瓦斯（過熱！須先射水降溫再搬離）' : '🛢️ 桶裝瓦斯（已降溫，可執行「搬離瓦斯桶」）',
            hot ? '#ff6a5a' : '#e9a13b',
          ]);
        }
        for (const rr of tacRescRows(B, x)) rows.push(rr);
        for (const rr of tacScRows(B, x)) rows.push(rr);
        if (n.ty === 'room') rows.push([x.sl >= 2 ? '已次級搜索' : x.sl === 1 ? '已初期搜索' : '未搜索', '#7db3e8']);
        if (!nf) {
          if (x.o2 < 13 && x.h > 0.35 && !x.v) rows.push(['⚠ 缺氧悶燒：開口可能爆燃', '#ff6a5a']);
          if (oa) {
            if (x.h > 0.5) rows.push(['⚠ 輻射熱強：下風處與鄰近區域易延燒、飛火', '#ff6a5a']);
          } else if (x.h > 0.7 && x.s > 0.6 && !x.fl && !x.vv) rows.push(['⚠ 閃燃前兆', '#ff6a5a']);
          else if (tacLayV(x) < 0.25 && (x.h > 0.55 || (x.gh || 0) > 0.6) && !x.fl)
            rows.push(['⚠ 煙層下降（滾燃風險）', '#ff6a5a']);
        }
      }
      const showBar = !oa && !nf && !isRf;
      const isMob = tW <= 680;
      g.font = (isMob ? '11px ' : '12px ') + FONT;
      const rowH = isMob ? 15 : 16;
      const rawW = Math.max(isMob ? 150 : 170, ...rows.map((r) => g.measureText(r[0]).width)) + 16 + (showBar ? 38 : 0),
        v = tacCardVr(hv.x, hv.y), // 地圖放大時卡片縮回原本大小
        ck = tacCardK(),
        bw = Math.min(v.x + v.w - v.xl - 12, rawW),
        bh = Math.max(rows.length * rowH + 10, showBar ? 92 : 34);
      let bx = hv.x + 14,
        by = hv.y + 10;
      if (bx + bw > v.x + v.w - 6) bx = hv.x - bw - 10;
      bx = Math.max(v.xl + 6, Math.min(v.x + v.w - bw - 6, bx));
      by = Math.max(v.y + 6, Math.min(v.y + v.h - bh - 6, by));
      g.save();
      g.translate(hv.x * (1 - ck), hv.y * (1 - ck));
      g.scale(ck, ck);
      g.fillStyle = 'rgba(12,12,11,.94)';
      g.fillRect(bx, by, bw, bh);
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = 1;
      g.strokeRect(bx, by, bw, bh);
      g.beginPath();
      g.rect(bx + 1, by + 1, bw - 2, bh - 2);
      g.clip();
      g.font = (isMob ? '11px ' : '12px ') + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      rows.forEach((r, k) => {
        g.fillStyle = r[1];
        g.fillText(r[0], bx + 8, by + 6 + k * rowH);
      });
      if (showBar) tacLayBar(g, bx + bw - 30, by + 18, Math.min(bh - 26, 110), x);
      g.restore();
    }
  }
}
