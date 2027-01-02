// 道路配置畫面：上方的說明與按鈕、下方的防護狀態與風險等級
'use strict';
/** 標題、操作說明與按鈕 */
function tacRoadBar(g, G, W, inc, B, rd) {
  // 上方：說明、範本、縮放；下方：防護狀態與風險等級
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#ecebe3';
  g.font = '600 13px ' + FONT;
  g.fillText(
    (tacRsRd(rd) ? '🛣 ' : '🛣 道路配置｜') +
      (rd.st === 8 ? '隧道' : { city: '市區道路', mtn: '山區道路', fwy: '國道', viaduct: '國道高架' }[rd.k]) +
      ' 速限 ' +
      TAC_RD_VLIM[rd.k] +
      ' km/h' +
      (tacRdNight() ? '・夜間' : '') +
      '｜車流往' +
      (G.sg > 0 ? '左' : '右'),
    12,
    16,
  );
  g.font = '10px ' + FONT;
  g.fillStyle = 'rgba(236,234,227,.6)';
  g.fillText(
    rd.rec === 1
      ? '點事故車上的圓圈排順序；左邊的車道名牌變綠色時，點一下就開放'
      : tacRsRd(rd)
        ? tacRsHint(B, W)
        : W < 600
          ? '拖曳車輛改停車位置，點一下切換斜停；拖曳空白處移動'
          : '拖曳車輛改停車位置（可拖到路肩、封閉車道或對向），點一下車輛切換斜停；拖曳空白處或 A／D 移動，滾輪縮放',
    12,
    34,
  );
  // 手機打開下方面板時地圖只剩一半：先收起按鈕，不然會蓋住事故現場
  if (isMob() && TAC.mPane) {
    TAC.rdBt = 42;
    return;
  }
  let bx = 12,
    by = 48;
  const bh = isMob() ? 32 : 22, // 手指點得到
    // 桌機右欄的「移車與車道」已經有開放車道、拖吊、路肩與結案，圖上不重複放
    side = !isMob() && tacRrOn(inc, B);
  const btn = (lab, id, on, dis) => {
    g.font = '11px ' + FONT;
    const w = g.measureText(lab).width + 16;
    // 窄螢幕：放不下就換行
    if (bx > 12 && bx + w > W - 6) {
      bx = 12;
      by += bh + 4;
    }
    g.fillStyle = on ? 'rgba(93,202,165,.25)' : 'rgba(255,255,255,.06)';
    g.fillRect(bx, by, w, bh);
    g.strokeStyle = on ? 'rgba(93,202,165,.9)' : 'rgba(255,255,255,.25)';
    g.strokeRect(bx + 0.5, by + 0.5, w - 1, bh - 1);
    g.fillStyle = dis ? 'rgba(236,234,227,.3)' : '#ecebe3';
    g.fillText(lab, bx + 8, by + bh / 2);
    if (!dis) (TAC.rdHits ||= []).push({ t: 'btn', id, x: bx, y: by, w, h: bh });
    bx += w + 6;
  };
  // 手機：封路範本、自動配置與開放車道收成一顆，點開才排出來，不佔地圖；恢復交通時要一直開放車道，留在外面
  const fold = isMob(),
    opIn = fold && rd.rec !== 1,
    open1 = () => btn('開放一個車道', 'open1', false, !rd.cl.some((l) => l >= 0)),
    tplN = TAC_RD_TPL[rd.tpl] || '自訂封路',
    cut = (rd.st || 0) > 3, // 土石或坑洞把整條路切斷：只能雙向封閉，也沒有事故車要拖
    tpls = () => {
      if (!cut) for (const k in TAC_RD_TPL) btn(TAC_RD_TPL[k], 'tpl:' + k, rd.tpl === k, k === 'contra' && !rd.opp);
      if (!cut) bx += 8;
      btn('全部自動配置', 'auto', false, false);
      if (opIn && !cut) open1();
    };
  if (fold) btn('🚧 ' + tplN + (TAC.rdTplOp ? ' ▴' : ' ▾'), 'tplop', !!TAC.rdTplOp, false);
  else tpls();
  btn('＋', 'zin', false, false);
  btn('－', 'zout', false, false);
  if (tacRsRd(rd)) {
    btn('看現場', 'near', !tacRsFar(), false);
    btn('看整段路', 'far', tacRsFar(), false);
  } else btn('回到救援現場', 'exit', false, false);
  if (fold && TAC.rdTplOp) {
    bx = 12;
    by += bh + 4;
    tpls();
  }
  // 第二列：破壞器材策略（有人被夾住才需要）、逐步開放、拖吊、路肩
  bx = 12;
  by += bh + 4;
  if (!rd.rec && B.cells.some((x) => x.pin > 0)) {
    for (const k in TAC_RD_TOOL) btn('🔧 ' + TAC_RD_TOOL[k], 'tool:' + k, (rd.tool || 'mix') === k, false);
    bx += 8;
  }
  if (!side && !opIn && !cut) open1();
  if (!side && !cut && !rd.ps)
    btn(
      rd.tow === 3 ? '事故車已移走' : rd.tow ? (rd.tow === 1 ? '拖吊車趕赴中' : '拖吊車已到場') : '叫拖吊車',
      'tow',
      false,
      !!rd.tow,
    );
  if (!side && tacRrOn(inc, B)) {
    const sh = rd.sh ? rd.sh.st : 0;
    if (sh !== 2)
      btn(sh ? tacRdShdN(rd) + (sh === 1 ? '確認中' : '清理中') : '確認' + tacRdShdN(rd), 'rr:chk', false, sh > 0);
    else if (rd.k === 'fwy' || rd.k === 'viaduct')
      btn('路肩供車通行', 'rr:pass', !!rd.shT, !rd.shT && !!tacRrPassWhy(inc, B));
    if (rd.rec === 1) {
      btn('SOP 代排', 'rr:sop', !rd.sopX, false);
      btn('交給警方，結案', 'rr:hand', false, false);
    }
  }
  TAC.rdBt = by + bh;
}
/** 狀態列 */
function tacRoadStatus(g, W, H, inc, rd, R) {
  // 狀態列
  const lvT = ['低', '中', '高'][R.lv];
  const ys = H - 24;
  g.font = '600 12px ' + FONT;
  g.fillStyle = R.lv === 2 ? '#e2564f' : R.lv === 1 ? '#e0a040' : '#5dcaa5';
  const lvS = '二次事故風險：' + (R.n ? lvT + '（車道上 ' + R.n + ' 組）' : '無，沒有人在車道上'),
    lx = 28 + g.measureText(lvS).width;
  g.fillText(lvS, 12, ys);
  g.font = '11px ' + FONT;
  g.fillStyle = 'rgba(236,234,227,.8)';
  const amUp = tacRdUnits(inc).filter((u) => isAmb(u) && rd.pos[u.id] && rd.pos[u.id].x >= -rd.Z),
    mvN = Object.keys(rd.mv || {}).length,
    items = [
      R.tma && !R.blkU
        ? '✓ 屏障：高公局防撞緩衝車'
        : R.blkU
          ? '✓ 屏障車 ' + R.blkU.cs + (Math.abs(rd.pos[R.blkU.id].a || 0) >= 10 ? '（斜停）' : '')
          : '✗ 沒有屏障車',
      R.warnX > rd.Z + 30 ? '✓ 交通錐與導引' : '✗ 上游沒有預警',
      inc.pol === POL_ST.here ? '✓ 警方交管' : inc.pol === POL_ST.going ? '… 警方趕赴中' : '✗ 未請警方',
      mvN ? '… ' + mvN + ' 輛車移車中，停好才算數' : '',
      R.openN ? '⚠ 有車停在開放車道' : '',
      amUp.length ? '⚠ ' + amUp.map((u) => u.cs).join('、') + ' 停在作業區或上游，裝載離場較慢' : '',
      tacRdAllClosed(rd) ? (rd.oc ? '雙向全線封閉' : '本向全線封閉') : '',
      rd.shT ? '路肩供車通行' : '',
      rd.qL > 15 ? '回堵 ' + (rd.qL >= 1000 ? (rd.qL / 1000).toFixed(1) + ' km' : rd.qL + ' m') : '',
      rd.tma === 2 ? (R.blkU ? '✓ 防撞緩衝車' : '') : rd.tma === 1 ? '… 高公局防撞車趕赴中' : '',
      rd.hyd && rd.rec !== 1 ? '油壓：救助車停作業區旁' : '',
    ].filter(Boolean);
  // 由下往上最多兩行（窄螢幕），放不下的省略
  /** @type {string[]} */
  const rows = [''];
  let rw = W - lx - 12;
  for (const t of items) {
    const k = rows.length - 1,
      nx = rows[k] ? rows[k] + '　' + t : t;
    if (g.measureText(nx).width <= rw) rows[k] = nx;
    else if (k < 1) {
      rows.push(t);
      rw = W - 24;
    } else break;
  }
  if (rows.length > 1) {
    g.fillStyle = 'rgba(13,16,21,.88)';
    g.fillRect(0, H - 13, W, 13);
    g.fillStyle = 'rgba(236,234,227,.8)';
  }
  rows.forEach((t, i) => g.fillText(t, i ? 12 : lx, ys + i * 15));
}
