// 戰術指揮：救護組「分頭作業」的操作介面（右欄卡片、手機橫列、已選欄、右鍵選單、平面圖上的標籤）
// 能做什麼、怎麼走由 tac-ems-mate.js（一般案件）與 scenarios/tac-psych-mate.js（精神急症）決定，這裡只負責顯示與派人
'use strict';
/** @typedef {{ v: string, e: string, n: string, f: number, c: number }} TacDuoJob 另一個人能做的一件事；v 是按鈕的值 */
const TAC_DUO_E = { care: '🩹', ccp: '⛺', walk: '🚶' };

/** 另一個人現在能做的事，急的在前 @param {any} B @param {any} q @returns {TacDuoJob[]} */
function tacDuoJobs(B, q) {
  if (q.ty !== 'ems' || q.mate) return [];
  if (B.psych) {
    if (tacPsychMateFree(B) !== q) return [];
    return tacPsychMateJobs(B).map((j) => ({ v: q.u + '|' + j.code, e: j.e, n: j.n, f: j.f, c: j.c }));
  }
  return tacEmsMateJobs(B, q).map((j) => ({
    v: q.u + '|' + j.k + ',' + j.f + ',' + j.c,
    e: TAC_DUO_E[j.k] || '👤',
    n: j.n.replace(/^一人/, ''),
    f: j.f,
    c: j.c,
  }));
}
/** 已經拆開、還可以叫回來 @param {any} q */
const tacDuoOut = (q) => !!q.mate && /^(go|work)$/.test(q.mate.ph);
/** 拆開的那個人在做什麼 @param {any} B @param {any} q */
const tacDuoSay = (B, q) =>
  B.psych
    ? tacPsychMateSay(B, q)
    : tacEmsMateSay(B, q)
        .replace(/^.*，一人/, '')
        .replace(/^一人/, '');
/** 不能分頭的原因，可以時回傳空字串 @param {any} B @param {any} q */
function tacDuoWhy(B, q) {
  if (q.ty !== 'ems') return '拒絕：救護組才能兩人分頭作業';
  if (q.n < 2) return '拒絕：這一組只有一個人';
  if (q.mate) return tacDuoOut(q) ? '' : '拒絕：另一個人正在回來會合';
  if (tacDuoJobs(B, q).length) return '';
  if (!tacIn(q)) return '拒絕：先到傷患旁邊才能分頭';
  if (B.psych) return tacPsychMateOk(B, q) ? '拒絕：這裡沒有家屬需要另一個人處理' : '拒絕：先到當事人旁邊才能分頭';
  return q.task === 'care' ? '拒絕：附近沒有另一個人可以做的事' : '拒絕：先在傷患旁邊做「醫療處置」才能分頭';
}
/** 按鈕：派一個人過去（v 帶工作代碼），或叫回來（代碼 b） @param {any} inc @param {any} B @param {string} v */
function tacDuoPick(inc, B, v) {
  if (B.psych) tacPsychMatePick(B, v.split('|')[1]);
  else tacEmsMatePick(inc, B, v);
}
/** 指令「分頭作業」：還沒拆開就派最急的一件，已經拆開就叫回來；留守的人照做原本的任務 @param {any} inc @param {any} B @param {any} q @param {boolean} [quiet] @returns {boolean} 有沒有執行 */
function tacDuoTurn(inc, B, q, quiet) {
  const why = tacDuoWhy(B, q);
  if (why) {
    if (!quiet) msg = q.cs + ' ' + why;
    return false;
  }
  tacDuoPick(inc, B, q.mate ? q.u + '|b' : tacDuoJobs(B, q)[0].v);
  return true;
}

/** @param {string} v @param {string} e @param {string} n @param {string} [cls] */
const tacDuoBtn = (v, e, n, cls) =>
  '<button data-tduo="' +
  esc(v) +
  '"' +
  (cls ? ' class="' + cls + '"' : '') +
  '><i>' +
  e +
  '</i>' +
  esc(n) +
  '</button>';
/** 要列在卡片上的救護組：已經拆開、可以拆開，或正選著它（說明為什麼還不能拆） @param {any} B */
function tacDuoList(B) {
  return B.sq
    .filter((q) => q.ty === 'ems' && q.n >= 2 && !q.down)
    .map((q) => ({ q, jobs: tacDuoJobs(B, q), sel: q.u === TAC.sq }))
    .filter((o) => o.q.mate || o.jobs.length || (o.sel && tacIn(o.q)));
}
/** 右欄卡片：兩個人各一行，另一個人能做的事直接是按鈕 @param {any} B */
function tacDuoHTML(B) {
  const L = tacDuoList(B);
  if (!L.length) return '';
  const who = (/** @type {string} */ t, /** @type {string} */ s, /** @type {string} */ cls) =>
    '<div class="tduo-p ' + cls + '"><b>' + t + '</b><span>' + esc(s) + '</span></div>';
  return (
    '<div class="tduo"><div class="tduo-h">👥 分頭作業 <span class="sub">救護組兩人可以同時做兩件事</span></div>' +
    L.map(({ q, jobs }) => {
      const at = B.psych ? (B.psych.doorLocked ? '守在門外陪當事人說話' : '陪當事人') : '處置' + (q.f >= 0 ? tacNm(B, q.f, q.c) : '') + '傷患'; // prettier-ignore
      const stay = q.mate || jobs.length ? at : '和同伴一起行動';
      return (
        '<div class="tduo-q"><div class="tduo-n">' + esc(q.cs) + '</div>' +
        who('留守', stay, '') +
        (q.mate
          ? who('另一人', tacDuoSay(B, q), 'on') +
            (tacDuoOut(q) ? '<div class="tduo-b">' + tacDuoBtn(q.u + '|b', '↩', '叫回來會合', 'bk') + '</div>' : '')
          : jobs.length
            ? who('另一人', '選一件事讓他去做：', 'ask') +
              '<div class="tduo-b">' + jobs.slice(0, 4).map((j) => tacDuoBtn(j.v, j.e, j.n)).join('') + '</div>'
            : who('還不能分頭', tacDuoWhy(B, q).replace('拒絕：', ''), 'no')) +
        '</div>'
      ); // prettier-ignore
    }).join('') +
    '</div>'
  );
}
/** 手機：地圖上方一列，不用打開面板就能派人 @param {any} B */
function tacDuoMob(B) {
  if (!isMob() || TAC.mPane) return '';
  const o = tacDuoList(B).find((x) => x.jobs.length || tacDuoOut(x.q));
  if (!o) return '';
  return (
    '<div class="tduo-m"><b>👥 ' + esc(o.q.cs) + '</b>' +
    (o.jobs.length
      ? '<span>另一人去：</span>' + o.jobs.slice(0, 4).map((j) => tacDuoBtn(j.v, j.e, j.n)).join('')
      : '<span>一人' + esc(tacDuoSay(B, o.q)) + '</span>' + tacDuoBtn(o.q.u + '|b', '↩', '叫回來', 'bk')) +
    '</div>'
  ); // prettier-ignore
}
/** 已選欄：一鍵派最急的那件，或叫回來 @param {any} B @param {any} q */
function tacDuoChip(B, q) {
  if (tacDuoOut(q)) return tacDuoBtn(q.u + '|b', '👥', '分頭中：叫回來', 'tduo-c');
  const j = tacDuoJobs(B, q)[0];
  return j ? tacDuoBtn(j.v, '👥', '分頭：一人' + j.n, 'tduo-c') : '';
}
/** 右鍵選單：這個位置（或這一組）能分頭做的事 @param {any} B @param {any[]} qs @param {any} hit */
function tacDuoMenu(B, qs, hit) {
  const ems = (qs.length ? qs : B.sq).filter((q) => q.ty === 'ems');
  /** @type {TacDuoJob[]} */
  const L = [];
  for (const q of ems) {
    if (hit.t === 'sq' && tacDuoOut(q)) L.push({ v: q.u + '|b', e: '↩', n: '叫回來會合', f: 0, c: 0 });
    for (const j of tacDuoJobs(B, q)) if (hit.t === 'sq' || (j.f === hit.f && j.c === hit.c)) L.push(j);
  }
  return L.slice(0, 5);
}
/** 平面圖：拆開的那個人頭上寫他在做什麼 @param {any} X */
function tacDuoDraw(X) {
  const { g, B, G, vf, fr } = X;
  for (const q of B.sq) {
    if (!q.mate || q.down) continue;
    const v = B.psych ? (q.f === vf ? tacPsychMateAt(G, q) : null) : TAC.vis['mate' + q.u];
    if (!v) continue;
    const t = '👥 ' + tacDuoSay(B, q),
      s = Math.max(9, Math.min(12, fr * 1.5));
    g.save();
    g.font = '600 ' + s + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(t).width + 8,
      y = v.y + fr * 1.8 + s * 0.6;
    g.fillStyle = 'rgba(14,42,58,.88)';
    g.fillRect(v.x - w / 2, y - s * 0.75, w, s * 1.5);
    g.fillStyle = '#9fe0ff';
    g.fillText(t, v.x, y);
    g.restore();
  }
}
