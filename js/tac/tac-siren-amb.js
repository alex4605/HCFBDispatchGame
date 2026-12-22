// 第二批環境音的觸發（js/tac/tac-siren.js 的 sirenAmb 每 0.25 秒呼叫；只讀狀態、不改模擬）
// - 戰術畫面：指揮站無線電（指揮車到場時較明顯）、大量傷患現場人群嘈雜與哭喊、火場初期住警器警報、
//   非火警室內現場偶爾聽到住警器沒電的「啾」聲、破壞脫困時的油壓器材（瓦礫堆改為圓盤切割機）、
//   垂直排煙開孔的鏈鋸、救生艇船外機（移動時加速）
// - 颱風／豪雨特殊日：各畫面都有雨聲，颱風再加風聲（分隊平面圖在室內，聲音較小）
// - 戰略地圖（119 受理台）：尚未派遣的案件越多，其他席位的電話鈴越密；進行中的案件越多，多線對話越熱鬧
'use strict';
/** @type {WeakMap<object, {ex: number, wk: number, t: number, saw: number}>} */
const sirenWork = new WeakMap();
/** @type {WeakMap<object, number>} 救生艇上次所在的格子與移動時間 */
const sirenBoatAt = new WeakMap();
/** @type {WeakMap<object, number>} */
const sirenBoatT = new WeakMap();
let sirenChirpT = 0;
/** 火場住警器是否還在響：室內火勢還小（大火燒毀或被水淹就不響），且還沒被入室小組按下靜音 @param {any} B */
function tacAlarmRinging(B) {
  if (!B || B.alarmOff || !(B.F > 0) || (B.traf && B.traf.rd)) return false;
  if (B.rtf && B.rtf.alarmT > 0) return true; // 嫌犯按下的火警發信機
  let h = 0;
  for (const x of B.cells) if (x && x.h > 0.04) h += x.h;
  const fire = h > 0 ? 1 - Math.exp(-h / 2.5) : 0;
  return fire > 0.02 && fire < 0.55;
}
/** 颱風／豪雨強度：{rain, wind}（特殊日中段最強） */
function sirenWx() {
  const cur = S.sday && S.sday.cur;
  if (!cur || (cur.k !== 'rain' && cur.k !== 'typhoon')) return null;
  const p = (S.t - cur.t0) / Math.max(1, cur.t1 - cur.t0);
  const x = (0.45 + 0.55 * Math.sin(Math.PI * Math.max(0, Math.min(1, p)))) * (cur.lv ? 1 : 0.8);
  return { rain: x, wind: cur.k === 'typhoon' ? x : 0 };
}
function sirenAmbTacSite(inc, B, fire) {
  const out = {};
  const Kd = inc ? KIND[inc.k] : null;
  const crew = inc ? onScene(inc) : [];
  const now = performance.now();
  // 無線電：現場一直有無線電聲，指揮車（41／行動指揮車）到場成立指揮站後更明顯
  out.radio = crew.some((u) => u.code === '41' || u.code === '指') ? 1 : crew.length ? 0.4 : 0;
  // 人群：大量傷患案類或現場傷患 3 人以上
  const pts = Array.isArray(B.pts) ? B.pts.length : 0;
  if (Kd && (Kd.mci || inc.k === 'crowd')) out.crowd = Math.max(0.4, Math.min(1, 0.3 + 0.08 * pts));
  else if (pts >= 3) out.crowd = Math.min(0.8, 0.15 + 0.1 * pts);
  // 住警器：火勢還小的時候在響；火大了（燒毀或被水淹）就聽不到
  const indoor = B.F > 0 && !(B.traf && B.traf.rd);
  if (tacAlarmRinging(B)) out.smoke = 1;
  else if (indoor && !fire && inc && inc.id % 4 === 1) {
    if (!sirenChirpT) sirenChirpT = now + 6000;
    if (now >= sirenChirpT) {
      sirenChirpT = now + 26000 + ((((now * 7919) | 0) >>> 0) % 14000);
      sfxSmokeChirp(0.4);
    }
  }
  // 破壞器材：破壞脫困進度在動就有聲音；鏈鋸：垂直排煙開孔進度在動
  let ex = 0,
    rub = 0,
    wk = 0;
  for (const q of B.sq || []) {
    if (q.down) continue;
    if (q.task === 'extr' && q.f >= 0 && q.f === q.tf && q.c === q.tc) {
      const cl = tacCel(B, q.f, q.c);
      if (cl) {
        ex += cl.exP || 0;
        if (cl.rub) rub = 1;
      }
    }
    if (q.task === 'vvent') wk += q.wk || 0;
    if (q.ty === 'boat' && q.f >= 0) {
      const at = q.f * 10000 + q.c;
      if (sirenBoatAt.get(q) !== at) {
        if (sirenBoatAt.has(q)) sirenBoatT.set(q, now);
        sirenBoatAt.set(q, at);
      }
      out.boat = Math.max(out.boat || 0, now - (sirenBoatT.get(q) || 0) < 1500 ? 1 : 0.6);
    }
  }
  const w = sirenWork.get(B) || { ex, wk, t: 0, saw: 0 };
  if (ex > w.ex + 1e-4) w.t = now;
  if (wk > w.wk + 1e-4) w.saw = now;
  w.ex = ex;
  w.wk = wk;
  sirenWork.set(B, w);
  if (now - w.t < 900) out[rub ? 'rsaw' : 'hydr'] = 1;
  if (now - w.saw < 900) out.csaw = 1;
  return out;
}
/** 戰略地圖（119 受理台）環境音：phones 幾支電話還沒接、desk 幾個人在通話（沒有案件時只剩小聲的鍵盤） */
function sirenAmbMap() {
  let pend = 0,
    act = 0;
  for (const i of S.inc) {
    if (i.train) continue;
    act++;
    if (!S.units.some((u) => u.inc === i.id)) pend++;
  }
  // 第一件是局長正在看的那通（進線時已響過提示音），第二件起才有電話在旁邊響
  return { phones: Math.min(3, Math.max(0, pend - 1)), desk: act ? Math.min(5, act) : 0.4 };
}
/** 把雨聲／風聲加進環境音強度（室內減半） */
function sirenAddWx(lv, indoor) {
  const wx = sirenWx();
  if (!wx) return lv;
  const o = lv || {};
  const m = indoor ? 0.45 : 1;
  o.rain = wx.rain * m;
  if (wx.wind) o.wind = wx.wind * m;
  return o;
}
