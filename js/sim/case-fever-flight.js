// 入境旅客疑似傳染病（feverflight）：同一班機好幾位旅客發燒，要決定只送發燒的人，還是請檢疫單位把整班旅客留下來評估
// 會人傳人的（麻疹、呼吸道）放走同班旅客，之後市區可能再冒出病例；登革熱不會直接人傳人，留人只是讓旅客白等
'use strict';

const FF_WAIT = 25, // 多久沒有決定就由現場照標準作業處理
  FF_CDC = 20, // 檢疫與衛生局人員到場的秒數（默契 50）
  FF_MORE = 0.55; // 只送發燒旅客、又會人傳人時，市區再出現病例的機率

/** 會不會人傳人 @param {Incident} inc */
const ffSpread = (inc) => inc.pm.cc !== undefined && !/登革/.test(MED[inc.pm.cc].imp);
/** 現場或後送中的負壓救護車 @param {Incident} inc */
const ffNeg = (inc) => onScene(inc).some((u) => isAmb(u) && u.vstats && u.vstats.negPress);

/** 首車到場 @param {Incident} inc @param {Unit} u @returns {boolean} */
function ffReveal(inc, u) {
  if (inc.k !== 'feverflight') return false;
  const n = 3 + Math.floor(rng() * 4),
    all = 90 + Math.floor(rng() * 90);
  inc.pm.fv = { n, all, w: 0, mode: '', cdc: 0, neg: 0 };
  radio(
    inc,
    u.cs,
    '到達檢疫區，全員 N95、護目鏡與隔離衣。同班機發燒 ' +
      n +
      ' 位，全機 ' +
      all +
      ' 位旅客。' +
      (ffSpread(inc) ? '症狀像是會人傳人的，' : '症狀像登革熱，不會直接人傳人，') +
      '請示其他旅客要不要留下來。',
  );
  return true;
}
/** @param {Incident} inc @param {string} mode only 只送發燒的、hold 整班留置評估 */
function ffPick(inc, mode) {
  const F = inc.pm.fv;
  if (!F || F.mode) return;
  F.mode = mode;
  if (mode === 'hold') {
    F.cdc = FF_CDC * syncMult('doh');
    inc.dur += 5;
    inc.left += 50;
    inc.max = Math.max(inc.max, inc.left);
    radio(inc, CC_CALLSIGN, '請疾管署檢疫站和衛生局到場，同班旅客先留在檢疫區逐一評估，發燒的先送。');
  } else radio(inc, CC_CALLSIGN, '發燒旅客分車後送，同班其他旅客留下聯絡方式後放行，請衛生局追蹤。');
}
/** 每步：等決定、等檢疫人員 @param {Incident} inc @param {number} dt */
function ffStep(inc, dt) {
  const F = inc.pm.fv;
  if (!F) return;
  if (!F.neg && ffNeg(inc)) {
    F.neg = 1;
    radio(inc, '現場', '負壓救護車到場，症狀最重的旅客優先上這一台。');
  }
  if (!F.mode) {
    F.w += dt;
    if (F.w >= FF_WAIT) ffPick(inc, ffSpread(inc) ? 'hold' : 'only');
    return;
  }
  if (F.cdc <= 0) return;
  F.cdc -= dt;
  // 檢疫人員還沒到：停在隔離引導這一步
  inc.work = Math.min(inc.work, (inc.dur * 2.9) / inc.phs.length);
  if (F.cdc <= 0) radio(inc, '衛生局', '檢疫站和衛生局到場，同班旅客由我們評估、造冊，你們專心送發燒的旅客。');
}
/** 結案：留對人有加分，放走接觸者可能在市區冒出病例 @param {Incident} inc */
function ffClose(inc) {
  const F = inc.pm.fv;
  if (!F || !F.mode) return;
  const sp = ffSpread(inc);
  if (F.mode === 'hold') {
    syncOp('doh');
    if (sp) repGain(0.8, '同班機接觸者全數評估', inc);
    else pubAdd(-0.3, '檢疫留置同班旅客，最後證實不會人傳人');
    return;
  }
  if (!sp || rng() >= FF_MORE * (F.neg ? 0.6 : 1)) return;
  const c = pick(SPAWNC.filter((q) => zoneOf(q[0], q[1]) === 'city'));
  if (!c) return;
  cxQueue('ems', c[0], c[1], 70 + rng() * 80, {
    nm: '同班機旅客發燒',
    sys: [
      '（衛生局）下午入境班機的旅客回家後也開始發燒，請派救護車並穿戴防護裝備。',
      '（系統）與機場「入境旅客疑似傳染病」為同一班機。',
    ],
    pmx: { cc: inc.pm.cc, als: false, ohca: false },
    msg: '同班機的旅客回家後也發燒了，已成立救護案件',
  });
}
/** 案件詳情的決定卡 @param {Incident} inc */
function ffHTML(inc) {
  const F = inc.pm.fv;
  if (!F) return '';
  const s = !F.mode
    ? '同班機 ' +
      F.n +
      ' 位發燒，全機 ' +
      F.all +
      ' 位。' +
      (ffSpread(inc)
        ? '看起來會人傳人：放走其他旅客，之後市區可能再出現病例。'
        : '看起來是登革熱，不會直接人傳人：把整班旅客留下來意義不大。') +
      Math.max(0, Math.ceil(FF_WAIT - F.w)) +
      ' 秒後由現場照標準作業決定。'
    : F.mode === 'only'
      ? '只後送發燒的旅客，其他人留下聯絡方式後放行。'
      : F.cdc > 0
        ? '同班旅客留在檢疫區，檢疫站與衛生局約 ' + Math.ceil(F.cdc) + ' 秒後到。'
        : '檢疫站與衛生局正在評估同班旅客，消防專心後送。';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(93,202,165,.5);background:rgba(14,34,30,.85)">' +
    '<div style="color:#a7f3d0;font-weight:700;font-size:12px">😷 同班旅客怎麼處理</div>' +
    '<div class="sub" style="margin:3px 0 6px">' +
    s +
    (F.neg ? '負壓救護車已到場。' : '') +
    '</div>' +
    (F.mode
      ? ''
      : '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<button data-ffm="hold" title="比較久，要等檢疫站與衛生局到場；會人傳人時之後不會再冒出病例">整班留置評估</button>' +
        '<button data-ffm="only" title="比較快；會人傳人時，之後市區可能再出現病例">只送發燒的旅客</button></div>') +
    '</div>'
  );
}
