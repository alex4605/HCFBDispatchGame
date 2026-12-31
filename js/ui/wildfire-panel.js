// 山林大火的右欄指揮面板與點擊操作
'use strict';
// ===== 案件詳情面板：分區派遣、外部支援 =====
function wfPanel(inc) {
  const W = wfEnsure(inc.wf, inc);
  if (!W) return '';
  const fN = W.F ? W.F.size : 0,
    bN = W.B ? W.B.size : 0,
    bkN = W.BK ? W.BK.size : 0,
    thrN = W.thr ? W.thr.size : 0,
    pk = W.peak || 1;
  const ctl = Math.round(Math.max(0, 1 - (W.E ? W.E.length : 0) / pk) * 100);
  const preps = [];
  if (inc.wfHeliFast) preps.push('🚁 空勤預駐');
  if (inc.wfCrewFast) preps.push('⛏ 林務國軍預編');
  if (inc.wfWater) preps.push('💧 山區水囊中繼');
  if (W.rain) preps.push('🌧 鋒面降雨趨緩');
  let h =
    '<div class="hd mt">山火作戰圖' +
    (preps.length ? ' <span class="sub" style="font-weight:400">' + preps.join(' · ') + '</span>' : '') +
    '</div><div class="kv"><div><b>燃燒中</b>' +
    fN +
    ' 公頃</div><div><b>已燒毀</b>' +
    bN +
    ' 公頃</div><div><b>控制</b>' +
    ctl +
    '%</div><div><b>風</b>' +
    (W.wind ? W.wind.nm : '—') +
    '</div><div><b>防火線</b>' +
    bkN +
    ' 格</div><div><b>民宅</b>' +
    (W.lost
      ? '<span style="color:var(--red)">延燒 ' + W.lost + ' 處</span>'
      : thrN
        ? '<span style="color:var(--amb)">受威脅 ' + thrN + ' 處</span>'
        : '安全') +
    '</div></div>';
  const td = wfWuiTodo(W);
  if (td.length || inc.tac || W.wd) {
    h +=
      '<div class="note" style="display:block">' +
      (inc.tac
        ? '建物防護戰術進行中（' + ((inc.tac.wk / N) | 0) + ',' + (inc.tac.wk % N) + '），完成後依序轉往下一處。'
        : td.length
          ? '火線逼近民宅 ' + td.length + ' 處：點上方「⚔ 建物防護戰術」依序親自指揮。'
          : '受威脅民宅都已處置。') +
      (W.wd ? '　已防護 ' + W.wd.size + ' 處，保住 ' + (W.svH || 0) + ' 棟、燒毀 ' + (W.lsH || 0) + ' 棟。' : '') +
      '</div>';
    if (td.length)
      h +=
        '<div class="row" style="flex-wrap:wrap;gap:4px"><span class="sub">處理順序</span>' +
        td
          .slice(0, 6)
          .map(
            (k, i) =>
              '<button data-wfpri="' +
              k +
              '" style="padding:1px 6px' +
              (i === 0 ? ';background:var(--amb);color:#111' : '') +
              '" title="設為下一處">' +
              (i + 1) +
              '.（' +
              ((k / N) | 0) +
              ',' +
              (k % N) +
              '）火勢 ' +
              Math.round(wfHeatAt(W, k) * 100) +
              '%</button>',
          )
          .join('') +
        '</div>';
  }
  if (W.trainWave) return h;
  const E = W.E || [];
  const as = W.as || {};
  const heli = W.heli || { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] };
  const crew = W.crew || { st: 0, t: 0, n: 0, sec: 'head' };
  h +=
    '<div class="row" style="flex-wrap:wrap;gap:4px">' +
    WF_SECK.map(
      (k) =>
        '<span class="tag" style="background:' +
        WF_SCOL[k] +
        ';color:#111">' +
        WF_SEC[k] +
        ' ' +
        E.filter((e) => e.sec === k).length +
        '</span>',
    ).join('') +
    '<button data-wfauto="1"' +
    (W.auto ? ' class="on"' : '') +
    ' title="新到車輛自動分派到分區">自動分派' +
    (W.auto ? '：開' : '：關') +
    '</button></div>';
  h +=
    '<div class="sub" style="margin:2px 0 4px">點分區把該車派過去；點任務切換地面水線（幫浦車，需道路 2 格內）與防火線。</div>';
  for (const u of onScene(inc)) {
    if (u.st !== 'work' || !wfCrewU(u)) continue;
    const a = as[u.id] || {};
    h +=
      '<div class="row" style="gap:4px"><span class="mono" style="min-width:56px">' +
      u.cs +
      '</span><span>' +
      WF_SECK.map(
        (k) =>
          '<button data-wfu="' +
          u.id +
          '" data-wfs="' +
          k +
          '" style="padding:1px 6px' +
          (a.sec === k ? ';background:' + WF_SCOL[k] + ';color:#111' : '') +
          '">' +
          WF_SEC[k] +
          '</button>',
      ).join('') +
      '<button data-wfu="' +
      u.id +
      '" data-wft="1" style="padding:1px 6px"' +
      (wfPump(u) ? '' : ' disabled') +
      '>' +
      (a.task ? WF_TASK[a.task] : '未派') +
      '</button></span></div>';
  }
  const st = (o, a, b, c) => (o.st === 0 ? a : o.st === 1 ? b : c);
  h +=
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><span>空勤直升機</span>' +
    st(
      heli,
      '<button data-wfheli="1">申請</button>',
      '<span class="tag" style="background:var(--amb)">前來中 ' + fmt(heli.t) + '</span>',
      WF_SECK.map(
        (k) =>
          '<button data-wfhs="' +
          k +
          '" style="padding:1px 6px' +
          (heli.sec === k ? ';background:' + WF_SCOL[k] + ';color:#111' : '') +
          '">' +
          WF_SEC[k] +
          '</button>',
      ).join('') + (wfNight() ? '<span class="sub">夜間停飛</span>' : ''),
    ) +
    '</div>';
  h +=
    '<div class="row" style="gap:6px;flex-wrap:wrap"><span>林務署／國軍地面班</span>' +
    st(
      crew,
      '<button data-wfcrew="1">請求</button>',
      '<span class="tag" style="background:var(--amb)">集結中 ' + fmt(crew.t) + '</span>',
      WF_SECK.map(
        (k) =>
          '<button data-wfcs="' +
          k +
          '" style="padding:1px 6px' +
          (crew.sec === k ? ';background:' + WF_SCOL[k] + ';color:#111' : '') +
          '">' +
          WF_SEC[k] +
          '</button>',
      ).join(''),
    ) +
    '</div>';
  return h;
}
// 面板按鈕
function wfClick(inc, D) {
  const W = wfEnsure(inc.wf, inc);
  if (!W) return false;
  if (D.wfauto) {
    W.auto = W.auto ? 0 : 1;
    return true;
  }
  if (D.wfpri) {
    W.pri = +D.wfpri;
    return true;
  }
  if (D.wfheli) {
    wfHeli(inc);
    return true;
  }
  if (D.wfcrew) {
    wfCrew(inc);
    return true;
  }
  if (D.wfhs) {
    W.heli.sec = D.wfhs;
    W.heli.man = 1;
    return true;
  }
  if (D.wfcs) {
    W.crew.sec = D.wfcs;
    W.crew.man = 1;
    return true;
  }
  if (D.wfu) {
    const id = +D.wfu,
      a = W.as[id] || (W.as[id] = { sec: 'head', task: 'brk' });
    a.man = 1;
    const u = findUnit(id);
    if (D.wfs) a.sec = D.wfs;
    if (D.wft && u && wfPump(u)) a.task = a.task === 'water' ? 'brk' : 'water';
    if (!a.task) a.task = u && wfPump(u) ? 'water' : 'brk';
    return true;
  }
  return false;
}
// 建物防護場景的林地方向：從受威脅的民宅格看，附近燃燒中的火格（越猛、越近權重越大）在哪一側
function wfFireDir(inc) {
  const W = wfEnsure(inc.wf, inc);
  if (!W) return null;
  const k = wfWuiTodo(W)[0];
  if (k === undefined) return null;
  const hx = (k / N) | 0,
    hy = k % N;
  let sx = 0,
    sy = 0,
    sw = 0;
  if (W.F) {
    for (const [fk, c] of W.F.entries()) {
      const cx = Number.isFinite(c.x) ? c.x : (fk / N) | 0,
        cy = Number.isFinite(c.y) ? c.y : fk % N;
      const d = Math.hypot(cx - hx, cy - hy);
      if (d > 5 || d < 0.5) continue;
      const w = (c.h + 0.1) / d;
      sx += (cx - hx) * w;
      sy += (cy - hy) * w;
      sw += w;
    }
    if (!sw) {
      for (const [fk, c] of W.F.entries()) {
        const cx = Number.isFinite(c.x) ? c.x : (fk / N) | 0,
          cy = Number.isFinite(c.y) ? c.y : fk % N;
        sx += cx - hx;
        sy += cy - hy;
        sw++;
      }
    }
  }
  if (!sw) {
    const o = W.o || [inc.x, inc.y];
    sx = o[0] - hx;
    sy = o[1] - hy;
  }
  return tacDirOf(sx, sy);
}
