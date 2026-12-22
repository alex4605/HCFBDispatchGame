// 選到小組時的無線電回話：報呼號確認選對人，語氣透露氣量、高溫、疲勞與分隊士氣
// 只負責畫面與聲音：用真實時間，不用 rng()、不改模擬狀態；MAYDAY 聚焦時保持靜默
'use strict';
const TAC_ACK_SAME = 10000, // 同一組再回話的間隔（毫秒）
  TAC_ACK_GAP = 900, // 連續點不同小組的間隔
  TAC_ACK_MS = 2400; // 泡泡停留
/** 回話句子，# 代入呼號、% 代入氣量 @type {Record<string, string[]>} */
const TAC_ACK_L = {
  carry: ['# 收到，正帶著人往外走！', '#，手上有傷患，先送出去！'],
  air: ['# 收到……氣量剩 %，要準備出來了。', '#，氣量 %，撐不久，請講。', '# 收到，警報快響了，氣量 %。'],
  hot: ['# 收到！裡面很燙，長話短說！', '#！火就在前面，請講！', '# 收到，這裡溫度很高！'],
  tired: ['# 收到……呼……請講。', '#……喘一下……收到。', '# 收到，大家有點沒力了。'],
  rest: ['# 收到，休息中，隨時可以再上。', '#，還在換氣瓶，請講。'],
  low: ['#……收到。', '嗯，#。', '#，聽到了。'],
  high: ['# 收到！隨時可以上！', '#，精神很好，請指示！', '# 收到，交給我們！'],
  norm: ['# 收到。', '# 收到，請指示。', '#，請講。', '# 在，請講。'],
};
/** 各組上次回話的時間與累計次數 @type {{ at: Map<any, number>, last: number, n: number }} */
const TAC_ACK = { at: new Map(), last: -1e9, n: 0 };
/** 這個小組此刻的語氣（最要緊的先講） @param {any} B @param {Squad} q */
function tacAckTone(B, q) {
  const x = !B.out && q.f >= 0 && q.c >= 0 ? tacCel(B, q.f, q.c) : null;
  if (q.carry) return 'carry';
  if (x && q.air < 0.35 && tacDressScba(B)) return 'air';
  if (x && x.h > 0.3) return 'hot';
  if (q.fat > 0.6) return 'tired';
  if (q.refill) return 'rest';
  // 士氣只看本局分隊的車；義消、自衛編組與外縣市支援用一般語氣
  const u = S.units.find((v) => v.id === q.u);
  if (!u || u.ma || !SPOT[u.si] || !S.hr) return 'norm';
  const m = S.hr.morale + stnMorOff(u.si);
  return m < 45 ? 'low' : m >= 75 ? 'high' : 'norm';
}
/** 選到小組時回一句話 @param {any} B @param {any} id 小組編號 */
function tacAck(B, id) {
  const now = performance.now(),
    q = B.sq.find((x) => x.u === id);
  if (!q || q.down || q.gone || q.ty === 'robot' || !tfxLive(B) || TFX.out || tacFxFocus() > 0) return;
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || tacRoadOn(inc)) return;
  if (now - TAC_ACK.last < TAC_ACK_GAP || now - (TAC_ACK.at.get(id) ?? -1e9) < TAC_ACK_SAME) return;
  if (TAC_ACK.at.size > 80) TAC_ACK.at.clear();
  TAC_ACK.at.set(id, now);
  TAC_ACK.last = now;
  const L = TAC_ACK_L[tacAckTone(B, q)],
    s = L[TAC_ACK.n++ % L.length].replace('#', q.cs).replace('%', Math.max(1, Math.round(q.air * 100)) + '%');
  // 同時只留一句回話，不蓋住呼救
  TFX.say = TFX.say.filter((x) => !x.ack);
  TFX.say.push({ B, u: q.u, t0: now, t1: now + TAC_ACK_MS, L: [s], red: false, ack: true });
  sfxRadio(0);
}
/** 這個小組正在回話（作業中的泡泡先讓開） */
const tacAckOn = (u) => TFX.say.some((x) => x.ack && x.u === u && x.t1 > performance.now());
