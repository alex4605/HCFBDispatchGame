// ===== 救護車的日常插曲：家屬要求遠送、回程加油、血汙報停清消 =====
// 遠送：非危急個案偶爾要求送到較遠的熟悉醫院；各分隊作風不同（好說話／照規定），答應會讓救護車離開轄區更久
// 結果寫進 S.emsFar 供輿情貼文與新聞串聯；低機率由議員服務處出面「關心」
const FAR_P = 0.08; // 每件可後送的非危急救護案提出遠送的機率
const FAR_POL_P = 0.12; // 遠送要求由議員服務處出面關心的機率
const FAR_LOG_N = 12;
const FUEL_P = 0.06; // 返隊途中順道加油
const GORE_K = new Set([
  'rtc',
  'machine',
  'buscrash',
  'pileup',
  'brawl',
  'armedfight',
  'fall',
  'traumaohca',
  'majortrauma',
  'moto',
  'selfharm',
  'birth',
]);
const GORE_P = 0.45; // 血汙案件送醫後需返隊報停清消的機率
const FAR_WHY = ['平常都在那邊看診，病歷在那裡', '主治醫師在那間', '家人在那邊上班比較好照顧', '上次在那裡開刀'];

/** 分隊對遠送的作風（依隊名固定）：回傳答應機率 */
function farStAccept(si) {
  const nm = (SPOT[si] && SPOT[si].n) || '';
  let h = 7;
  for (let i = 0; i < nm.length; i++) h = (h * 31 + nm.charCodeAt(i)) >>> 0;
  return h % 5 < 3 ? 0.8 : 0.2;
}

/** 遠送紀錄 */
function farLog() {
  if (!Array.isArray(S.emsFar)) S.emsFar = [];
  return S.emsFar;
}

/** 單位通聯：案件還在就記進案件通聯，否則只播勤務頻道聲並放頂部訊息 */
function farSay(u, inc, s) {
  const ic = inc && S.inc.includes(inc) ? inc : null;
  if (ic && typeof radio === 'function') {
    radio(ic, u.cs || u.code, s);
    return;
  }
  if (typeof chatSay === 'function' && !(typeof TAC !== 'undefined' && TAC.open))
    chatSay(u.cs || u.code, CC_CALLSIGN + '，' + (u.cs || u.code) + '，' + s, { strat: 1, bg: true });
  msg = (u.cs || u.code) + '：' + s;
}

/** 依車程排序的綜合醫院（不含精神專科） */
function farHospRank(x, y) {
  const k = K(x, y);
  const out = [];
  for (let i = 0; i < HOSP.length; i++) {
    const h = HOSP[i];
    if (HPSY.has(h.n)) continue;
    const D = baseF(h, 0).D;
    let dd = D[k];
    if (dd === INF && HWL[k]) dd = D[NN + HLI[k]];
    if (dd < INF) out.push({ i, d: dd });
  }
  return out.sort((a, b) => a.d - b.d);
}

/**
 * 後送前：家屬可能要求遠送。答應就把 u.hTo 指向較遠醫院（toHosp 會改走那裡）
 * 每案只問一次；危急個案、精神專科個案、跨縣市與義消車不適用
 */
function emsFarReq(u, inc) {
  if (!u || !inc || inc.train || u.ma || u.vol || u.hTo != null || u.si == null || !SPOT[u.si]) return false;
  const fl = inc.fl || (inc.fl = {});
  if (fl.farQ) return false;
  fl.farQ = 1;
  const pm = inc.pm || {};
  if (pm.dead || pm.ohca || pm.als || u.hcrit) return false;
  if (typeof isEmsCritical === 'function' && isEmsCritical(inc)) return false;
  if (typeof psyHospOk === 'function' && psyHospOk(inc)) return false;
  if (farCityBusy()) return false;
  if (rng() >= FAR_P) return false;
  const rk = farHospRank(Math.round(u.x), Math.round(u.y));
  if (rk.length < 2) return false;
  // 要求的醫院：第 2～3 近、車程不超過最近的 2.6 倍
  const cand = rk.slice(1, 3).filter((o) => o.d > rk[0].d && o.d <= rk[0].d * 2.6 + 20);
  if (!cand.length) return false;
  const pick = cand[Math.floor(rng() * cand.length)];
  const polQ = rng() < FAR_POL_P;
  const yes = rng() < farStAccept(u.si) + (polQ ? 0.15 : 0);
  const near = HOSP[rk[0].i].n,
    far = HOSP[pick.i].n;
  const why = FAR_WHY[Math.floor(rng() * FAR_WHY.length)];
  const stN = SPOT[u.si].n;
  if (yes) {
    u.hTo = pick.i;
    farSay(u, inc, '家屬要求送' + far + '（' + why + '），病況穩定，同意遠送，返隊時間會拉長。');
    pubAdd(0.25, '同意遠送');
  } else {
    farSay(u, inc, '家屬要求送' + far + '，依規定送最近適當醫院' + near + '，已向家屬說明。');
    pubAdd(-0.25, '拒絕遠送');
  }
  if (polQ) {
    const dPol = yes ? 0.6 : -1.2;
    polAdd(dPol);
    if (!yes) pubAdd(-0.3, '議員關心遠送');
    if (typeof uiToast === 'function')
      uiToast(
        '議員關心：' + stN + '遠送' + far,
        yes
          ? '議員服務處來電請分隊幫忙，' + stN + '已同意遠送。議會關係 +' + dPol + '，但這台救護車會離開轄區比較久。'
          : '家屬找議員服務處陳情「救護車不肯送」，議員要求說明拒絕遠送的理由。議會關係 ' + dPol + '。',
        yes ? 'info' : 'warn',
        8000,
      );
  }
  const L = farLog();
  L.unshift({ t: S.t, day: S.day, si: u.si, h: far, ok: yes ? 1 : 0, pol: polQ ? 1 : 0, addr: inc.addr || '' });
  if (L.length > FAR_LOG_N) L.length = FAR_LOG_N;
  return yes;
}

/** 送醫前記下是否為血汙案件（交接清消後依此決定要不要返隊報停清消） */
function emsGoreMark(u, inc) {
  if (!u || !inc || inc.train || u.ma || u.vol) return;
  if (GORE_K.has(inc.k) && rng() < GORE_P) u.gore = 1;
}

/** 全市有大量傷病患或重大案件進行中：救護車回程不繞去加油、清消只做快速擦拭不報停 */
function farCityBusy() {
  return S.inc.some((i) => !i.train && KIND[i.k] && (KIND[i.k].mci || KIND[i.k].big));
}

/** 返隊途中：偶爾順道加油（每車每天最多一次，延後約 8～14 秒才出發） */
function unitBackFuel(u, inc) {
  if (!u || u.st !== 'back' || u.ma || u.vol || u.fuelD === S.day || farCityBusy()) return;
  if (rng() >= FUEL_P) return;
  u.fuelD = S.day;
  u.turn = Math.max(u.turn || 0, 8 + rng() * 6);
  farSay(
    u,
    inc,
    ['回程順道加油，加完返隊。', '油量剩四分之一，先去加油再返隊。', '回程去加油站加油。'][Math.floor(rng() * 3)],
  );
}

/** 抵達分隊：血汙案件報停清消（車內與擔架消毒） */
function unitGoreOos(u) {
  if (!u || !u.gore) return false;
  u.gore = 0;
  if (farCityBusy()) return false;
  u.st = 'oos';
  u.oosT = 40 + rng() * 30;
  u.oosReason = '清消';
  farSay(u, null, '車內血跡多，回隊報停清消，消毒完成再回報。');
  return true;
}
