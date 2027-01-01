// 局長體質「你是誰」（docs/PLAN-traits.md）：曾經的英雄、鳳凰之子女、救護出身、警力有限民力無窮
// 開局的人脈與底子不同；弟兄對局長的觀感隨親自指揮、巡視與時間慢慢改變（traitGrow），共分三個階段（S.tr.up）
// 只有人的關係與能力不同，經費與車輛都不變
'use strict';

/** 臨危受命的信任由模式決定，體質只在上面小幅加減 */
const SELF_RESCUE = 0.5;
/** 開局：士氣、民意、議會關係、警方默契、急診默契、EMT-P 能力值、都市與鄉間義消各項的加減 */
const SELF_START = {
  hero: { mor: 8, pub: 14 },
  heir: { mor: -8, pol: 12, sync: { pol: 20 }, civ: { rel: 8 } },
  medic: { mor: -5, sync: { er: 15 }, skill: 8 },
  vol: { mor: -9, civ: { rel: 16, prof: 16, youth: 6 } },
};
/** 長期士氣：a 弟兄還不熟時、b 完全信任後 */
const SELF_MOR = { hero: [3, 3], heir: [-6, 0], medic: [-5, 0], vol: [-7, 0] };
/** 英雄：媒體好壞都放大幾倍；民意低於 HERO_LOW 時壞消息不再放大；市民本來就信任他，每日表現分數多幾點 */
const HERO_MEDIA = 2;
const HERO_LOW = 45;
const HERO_PUB = 6;
/** 鳳凰之子女：議會關係長期多幾點 */
const HEIR_POL = 5;
/** 救護出身：開局就有的預立醫囑；火搶、救助的零星持證人數與初任救助訓練比例的倍率 */
const MEDIC_PROTO = ['basic_diag', 'basic_pharm', 'epi_im', 'stemi_read'];
const MEDIC_CERT = 0.4;
const MEDIC_BASE = 0.5;
/** 民力無窮：鄉間義消多出來的資訊度、兩邊各要出力幾秒才算一起做、只靠義消時每場退多少 */
const VOL_INFO = 14;
const VOL_WORK = 8;
/** 義消集結時間倍率（civMetrics） */
const VOL_ETA = 0.7;
const VOL_SOLO = 0.05;

/** 觀感：時間最多占三成，其餘看作為；到 SELF_UP 的門檻就進下一階段，不會退回 */
const SELF_TIME = { d: 45, w: 0.3 };
const SELF_UP = [0.4, 0.9];
const SELF_UP_MOR = 3;

const selfOn = () => !!S.tr && !!SELF_START[S.trait || ''];

/** 開局的底子（titleStart 在模式的開局設定之後呼叫） */
function traitBoot() {
  if (!selfOn()) return;
  const A = SELF_START[S.trait || ''],
    k = S.mode === 'rescue' ? SELF_RESCUE : 1,
    add = (o, f, d) => (o[f] = Math.max(0, Math.min(100, o[f] + d)));
  add(hrEnsure(), 'morale', A.mor * k);
  if (A.pub) add(pubEnsure(), 'v', A.pub * k);
  if (A.pol) polAdd(A.pol * k);
  for (const g in A.sync) add(syncEnsure()[g], 'v', A.sync[g]);
  const secs = civEnsure().sectors;
  for (const s of [secs.urban, secs.rural]) for (const f in A.civ) add(s, f, A.civ[f]);
  if (S.trait === 'vol') {
    secs.rural.info += VOL_INFO;
    secs.urban.maskEquipped = secs.rural.maskEquipped = true;
  }
  if (S.trait === 'medic') {
    const P = emsSkillEnsure();
    P.skill += A.skill;
    for (const id of MEDIC_PROTO) P.unlocked[id] = 2;
    // 多出來的 EMT-P 是既有編制內的人，加給由市府既有預算負擔（hrEmtpDaily）
    for (let si = 0; si < S.nst; si++) {
      const n = Math.min(certStaff(si) - (S.tp[si] || 0), certStaff(si) >= 30 ? 2 : 1);
      if (n <= 0) continue;
      S.tp[si] += n;
      if (S.tr) S.tr.tp += n;
    }
    certDirty();
  }
  hrDirty();
}

/** 弟兄對局長的觀感 0～1：熟了、一起做過事，就不再看出身 */
function traitGrow() {
  const T = S.tr;
  if (!T || !selfOn()) return 0;
  const time = Math.min(1, (S.day - 1) / SELF_TIME.d) * SELF_TIME.w,
    tac = statsEnsure().tot.tac || 0,
    vis = (S.visit && S.visit.tot) || 0;
  let d = 0;
  if (S.trait === 'hero') d = tac * 0.12 + vis * 0.03;
  if (S.trait === 'heir') d = tac * 0.08 + vis * 0.05;
  if (S.trait === 'medic') d = T.n * 0.12 + vis * 0.03 + (certCityFrac('rsc') >= 0.5 ? 0.25 : 0);
  if (S.trait === 'vol') d = T.n * 0.1 + vis * 0.03 - T.solo * VOL_SOLO;
  return time + Math.max(0, Math.min(1 - SELF_TIME.w, d));
}

/** 長期士氣加減（hrMoraleTarget 呼叫）；沒有體質是 0 */
function traitMor() {
  if (!selfOn()) return 0;
  const [a, b] = SELF_MOR[S.trait || ''];
  return (a + (b - a) * traitGrow()) * (S.mode === 'rescue' ? SELF_RESCUE : 1);
}

/** 證照的零星持證與初任比例倍率（training-tree.js 呼叫）；沒有體質是 1 @param {any} c */
const traitCertX = (c) =>
  S.trait === 'medic' && (c.cat === 'fire' || c.cat === 'resc') ? (c.base ? MEDIC_BASE : MEDIC_CERT) : 1;

/** 戰術現場：記下警消與義消各出力幾秒（pubTacStep 呼叫） */
function traitTacStep(inc, B, dt) {
  if (S.trait !== 'vol' || KIND[inc.k].cls !== '火警') return;
  const W = (B.volW = B.volW || { v: 0, c: 0 }),
    busy = (q) => !q.down && q.task !== 'idle' && q.task !== 'rit' && q.task !== 'exit';
  if (B.sq.some((q) => q.vol && busy(q))) W.v += dt;
  if (B.sq.some((q) => !q.vol && q.ty !== 'ems' && !q.epa && !q.sdb && !q.tcert && busy(q))) W.c += dt;
}

/** 結案（traitClose 呼叫）：救護出身看親自指揮的火警；民力無窮看兩邊有沒有一起做 */
function selfClose(inc, Bs) {
  const T = S.tr,
    K = KIND[inc.k];
  if (!T || K.cls !== '火警') return;
  if (S.trait === 'medic' && Bs.length) T.n++;
  if (S.trait !== 'vol') return;
  // 沒有親自指揮的大火，由現場指揮官安排，兩邊都會上
  if (!Bs.length) {
    if (K.lv >= 2) T.n++;
    return;
  }
  const v = Bs.reduce((a, B) => a + (B.volW ? B.volW.v : 0), 0),
    c = Bs.reduce((a, B) => a + (B.volW ? B.volW.c : 0), 0);
  if (v < VOL_WORK) return;
  if (c >= VOL_WORK) T.n++;
  else T.solo++;
}

/** 換日：觀感到了下一個階段 */
function selfDaily() {
  const T = S.tr;
  if (!T || !selfOn()) return;
  if (T.up >= SELF_UP.length || traitGrow() < SELF_UP[T.up]) return;
  // 光靠時間不算：至少要親自指揮過一次，或兩邊一起做過一場
  if (!(S.trait === 'medic' || S.trait === 'vol' ? T.n : statsEnsure().tot.tac)) return;
  T.up++;
  T.upDay = S.day;
  if (T.up === SELF_UP.length) hrMoraleEv(SELF_UP_MOR, '隊員認同局長');
}
