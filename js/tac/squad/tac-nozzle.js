// 戰術指揮：瞄子射型（直線水柱／開花水霧）。現場的瞄子轉一下就能換，不花時間、不換水帶
// 沒有人指定時照任務自動選：打火點用水柱，防護、侷限與帶電設備用水霧；玩家指定的射型在下一道命令之前有效
'use strict';

/** 自動用水霧的任務：目的是降溫、擋熱、帶煙，不是把水打進火點 @type {Record<string, number>} */
const TAC_NZ_FOG = { guard: 1, confine: 1, cover: 1, hydro: 1, dcool: 1, dctrl: 1 };
/** 這些任務由隊員手持瞄子，射型可以自己選 @type {Record<string, number>} */
const TAC_NZ_ANY = { attack: 1, trans: 1, guard: 1, confine: 1, cover: 1, hold: 1, overhaul: 1 };
/** 射型名稱與一句話說明 */
const TAC_NZ_N = { jet: '水柱', fog: '水霧' };
const TAC_NZ_TIP = {
  jet: '直線水柱：打得遠、穿得進火點，產生的蒸汽少；旁邊的房間降溫有限，帶電設備不可以用',
  fog: '開花水霧：一大片，壓熱煙、替旁邊的房間降溫比較快；打旺火比較慢，房間沒有排煙開口時蒸汽會燙到隊員',
};

/** 目標是還沒斷電的太陽能板：只能用水霧 @param {any} inc @param {any} B @param {any} q */
function tacNzLive(inc, B, q) {
  const f = q.tf >= 0 ? q.tf : q.lf,
    c = q.tf >= 0 ? q.tc : q.lc;
  if (f !== B.F || !B.rfCells || c == null || !(inc.pow < 2)) return false;
  const x = tacCel(B, f, c);
  return !!x && x.rfKind === 'solar';
}
/** 沒有人指定時的射型 @param {any} inc @param {any} B @param {any} q @returns {'jet' | 'fog'} */
const tacNzAuto = (inc, B, q) => (TAC_NZ_FOG[q.task] || tacNzLive(inc, B, q) ? 'fog' : 'jet');
/** 現在的射型 @param {any} inc @param {any} B @param {any} q @returns {'jet' | 'fog'} */
const tacNzOf = (inc, B, q) => (TAC_NZ_ANY[q.task] && q.nzl) || tacNzAuto(inc, B, q);

/** 這一組現在能不能換射型：空字串才可以 @param {any} inc @param {any} B @param {any} q */
function tacNzWhy(inc, B, q) {
  if (q.down) return '該組已倒地';
  if (q.ty === 'ladder' || q.task === 'sky' || q.task === 'master') return '雲梯與車頂砲塔固定用水柱，射程才夠';
  if (!TAC_NZ_ANY[q.task] || !tacHandLine(B, q)) return '手上沒有在射水的水線，先派射水任務';
  if (tacFoamUse(B, q, q.f >= 0 ? tacCel(B, q.f, q.c) : null)) return '正在出泡沫，用的是泡沫瞄';
  if (tacNzLive(inc, B, q)) return '目標還帶電，只能用水霧（先請電力公司斷電）';
  return '';
}
/** 換成另一種射型 @param {any} inc @param {any} B @param {any} q @param {boolean} [quiet] @returns {boolean} */
function tacNzTurn(inc, B, q, quiet) {
  const why = tacNzWhy(inc, B, q);
  if (why) {
    if (!quiet) msg = q.cs + '：' + why;
    return false;
  }
  const to = tacNzOf(inc, B, q) === 'fog' ? 'jet' : 'fog';
  q.nzl = to;
  if (!quiet) {
    radio(inc, q.cs, to === 'fog' ? '收到，瞄子轉開花，改用水霧。' : '收到，瞄子轉直線，改用水柱。');
    msg = q.cs + ' 改用' + TAC_NZ_N[to] + '：' + TAC_NZ_TIP[to].split('：')[1].split('；')[0];
  }
  return true;
}

/** 射型對滅火速度的影響：火越旺，水霧越打不進去 @param {string} nz @param {any} cl */
const tacNzAtk = (nz, cl) => (nz !== 'fog' || cl.fuel ? 1 : cl.h > 0.5 ? 0.7 : cl.h > 0.25 ? 0.85 : 1);
/** 水霧比水柱多產生的蒸汽倍率 @param {string} nz */
const tacNzSteam = (nz) => (nz === 'fog' ? 1.8 : 1);
/** 水霧壓熱煙：本室與門開著的隔壁 @param {any} B @param {any} q @param {any} cl @param {number} dt @param {number} k 水壓 */
function tacNzCool(B, q, cl, dt, k) {
  cl.gh = Math.max(cl.h * 0.6, (cl.gh || 0) - dt * 0.12 * k);
  for (const o of tacNb(B, q.f, q.c)) {
    if (tacShut(B, q.f, q.c, o)) continue;
    const y = tacCel(B, q.f, o);
    y.gh = Math.max(y.h * 0.6, (y.gh || 0) - dt * 0.05 * k);
  }
}

/** 看板小組牌上的射型：按一下就換 @param {any} inc @param {any} B @param {any} q */
function tacNzChip(inc, B, q) {
  if (!TAC_NZ_ANY[q.task] || q.ty === 'ladder' || !tacHandLine(B, q)) return '';
  const k = tacNzOf(inc, B, q),
    why = tacNzWhy(inc, B, q);
  if (/泡沫/.test(why)) return '';
  return (
    '<button class="tnz ' + k + '" data-tnz="' + q.u + '" title="' +
    esc(why || TAC_NZ_TIP[k] + '。按一下改用' + TAC_NZ_N[k === 'fog' ? 'jet' : 'fog']) +
    '">' + (k === 'fog' ? '🌫️ 水霧' : '💧 水柱') + ' ⇄</button>'
  ); // prettier-ignore
}
