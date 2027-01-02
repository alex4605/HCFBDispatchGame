// 戰術指揮：到場標準作業（SOP）、新到場提醒與建議任務、收尾協助
// SOP：玩家指揮時，沒被玩家下過令的小組依標準作業自動行動（第一車攻擊、佔水、救助組搜索、編 RIT…）；
// 玩家一下令，該組就歸玩家指揮；玩家指揮的組待命超過 30 秒，交回 SOP
// 接續檔：tac-finish.js（收尾協助（還差什麼、逐層清查、結案條件））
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
    if (B.roofV > 0 && ok('roofres', B.F - 1, 0)) return ['roofres', B.F - 1, 0, '雲梯上屋頂接人'];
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
    if (tacFetchOn(x) && ok('fetch', x.f, x.c)) return ['fetch', x.f, x.c, TAC_TASK.fetch + ' ' + tacNm(B, x.f, x.c)];
    else if (ok('search', x.f, x.c))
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
