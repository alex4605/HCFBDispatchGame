// 建物大門鎖不鎖、有沒有開著：有管理室的大樓由管理員開門；屋主在家、已經有人跑出來的，門早就從裡面打開了，
// 有些人跑出來忘了關門，煙就從門口流通、火也比較容易拉大，要派人門控。用固定雜湊決定，不耗用模擬亂數
'use strict';

/** 跑出來沒有關門的比例：透天、其他（大樓的門多半會自己關上） */
const TAC_DM_AJAR = { house: 0.45, etc: 0.2 };
/** 人走的大門：不是店面鐵捲門、不是車道 @param {any} e */
const tacDmMain = (e) => !e.shop && !e.ramp && !e.gate && !e.free;

/** 開場：依誰在現場決定大門 @param {any} inc @param {any} B */
function tacDoorMainInit(inc, B) {
  if (B.out || !B.ents.length) return;
  B.dmS = inc.id * 31;
  if (B.by && B.by.gd) {
    // 管理員 24 小時在，大門與車道都是他管的；店面鐵捲門是各店家自己鎖
    for (const e of B.ents)
      if (!e.shop) {
        e.lock = 0;
        e.gdk = 1;
        e.known = 1;
      }
    return;
  }
  // 精神關懷案件：報案的家屬或房東在樓下等，大門是開著的
  if (B.psych) for (const e of B.ents) if (tacDmMain(e)) e.lock = 0;
  if (!B.civ || B.hoax || tacNoFire(B)) return;
  if (!B.civ.ppl) tacAskInit(inc, B);
  const p = B.civ.ppl.find((/** @type {any} */ x) => x.ty === 'owner');
  if (p) tacDoorLeave(B, p.side);
}
/** 有人從裡面走出來：這扇門就開過了，有些人沒有把門帶上 @param {any} B @param {string} [side] */
function tacDoorLeave(B, side) {
  if (B.out || !B.dmS) return;
  const e = B.ents.find((/** @type {any} */ x) => tacDmMain(x) && x.side === side) || B.ents.find(tacDmMain);
  if (!e || e.left) return;
  e.left = 1;
  e.lock = 0;
  e.known = 1;
  const T = B.T || {};
  if (hsh(B.dmS + B.ents.indexOf(e), 861) < (T.lay === 'house' ? TAC_DM_AJAR.house : TAC_DM_AJAR.etc)) e.ajar = 1;
}
/** 門沒關、也沒有人在門口控制：煙會從這裡流通 @param {any} B @param {any} e */
const tacDmFlow = (B, e) => !!e.ajar && !e.lock && !(B.dcS && B.dcS.has(e.side));
/** 這一格就在沒關的大門裡面 @param {any} B @param {any} x */
const tacDmAt = (B, x) =>
  !B.out && B.ents.some((/** @type {any} */ e) => e.ajar && e.c === x.c && tacEF(B, e) === x.f && tacDmFlow(B, e));
/** 每次更新通風路徑時：煙從沒關的大門冒出來，提醒一次 @param {any} inc @param {any} B */
function tacDoorMainWarn(inc, B) {
  if (B.dmW || B.out || !B.sq.length) return;
  const e = B.ents.find(
    (/** @type {any} */ x) => tacDmFlow(B, x) && (tacCel(B, tacEF(B, x), x.c) || { s: 0 }).s > 0.18,
  );
  if (!e) return;
  B.dmW = 1;
  radio(
    inc,
    '安全官',
    TAC_SDN[e.side] + '側大門沒有關，煙正從門口往外冒，新鮮空氣也一直進去；還沒準備好進攻前，可以派一組在門口門控。',
  );
}
