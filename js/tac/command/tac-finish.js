// 戰術指揮：收尾協助（還差什麼、逐層清查、結案條件）
'use strict';

// 交給轄區分隊善後的尚差條件
function tacHandWhy(inc, B) {
  if (B.hoax || B.wui || B.done || !(B.peak > 0) || B.hOK) return [];
  const miss = [];
  const fireOn = B.cells.some((x) => x.h >= 0.04) || (B.ext && B.ext.h > 0) || (B.rf && B.rf.h > 0);
  if (fireOn) miss.push('火勢未全滅');
  let left = B.roofV;
  for (const x of B.cells) left += x.vic + x.hid;
  for (const q of B.sq) left += tacSqCarry(q);
  if (left > 0) miss.push('受困 ' + left + ' 名');
  if (B.pts.length > 0) miss.push('待送醫 ' + B.pts.length + ' 名');
  if (tacLeakOn(B)) miss.push('洩漏未止');
  if (tacVapLeft(B)) miss.push('危害氣體未除');
  return miss;
}
// 收尾：結案前還差什麼（餘燼、受困者、傷患、洩漏），以及一鍵派閒置小組處理
function tacFinish(inc, B) {
  if (B.hoax || !B.peak || B.cells.some((x) => x.h >= 0.04) || (B.ext && B.ext.h > 0) || (B.rf && B.rf.h > 0))
    return null;
  const emb = B.cells.filter((x) => x.emb).length,
    un = B.cells.filter((x) => x.ty === 'room' && x.sl < 1).length;
  let left = B.roofV;
  for (const x of B.cells) left += x.vic + x.hid;
  return { emb, un, left, pts: B.pts.length, leak: tacLeakOn(B) };
}
function tacFinishGo(inc, B, k) {
  if (k === 'auto') {
    B.sop = 1;
    let rel = 0;
    for (const q of B.sq) {
      if (q.pc && !q.down && (q.task === 'idle' || q.task === 'hold')) {
        q.pc = 0;
        q.pcI = 0;
        rel++;
      }
    }
    const n1 = tacFinishGo(inc, B, 'overhaul');
    const n2 = tacFinishGo(inc, B, 'search');
    radio(inc, '指揮官', '現場主要威脅已排除，全面啟用 SOP 自動接手殘火處理、搜索與收尾作業。');
    msg =
      '已啟用自動收尾（SOP 全自動' +
      (rel ? '，釋放 ' + rel + ' 組待命' : '') +
      (n1 + n2 ? '，立即派出 ' + (n1 + n2) + ' 組' : '') +
      '）';
    return rel + n1 + n2;
  }
  const idle = B.sq.filter(
    (q) =>
      (q.task === 'idle' || q.task === 'hold') &&
      !q.prev &&
      !q.down &&
      q.ty !== 'robot' &&
      q.ty !== 'ladder' &&
      !q.sdb &&
      !q.tcert &&
      tacReady(q) &&
      q.air > 0.5,
  );
  let n = 0;
  // 走廊或樓梯間還有人倒著：先派人去帶出來，再談次級搜索
  const hall = k === 'search' ? tacHallVic(B) : [];
  for (const q of idle) {
    const hv = hall.find((x) => !B.sq.some((y) => y.task === 'search' && y.tf === x.f && y.tc === x.c));
    if (hv && tacOrder(inc, q, 'search', hv.f, hv.c, n > 0)) {
      n++;
      continue;
    }
    // 搜索：先初搜還沒搜的；都搜過但還有人沒找到，改次級搜索（浴室、儲藏室、臥室優先）
    const k2 = k === 'search' && !B.cells.some((x) => x.ty === 'room' && x.sl < 1 && x.h < 0.45) ? 'search2' : k;
    const u2 = new Set(B.sq.filter((y) => y.task === k2).map((y) => y.tf * B.W + y.tc));
    const t = B.cells
      .filter(
        (x) =>
          (k2 === 'overhaul'
            ? x.emb
            : x.ty === 'room' &&
              x.sl < (k2 === 'search2' ? 2 : 1) &&
              x.h < 0.45 &&
              (q.sk !== 'vol' || tacVolClean(x))) && !u2.has(x.f * B.W + x.c),
      )
      .sort(
        (a, b) =>
          Math.abs(a.f - B.of) -
          Math.abs(b.f - B.of) -
          ((TAC_HIDE[tacK(B, a.f, a.c)] || 0) - (TAC_HIDE[tacK(B, b.f, b.c)] || 0)) * 20,
      )[0];
    if (t && tacOrder(inc, q, k2, t.f, t.c, n > 0)) n++;
  }
  msg = n ? '已派 ' + n + ' 組' + (k === 'overhaul' ? '殘火處理' : '搜索') : '沒有可派的閒置或守線小組（需氣量足夠）';
  return n;
}
// 搜索、殘火處理做完本層：往最近、還有目標的樓層續做（由任務自動銜接，不算玩家指揮）
/** 同一句話隔 gap 秒以上才再說一次：可以說就回傳 true 並記下時間（B 可以是作業區，也可以是整件案子） @param {any} B @param {string} key @param {number} gap */
function tacSayGap(B, key, gap) {
  const said = B.sayAt || (B.sayAt = {});
  if (said[key] !== undefined && S.t - said[key] < gap) return false;
  said[key] = S.t;
  return true;
}
/** 整層完成的回報：同一層同一件事，90 秒內只由一組說；玩家親自下令的小組一定回報 @param {any} inc @param {any} B @param {any} q @param {string} k @param {string} tx */
function tacFlrSay(inc, B, q, k, tx) {
  if (!tacSayGap(B, k + q.f, 90) && !q.pc) return;
  radio(inc, q.cs, tacFlr(B, q.f) + ' ' + tx);
}
function tacNextFloor(inc, B, q, k) {
  const pick = (x) =>
    k === 'overhaul'
      ? x.emb
      : x.ty === 'room' && x.sl < (k === 'search2' ? 2 : 1) && x.h < tacHotLim(q) && (q.sk !== 'vol' || tacVolClean(x));
  for (let d = 1; d < B.F; d++)
    for (const f of [q.f + d, q.f - d]) {
      if (f < 0 || f >= B.F) continue;
      const t = B.cells.find(
        (x) => x.f === f && pick(x) && !B.sq.some((y) => y !== q && y.task === k && y.tf === f && y.tc === x.c),
      );
      // 樓梯被路障或高溫擋住就到不了，不要在原地一直報「往下一層」
      if (t && q.air > 0.45 && tacRoute(B, q, f, t.c).length && tacOrder(inc, q, k, f, t.c, 1)) {
        radio(inc, q.cs, tacFlr(B, q.f) + '完成，往' + tacFlr(B, f) + '續行' + tacTN(B, k) + '。');
        return true;
      }
    }
  return false;
}
// 統一結案條件清單（對應 tac-incident.js 實際結案判定，涵蓋火警、謊報、救助、水域、化災、RTF、CIT 與多區指揮）
function tacCloseItems(inc, B) {
  if (B.wui) return [];
  const items = [];
  const nf = tacNoFire(B);
  const rfs = tacRoofSumH(B);
  const fireOut =
    !B.cells.some((x) => x.h >= 0.04) && rfs.out && !(B.ext && B.ext.h > 0) && !(B.rf && B.rf.h > 0 && !rfs.sumH);
  const embN = B.cells.filter((x) => x.emb).length + (rfs.emb ? 1 : 0);
  if (B.hoax) {
    const hs = B.cells.filter((x) => x.f === B.hint && x.ty === 'room');
    const ck = hs.filter((x) => x.sl >= 1).length;
    items.push({
      ok: ck >= hs.length,
      tx: '樓層查證 ' + ck + '/' + hs.length,
      how: tacBusyOn(B, ['search']) ? '小組正在逐間查證通報的樓層' : '派小組到通報的樓層逐間「初期搜索」，確認有沒有火',
    });
  } else if (!nf) {
    items.push({
      ok: fireOut,
      tx: fireOut ? (B.peak > 0 ? '火勢撲滅' : '沒有起火') : '火勢控制中',
      ...tacHowFire(inc, B),
    });
    if ((fireOut && B.peak > 0) || embN > 0)
      items.push({
        ok: embN === 0,
        tx: embN ? '餘燼 ' + embN + ' 處' : '殘火已清',
        ...tacHowEmber(B),
      });
  }
  if (B.psych) {
    const pDone = !!(B.psych.transported || B.psych.declined);
    items.push({
      ok: pDone,
      tx: pDone ? '處置結案' : B.psych.assessed ? '待送醫／結案' : '待評估處置',
      ...tacHowPsych(inc, B),
    });
  } else {
    if (B.rtf) {
      const act = B.rtf.threats.filter((t) => t.state !== 'down').length;
      const isF = B.rtf.mode === 'fist';
      items.push({
        ok: !!B.rtf.cleared,
        tx: B.rtf.cleared ? (isF ? '衝突已控場' : '威脅排除') : (isF ? '滋事 ' : '威脅 ') + act + ' 名',
        ...tacHowThreat(B),
      });
    }
    if (B.treeC !== undefined) {
      items.push({
        ok: !!B.treeClr,
        tx: B.treeClr ? (B.treeSign ? '招牌已移除' : '路樹已清除') : B.treeSign ? '待移除招牌' : '待清除路樹',
        how:
          tacHowPower(inc, B) ||
          (tacBusyOn(B, ['extr'])
            ? '小組正在清除' + tacNm(B, 0, B.treeC)
            : '派救助或幫浦組到' + tacNm(B, 0, B.treeC) + '「破壞救援」，把它鋸開移走'),
        f: 0,
        c: B.treeC,
      });
    }
    items.push(...tacSceneItems(inc, B));
    if (B.leak && !B.leak.np) {
      const lk = tacLeakOn(B);
      items.push({
        ok: !lk,
        tx: lk ? (B.lift ? '待斷電鎖定' : '洩漏未止') : B.lift ? '電梯已鎖' : '已止漏',
        ...tacHowLeak(inc, B),
      });
    }
    // 不要求散完才能結案的氣體（侷限空間、可燃氣體）不列，免得還很濃就寫「氣體安全」
    if (B.chem && !B.chem.nochem && (B.chem.vap || B.chk)) {
      const vp = tacVapLeft(B);
      items.push({ ok: !vp, tx: vp ? '毒氣排煙中' : '氣體安全', ...(tacHowSuitIn(B) || { how: tacHowVap(B) }) });
    }
    if (tacCbOn(B)) {
      const cn = B.sq.filter((q) => q.cont && q.task !== 'station').length,
        cp = B.pts.filter((p) => p.cont > 0).length;
      items.push({
        ok: !cn && !cp,
        dcn: 1,
        tx: cn || cp ? '待除污 ' + [cn && cn + ' 組', cp && cp + ' 名傷患'].filter(Boolean).join('、') : '沒有人待除污',
        how: B.st.decon
          ? B.sq.some((q) => q.cont && tacIn(q) && q.task === 'idle')
            ? '還有沾到化學品的小組停在裡面：選他按「撤出」，出來就會去除污'
            : tacHowDecon(B)
          : '沾到化學品的人要先除污才能送醫：' +
            (B.sq.some((q) => (q.ty === 'hazmat' || q.epa) && !q.down)
              ? '按「⚡ 下指令」開設除污站'
              : tacHasCar(inc, ['51', '機'])
                ? '等化災車到了開設除污站' + tacCodeEta(inc, ['51', '機'])
                : '沒有除污站時，救護組約 1 分鐘後會就地粗除污再送；要快一點就按「現場車輛」叫化災車'),
      });
    }
    const left = tacLeftN(B);
    if (B.vtot > 0 || left > 0)
      items.push({
        ok: left === 0,
        tx: left ? '待救 ' + left + ' 名' : '人員救出',
        ...tacHowSave(inc, B, left),
      });
    const evac = B.pts.length + onScene(inc).filter((u) => (u.load || 0) > 0).length;
    // 還有人沒救出來，就不能算後送完成
    if (evac > 0 || B.vtot > 0)
      items.push({
        ok: !evac && !left,
        quiet: !evac && !!left && !B.tx, // 還沒救出人：前一項已經說了，畫面上不重複
        how: evac ? (tacAmbFree(inc, B) >= B.pts.length ? '救護車正在接送傷患' : tacHowAmb(inc, B)) : '',
        tx: evac
          ? '待後送 ' + evac + ' 名'
          : left
            ? B.tx
              ? '後送未完（已送 ' + B.tx + ' 名）'
              : '尚無人後送'
            : '後送完成',
      });
    if (!tacScReadyDone(B) && items.every((x) => x.ok))
      items.push({ ok: false, tx: '現場收尾', how: '等小組把帶出來的人交給救護組' });
    if (B.traf && B.traf.rd && B.traf.rd.rec === 1) {
      const n = B.traf.rd.cl.filter((l) => l >= 0).length;
      items.push({ ok: !n, tx: n ? '待開放 ' + n + ' 車道' : '車道全開', how: '照下面的順序移走事故車，再開放車道' });
    }
  }
  if (tacSecKnownN(inc) > 1) {
    const openOther = tacSecKnownBs(inc).filter((s) => s !== B && !s.done).length;
    items.push({
      ok: openOther === 0,
      tx: openOther ? '其他作業區還有 ' + openOther + ' 區' : '全區完成',
      how: '這一區好了，切到上面還沒完成的分區',
    });
  }
  return items;
}
function tacCloseHTML(inc, B) {
  const items = tacCloseItems(inc, B);
  if (!items.length) return B.done ? '<div class="tclose ok"><span class="tclb">✓ 本區已完成</span></div>' : '';
  const allOk = items.every((x) => x.ok);
  const nx = tacNextOf(inc, B, items);
  const doneTxt = B.done ? '✓ 本區已完成' : allOk ? '✓ 條件達成，即將結案…' : '結案條件';
  return (
    '<div class="tclose' +
    (allOk || B.done ? ' ok' : '') +
    '" title="達成所有項目並維持 3 秒後自動結案">' +
    '<span class="tclb">' +
    doneTxt +
    '</span>' +
    items
      .filter((x) => !x.quiet)
      .map((x) => '<span class="tci ' + (x.ok ? 'ok' : 'todo') + '">' + (x.ok ? '✓ ' : '○ ') + esc(x.tx) + '</span>')
      .join('') +
    (nx ? tacShipWords(B, tacNextHTML(inc, B, nx)) : '') +
    '</div>'
  );
}
// 側欄：火勢撲滅後，列出結案前還差什麼，並可一鍵派閒置小組處理或全面交給 SOP 自動收尾
function tacFinishHTML(inc, B) {
  const F = tacFinish(inc, B);
  if (!F) return '';
  const u = B.out ? '區' : '室';
  const it = [];
  if (F.emb) it.push('餘燼 ' + F.emb + ' 處（殘火處理）');
  const hall = F.left ? tacHallVic(B) : [];
  if (hall.length) it.push(tacNm(B, hall[0].f, hall[0].c) + '有人倒臥，尚未帶出（搜索）');
  else if (F.left)
    it.push(F.un ? '還有受困者未救出（搜索）' : '人數對不上，可能有人躲在浴室、儲藏室、床下（次級搜索）');
  else if (tacLeftN(B)) it.push('還有 ' + tacLeftN(B) + ' 名正在帶出來');
  if (F.pts) it.push('傷患 ' + F.pts + ' 名待後送');
  if (F.leak) it.push('洩漏未止');
  if (!it.length && !F.un && !B.hOK) return '';
  const canAuto =
    !B.done &&
    !F.leak &&
    (F.emb || F.un || F.left) &&
    (B.sop !== 1 || B.sq.some((q) => q.pc && !q.down && (q.task === 'idle' || q.task === 'hold')));
  let h =
    '<div class="note fin"><b>🧯 火勢已撲滅</b>　' +
    (it.length ? '結案前還需要：' + it.join('、') : '主要目標已達成，可以結案') +
    (F.un ? '；尚有 ' + F.un + ' ' + u + '未搜索（可能有人躲藏）' : '') +
    (B.hOK ? '<div class="sub" style="color:#8de5c4">✓ 已符合善後條件，可交給轄區分隊善後並提前返隊。</div>' : '') +
    '<div class="finb">';
  if (B.hOK && !B.done) h += '<button data-thand="1" class="hand">✓ 交給轄區分隊善後</button>';
  if (canAuto)
    h +=
      '<button data-tfin="auto" title="啟用全自動 SOP 並釋放待命小組，自動完成剩餘殘火處理與搜索收尾">🤖 一鍵自動收尾</button>';
  if (F.emb) h += '<button data-tfin="overhaul">🧯 派閒置小組殘火處理</button>';
  if (F.un || F.left) h += '<button data-tfin="search">🔦 派閒置小組' + (F.un ? '搜索' : '次級搜索') + '</button>';
  if (!B.role.search && (F.un || F.left))
    h +=
      '<button data-trole="search" title="搜救組長會自動派員把各層搜完（需開設指揮站、有幕僚名額）">指派搜救組長（自動搜索）</button>';
  return (
    h +
    '</div>' +
    (tacSopOn(inc, B) ? '<div class="sub">SOP 開啟中：沒被你指揮的小組會自動接手搜索與殘火處理。</div>' : '') +
    '</div>'
  );
}
