// 戰術指揮：到場標準作業（SOP）、新到場提醒與建議任務、收尾協助
// SOP：玩家指揮時，沒被玩家下過令的小組依標準作業自動行動（第一車攻擊、佔水、救助組搜索、編 RIT…）；
// 玩家一下令，該組就歸玩家指揮；玩家指揮的組待命超過 30 秒，交回 SOP
'use strict';
let tacAIRun = 0; // 模擬步進中（AI、任務自動銜接）下的命令不算玩家的
const tacSopOn = (inc, B) => {
  if (B.sop === undefined) B.sop = inc.train ? 0 : 1;
  return !!B.sop;
};
// 玩家指揮時要交給戰術 AI 的模組：已指派的職務＋ SOP（只用沒被玩家指揮的小組）
function tacPlayMods(inc, B) {
  const M = { safety: B.role.safety, water: B.role.water, search: B.role.search, ems: B.role.ems };
  // SOP 全部（1）：攻擊、搜索、水源、救護、RIT；安全後勤（2）：只管水源、救護、RIT，攻擊與搜索由你指揮
  if (tacSopOn(inc, B))
    Object.assign(
      M,
      B.sop === 2
        ? { water: 1, ems: 1, rit: 1, only: (q) => !q.pc }
        : { attack: 1, search: 1, water: 1, ems: 1, rit: 1, only: (q) => !q.pc },
    );
  return M;
}
// 每幀：記錄到場時間、玩家指揮的組待命 30 秒後交回 SOP
function tacSopStep(inc, B, dt) {
  for (const q of B.sq) {
    if (q.seen === undefined) q.seen = S.t;
    if (!q.pc) continue;
    if (q.task === 'idle' && !q.prev && !q.down && !tacIn(q)) {
      q.pcI = (q.pcI || 0) + dt;
      if (q.pcI > 30 && B.sop === 1) {
        q.pc = 0;
        q.pcI = 0;
        radio(inc, '指揮官', q.cs + ' 待命逾 ' + tacRS(30) + '，依標準作業（SOP）接手。');
      }
    } else q.pcI = 0;
  }
}
// 建議任務：[指令, 樓層, 空間, 說明]；沒有合適的回傳 null
function tacSuggest(inc, B, q) {
  if (q.down || q.tmv || q.rtfLock || q.task === 'station') return null;
  const ok = (k, f, c) => !(tacCan(B, q, k, f, c) || tacRefuse(B, q, k, f, c));
  // 0. 水域與高危 RTF 專屬建議
  if (B.water) {
    const vics = B.cells.filter((x) => x.vic > 0);
    if (q.ty === 'boat') {
      const t = vics.find((x) => x.sub) || vics[0];
      if (t && ok('bsrch', 0, t.c)) return ['bsrch', 0, t.c, '水面搜救 ' + tacNm(B, 0, t.c)];
      return null;
    }
    for (const x of vics) {
      const n = B.L.N[x.c];
      if ((n.bar || n.tetra) && !x.rope && ok('trv', 0, x.c))
        return ['trv', 0, x.c, '架設橫渡繩索 ' + tacNm(B, 0, x.c)];
      if (!x.sub && ok('throw', 0, x.c)) return ['throw', 0, x.c, '拋繩救援 ' + tacNm(B, 0, x.c)];
      if (ok('search', 0, x.c)) return ['search', 0, x.c, '上島搜救 ' + tacNm(B, 0, x.c)];
    }
    return null;
  }
  if (B.rtf && !B.rtf.cleared) {
    const wv = B.cells.find((x) => x.vic > 0 && tacRtfZone(B, x.f, x.c) === 'warm');
    if (wv && ok('rtf', wv.f, wv.c)) return ['rtf', wv.f, wv.c, '編成 RTF 進暖區 ' + tacNm(B, wv.f, wv.c)];
    const cv = B.cells.find((x) => x.vic > 0 && tacRtfZone(B, x.f, x.c) === 'cold');
    if (cv && ok('search', cv.f, cv.c)) return ['search', cv.f, cv.c, '冷區搜救 ' + tacNm(B, cv.f, cv.c)];
    // 樓梯被路障封死：從傷患那一層、不在熱區的窗戶架梯，不必空等警方拆完
    const lad = tacRtfLadWin(B, q, wv || cv);
    if (lad && ok('pitchlad', lad.f, lad.c))
      return ['pitchlad', lad.f, lad.c, '樓梯不通，架梯進 ' + tacNm(B, lad.f, lad.c)];
    return null;
  }
  const wrX = B.chemK && B.chem && tacCP(B.chem).wr,
    sc = B.sc && B.sc.k;
  const burning = B.cells
    .filter((x) => x.ty !== 'stair' && x.h > 0.05 && !(wrX && (x.cz || 0) > 0.03))
    .sort((a, b) => a.f - b.f || b.h - a.h);
  const atk = (x) => B.sq.filter((y) => y.task === 'attack' && y.tf === x.f && y.tc === x.c).length;
  const hall = tacHallVic(B);
  const vic = B.cells.filter(
    (x) =>
      tacPinFree(x) > 0 &&
      (x.rep || x.srch >= 1 || B.out || hall.includes(x)) &&
      x.h < 0.45 &&
      !((x.hz || 0) > tacPPEx(q, 'search')),
  );
  const rit = B.sq.some((y) => y.task === 'rit' || y.task === 'ritgo'),
    inside = B.sq.some((y) => tacIn(y));
  // 1. 化災專責（化災組、環保署應變隊）
  if (B.chem && !B.chem.fuel && (q.ty === 'hazmat' || q.epa)) {
    if (tacCbOn(B) && !B.zone && ok('zone', -1, 0)) return ['zone', -1, 0, '劃設管制區'];
    const lk = B.leak;
    if (lk && !B.chemK && ok('ident', lk.f, lk.c)) return ['ident', lk.f, lk.c, '化物辨識 ' + tacNm(B, lk.f, lk.c)];
    if (lk && lk.on && !lk.np && ok('plug', lk.f, lk.c)) return ['plug', lk.f, lk.c, '止漏 ' + tacNm(B, lk.f, lk.c)];
    const dk = B.cells.find((x) => (x.cz || 0) > 0.03 && !x.dike && ok('dike', x.f, x.c));
    if (dk) return ['dike', dk.f, dk.c, '圍堵 ' + tacNm(B, dk.f, dk.c)];
    const nu = B.cells.find((x) => (x.cz || 0) > 0.03 && !(x.neu || x.foam || x.cover) && ok('neut', x.f, x.c));
    if (nu) return ['neut', nu.f, nu.c, '中和／覆蓋 ' + tacNm(B, nu.f, nu.c)];
  }
  // 2. 特搜醫療組
  if (q.ty === 'med') {
    const pv = B.cells.find((x) => x.pin > 0 && x.vic > 0 && !tacCared(x) && ok('care', x.f, x.c));
    if (pv) return ['care', pv.f, pv.c, '醫療處置 ' + tacNm(B, pv.f, pv.c)];
    return null;
  }
  // 3. 雲梯組
  if (q.ty === 'ladder') {
    if (B.roofV > 0 && ok('roofres', B.F - 1, 0)) return ['roofres', B.F - 1, 0, '屋頂雲梯救援'];
    for (const x of B.cells)
      if (x.vic > 0 && B.L.N[x.c].wins && ok('ladder', x.f, x.c))
        return ['ladder', x.f, x.c, '雲梯救援 ' + tacNm(B, x.f, x.c)];
    for (const x of burning)
      if (B.L.N[x.c].wins && ok('master', x.f, x.c))
        return ['master', x.f, x.c, tacTN(B, 'master') + ' ' + tacNm(B, x.f, x.c)];
    return null;
  }
  // 4. 非火災／特災關鍵步驟（高空、人潮、倒塌、車禍、變電箱、野火）
  if (sc === 'ledge') {
    if (!B.cush && ok('cush', -1, 0)) return ['cush', -1, 0, '架設救生氣墊'];
    const lg = B.cells.find((x) => x.ledge && x.vic > 0);
    if (lg && ok('rope', lg.f, lg.c)) return ['rope', lg.f, lg.c, '繩索救援 ' + tacNm(B, lg.f, lg.c)];
  }
  if (sc === 'crowd') {
    const cr = B.cells.filter((x) => x.crowd > 0.3).sort((a, b) => b.crowd - a.crowd);
    for (const x of cr) if (ok('clear', x.f, x.c)) return ['clear', x.f, x.c, '人潮疏導 ' + tacNm(B, x.f, x.c)];
  }
  if (sc === 'elec' && B.pwOn && B.ebx !== undefined) {
    const ex = tacCel(B, 0, B.ebx);
    if (ex && ex.h > 0.03 && ok('extg', 0, B.ebx)) return ['extg', 0, B.ebx, '滅火器壓制 ' + tacNm(B, 0, B.ebx)];
  }
  if (B.cells.some((x) => x.rub)) {
    const sh = B.cells.find((x) => x.rub && !x.shore && ok('shore', x.f, x.c));
    if (sh) return ['shore', sh.f, sh.c, '支撐 ' + tacNm(B, sh.f, sh.c)];
    const lo = B.cells.find((x) => x.rub && !x.loc && ok('locate', x.f, x.c));
    if (lo) return ['locate', lo.f, lo.c, '生命探測 ' + tacNm(B, lo.f, lo.c)];
  }
  if (B.cells.some((x) => x.pin > 0)) {
    const st = B.cells.find((x) => x.pin > 0 && !x.rub && !x.stab && ok('stab', x.f, x.c));
    if (st) return ['stab', st.f, st.c, '車輛穩固 ' + tacNm(B, st.f, st.c)];
    const ex = B.cells.find((x) => x.pin > 0 && (x.rub ? x.shore : x.stab) && ok('extr', x.f, x.c));
    if (ex) return ['extr', ex.f, ex.c, '破壞救援 ' + tacNm(B, ex.f, ex.c)];
    const cv = B.cells.find((x) => x.pin > 0 && x.vic > 0 && !tacCared(x) && ok('care', x.f, x.c));
    if (cv) return ['care', cv.f, cv.c, '醫療處置 ' + tacNm(B, cv.f, cv.c)];
  }
  if (B.wild) {
    for (const x of burning) {
      if (q.ty === 'pump' && ok('attack', x.f, x.c))
        return ['attack', x.f, x.c, tacTN(B, 'attack') + ' ' + tacNm(B, x.f, x.c)];
      if (ok('beat', x.f, x.c)) return ['beat', x.f, x.c, '撲打 ' + tacNm(B, x.f, x.c)];
    }
    const bk = B.cells.find((x) => x.h <= 0.05 && ok('brk', x.f, x.c));
    if (bk) return ['brk', bk.f, bk.c, '開設防火線 ' + tacNm(B, bk.f, bk.c)];
  }
  // 油料／管線洩漏止漏
  if (B.chem && (B.chem.fuel || B.chem.util) && B.leak && B.leak.on && !B.leak.np && ok('plug', B.leak.f, B.leak.c))
    return ['plug', B.leak.f, B.leak.c, '止漏 ' + tacNm(B, B.leak.f, B.leak.c)];
  // 5. 一般義消：優先屋外過渡射水、鄰棟防護或殘火
  if (q.sk === 'vol') {
    for (const x of burning)
      if (ok('trans', x.f, x.c)) return ['trans', x.f, x.c, '屋外過渡射水 ' + tacNm(B, x.f, x.c)];
    const e = B.cells.find((x) => x.emb && x.h < 0.05 && ok('overhaul', x.f, x.c));
    if (e) return ['overhaul', e.f, e.c, '殘火處理 ' + tacNm(B, e.f, e.c)];
    return null;
  }
  // 6. 幫浦組、機器人、義消+：水線滅火與殘火
  if (q.ty === 'pump' || q.ty === 'robot' || q.sk === 'volp') {
    for (const x of burning)
      if (atk(x) < 2 && !((x.hz || 0) > tacPPEx(q, 'attack')) && ok('attack', x.f, x.c))
        return ['attack', x.f, x.c, tacTN(B, 'attack') + ' ' + tacNm(B, x.f, x.c)];
    const e = B.cells.find((x) => x.emb && x.h < 0.05);
    if (e && q.ty !== 'robot' && ok('overhaul', e.f, e.c))
      return ['overhaul', e.f, e.c, '殘火處理 ' + tacNm(B, e.f, e.c)];
  }
  if (!rit && inside && q.ty !== 'robot' && ok('rit')) return ['rit', -1, 0, '編成 RIT'];
  for (const x of vic)
    if (ok('search', x.f, x.c))
      return ['search', x.f, x.c, tacTN(B, 'search') + ' ' + tacNm(B, x.f, x.c) + '（有受困者）'];
  const un = B.cells
    .filter((x) => x.ty === 'room' && x.sl < 1 && x.h < 0.45 && !((x.hz || 0) > tacPPEx(q, 'search')))
    .sort((a, b) => Math.abs(a.f - B.of) - Math.abs(b.f - B.of));
  for (const x of un.slice(0, 12))
    if (ok('search', x.f, x.c)) return ['search', x.f, x.c, tacTN(B, 'search') + ' ' + tacNm(B, x.f, x.c)];
  // 初搜都做完、人數還對不上：次級搜索（起火層附近、初搜時煙最濃的房間優先，與 AI 指揮相同）
  if (!un.length && q.ty !== 'robot' && tacNeedS2(B)) {
    const s2 = tacS2Cells(B, q).sort(
      (a, b) => Math.abs(a.f - B.of) - Math.abs(b.f - B.of) - ((a.ps || 0) - (b.ps || 0)) * 6,
    );
    for (const x of s2.slice(0, 12))
      if (ok('search2', x.f, x.c))
        return ['search2', x.f, x.c, tacTN(B, 'search2') + ' ' + tacNm(B, x.f, x.c) + '（人數還對不上）'];
  }
  const e = B.cells.find((x) => x.emb && x.h < 0.05);
  if (e && q.ty !== 'robot' && ok('overhaul', e.f, e.c))
    return ['overhaul', e.f, e.c, '殘火處理 ' + tacNm(B, e.f, e.c)];
  return null;
}
function tacDoSuggest(inc, B, q) {
  const s = tacSuggest(inc, B, q);
  if (!s) return false;
  return tacOrder(inc, q, s[0], s[1], s[2]);
}
// 待分派：玩家指揮（或 SOP 關閉）而在屋外待命的組
const tacIdleQ = (inc, B) =>
  B.sq.filter(
    (q) =>
      q.task === 'idle' &&
      !q.prev &&
      !q.down &&
      !q.rtfLock &&
      !q.lv &&
      !tacIn(q) &&
      q.ty !== 'robot' &&
      (q.pc || !tacSopOn(inc, B) || B.sop === 2) &&
      !q.sdb &&
      !q.tcert,
  );
// 戰場瓶頸警示條（僅警示，不自動代派）
function tacAlerts(inc, B) {
  if (B.done) return [];
  const out = [];
  const noCyl = B.sq.filter(
    (q) =>
      !q.down &&
      !q.vol &&
      q.ty !== 'robot' &&
      q.ty !== 'ladder' &&
      (q.refill === 'none' || (!B.st.air && !tacSpareFrom(B, q) && q.air < 0.4)),
  );
  if (noCyl.length && !B.st.air)
    out.push({
      lv: 'crit',
      tx: '氣瓶耗盡（' + noCyl.map((q) => q.cs).join('、') + '）：現場無氣瓶充填區，請增派救助器材車（71）支援換瓶',
    });
  const contQ = B.sq.filter((q) => q.cont > 0 && !tacIn(q)),
    contP = B.pts.filter((p) => p.cont > 0);
  if ((contQ.length || contP.length) && !B.st.decon) {
    const parts = [];
    if (contQ.length) parts.push(contQ.length + ' 組人員');
    if (contP.length) parts.push(contP.length + ' 名傷患');
    out.push({
      lv: 'crit',
      tx: '受化學污染（' + parts.join('、') + '）且未設除污站：請開設除污站（需化災車或環保署化災應變隊）',
    });
  }
  if (
    B.chem &&
    !B.chem.fuel &&
    (B.chem.lv >= 3 || !B.chemK) &&
    (!B.chemK || tacLeakOn(B)) &&
    tacPPECap(inc).A < 2 &&
    !B.sq.some((q) => q.epa)
  )
    out.push({
      lv: 'crit',
      tx: '缺乏 A 級防護衣（目前 ' + tacPPECap(inc).A + ' 套）：請增派化災車（51／01）或請求環保署化災應變隊',
    });
  if (B.pts.length > 0 && tacAmbFree(inc, B) === 0)
    out.push({ lv: 'crit', tx: '傷患 ' + B.pts.length + ' 名待送醫，目前無可用救護車，傷勢持續惡化' });
  if (B.pwOn || (B.rf && B.rf.h > 0 && inc.pow < 2))
    out.push({
      lv: 'warn',
      tx:
        '現場尚未斷電（' +
        (inc.pow === 1 ? '電力公司前往斷電中' : '請在「概況」通知斷電') +
        '）：斷電前不要射水，也不要靠近帶電的東西',
    });
  if (
    (B.traf && inc.pol < POL_ST.here && !B.traf.ok) ||
    (B.sc && B.sc.k === 'crowd' && B.cells.some((x) => x.crowd > 0.5) && inc.pol < POL_ST.here)
  )
    out.push({
      lv: 'warn',
      tx: '現場待警方支援交通管制／人潮疏導（' + (inc.pol === POL_ST.going ? '警方趕赴中' : '建議請求 110 支援') + '）',
    });
  if (B.dwn && B.dwn.r > 0.05 && inc.pol < POL_ST.here && B.dwn.mode !== 'evac')
    out.push({
      lv: 'warn',
      tx:
        '化學品往下風處飄散：下風處民眾疏散需警方協助管制（' +
        (inc.pol === POL_ST.going ? '警方趕赴中 ' + tacRS(inc.polT) : '請轉報 110') +
        '），警方到場前只能就地避難',
    });
  if (B.hyd && !tacHydOK(inc, B) && B.sq.some((q) => q.ty === 'pump') && B.cells.some((x) => x.h > 0.05))
    out.push({ lv: 'warn', tx: tacHydN(B) + '位於' + TAC_SDN[B.hyd.side] + '側，目前無幫浦車佔水（僅靠車上水箱）' });
  if (
    B.water &&
    B.cells.some(
      (x) =>
        x.vic > 0 &&
        (x.sub || (B.L.N[x.c].water && tacWAdjShore(B, x.c) === null && !B.L.N[x.c].bar && !B.L.N[x.c].tetra)),
    ) &&
    !B.sq.some((q) => q.ty === 'boat')
  )
    out.push({
      lv: 'crit',
      tx: tacHasCar(inc, ['艇'])
        ? '深水／水下尚有待救者：救生艇還在路上'
        : '深水／水下尚有待救者，現場尚無救生艇：按「🚒 現場車輛」呼叫「救生艇」',
    });
  if (B.rtf && !B.rtf.cleared) {
    const act = B.rtf.threats.filter((t) => t.state !== 'down').length;
    out.push({
      lv: 'crit',
      tx:
        (B.rtf.mode === 'fist'
          ? '徒手鬥毆進行中（'
          : B.rtf.mode === 'brawl'
            ? '持械滋事互毆中（'
            : '高危威脅活動中（') +
        act +
        ' 名）：' +
        (B.rtf.mode === 'fist'
          ? '衝突熱區嚴禁單獨進入，快打警力壓制控場中（'
          : '紅色熱區嚴禁進入，警力自主增援壓制中（') +
        B.rtf.pol.length +
        '/' +
        B.rtf.maxPol +
        ' 組）',
    });
  }
  const F = tacFinish(inc, B);
  if (F && (F.emb || F.left || F.leak)) {
    const b = [];
    if (F.emb) b.push('餘燼 ' + F.emb + ' 處');
    if (F.left) b.push('未救出受困者 ' + F.left + ' 名');
    if (F.leak) b.push('洩漏未止');
    out.push({ lv: 'warn', tx: '火勢已滅，尚待收尾：' + b.join('、') });
  }
  return out;
}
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
      if (t && q.air > 0.45 && tacOrder(inc, q, k, f, t.c, 1)) {
        radio(inc, q.cs, tacFlr(B, q.f) + '完成，往' + tacFlr(B, f) + '續行' + tacTN(B, k) + '。');
        return true;
      }
    }
  return false;
}
// 統一結案條件清單（對應 tac-step.js 實際結案判定，涵蓋火警、謊報、救助、水域、化災、RTF、CIT 與多區指揮）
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
    if (B.chem && !B.chem.nochem) {
      const vp = tacVapLeft(B);
      items.push({ ok: !vp, tx: vp ? '毒氣排煙中' : '氣體安全', how: tacHowVap(B) });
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
            : '到除污站沖洗乾淨才能送醫、再出勤'
          : '沾到化學品的人要先除污才能送醫：' +
            (B.sq.some((q) => (q.ty === 'hazmat' || q.epa) && !q.down)
              ? '按「⚡ 下指令」開設除污站'
              : tacHasCar(inc, ['51', '機'])
                ? '等化災車到了開設除污站' + tacCodeEta(inc, ['51', '機'])
                : '按「現場車輛」叫化災車來開除污站'),
      });
    }
    const left = tacLeftN(B);
    if (B.vtot > 0 || left > 0)
      items.push({
        ok: left === 0,
        tx: left ? '待救 ' + left + ' 名' : '人員救出',
        ...tacHowSave(inc, B, left),
      });
    const evac = B.pts.length + onScene(inc).filter((u) => u.load > 0).length;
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
    (nx ? tacNextHTML(inc, B, nx) : '') +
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
