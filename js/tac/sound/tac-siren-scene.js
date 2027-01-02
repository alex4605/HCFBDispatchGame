// 現場與分隊的環境音觸發：燃燒、出水、引擎、救命器、車禍車流、搜救犬、貓狗、槍聲（由 tac-siren.js 的 sirenAmb 呼叫）
'use strict';

// 環境音（約每 0.25 秒更新）：
// - 戰術畫面：燃燒（全場火勢總量）、出水（射水中的水線數）、幫浦車引擎（在場怠速，供水線越多轉速越高）、
//   隊員倒地的救命器警報、雲梯伸梯液壓聲、車禍現場車流（警方交管後變小）、正壓排煙送風機、
//   繩索系統架設（橫渡、繩索垂降、立坑人孔吊升）；幫浦車接上消防栓（地上式／地下式／吸水）時播一次接栓聲
// - 分隊平面圖：本分隊整裝出勤中的車輛發動（每台一次）與怠速
const SIREN_CRASH_K = { moto: 1, rtc: 1, buscrash: 1, ucrash: 1 };
/** @type {Set<number>} 分隊平面圖已播過發動聲的車輛 */
const sirenEngOn = new Set();
/** @type {WeakMap<TacticalState, boolean>} 各現場是否已接上水源（只記聲音用，不寫回模擬狀態） */
const sirenHydOn = new WeakMap();
function sirenHydSfx(inc, B) {
  const on = !!(B.hyd && B.sq.some((q) => q.ty === 'pump' && q.tside === B.hyd.side && !q.tmv));
  const was = sirenHydOn.get(B);
  sirenHydOn.set(B, on);
  // 第一次看到這個現場時只記狀態，避免切換畫面時誤播
  if (!on || was !== false) return;
  const at = inc ? wspSrc(inc).at : null;
  sfxHydrant(B.hyd.draft ? 'd' : at ? mapHydType(at[0], at[1]) : 'a');
}
// 現場狗叫：動物咬傷現場的狗吠、動物救援受困動物的哀鳴、特搜搜救犬偶爾吠叫（間隔用時鐘雜湊，不用亂數）
let sirenDogT = 0;
function sirenDogs(inc) {
  if (!inc) return;
  const kind =
    inc.k === 'dogbite'
      ? 'bark'
      : inc.k === 'animal'
        ? 'whine'
        : onScene(inc).some((u) => u.code === '搜')
          ? 'k9'
          : null;
  const now = performance.now();
  if (!kind) {
    sirenDogT = 0;
    return;
  }
  if (!sirenDogT) sirenDogT = now + 1500;
  if (now < sirenDogT) return;
  const h = ((now * 7919) | 0) >>> 0;
  sirenDogT = now + (kind === 'k9' ? 14000 : 6000) + (h % 6000);
  sfxDog(kind, ((h % 9) - 4) / 6);
}
// 塑膠／合成材料為主的空間用途（燃燒聲較尖銳、夾雜熔滴爆響）
const SIREN_SYN_K = { shelf: 1, rack: 1, store: 1, machine: 1, shop: 1, stall: 1 };
// 火場單發音效的節奏（只影響聲音，用畫面時間的雜湊，不碰模擬亂數）
let sirenFireSd = 0,
  sirenSteamWas = 0;
function sirenFireRnd() {
  if (!sirenFireSd) sirenFireSd = (performance.now() * 7919) >>> 0 || 1;
  sirenFireSd = (sirenFireSd * 1664525 + 1013904223) >>> 0;
  return sirenFireSd / 0xffffffff;
}
/** 每 0.25 秒：依火勢偶爾響起木樑嘎吱、瓶罐爆開、天花板掉落；水柱剛打進火點時一聲「嘶——」 */
function sirenFireEvts(B, fire, syn, steam) {
  const pan = (sirenFireRnd() - 0.5) * 1.2;
  if (steam > 0.12 && sirenSteamWas < 0.05) sfxFireEvt('hit', pan);
  sirenSteamWas = steam;
  if (fire < 0.08) return;
  const r = sirenFireRnd();
  if (r < 0.012 * fire) sfxFireEvt('creak', pan);
  else if (r < 0.012 * fire + 0.02 * fire * syn) sfxFireEvt('pop', pan);
  else if (fire > 0.5 && r > 1 - 0.01 * fire) sfxFireEvt('fall', pan);
}
function sirenAmbTac(B) {
  const inc = findInc(TAC.id);
  sirenHydSfx(inc, B);
  sirenDogs(inc);
  let h = 0,
    hSyn = 0,
    hLi = 0,
    hWet = 0;
  for (const x of B.cells) {
    if (!x || !(x.h > 0.04)) continue;
    h += x.h;
    // 燃燒物分類：鋰電池、塑膠／合成材料（貨架、倉儲、機械、深層堆積物）、其餘以木作家具為主
    if (x.li) hLi += x.h;
    else if (x.deep || SIREN_SYN_K[tacK(B, x.f, x.c)]) hSyn += x.h;
    if (x.wet) hWet += x.h;
  }
  if (B.rfCells) for (const x of B.rfCells) if (x && x.h > 0.04) h += x.h;
  let n = 0,
    nHeavy = 0,
    nFoam = 0,
    np = 0,
    pass = 0,
    hyd = 0,
    rig = 0,
    extg = 0;
  const pit = B.sc && B.sc.k === 'pit';
  for (const q of B.sq || []) {
    if (q.down && q.ty !== 'robot') pass = 1;
    if (q.ty === 'ladder' && q.ext > 0 && q.ext < 1) hyd = 1;
    if (q.task === 'extg' && !q.down) extg = 1;
    if ((q.task === 'trv' && q.wP > 0) || (q.task === 'rope' && q.wk > 0)) rig = 1;
    if (pit && q.f >= 0 && B.L.N[q.c] && B.L.N[q.c].hole && q.ty !== 'robot' && !q.down) rig = 1;
    if (!q.line || !(q.pf > 0) || !TAC_WET[q.task] || q.burst > 0 || q.down) continue;
    n++;
    if (q.src === 'pump') np++;
    if (q.foam) nFoam++;
    else if (TAC_WET_HEAVY[q.task] || q.task === 'master' || q.ty === 'ladder') nHeavy++;
  }
  const rigs = inc ? onScene(inc).filter((u) => !isAmb(u)).length : 0;
  const rpm = Math.min(1, np * 0.3);
  const fire = h > 0 ? 1 - Math.exp(-h / 2.5) : 0;
  const steam = hWet > 0 && n ? 1 - Math.exp(-hWet / 0.6) : 0;
  sirenFireEvts(B, fire, h > 0 ? hSyn / h : 0, steam);
  const nHand = n - nHeavy - nFoam;
  return {
    ...sirenAmbTacSite(inc, B, fire),
    fire,
    fireSyn: h > 0 ? fire * Math.min(1, (hSyn / h) * 1.3) : 0,
    fireLi: hLi > 0 ? Math.min(1, 0.4 + hLi) : 0,
    steam,
    water: nHand ? Math.min(1, 0.45 + 0.18 * nHand) : 0,
    stream: nHeavy ? Math.min(1, 0.55 + 0.2 * nHeavy) : 0,
    foam: nFoam ? Math.min(1, 0.5 + 0.2 * nFoam) : 0,
    pump: rigs ? 0.5 + 0.5 * rpm : 0,
    pumpRpm: rpm,
    pass,
    hyd,
    traffic: inc && SIREN_CRASH_K[inc.k] ? (inc.pol ? 0.45 : 0.85) : 0,
    ppv: B.ppv ? 1 : 0,
    rig,
    extg,
  };
}
// 分隊平面圖的動物聲：隊貓偶爾喵一聲或呼嚕，警鈴響時不叫；特搜在隊時搜救犬玩拋接偶爾興奮地吠
let sirenPetT = 0;
function sirenPets(si, prep) {
  const now = performance.now();
  if (!sirenPetT || sirenPetT - now > 60000) sirenPetT = now + 4000;
  if (prep || now < sirenPetT) return;
  const h = ((now * 7919) | 0) >>> 0;
  sirenPetT = now + 9000 + (h % 12000);
  const cat = stnCatOf(si);
  const k9 = stnK9Home(si, stnUnits(si));
  if (k9 && (!cat || h % 2)) {
    sfxDog('bark', -0.2);
  } else if (cat) sfxCat(h % 3 ? 'meow' : 'purr', -0.4);
}
function sirenAmbStn(si) {
  let prep = 0;
  for (const u of S.units) {
    if (u.si !== si || u.st !== 'go' || !(u.turn > 0) || sirenNone(u)) continue;
    prep++;
    if (!sirenEngOn.has(u.id)) {
      sirenEngOn.add(u.id);
      sfxRollDoor();
      sfxEngineStart(((u.id % 5) - 2) / 4);
    }
  }
  for (const id of [...sirenEngOn]) {
    const u = findUnit(id);
    if (!u || u.st !== 'go' || !(u.turn > 0)) sirenEngOn.delete(id);
  }
  sirenPets(si, prep);
  return prep ? { pump: Math.min(1, 0.45 + 0.15 * prep), pumpRpm: 0 } : null;
}
// RTF 槍聲：每畫格檢查新出現的射擊（同一射手同一畫格算一次點放），依射手的武器發出對應槍聲
// 警方：員警手槍、霹靂小組衝鋒槍、維安特勤隊／步兵／後備／陸戰隊突擊步槍；歹徒依持有的武器（步槍、散彈槍、衝鋒槍、手槍；刀械與徒手不發槍聲）
const SIREN_POL_GUN = {
  patrol: 'pistol',
  swat: 'smg',
  npasog: 'rifle',
  infantry: 'rifle',
  reserve: 'rifle',
  marine: 'rifle',
};
/** @type {WeakSet<object>} */
const sirenShotSeen = new WeakSet();
function sirenThreatGun(R, s) {
  // 找最接近這發子彈起點的威脅者
  let best = null,
    bd = 1e9;
  for (const t of R.threats || []) {
    if (t.f !== s.f) continue;
    const p = TAC.B && TAC.B.L ? tacRtfPos(TAC.B, t) : null;
    const d = p ? Math.hypot(p[0] - s.x0, p[1] - s.y0) : 0;
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  const tx = best ? (best.nm || '') + '·' + (best.wpn || '') : '';
  if (best && (best.knife || best.unarmed)) return null;
  if (/步槍|恐怖|假想敵|長槍|AK|M4/.test(tx)) return 'rifle';
  if (/散彈|霰彈|獵槍/.test(tx)) return 'shotgun';
  if (/衝鋒|烏茲|MP5/.test(tx)) return 'smg';
  if (/槍/.test(tx) || !best || !best.wpn) return 'pistol';
  return null; // 棍棒、酒瓶等器械
}
function sirenShots() {
  const B = TAC.B,
    R = B && B.rtf;
  if (!R || !Array.isArray(R.shots)) return;
  const vol = new Set();
  for (const s of R.shots) {
    if (sirenShotSeen.has(s)) continue;
    sirenShotSeen.add(s);
    if (s.melee || s.spray || s.fist) continue;
    const who = s.fromPol ? 'p' + s.pid : 't' + Math.round(s.x0 * 10) + ',' + Math.round(s.y0 * 10);
    if (vol.has(who)) continue;
    vol.add(who);
    const k = s.fromPol ? SIREN_POL_GUN[s.tier] || 'pistol' : sirenThreatGun(R, s);
    if (k) sfxGun(k);
  }
}
