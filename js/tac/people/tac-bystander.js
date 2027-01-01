// 無關民眾：同一棟樓其他樓層的住戶與一樓管理室（在家、開門張望、下樓、樓下聚集、關門等候）
// 只影響畫面與通聯文字：住戶不會變成受困者，也不影響火勢、小組與評分；用固定雜湊決定行為，不耗用模擬亂數
'use strict';

/** 有住戶或上班族的多樓層建物 */
const TAC_BY_FIRE = new Set(['hifire', 'cook', 'hoax', 'smoke', 'cookodor', 'alarm', 'evfire', 'acfire', 'solarfire', 'smokerep', 'skyscraper', 'ktvfire', 'hotelfire', 'cramfire', 'officefire']); // prettier-ignore
const TAC_BY_MAX = 18; // 救護現場的住戶上限；火警依場所決定（tac-by-place.js）
const TAC_BY_GUARD_F = 5; // 地上幾層以上才有管理室
/** 移動速度（平面格／遊戲秒）與每下一層樓的時間 */
const TAC_BY_V = 0.62;
const TAC_BY_STAIR = 2.6;

/** 住戶說的話 @type {Record<string, string[]>} */
const TAC_BY_SAY = {
  peek: ['是哪一樓在響？', '有聞到味道嗎？', '要下樓嗎？', '是真的還是又誤報？'],
  down: ['走樓梯，不要搭電梯！', '證件帶了，走吧。', '小孩牽好，慢慢走。', '門我有關上。'],
  smoke: ['樓梯有煙，先回去把門關好！', '下不去，我們在房間等！'],
  told: ['好，我們現在就下去。', '消防員說可以走，快。'],
  out: [
    '我家貓還在上面…',
    '樓上那戶平常都在家。',
    '是幾樓燒起來？',
    '有人看到火嗎？',
    '要等多久才能上去？',
    '人都下來了就好。',
  ],
  calm: ['樓上怎麼了？', '有救護車來了。', '需要幫忙嗎？', '小聲一點，不要一直看。'],
  calmOut: ['我剛好下樓倒垃圾…', '不要拍啦，尊重一下。', '車子我移開了，讓他們過。'],
};

/** 這個現場有沒有無關民眾：fire 火警類（會廣播、會下樓）、home 救護類（在家或在走廊張望） @param {any} inc @param {any} B @param {any} T */
function tacByMode(inc, B, T) {
  if (inc.train || B.out || T.secBld || B.F - B.bf < 3) return '';
  if (T.home && B.psych) return 'home';
  return TAC_BY_FIRE.has(inc.k) && !B.sc && T.lay === 'corridor' ? 'fire' : '';
}

/** 一樓當管理室的房間：靠走廊、離入口最近、不是入口本身 @param {any} B */
function tacByGuardRoom(B) {
  const ent = B.ents.map((/** @type {any} */ e) => e.c),
    e0 = B.L.ent[B.arr] !== undefined ? B.L.ent[B.arr] : 0;
  const L = B.L.N.filter(
    (/** @type {any} */ n) =>
      n.ty === 'room' &&
      !n.court &&
      !ent.includes(n.c) &&
      n.nb.some((/** @type {number} */ o) => B.L.N[o].ty === 'hall') &&
      !tacCel(B, B.bf, n.c).vic,
  ).sort((/** @type {any} */ a, /** @type {any} */ b) => tacGd(B, a.c, e0) - tacGd(B, b.c, e0));
  return L.length ? L[0].c : -1;
}

/** 建立住戶與管理室（建物、受困者與入口都決定好之後才呼叫） @param {any} inc @param {any} B @param {any} T */
function tacByInit(inc, B, T) {
  const mode = tacByMode(inc, B, T);
  if (!mode) return;
  const H = (/** @type {number} */ a, /** @type {number} */ b) => hsh(inc.id * 31 + a, 500 + b),
    N = B.L.N,
    Fa = B.F - B.bf,
    f0 = mode === 'home' ? B.psych.pat.f : B.of,
    calm = mode === 'home' || !!B.hoax,
    PL = tacByPlace(inc),
    max = mode === 'home' ? TAC_BY_MAX : PL.max,
    occ = mode === 'home' ? 0.85 : tacByOcc(PL);
  const by = { mode, nm: PL.nm, at: PL.say || '', f0, t: 0, ppl: /** @type {any[]} */ ([]), al: /** @type {number[]} */ ([]), gd: /** @type {any} */ (null), bc: /** @type {any} */ (null), said: {}, sayT: 3, side: '', nOut: 0 }; // prettier-ignore
  // 地面層：救護現場的一樓是店面，樓層高的另有管理室
  if (mode === 'home')
    for (const n of N) if (n.ty === 'room' && !n.court) tacCel(B, B.bf, n.c).k = n.small ? 'store' : 'shop';
  const gc = Fa >= TAC_BY_GUARD_F && !PL.rm ? tacByGuardRoom(B) : -1;
  if (gc >= 0) {
    tacCel(B, B.bf, gc).k = 'guard';
    const n = N[gc];
    by.gd = { c: gc, f: B.bf, gx: n.gx + n.gw / 2, gy: n.gy + n.gh * 0.5, st: 'panel', wp: [], a: 0, seed: inc.id * 7 + 5, say: '', sayT: 0 }; // prettier-ignore
  }
  // 每層的住戶：分戶公寓以戶為單位；沒有分戶的以房間為單位；救護現場一層一戶
  const uent = N.filter((/** @type {any} */ n) => n.uent),
    rooms = N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court && !n.small),
    base = mode === 'home' ? rooms.slice(0, 1) : uent.length ? uent : rooms;
  /** @type {any[]} */
  const hs = [];
  for (let f = B.bf + 1; f < B.F; f++)
    base.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
      if (mode === 'home' ? f === f0 : f === f0 && (n.c === B.oc || (n.u !== undefined && n.u === N[B.oc].u))) return;
      if (H(f * 40 + i, 1) > occ || (PL.rm && !PL.rm.includes(tacK(B, f, n.c)))) return;
      // 住在哪一間：同一戶裡挑一間沒有受困者的房間
      const own = N.filter((/** @type {any} */ m) => m.ty === 'room' && !m.court && (mode === 'home' || (n.u !== undefined ? m.u === n.u : m === n)) && !tacCel(B, f, m.c).vic && !(B.civs || []).some((/** @type {any} */ v) => v.f === f && v.c === m.c)); // prettier-ignore
      if (!own.length) return;
      const big = own.filter((/** @type {any} */ m) => !m.small),
        rm = PL.rm ? n : (big.length ? big : own)[Math.floor(H(f * 40 + i, 2) * (big.length || own.length))];
      hs.push({ f, c: rm.c, o: H(f * 40 + i, 3) });
    });
  hs.sort((a, b) => a.o - b.o);
  let id = 0;
  for (const h of hs) {
    const sd = h.f * 40 + h.c,
      sz = Math.min(
        max - id,
        mode === 'home' ? 1 + Math.floor(H(sd, 4) * 2.6) : tacBySize(PL, H(sd, 4), B.L.N[h.c].u !== undefined),
      ),
      n = N[h.c],
      dF = h.f - f0,
      r = H(sd, 5);
    // 起火層與直上層先走；往上依序；起火層以下多半只是探頭看看
    let plan, d;
    if (calm) {
      plan = r < (mode === 'home' ? 0.12 : 0.32) ? 'out' : r < 0.62 ? 'peek' : 'stay';
      d = 4 + H(sd, 6) * 45;
    } else if (PL.out && r < PL.out) {
      plan = 'out';
      d = 1;
    } else if (dF === 0 || dF === 1) {
      plan = r < 0.7 ? 'out' : 'go';
      d = 1 + H(sd, 6) * 8;
    } else if (dF > 1) {
      plan = r < 0.35 ? 'out' : r < 0.78 ? 'go' : 'stay';
      d = 6 + dF * 5 + H(sd, 6) * 20;
    } else {
      plan = r < 0.4 ? 'out' : r < 0.6 ? 'go' : r < 0.85 ? 'peek' : 'stay';
      d = 8 + H(sd, 6) * 30;
    }
    for (let k = 0; k < sz; k++) {
      // 特別場所的人依那個房間常見的年齡與衣著（tac-who.js）；住家的第三位起是小孩
      const pk = PL.rm ? [h.f, h.c, 200 + k, '', 0] : undefined,
        w = pk && tacWho(B, pk),
        kid = (w ? w.kid : k > 1 || (k === 1 && H(sd, 7) < 0.3)) ? 1 : 0,
        old = (w ? w.old : !kid && H(sd, 8 + k) < 0.2) ? 1 : 0;
      by.ppl.push({
        id: id++,
        hh: sd,
        hd: k ? 0 : 1, // 這一戶由他開口說話
        pk,
        deaf: inc.k === 'ktvfire' && H(sd, 9) < TAC_KTV_DEAF ? 1 : 0, // 音樂太大聲，還不知道失火
        f: h.f,
        c: h.c,
        hf: h.f,
        hc: h.c,
        gx: n.gx + n.gw * (0.5 + (H(sd, 11 + k) - 0.5) * (sz > 3 ? 0.72 : 0.5)),
        gy: n.gy + n.gh * (0.5 + (H(sd, sz > 3 ? 31 + k : 14 + k) - 0.5) * (sz > 3 ? 0.68 : 0.5)),
        a: H(sd, 17 + k) * TAU,
        st: plan === 'out' ? 'out' : 'home',
        u: plan === 'out' ? 1 : 0,
        plan,
        d: d + k * 0.7,
        wp: [],
        wt: 0,
        kid,
        old,
        seed: (inc.id * 97 + id * 131) & 0xffff,
        say: '',
        sayT: 0,
      });
    }
    if (id >= max) break;
  }
  // 聚集點：優先抵達側的人行道，讓出門口
  by.side = B.sd[B.arr] && B.sd[B.arr].road ? B.arr : TAC_SIDES.find((s) => B.sd[s].road) || B.arr;
  B.by = by;
  tacByCount(by);
}

/** 樓下人數；每個人在聚集點的位置依下樓順序排 @param {any} by */
function tacByCount(by) {
  let n = 0;
  for (const p of by.ppl)
    if (p.st === 'out') {
      if (p.sl === undefined) p.sl = by.nSl = (by.nSl || 0) + 1;
      n++;
    }
  by.nOut = n;
}

/** 這一格住戶走不走得過去 @param {any} B @param {number} f @param {number} c */
const tacByClear = (B, f, c) => {
  const x = tacCel(B, f, c);
  return !!x && x.s < 0.3 && x.h < 0.1;
};

/** 相鄰兩空間門口的平面座標 @param {any} B @param {number} a @param {number} b */
function tacByDoor(B, a, b) {
  const p = B.L.N[a],
    q = B.L.N[b];
  return [
    (Math.max(p.gx, q.gx) + Math.min(p.gx + p.gw, q.gx + q.gw)) / 2,
    (Math.max(p.gy, q.gy) + Math.min(p.gy + p.gh, q.gy + q.gh)) / 2,
  ];
}

/** 走到 (tf, tc) 的路線；tf 為 -1 表示走出建物，走不通回傳 null @param {any} B @param {any} p @param {number} tf @param {number} tc */
function tacByRoute(B, p, tf, tc) {
  const path = tacPath(B, p.f, p.c, tf, tc, true);
  if (!path || !path.length) return null;
  /** @type {any[]} */
  const wp = [];
  let f = p.f,
    c = p.c;
  for (const [nf, nc] of path) {
    if (nf < 0) {
      const e = B.ents.find((/** @type {any} */ x) => x.c === c && !(x.shop && x.lock)) || B.ents[0],
        d = (e && e.pt) || B.L.door[e ? e.side : B.arr] || [0, 0];
      wp.push({ f, c, x: d[0], y: d[1] }, { f: -1, c: 0, x: d[0], y: d[1], side: e ? e.side : B.arr });
      break;
    }
    const n = B.L.N[nc];
    if (nf !== f) wp.push({ f: nf, c: nc, x: n.gx + n.gw / 2, y: n.gy + n.gh / 2, w: TAC_BY_STAIR });
    else {
      const d = tacByDoor(B, c, nc);
      wp.push({ f, c, x: d[0], y: d[1] });
      const last = nf === tf && nc === tc;
      if (n.ty === 'stair' || last) wp.push({ f, c: nc, x: n.gx + n.gw / 2, y: n.gy + n.gh / 2 });
      else wp.push({ f, c: nc, x: d[0], y: d[1] });
    }
    f = nf;
    c = nc;
  }
  return wp;
}

/** 沿路線走一步；回傳 1 走完、-1 前面有煙、0 還在走 @param {any} B @param {any} p @param {number} dt @param {number} v */
function tacByWalk(B, p, dt, v) {
  let left = dt;
  while (left > 0) {
    const w = p.wp[0];
    if (!w) return 1;
    if (w.f >= 0 && (w.f !== p.f || w.c !== p.c) && !tacByClear(B, w.f, w.c)) return -1;
    if (w.w) {
      // 上下樓梯：停在樓梯間一段時間後換到另一層
      p.wt += left;
      if (p.wt < w.w) return 0;
      left = p.wt - w.w;
      p.wt = 0;
    } else {
      const dx = w.x - p.gx,
        dy = w.y - p.gy,
        d = Math.hypot(dx, dy);
      if (d > 0.01) p.a = Math.atan2(dy, dx);
      if (d > left * v) {
        p.gx += (dx / d) * left * v;
        p.gy += (dy / d) * left * v;
        return 0;
      }
      left -= d / v;
    }
    p.f = w.f;
    p.c = w.c;
    p.gx = w.x;
    p.gy = w.y;
    if (w.side) {
      p.es = w.side;
      tacDoorLeave(B, w.side);
    }
    p.wp.shift();
  }
  return p.wp.length ? 0 : 1;
}

/** 說一句話（泡泡約 3.5 秒） @param {any} p @param {string} k @param {number} n @param {any} [by] */
function tacByTalk(p, k, n, by) {
  const A = by && by.at ? TAC_BY_SAY_AT[by.at] : null,
    L = (A && A[k]) || TAC_BY_SAY[k];
  p.say = L[Math.floor(hsh(p.seed + n, 61) * L.length)];
  p.sayT = 3.5;
}

/** 管理員的通報，寫進案件通聯紀錄 @param {any} inc @param {string} s */
function tacByLog(inc, s) {
  inc.log.push({ w: '民', s: '（大樓管理員）' + s, t: S.t - inc.t0 });
}

/** 住戶每步的行動 @param {any} inc @param {any} B @param {any} by @param {any} p @param {number} dt */
function tacByPerson(inc, B, by, p, dt) {
  if (p.sayT > 0) p.sayT -= dt;
  if (p.st === 'out') {
    if (p.u < 1) p.u = Math.min(1, p.u + dt / 5);
    return;
  }
  const x = tacCel(B, p.f, p.c),
    alone = !!p.hd,
    v = TAC_BY_V * (p.old ? 0.6 : p.kid ? 0.85 : 1);
  if (p.wp.length) {
    const r = tacByWalk(B, p, dt, v);
    if (r < 0) {
      // 前面有煙：退回門內關門等候（消防常說的「濃煙關門」）
      const n = B.L.N[p.hc];
      if (p.f === p.hf && tacByClear(B, p.hf, p.hc)) {
        p.c = p.hc;
        p.wp = [{ f: p.hf, c: p.hc, x: n.gx + n.gw / 2, y: n.gy + n.gh / 2 }];
      } else p.wp = [];
      p.st = 'shelter';
      p.d = 25;
      if (alone) tacByTalk(p, 'smoke', 1);
    } else if (r > 0) {
      if (p.f < 0) {
        p.st = 'out';
        p.u = 0;
        tacByCount(by);
      } else if (p.st === 'back') p.st = 'home';
    }
    return;
  }
  // 房間變危險而且還走得出去就走；走不出去的在火到之前已經離開（不列為受困者）
  if (x && (x.h > 0.1 || x.s > 0.5)) {
    p.st = 'out';
    p.u = 1;
    p.f = -1;
    p.c = 0;
    p.es = B.arr;
    tacByCount(by);
    return;
  }
  // KTV 關掉音響以前，包廂裡的人不知道失火
  if (!(p.deaf && B.ktv && B.ktv.on)) p.d -= dt;
  // 搜索小組到了這一戶：請住戶下樓
  if (
    by.mode === 'fire' &&
    !p.told &&
    B.sq.some((/** @type {any} */ q) => q.f === p.f && q.c === p.c && tacIn(q) && !q.down)
  ) {
    // prettier-ignore
    p.told = 1;
    p.plan = 'go';
    p.d = 2;
    if (alone) tacByTalk(p, 'told', 2);
  }
  if (p.d > 0) return;
  const go = () => {
    const w = tacByRoute(B, p, -1, 0);
    // 出門前先看樓梯：起點以外的路上有煙就留在家裡
    if (!w || w.some((/** @type {any} */ q) => q.f >= 0 && !tacByClear(B, q.f, q.c))) {
      p.st = 'shelter';
      p.d = 20;
      return;
    }
    p.wp = w;
    p.st = 'down';
    if (alone) tacByTalk(p, 'down', 3, by);
  };
  if (p.plan === 'go') go();
  else if (p.plan === 'peek') {
    if (p.st === 'peek') {
      // 看一看：火警時四成決定下樓，其他人回家
      p.plan = by.mode === 'fire' && hsh(p.hh + inc.id, 71) < 0.4 ? 'go' : 'stay';
      p.d = 1;
      const w = p.plan === 'stay' ? tacByRoute(B, p, p.hf, p.hc) : null;
      if (w) {
        p.wp = w;
        p.st = 'back';
      }
      return;
    }
    // 走到自家門外的走廊；警方正在控場時不出來
    const hall = B.L.N.find((/** @type {any} */ n) => n.ty === 'hall' && tacPath(B, p.f, p.c, p.f, n.c, true).length && tacByClear(B, p.f, n.c)), // prettier-ignore
      w = hall && !(B.rtf && !B.rtf.cleared) ? tacByRoute(B, p, p.f, hall.c) : null;
    if (!w) {
      p.d = 15;
      return;
    }
    // 站在門邊就好，不走到走廊中央
    w[w.length - 1].x = w[w.length - 2].x + (hsh(p.seed, 5) - 0.5) * 0.24;
    w[w.length - 1].y = w[w.length - 2].y + (hsh(p.seed, 6) - 0.5) * 0.24;
    p.wp = w;
    p.st = 'peek';
    p.d = 14 + hsh(p.seed, 7) * 14;
    if (alone) tacByTalk(p, by.mode === 'fire' ? 'peek' : 'calm', 4);
  }
}

/** 廣播：畫面上每層走廊都看得到，並寫進通聯 @param {any} inc @param {any} by @param {string} k @param {string} s */
function tacByCast(inc, by, k, s) {
  by.said[k] = 1;
  by.bc = { s, t: 9 };
  if (by.gd) by.gd.st = 'mic';
  tacByLog(inc, '大樓廣播：' + s);
}

/** 受信總機與管理員 @param {any} inc @param {any} B @param {any} by @param {number} dt */
function tacByGuard(inc, B, by, dt) {
  const gd = by.gd;
  if (by.bc && (by.bc.t -= dt) <= 0) {
    by.bc = null;
    if (gd && gd.st === 'mic') gd.st = 'panel';
  }
  // 受信總機：煙到哪一層，哪一層的燈就亮，亮了不會自己熄
  for (let f = 0; f < B.F; f++)
    if (!by.al.includes(f) && B.cells.some((/** @type {any} */ x) => x.f === f && x.s > 0.25)) by.al.push(f);
  if (!gd) return;
  if (gd.sayT > 0) gd.sayT -= dt;
  if (!by.pk && B.sq.some((/** @type {any} */ q) => q.f === B.bf && q.c === gd.c)) by.pk = 1;
  const x = tacCel(B, B.bf, gd.c);
  if (gd.st !== 'out' && (x.s > 0.3 || x.h > 0.05)) {
    gd.st = 'out';
    gd.f = -1;
    by.bc = null;
    tacByLog(inc, '一樓有煙，管理室待不住了，我先到外面跟你們會合。');
    return;
  }
  if (gd.st === 'out') return;
  if (by.mode === 'home') {
    if (!by.said.lead && by.t > 3) {
      by.said.lead = 1;
      gd.say = '是 ' + tacFlr(B, by.f0) + '，樓梯在這邊。';
      gd.sayT = 5;
      tacByLog(inc, '你們要去 ' + tacFlr(B, by.f0) + ' 對吧？樓梯在走廊那頭，我先請其他住戶不要圍觀。');
    }
    return;
  }
  const on = by.al.length > 0;
  if (!by.said.panel && by.t > 3) {
    by.said.panel = 1;
    gd.say = on ? '總機在響，我先廣播！' : '有住戶說聞到味道。';
    gd.sayT = 5;
  }
  if (!by.said.go && by.t > 7)
    tacByCast(
      inc,
      by,
      'go',
      on
        ? tacFlr(B, by.f0) + ' 發生火警，該樓層及以上住戶請由安全梯往下避難，不要搭電梯；樓梯有煙請回房關門等候救援。'
        : '消防人員正在查證，請住戶先留意門外狀況，不要搭乘電梯。',
    );
  const hot = B.cells.some((/** @type {any} */ c) => c.h > 0.05);
  if (by.said.go && !by.said.again && on && hot && by.t > 60)
    tacByCast(inc, by, 'again', '消防人員正在滅火，還在屋內的住戶請把門關好，用濕布塞住門縫，不要開門查看。');
  if (by.said.go && !by.said.end && on && !hot && by.t > 25)
    tacByCast(inc, by, 'end', '火勢已經控制，請住戶繼續在樓下等候，消防人員確認安全後再上樓。');
}

/** 每步更新（tacIncidentStep 呼叫） @param {any} inc @param {any} B @param {number} dt */
function tacByStep(inc, B, dt) {
  const by = B.by;
  if (!by || B.done) return;
  by.t += dt;
  tacByGuard(inc, B, by, dt);
  for (const p of by.ppl) tacByPerson(inc, B, by, p, dt);
  // 樓下與走廊的人輪流講話，一次一句
  by.sayT -= dt;
  if (by.sayT <= 0) {
    by.sayT = 7;
    const L = by.ppl.filter((/** @type {any} */ p) => p.st === 'out' && p.u >= 1);
    if (L.length)
      tacByTalk(L[Math.floor(hsh(inc.id + Math.floor(by.t), 81) * L.length)], by.mode === 'fire' ? 'out' : 'calmOut', Math.floor(by.t), by); // prettier-ignore
  }
}

/** 還在屋內的住戶人數（樓層列與概況用） @param {any} B @param {number} [f] */
const tacByIn = (B, f) =>
  B.by ? B.by.ppl.filter((/** @type {any} */ p) => p.st !== 'out' && (f === undefined || p.f === f)).length : 0;

/** 現場概況：住戶動向與受信總機（問過管理員，或有小組進到管理室才知道） @param {any} B */
function tacByHTML(B) {
  const by = B.by;
  if (!by) return '';
  const n = tacByIn(B);
  let h =
    '<div class="row" title="同棟樓的其他' +
    by.nm +
    '，不是受困者，不需要派小組救援"><span>同棟' +
    by.nm +
    '</span><span>樓下 ' +
    by.nOut +
    ' 人 · 在屋內 ' +
    n +
    ' 人</span></div>';
  if (by.gd && by.mode === 'fire')
    h +=
      '<div class="row"><span>受信總機</span><span>' +
      (!by.pk
        ? '<span class="sub">還沒問管理員</span>'
        : by.al.length
          ? '<b style="color:var(--red)">' +
            by.al.map((/** @type {number} */ f) => tacFlr(B, f)).join('、') +
            ' 動作</b>'
          : '沒有動作') +
      '</span></div>';
  return h;
}
