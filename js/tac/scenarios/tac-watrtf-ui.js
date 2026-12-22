// 水域與 RTF 場景：結案條件、提示、民眾問答、側欄與繪製
'use strict';

// ===== 結案條件、進度、提示、民眾問答 =====
function tacWatRtfReadyDone(B) {
  if (B.rtf && B.rtf.threats.some((t) => t.state !== 'down')) return false;
  if (B.rtf && B.rtf.pol.some((p) => p.carry > 0)) return false;
  if (B.sq.some((q) => q.bCarry && q.bCarry.length)) return false;
  return true;
}

function tacWatRtfProg(B) {
  if (!B.rtf) return null;
  const totT = B.rtf.threats.length || 1;
  const thP = B.rtf.threats.reduce((a, t) => a + (t.state === 'down' ? 1 : 1 - t.hp), 0) / totT;
  const vicP = B.vtot ? Math.min(1, (B.resc + (B.tx || 0) + (B.noTx || 0)) / (B.vtot * 2)) : 1;
  return Math.min(0.98, 0.55 * thP + 0.45 * vicP);
}

function tacWatRtfDone(B) {
  if (B.water) return '水域搜救完成，所有落水／受困人員均已救出並交由救護處置';
  if (B.rtf)
    return B.rtf.polinj
      ? '警方已控場戒護，衝突傷患均已完成救護處置並後送就醫'
      : B.rtf.mode === 'fist'
        ? '警方已控場排除衝突，RTF 與消防完成救護，所有傷患皆已後送'
        : '警方已排除現場威脅，RTF 與消防搜救完成，所有傷患皆已後送';
  return '';
}

function tacWatRtfHints(inc, B, add) {
  if (B.water && B.water.mode !== 'flood') {
    const v = B.cells.filter((x) => x.vic > 0);
    if (v.some((x) => x.sub) && !B.sq.some((q) => q.ty === 'boat'))
      add(0, '水下失聯者須由救生艇「水面搜救」搜尋，請點擊增援「救生艇」！');
    else if (
      v.some((x) => B.L.N[x.c].water && tacWAdjShore(B, x.c) === null && !B.L.N[x.c].bar && !B.L.N[x.c].tetra) &&
      !B.sq.some((q) => q.ty === 'boat')
    )
      add(1, '落水者位於深水／外海無法岸際拋繩，請加派救生艇。');
    if (B.water.mode === 'swift' && B.water.rise > 0.6)
      add(0, '溪水水位暴漲（' + Math.round(B.water.rise * 100) + '%），沙洲即將淹沒！');
    if (v.some((x) => (B.L.N[x.c].bar || B.L.N[x.c].tetra) && !x.rope))
      add(2, '沙洲／消波塊可由救助組架設「橫渡繩索」，或由救生艇接駁。');
    return;
  }
  if (B.rtf) {
    if (!B.rtf.cleared) {
      const act = B.rtf.threats.filter((t) => t.state !== 'down').length;
      const enr = B.rtf.polQ ? B.rtf.polQ.length : 0;
      add(
        0,
        '現場尚有 ' +
          act +
          (B.rtf.mode === 'fist'
            ? ' 名徒手鬥毆滋事者衝突中（衝突熱區嚴禁消防單獨進入）；快打警力壓制中（'
            : (B.rtf.mode === 'brawl' ? ' 名持械滋事者互毆中' : ' 名武裝威脅活動中') +
              '（紅色熱區嚴禁消防進入）；警力自主壓制中（') +
          B.rtf.pol.length +
          '/' +
          B.rtf.maxPol +
          ' 組' +
          (enr ? '，另有 ' + enr + ' 組馳援途中' : '') +
          '）。',
      );
      if (B.cells.some((x) => x.vic > 0 && tacRtfZone(B, x.f, x.c) === 'warm') && B.rtf.pol.some((p) => !p.rtfQ))
        add(
          1,
          B.rtf.mode === 'fist'
            ? '警戒區有待救傷患，可對消防組下達「編成 RTF」由警戒護進入，或待快打警力控場後接手。'
            : '暖區有待救傷患，可對消防組下達「編成 RTF」由警方武裝護衛進入急救後送。',
        );
    } else if (B.cells.some((x) => x.vic > 0))
      add(
        2,
        B.rtf.mode === 'fist'
          ? '警方已控制現場衝突，請派員協助急救搬運剩餘傷患。'
          : '警方已排除所有威脅，請派員全面入室搜救剩餘傷患。',
      );
  }
}

function tacWatRtfCiv(inc, B, k) {
  if (B.water) {
    if (k === 'open')
      return B.water.mode === 'fishing'
        ? ['浪突然打上來，釣客卡在消波塊回不來！', '海流一直往外帶，不敢直接跳下去救。']
        : B.water.mode === 'swift'
          ? ['上游突然山洪暴漲，溪水一下子就漲起來了！', '有人卡在中間的沙洲上，還有人被沖走！']
          : B.water.mode === 'diveacc'
            ? [
                '我們一起潛水，他剛才在標記點附近沒上來！',
                '海面還看得到一點氣泡，流向往' + (B.water.dir > 0 ? '東' : '西') + '邊帶。',
              ]
            : [
                '有人落水了！水很深，水流往' + (B.water.dir > 0 ? '東' : '西') + '邊流！',
                '剛才還在' + tacNm(B, 0, B.water.lkp) + '附近看到人影。',
              ];
    if (k === 'who') return '落水／受困大概有 ' + B.vtot + ' 個人，請趕快救他們！';
    if (k === 'fire') {
      B.ocKnown = 1;
      return (
        '剛才最後看到落水者在' +
        tacNm(B, 0, B.water.lkp >= 0 ? B.water.lkp : B.oc) +
        '附近，水流往' +
        (B.water.dir > 0 ? '東' : '西') +
        '帶！'
      );
    }
    if (k === 'gas') return '現場沒有化學品或瓦斯外洩，主要是水流湍急與失溫風險。';
    if (k === 'lock') return '岸邊開放通行，沒有上鎖門禁；深水區域切勿徒步涉水。';
    if (k === 'layout') return (B.water.roadSide === 's' ? '南邊' : '北邊') + '有道路和下水坡道可以讓救生艇下水。';
    return '';
  }
  if (B.rtf) {
    if (k === 'open')
      return B.rtf.polinj
        ? ['警方已經把動手的人隔開上銬控制住了，這邊有人受傷流血！', '現場安全了，請救護人員先幫他止血送醫。']
        : B.rtf.mode === 'fist'
          ? ['兩邊人在裡面大打出手，還有人被推倒受傷！', '沒看到帶槍帶刀，已經有人報警叫快打部隊了！']
          : B.rtf.mode === 'brawl'
            ? ['兩邊拿武器在裡面追打互砍，好幾個人倒地流血！', '快打警力跟霹靂小組已經進場壓制了！']
            : B.rtf.mode === 'active'
              ? ['裡面有人持械隨機攻擊，大家都在往外逃！', '好幾個人流血倒在裡面，不敢再進去！']
              : ['裡面有人拿武器跟警察對峙，還有人受傷在裡面！', '警察已經封鎖入口了。'];
    if (k === 'who') return '裡面大概還有 ' + B.cells.reduce((a, x) => a + x.vic, 0) + ' 個人受傷沒出來！';
    if (k === 'fire') {
      B.ocKnown = 1;
      const t = B.rtf.threats.find((x) => x.state !== 'down');
      return !t
        ? B.rtf.mode === 'fist'
          ? '警察說雙方已經被隔開壓制住了。'
          : '警察說威脅已經制伏了。'
        : t.hide
          ? '剛才在' +
            tacNm(B, t.lkpF !== undefined ? t.lkpF : t.f, t.lkpC !== undefined ? t.lkpC : t.c) +
            '附近看到他，後來就不見了，可能躲起來了！'
          : B.rtf.mode === 'fist'
            ? '剛才看到雙方在' + tacNm(B, t.f, t.c) + '徒手扭打成一團！'
            : '剛才看到嫌犯在' + tacNm(B, t.f, t.c) + '一帶！';
    }
    if (k === 'gas')
      return B.rtf.mode === 'fist'
        ? '沒有火警或氣體外洩，現場主要是多人徒手鬥毆推擠危險。'
        : B.rtf.mode === 'brawl'
          ? '沒有聽說有火或氣體外洩，主要是雙方持械追打危險。'
          : '沒有聽說有火或氣體外洩，主要是嫌犯持有武器。';
    if (k === 'lock') return '入口由警方封鎖管制，沒有上鎖。';
    if (k === 'layout') return '這棟共 ' + (B.F - B.bf) + ' 層樓，入口與樓梯可直接通行。';
    return '';
  }
  return undefined;
}

// ===== 側欄狀態區塊 & 懸停資訊 =====
function tacWatRtfHTML(inc, B) {
  if (B.water) {
    const W = B.water,
      dirN = W.dir > 0 ? '向東 →' : '← 向西',
      flowN = W.flow >= 0.75 ? '急流' : W.flow >= 0.5 ? '中強流' : '緩流';
    const subN = B.cells.filter((x) => x.sub).length,
      ropeN = W.ropes.length;
    let h =
      '<div class="tac-box" style="border-color:#2c7ea8"><div class="tac-bh" style="color:#7dd3fc">🌊 水域救助態勢</div>';
    h +=
      '<div class="sub">流速：<b>' +
      flowN +
      '</b>（' +
      dirN +
      '）' +
      (W.mode === 'swift' ? '｜水位：<b>' + Math.round(W.rise * 100) + '%</b>' : '') +
      '</div>';
    if (subN)
      h += '<div class="sub" style="color:#fbbf24">⚠ 水下失聯待搜：' + subN + ' 名（請派救生艇「水面搜救」）</div>';
    if (ropeN) h += '<div class="sub" style="color:#86efac">🪢 已架設橫渡繩索：' + ropeN + ' 條</div>';
    h += '</div>';
    return h;
  }
  if (B.rtf) {
    const R = B.rtf,
      act = R.threats.filter((t) => t.state !== 'down');
    const cnt = { patrol: [0, 0], swat: [0, 0], npasog: [0, 0], infantry: [0, 0], reserve: [0, 0], marine: [0, 0] };
    let nEng = 0,
      nSt = 0,
      nSw = 0,
      nAid = 0;
    for (const p of R.pol) {
      if (!cnt[p.tier]) cnt[p.tier] = [0, 0];
      cnt[p.tier][0]++;
      cnt[p.tier][1] += p.n;
      if (p.state === 'engage') nEng++;
      else if (p.state === 'standoff') nSt++;
      else if (p.state === 'sweep') nSw++;
      else if (p.state === 'aid' || p.state === 'carry') nAid++;
    }
    const locked = B.sq.filter((q) => q.rtfLock);
    const swN = R.swept ? R.swept.size : 0,
      swT = R.sweepTot || 0;
    let h =
      '<div class="tac-box" style="border-color:' +
      (R.cleared ? '#2e7d57' : '#c94b6b') +
      '"><div class="tac-bh" style="color:' +
      (R.cleared ? '#86efac' : '#fda4af') +
      '">🛡️ ' +
      (R.mode === 'fist' ? '街頭快打控場＋RTF 聯合救護' : '高危 RTF 聯合戒護') +
      '</div>';
    h += portraitRtfHTML(inc, B, { compact: 1 });
    h +=
      '<div class="sub">' +
      (R.mode === 'fist' ? '現場衝突：' : '威脅狀態：') +
      (R.cleared
        ? '<b style="color:#86efac">' + (R.mode === 'fist' ? '已控場平息（全區開放）' : '全數排除（冷區開放）') + '</b>'
        : '<b style="color:#fb7185">' +
          act.length +
          ' 名活動中</b>（' +
          act
            .map((t) =>
              t.seen
                ? tacNm(B, t.f, t.c) + (t.state === 'pinned' ? '・壓制中' : '')
                : 'LKP ' +
                  tacNm(B, t.lkpF !== undefined ? t.lkpF : t.f, t.lkpC !== undefined ? t.lkpC : t.c) +
                  '・未目視',
            )
            .join('、') +
          '）') +
      '</div>';
    if (R.cleared && swT && R.mode !== 'fist')
      h +=
        '<div class="sub" style="color:' +
        (R.sweepDone ? '#86efac' : '#93c5fd') +
        ';margin-top:2px">🔍 逐室清場：<b>' +
        (R.sweepDone ? '全棟已淨空（' + swT + '/' + swT + '）' : swN + ' / ' + swT + ' 室（特勤清場中）') +
        '</b></div>';
    const hasMil = cnt.infantry[0] || cnt.reserve[0] || cnt.marine[0];
    h +=
      '<div class="sub" style="margin-top:3px">' +
      (hasMil ? '自主警軍聯防' : R.mode === 'fist' ? '自主快打警力' : '自主警力') +
      '（' +
      R.pol.length +
      '/' +
      R.maxPol +
      ' 組，' +
      (hasMil ? '警政與國軍自主調度' : '警方自動調度') +
      '）：</div>';
    h +=
      R.mode === 'fist'
        ? '<div class="sub" style="color:#93c5fd">・轄區快打員警：' +
          cnt.patrol[0] +
          ' 組（' +
          cnt.patrol[1] +
          '人，盾牌・警棍・辣椒水）</div>'
        : '<div class="sub" style="color:#93c5fd">・員警：' +
          cnt.patrol[0] +
          ' 組（' +
          cnt.patrol[1] +
          '人）　霹靂：' +
          cnt.swat[0] +
          ' 組（' +
          cnt.swat[1] +
          '人）　NPASOG：' +
          cnt.npasog[0] +
          ' 組（' +
          cnt.npasog[1] +
          '人）' +
          (cnt.marine[0] ? '　陸戰隊特勤：' + cnt.marine[0] + ' 組（' + cnt.marine[1] + '人）' : '') +
          '</div>';
    if (cnt.infantry[0] || cnt.reserve[0]) {
      const mBits = [];
      if (cnt.infantry[0]) mBits.push('步兵班：' + cnt.infantry[0] + ' 班（' + cnt.infantry[1] + '人・悍馬車）');
      if (cnt.reserve[0]) mBits.push('後備步兵班：' + cnt.reserve[0] + ' 班（' + cnt.reserve[1] + '人・悍馬車）');
      h += '<div class="sub" style="color:#bef264">・🪖 ' + mBits.join('　') + '</div>';
    }
    const actBits = [];
    if (nEng) actBits.push((R.mode === 'fist' ? '隔開壓制 ' : '交火 ') + nEng);
    if (nSt) actBits.push('對峙 ' + nSt);
    if (nSw) actBits.push('清場 ' + nSw);
    if (nAid) actBits.push('急救搬運 ' + nAid);
    if (actBits.length)
      h += '<div class="sub" style="color:#cbd5e1;margin-top:2px">現場動作：' + actBits.join('｜') + '</div>';
    if (R.civs && R.civs.length) {
      const nRun = R.civs.filter((c) => c.state === 'active' && c.role === 'run').length;
      const nHide = R.civs.filter((c) => c.state === 'hiding').length;
      const nFgt = R.civs.filter((c) => c.state === 'fighting').length;
      const cBits = [];
      if (nRun) cBits.push('🏃逃離 ' + nRun);
      if (nHide) cBits.push('🫣躲藏 ' + nHide);
      if (nFgt) cBits.push('✊反擊 ' + nFgt);
      if (R.civEscaped) cBits.push('✓疏散 ' + R.civEscaped);
      if (cBits.length)
        h += '<div class="sub" style="color:#a7f3d0;margin-top:2px">民眾動態：' + cBits.join('｜') + '</div>';
    }
    if (R.polWounded || R.ffWounded) {
      const wBits = [];
      if (R.polWounded) wBits.push('警員負傷 ' + R.polWounded);
      if (R.ffWounded) wBits.push('消防負傷 ' + R.ffWounded);
      h += '<div class="sub" style="color:#fca5a5;margin-top:2px">⚠ 執勤負傷：' + wBits.join('｜') + '</div>';
    }
    if (locked.length)
      h +=
        '<div class="sub" style="color:#fde047;margin-top:3px">🔒 RTF 隨警任務中：' +
        locked.map((q) => q.cs).join('、') +
        '</div>';
    h += '</div>';
    return h;
  }
  return '';
}

const TAC_POL_ST = {
  cordon: '圍堵警戒',
  intel: '情資蒐集',
  advance: '搜索推進',
  search: '進房搜索',
  standoff: '持槍對峙',
  breach: '破門攻堅',
  engage: '交火壓制',
  escort: 'RTF 護衛',
  sweep: '逐室清場',
  aid: '現場急救',
  carry: '搬運傷患',
  clear: '淨空警戒',
};

function tacWatRtfRows(B, x) {
  const out = [];
  if (B.water) {
    const n = B.L.N[x.c];
    out.push([
      '地形　' +
        (n.water
          ? n.bar
            ? '溪中沙洲（水域）'
            : n.tetra
              ? '消波塊群（水域）'
              : '水域・' + TAC_RK[n.kind].n
          : '乾燥岸際'),
      '#7dd3fc',
    ]);
    if (x.rope) out.push(['橫渡繩索　已架設（人員可安全通行）', '#86efac']);
    if (x.sub) out.push(['水下目標　LKP 失聯點（須救生艇水面搜救）', '#fbbf24']);
    if (x.drift) out.push(['水流漂移　落水者隨水流漂移中', '#fbbf24']);
  }
  if (B.rtf) {
    const z = tacRtfZone(B, x.f, x.c);
    out.push([
      '安全區域　' +
        (z === 'hot'
          ? B.rtf.mode === 'fist'
            ? '🔴 衝突熱區（徒手互毆・禁入）'
            : '🔴 熱區（威脅活動・禁入）'
          : z === 'warm'
            ? '🟡 暖區（須編成 RTF 隨警進入）'
            : '🟢 冷區（可一般搜救）'),
      z === 'hot' ? '#fb7185' : z === 'warm' ? '#fbbf24' : '#86efac',
    ]);
    if (B.rtf.swept && B.rtf.swept.has(x.f * B.W + x.c)) out.push(['警方清場　✓ 已逐角搜索確認淨空', '#86efac']);
    if (x.polRep && x.vic > 0)
      out.push([
        '警方通報　已通報指揮中心倒地 ' + x.vic + ' 名' + (x.polInj ? '（含負傷警員 ' + x.polInj + ' 名）' : ''),
        x.polInj ? '#fca5a5' : '#93c5fd',
      ]);
    const cs = (B.rtf.civs || []).filter(
      (cv) => cv.f === x.f && cv.c === x.c && cv.state !== 'escaped' && cv.state !== 'down',
    );
    if (cs.length) {
      const rN = cs.filter((c) => c.state === 'active').length,
        hN = cs.filter((c) => c.state === 'hiding').length,
        fN = cs.filter((c) => c.state === 'fighting').length;
      const parts = [];
      if (rN) parts.push('逃離中 ' + rN);
      if (hN) parts.push('躲藏中 ' + hN);
      if (fN) parts.push('反擊中 ' + fN);
      out.push(['可行動民眾　' + parts.join('、'), fN ? '#fbbf24' : '#a7f3d0']);
    }
    const ts = B.rtf.threats.filter((t) => t.f === x.f && t.c === x.c && (t.seen || t.state === 'down')); // 未目視（含躲藏）不洩漏真實位置
    if (ts.length)
      out.push([
        '威脅　' +
          ts
            .map(
              (t) =>
                t.nm + (t.state === 'down' ? '（已制伏）' : t.state === 'pinned' ? '（警方壓制中）' : '（活動中）'),
            )
            .join('、'),
        ts.some((t) => t.state !== 'down') ? '#fb7185' : '#94a3b8',
      ]);
    const ps = B.rtf.pol.filter((p) => p.f === x.f && p.c === x.c);
    if (ps.length)
      out.push([
        '現場警力　' + ps.map((p) => p.cs + '（' + p.n + '人・' + (TAC_POL_ST[p.state] || '警戒') + '）').join('、'),
        '#93c5fd',
      ]);
  }
  return out;
}

// ===== 2D 畫面繪製（水域地形＋流向＋LKP＋橫渡繩；RTF 熱暖冷區＋威脅＋自主警力＋護衛連線） =====
function tacWatRtfDraw(g, G, B, n, x, r, k, dark, rnd) {
  if (!B.water || !k) return false;
  const t = G.t || 0;
  const colMap = {
    bank: '#4c5548',
    launch: '#5e6770',
    pier: '#5a5e63',
    bar: '#8d7e5e',
    tetra: '#566573',
    shallow: '#216b85',
    rapid: '#185f8a',
    deep: '#103f66',
    eddy: '#0d3356',
    surf: '#1f6e8c',
    sea: '#0e3b5e',
    reef: '#10465e',
  };
  g.fillStyle = dark ? '#0c1824' : colMap[k] || '#164c72';
  g.fillRect(r[0], r[1], r[2], r[3]);
  if (n.water && !n.bar && !n.tetra) {
    // 水波紋動畫（依流向移動）
    const dir = B.water.dir || 1,
      spd = (B.water.flow || 0.4) * 18;
    g.strokeStyle = n.swift || n.surf ? 'rgba(186,230,253,.32)' : 'rgba(125,211,252,.2)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const yy = r[1] + r[3] * (0.22 + i * 0.28);
      const off = (((t * spd * dir + i * 17) % 22) + 22) % 22;
      g.beginPath();
      for (let xx = r[0] - 22 + off; xx < r[0] + r[2] + 10; xx += 22) {
        g.moveTo(Math.max(r[0], xx), yy);
        g.quadraticCurveTo(Math.min(r[0] + r[2], xx + 6), yy - 2.5, Math.min(r[0] + r[2], xx + 12), yy);
      }
      g.stroke();
    }
    if (k === 'eddy') {
      g.strokeStyle = 'rgba(147,197,253,.35)';
      g.lineWidth = 1.3;
      const cx = r[0] + r[2] / 2,
        cy = r[1] + r[3] / 2,
        rr = Math.min(r[2], r[3]) * 0.26;
      g.beginPath();
      g.arc(cx, cy, rr, t * 1.6, t * 1.6 + Math.PI * 1.4);
      g.stroke();
    }
  } else if (k === 'bar') {
    // 溪中沙洲（暴漲時水位漫上變藍）
    const flood = B.water.rise || 0;
    g.fillStyle = flood > 0.7 ? '#3b6978' : '#9c8c69';
    g.beginPath();
    g.ellipse(r[0] + r[2] / 2, r[1] + r[3] / 2, r[2] * (0.42 - flood * 0.12), r[3] * (0.38 - flood * 0.1), 0, 0, TAU);
    g.fill();
  } else if (k === 'tetra') {
    // 幾何消波塊
    g.fillStyle = '#78828c';
    g.strokeStyle = '#3c434a';
    g.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const px = r[0] + r[2] * (0.22 + (i % 2) * 0.52),
        py = r[1] + r[3] * (0.28 + Math.floor(i / 2) * 0.44),
        sz = Math.min(r[2], r[3]) * 0.15;
      g.beginPath();
      g.moveTo(px, py - sz);
      g.lineTo(px + sz, py + sz * 0.8);
      g.lineTo(px - sz, py + sz * 0.8);
      g.closePath();
      g.fill();
      g.stroke();
    }
  } else if (k === 'launch') {
    // 下水坡道斜線標記
    g.strokeStyle = 'rgba(250,204,21,.45)';
    g.lineWidth = 1.5;
    for (let yy = r[1] + 6; yy < r[1] + r[3] - 4; yy += 6) {
      g.beginPath();
      g.moveTo(r[0] + 8, yy);
      g.lineTo(r[0] + r[2] - 8, yy);
      g.stroke();
    }
  }
  return true;
}

function tacWatRtfOverlay(g, G, B, vf, T) {
  const t = T || 0;
  // 水域疊加層：流向箭頭、橫渡繩索、LKP 漣漪圈
  if (B.water && vf === 0) {
    const W = B.water;
    // 橫渡繩索
    for (const rp of W.ropes) {
      const pa = G.ctr(rp.a),
        pb = G.ctr(rp.b);
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 2.6;
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(pa[0], pa[1]);
      g.lineTo(pb[0], pb[1]);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(pa[0], pa[1], 3.5, 0, TAU);
      g.arc(pb[0], pb[1], 3.5, 0, TAU);
      g.fill();
      g.restore();
    }
    // 流向指示箭頭
    const waterN = B.L.N.filter((n) => n.water && !n.bar && !n.tetra);
    if (waterN.length) {
      g.save();
      g.strokeStyle = 'rgba(186,230,253,.55)';
      g.fillStyle = 'rgba(186,230,253,.55)';
      g.lineWidth = 1.6;
      for (let i = 0; i < waterN.length; i += 2) {
        const p = G.ctr(waterN[i].c),
          d = W.dir || 1;
        g.beginPath();
        g.moveTo(p[0] - 10 * d, p[1] - 8);
        g.lineTo(p[0] + 10 * d, p[1] - 8);
        g.stroke();
        g.beginPath();
        g.moveTo(p[0] + 10 * d, p[1] - 8);
        g.lineTo(p[0] + 5 * d, p[1] - 11);
        g.lineTo(p[0] + 5 * d, p[1] - 5);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    // LKP 與水下失聯脈動圈
    for (const x of B.cells)
      if (x.sub || (x.c === W.lkp && W.sub)) {
        const p = G.ctr(x.c),
          pulse = (t * 1.2) % 1;
        g.save();
        g.strokeStyle = 'rgba(251,191,36,' + (1 - pulse) * 0.9 + ')';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p[0], p[1], 8 + pulse * 16, 0, TAU);
        g.stroke();
        g.fillStyle = '#fde047';
        g.font = '700 10px ' + FONT;
        g.textAlign = 'center';
        g.fillText('LKP', p[0], p[1] - 10);
        g.restore();
      }
    return;
  }
  if (B.rtf) tacRtfOverlay(g, G, B, vf, t);
}

registerTacScenario({
  id: 'watrtf',
  priority: 60,
  lay: tacWatRtfLay,
  init: tacWatRtfInit,
  step: tacWatRtfStep,
  can: tacWatRtfCan,
  refuse: tacWatRtfRefuse,
  order: tacWatRtfOrder,
  task: (inc, B, q, k, cl, dt) => {
    if (k === 'bsrch' || k === 'throw' || k === 'trv' || k === 'rtf') {
      tacWatRtfTask(inc, B, q, k, cl, dt);
      return true;
    }
    return false;
  },
  outside: tacWatRtfOutside,
  next: (B, q) => (B.water ? tacWatRtfNext(B, q) : undefined),
  ai: tacWatRtfAI,
  readyDone: tacWatRtfReadyDone,
  prog: tacWatRtfProg,
  done: tacWatRtfDone,
  hints: tacWatRtfHints,
  civ: tacWatRtfCiv,
  sideHTML: tacWatRtfHTML,
  rows: tacWatRtfRows,
  draw: tacWatRtfDraw,
  overlay: tacWatRtfOverlay,
});
