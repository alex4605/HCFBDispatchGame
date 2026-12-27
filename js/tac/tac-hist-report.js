// 歷史案件：警示、結案報告、紀錄與案件啟動
'use strict';

// 總覽與聯訪處側欄頂部：聯訪記者會決策卡 ＋ 聯訪突發事件卡 ＋ 分區 AI 緊急求助橫幅
/** @param {any} inc @param {boolean} [ov] 總覽：求助已經在最上面的「下一步」，不重複列 */
function tacHistOpsAlertsHTML(inc, ov) {
  const H = tacHistEnsure(inc);
  const E = tacHistEvEnsure(inc);
  if (!H || !E) return '';
  let h = '';
  if (E.press) {
    const P = E.press;
    h +=
      '<div class="tdec th-alert-amber">' +
      '<b>' +
      esc(P.title) +
      '</b><div class="sub">' +
      esc(P.desc) +
      '</div>' +
      P.opts
        .map(
          (o, i) =>
            '<button data-thpress="' +
            i +
            '">' +
            (i + 1) +
            '. ' +
            esc(o[0]) +
            '<span>' +
            esc(o[1]) +
            '</span></button>',
        )
        .join('') +
      '</div>';
  }
  if (E.mediaInc) {
    const MI = E.mediaInc;
    h +=
      '<div class="tdec th-alert-violet">' +
      '<b>' +
      esc(MI.title) +
      '</b><div class="sub">' +
      esc(MI.desc) +
      '</div>' +
      MI.opts
        .map(
          (o, i) =>
            '<button data-thminc="' + i + '">' + (i + 1) + '. ' + esc(o[0]) + '<span>' + esc(o[1]) + '</span></button>',
        )
        .join('') +
      '</div>';
  }
  if (E.escSec >= 0 && !ov) {
    const Bs = tacHistBoards(inc);
    const B = Bs[E.escSec];
    if (B) {
      h +=
        '<div class="th-esc"><div><b>📣 分區指揮官求助 · ' +
        String.fromCharCode(65 + E.escSec) +
        ' 區（' +
        esc(tacHistSecShort(inc, B)) +
        '）</b><span>' +
        esc(E.escWhy) +
        '</span></div><button data-thtake="' +
        E.escSec +
        '" class="th-btn-take">⚔ 立即接管</button></div>';
    }
  }
  return h;
}

// ===== 歷史性案件戰區總指揮 AAR 評分（第五維 sc.hist ＋ 檢討 ＋ 全戰區彙總） =====
function tacHistReport(inc, B, sc, notes) {
  const H = tacHistEnsure(inc);
  const E = tacHistEvEnsure(inc);
  if (!H || !E) return null;
  const Bs = tacHistBoards(inc);
  // 底分不送：什麼都不做只有及格邊緣，站點、動線、遺體安置與輿情各自加減
  let hs = 48;
  const R = H.routes && H.routes.metrics;
  const oneWayOk = !!(R && R.validIn && R.validOut && R.overlaps.length === 0);
  const sepEvac = oneWayOk || !!(H.evacSide && H.evacSide !== H.stageSide);
  if (oneWayOk) {
    const auto = !!(H.routes && H.routes.auto);
    hs += auto ? 5 : 12;
    notes.push(
      auto
        ? '單向分離進出場動線由智慧配置代勞（' + R.status + '）：是穩妥解，但總指揮自己依現場調整才拿得到滿分'
        : '✓ 手拉單向分離進出場救護動線（' + R.status + '），大傷後送效率優異',
    );
  } else if (R && R.overlaps && R.overlaps.length > 0) {
    hs -= 6;
    notes.push('進出場救護路線存在 ' + R.overlaps.length + ' 格重疊交錯，造成救護車動線打結');
  } else if (sepEvac) {
    hs += 10;
    notes.push('✓ 劃設獨立救護引導後送路線（' + TAC_SDN[H.evacSide] + '側），大傷後送流暢');
  } else if (!H.evacSide) {
    hs -= 5;
    notes.push('未指定救護引導後送路線，建議於總指揮總覽規劃進出場單向動線');
  } else {
    notes.push('救護後送路線與集結區設於同側，建議分流以減少擁擠');
  }
  const dwN = E.downWarnN || 0;
  if (dwN === 0) {
    hs += 8;
  } else {
    hs -= Math.min(16, dwN * 8);
    notes.push('有站點曾設於下風處受煙毒影響（' + dwN + ' 次警告），應隨時依風向移至上風側或室內空間');
  }
  const totLost = Bs.reduce((a, b) => a + (b.lost || 0), 0);
  const morgSp = tacHistSpaceOf(inc, 'morgue');
  const clash = (H.morgue.open && H.zones.media === H.zones.morgue) || !!(morgSp && morgSp.exposure === 'high');
  if (totLost > 0) {
    if (H.morgue.open && H.morgue.exposed === 0 && !clash) {
      hs += 7;
      notes.push('✓ 遺體暫時放置處妥善搭設於低曝光空間並與聯訪處分離');
    } else {
      hs -= 10;
      notes.push(
        clash
          ? '遺體暫置處曝光度過高或與聯訪處重疊，造成媒體畫面外洩風險'
          : '現場出現罹難者但未及時開設遺體暫置處妥善安置',
      );
    }
  }
  if (H.family && tacHistLiveOf(inc, 'family')) {
    hs += 4;
    notes.push('✓ 開設家屬等候區妥善引導查核名單，避免家屬湧入醫療站');
  }
  if (H.lz && H.lz.heli && H.lz.heli.airliftN > 0) {
    hs += 4;
    notes.push('✓ 善用降落場空勤支援（空運後送 ' + H.lz.heli.airliftN + ' 人）');
  }
  if (E.pressGood) hs += 6;
  // 親自接管分區、把站點搭起來才有分
  const takeSec = Bs.filter((b, i) => (H.cmds && H.cmds[i]) === 'player').length;
  if (takeSec) hs += Math.min(8, takeSec * 4);
  const upStn = ['icp', 'treat', 'rehab'].filter((k) => tacHistLiveOf(inc, k)).length;
  hs += upStn * 5;
  // 罹難比例也反映在總指揮調度上
  const totV = Bs.reduce((a, b) => a + (b.vtot || 0), 0) + totLost;
  if (totLost > 0 && totV > 0) hs -= Math.min(30, Math.round((totLost / totV) * 60));
  sc.hist = Math.max(0, Math.min(100, Math.round(hs)));

  const totResc = Bs.reduce((a, b) => a + (b.resc || 0), 0);
  const totTx = Bs.reduce((a, b) => a + (b.tx || 0), 0);
  const takeN = Bs.filter((b, i) => (H.cmds && H.cmds[i]) === 'player').length;
  return {
    sum: [
      ['戰區分區／親自接管', Bs.length + ' 區（接管 ' + takeN + ' 區）'],
      ['全區總救出／送醫', totResc + ' / ' + totTx + (totLost ? '（罹難 ' + totLost + '）' : '')],
      ['引導後送路線', H.evacSide ? TAC_SDN[H.evacSide] + '側' + (sepEvac ? '（獨立分流）' : '（同側）') : '未指定'],
    ],
  };
}

// 紀錄歷史性案件結案戰史至 S.histLog（相容存檔）
function tacHistLogRecord(inc, rep) {
  if (!inc || !rep) return;
  if (!Array.isArray(S.histLog)) S.histLog = [];
  if (S.histLog.some((x) => x.id === inc.id)) return;
  const Bs = tacHistBoards(inc);
  S.histLog.push({
    id: inc.id,
    day: S.day,
    k: inc.k,
    nm: inc.nm || (KIND[inc.k] && KIND[inc.k].n) || inc.k,
    grade: rep.grade,
    avg: rep.avg,
    histSc: rep.sc && rep.sc.hist !== undefined ? rep.sc.hist : rep.avg,
    resc: Bs.reduce((a, b) => a + (b.resc || 0), 0),
    tx: Bs.reduce((a, b) => a + (b.tx || 0), 0),
    lost: Bs.reduce((a, b) => a + (b.lost || 0), 0),
    secs: Bs.length,
  });
  if (S.histLog.length > 20) S.histLog.shift();
}

// ===== 局本部：歷史性重大災難專案模擬啟動與戰史檔案 =====
function tacHistLaunchScenario(key) {
  const def = TAC_HIST_SCENARIOS.find((x) => x.k === key);
  if (!def) return '未知的歷史性案件情境';
  const kind = def.kind || def.k;
  if (S.inc.some((i) => i.k === kind && (!def.secs || (i.pm && i.pm.secs === def.secs))))
    return '場上已有相同類型的歷史性案件正在處置中';
  const apArea = AP;
  const where =
    kind === 'airlanding' && apArea
      ? (x, y) => x >= apArea.x0 && x <= apArea.x1 && y >= apArea.y0 && y <= apArea.y1
      : null;
  /** @type {Incident | null} */
  let inc = null;
  for (let t = 0; t < 8 && !inc; t++) {
    const c = spawn({ k: kind, where: t < 4 ? where : null, ldg: 1 });
    if (c && c.k !== kind) S.inc.splice(S.inc.indexOf(c), 1);
    else if (c) inc = c;
  }
  if (!inc) return '目前地圖暫無合適的臨路災點可生成此歷史性案件';
  // 市區連環氣爆是大量傷患情境：一般氣爆抽到的人數常常不到宣告門檻
  if (kind === 'gasblast') inc.pm.trap = tacRint(8, 12);
  if (def.secs) {
    inc.pm.secs = def.secs;
    inc.nm = def.n;
  }
  sel = inc.id;
  msg =
    '🏛 已啟動歷史性案件模擬：' +
    def.n +
    (ldgWait(inc)
      ? '（客機還在天上，請先派車到跑道外側待命，停妥後進入總指揮！）'
      : '（請由戰略地圖派遣人車，首車到場後進入總指揮！）');
  radio(inc, '119', '【歷史性重大災害通報】' + def.n + '，請立即調派先遣部隊趕赴現場並準備啟動總指揮！');
  return '';
}

function tacHistHqLaunchHTML() {
  let h =
    '<div class="shopg">🏛 歷史性重大災難模擬啟動 <span class="sub">（免經費・直接於戰略地圖出題，體驗空間總覽、9 站配置、二次檢傷與後送排程）</span></div><div class="buy hqbuy">';
  for (const sc of TAC_HIST_SCENARIOS) {
    const kind = sc.kind || sc.k;
    const busy = S.inc.some((i) => i.k === kind && (!sc.secs || (i.pm && i.pm.secs === sc.secs)));
    h +=
      '<button data-hlaunch="' +
      sc.k +
      '"' +
      (busy ? ' disabled' : '') +
      '><b>' +
      sc.ic +
      ' ' +
      sc.n +
      '</b><br><span class="sub">' +
      (busy ? '此情境已在場上處置中' : sc.d) +
      '</span></button>';
  }
  h += '</div>';
  return h;
}

function tacHistHqLogHTML() {
  const logs = Array.isArray(S.histLog) ? S.histLog : [];
  if (!logs.length) return '';
  let h =
    '<div class="shopg">📜 本局歷史性案件戰史紀錄 <span class="sub">（共 ' +
    logs.length +
    ' 場）</span></div><div class="twater" style="margin-bottom:8px">';
  for (const r of logs.slice(-6).reverse()) {
    h +=
      '<div class="row"><span>第 ' +
      r.day +
      ' 日 · <b>' +
      esc(r.nm) +
      '</b>（' +
      r.secs +
      ' 分區）</span><span><b>' +
      r.grade +
      ' 級</b>（' +
      r.avg +
      ' 分 · 總指揮 ' +
      r.histSc +
      '）· 救 ' +
      r.resc +
      '／送 ' +
      r.tx +
      (r.lost ? '／亡 ' + r.lost : '') +
      '</span></div>';
  }
  h += '</div>';
  return h;
}
