// 戰術指揮的結案報告
'use strict';

// ===== 結案報告 =====
function tacReport(inc, B) {
  const T0 = B.t0 || 0,
    tm = (t) => (t === undefined ? '—' : tacRF(t));
  const tw = B.tWater,
    tc = B.tCtrl,
    dur = S.t - T0;
  const sc = {};
  const fired = B.peak > 0; // 現場真的起過火：沒有火就不評時效與燒毀
  // 時效：首次出水 30 秒內、火勢控制在 tacCtrlPar 內滿分，之後逐秒扣分；誤報看查證完成時間；外部火源（屋頂、外牆）也計入
  sc.time = B.hoax
    ? Math.max(0, Math.min(100, 100 - Math.max(0, dur - 120) * 0.25))
    : !B.peak
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            100 -
              Math.max(0, (tw === undefined ? dur : tw) - 30) * 0.8 -
              Math.max(0, (tc === undefined ? dur : tc) - tacCtrlPar(B)) * 0.3,
          ),
        );
  // 救援：送醫與安全疏散比例，罹難大扣
  const handled = (B.tx || 0) + (B.noTx || 0);
  sc.resc = B.vtot ? Math.max(0, Math.min(100, (handled / B.vtot) * 100 - B.lost * 15)) : 100;
  // 安全
  const v = B.viol || {};
  sc.safe = Math.max(
    0,
    100 -
      (B.mdN || 0) * 20 -
      B.lodd * 60 -
      (v.noRit ? 15 : 0) -
      (v.noAcc ? 10 : 0) -
      (v.earlyV ? 5 : 0) -
      (v.traf ? 10 : 0) -
      (B.bdN || 0) * 15 -
      (B.foN || 0) * 8,
  );
  // 財損：燒毀比例、延燒鄰棟、復燃
  const rooms = B.cells.filter((x) => x.ty === 'room').length,
    burnt = B.cells.filter((x) => x.ty === 'room' && x.fu < 0.3).length;
  sc.loss = Math.max(
    0,
    100 -
      (fired ? (burnt / Math.max(1, rooms)) * 120 : 0) -
      Object.keys(B.expL).length * 25 -
      (B.rkN || 0) * 5 -
      (B.cz ? 25 : 0),
  );
  const notes = [];
  tacCbRep(B, sc, notes);
  tacRescRep(B, sc, notes);
  tacGradeKind(B, sc, dur, notes);
  const recSum = tacRecRep(inc, B, sc, notes);
  const histAar = inc && inc.hist ? tacHistReport(inc, B, sc, notes) : null;
  // 本案用不到的項目不列入評等（誤報的時效看查證完成時間，仍要計）
  const na = [];
  if (!fired && !B.hoax) na.push('time');
  if (!B.vtot && !B.lost) na.push('resc');
  if (!fired && sc.loss >= 100) na.push('loss');
  const { avg, grade, cap } = tacGrade(sc, na, B.lost || 0, B.lodd || 0, (B.vtot || 0) + (B.lost || 0));
  if (v.noRit) notes.push('有小組入室時尚未編成 RIT');
  if (v.noAcc) notes.push('入室時尚未設置人員管制板，無法掌握氣量');
  if (B.bdN) notes.push('發生爆燃 ' + B.bdN + ' 次：悶燒缺氧的空間應採門控進入、先射水降溫再開口');
  if (v.earlyV) notes.push('過早排煙：火點還沒有水線壓制就開口或送風，火勢因進氣變大');
  if (B.traf && B.traf.rd && B.traf.rd.hit) notes.push('後方來車撞入作業區，傷及隊員：上游要有屏障車與足夠的預警距離');
  if (B.foN) notes.push('有小組在閃燃現場 ' + B.foN + ' 次');
  if (B.rkN) notes.push('殘火復燃 ' + B.rkN + ' 次');
  if (Object.keys(B.expL).length) notes.push('火勢延燒至鄰棟');
  if (B.dws) notes.push('傷患在現場等待後送時死亡 ' + B.dws + ' 名');
  if (B.cz) notes.push(B.steel ? '鐵皮屋頂坍塌' : '發生樓板坍塌');
  if (B.rtf && B.rtf.hz && B.rtf.hz.lit)
    notes.push('事後鑑識：嫌犯在' + tacNm(B, B.rtf.hz.lit.f, B.rtf.hz.lit.c) + '蓄意縱火');
  for (const x of inc.lgRn || []) notes.push(x.cs + ' 穿消防衣進入化學污染區，' + x.why + '，' + x.n + ' 套衣帽鞋報廢');
  if (!notes.length) notes.push('無明顯缺失');
  const nf = tacNoFire(B);
  const rescTxt = B.resc + ' / ' + B.tx + (B.noTx ? '（免送醫 ' + B.noTx + '）' : '');
  const baseSum = nf
    ? [
        ['處置時間', tacRF(dur)],
        ['救出／送醫', rescTxt],
        ['罹難', B.lost],
        ['MAYDAY', B.mdN || 0],
        ['殉職', B.lodd],
      ]
    : [
        ['首次出水', tm(tw)],
        ['火勢控制', tm(tc)],
        ['救出／送醫', rescTxt],
        ['罹難', B.lost],
        ['燒毀', burnt + ' / ' + rooms + ' 室'],
        ['水損', tacLossSum(B) || '輕微'],
        ['MAYDAY', B.mdN || 0],
        ['殉職', B.lodd],
      ];
  return {
    nm: (inc.nm || KIND[inc.k].n) + ' · ' + inc.addr,
    hist: !!histAar,
    dur,
    grade,
    avg: Math.round(avg),
    cap,
    na,
    lost: B.lost || 0,
    lodd: B.lodd || 0,
    sc,
    notes,
    sum: baseSum
      .concat(wuSum(inc))
      .concat(B.ship ? tacShipSum(inc, B) : [])
      .concat(recSum)
      .concat(histAar && histAar.sum ? histAar.sum : [])
      .concat(
        B.played
          ? [
              [
                '親自指揮',
                Object.keys(B.pcU || {}).length +
                  ' / ' +
                  B.sq.length +
                  ' 組（獎勵 ' +
                  Math.round(tacPlayF(B) * 100) +
                  '%）',
              ],
            ]
          : [],
      )
      .concat(
        incWet(inc) && inc.wsp && wspHooks(inc)
          ? [
              ['供水中斷', Math.round(inc.wsp.out || 0) + ' 秒'],
              ['水源組長介入', (inc.wsp.ivN || 0) + ' 次' + (B.role && B.role.water ? '' : '（未指派）')],
            ]
          : [],
      )
      .concat(
        inc.fo
          ? [
              [
                '泡沫原液',
                ['A', 'B']
                  .filter((k) => inc.fo[k] >= 1)
                  .map((k) => k + ' 類 ' + Math.round(inc.fo[k]) + ' L（' + lgWan(inc.fo[k.toLowerCase()]) + '）')
                  .join('、') || '不到 1 L',
              ],
            ]
          : [],
      )
      .concat(B.bonus ? [['指揮專案獎金', fmtMoney(B.bonus)]] : []),
    ev: (B.ev || []).slice(),
    strat: tacStrat(inc, B).slice(),
  };
}
function tacShowRep(r) {
  const el = document.getElementById('tacRep');
  if (!el) return;
  const na = r.na || [];
  const bar = (k, n, key) =>
    na.includes(key)
      ? '<div class="rrow"><span>' + k + '</span><span class="sub">本案不計</span><b>—</b></div>'
      : '<div class="rrow"><span>' +
        k +
        '</span><span class="tbar"><i style="width:' +
        Math.round(n) +
        '%;background:' +
        (n >= 80 ? 'var(--grn)' : n >= 60 ? 'var(--amb)' : 'var(--red)') +
        '"></i></span><b>' +
        Math.round(n) +
        '</b></div>';
  const col = {
    milestone: 'var(--blu)',
    mayday: 'var(--red)',
    struct: 'var(--amb)',
    collapse: 'var(--red)',
    danger: 'var(--red)',
    victim: 'var(--grn)',
    warn: 'var(--amb)',
  };
  el.innerHTML =
    '<div class="rbox"><div class="row" style="padding:0"><b style="font-size:16px">' +
    (r.hist ? '🏛 歷史性案件・戰區總指揮結案報告' : '結案報告') +
    '</b><button data-rclose="1">關閉</button></div>' +
    '<div class="sub" style="margin:4px 0 10px">' +
    esc(r.nm) +
    ' · 戰術指揮 ' +
    tacRF(r.dur) +
    '（現場時間）</div>' +
    '<div class="rgrade' +
    (S.side === 'quick' ? ' qg-' + r.grade : '') +
    '">' +
    r.grade +
    '<span>' +
    r.avg +
    ' 分</span></div>' +
    (r.cap ? '<div class="sub" style="margin-top:2px;color:var(--amb)">' + esc(r.cap) + '</div>' : '') +
    quickRepHTML(r) +
    '<div class="rgrid"><div>' +
    bar('時效', r.sc.time, 'time') +
    bar('救援', r.sc.resc, 'resc') +
    bar('安全', r.sc.safe) +
    bar('財損控制', r.sc.loss, 'loss') +
    (r.sc.traf !== undefined ? bar('交通恢復', r.sc.traf) : '') +
    (r.sc.cit !== undefined ? bar('溝通降階', r.sc.cit) : '') +
    (r.sc.rtf !== undefined ? bar('傷患處置時效', r.sc.rtf) : '') +
    (r.sc.hist !== undefined ? bar('總指揮調度', r.sc.hist) : '') +
    '</div>' +
    '<div class="kv" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
    r.sum.map((s) => '<div><b>' + s[0] + '</b>' + s[1] + '</div>').join('') +
    '</div></div>' +
    '<div class="hd mt">檢討</div>' +
    r.notes.map((n) => '<div class="sub">・' + esc(n) + '</div>').join('') +
    (r.strat && r.strat.length
      ? '<div class="hd mt">本案戰略因素</div>' +
        r.strat.map((x) => '<div class="sub">・<b>' + x.g + '</b> ' + x.n + '：' + esc(x.fx) + '</div>').join('')
      : '') +
    '<div class="hd mt">時間軸</div><div class="rev">' +
    r.ev
      .map(
        (e) =>
          '<div><span class="mono">' +
          tacRF(e.t) +
          '</span><span style="color:' +
          (col[e.ty] || 'var(--fg2)') +
          '">' +
          esc(e.s) +
          '</span></div>',
      )
      .join('') +
    '</div>' +
    quickNextHTML() +
    '</div>';
  el.hidden = false;
}
/** 關閉結案報告；這個現場已經全部處理完就直接回指揮中心，不必等收整倒數（多分區要每一區都完成，訓練由教官流程收尾） */
function tacRepClose() {
  const el = document.getElementById('tacRep');
  if (el) el.hidden = true;
  const inc = TAC.open ? findInc(TAC.id) : null;
  if (!inc || !inc.tac || inc.train) return;
  if ((inc.tacS || [inc.tac]).every((b) => b.done)) tacClose(tacDoneTxt(inc.tac));
}
document.addEventListener('click', (e) => {
  if (evEl(e).closest('[data-rclose]')) {
    tacRepClose();
  }
});
