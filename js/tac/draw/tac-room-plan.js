// 室內陳設：房間怎麼擺。家具以公尺為單位靠牆、成組或成排擺放，避開門口；同一間房每次排出來都一樣，燒過之後家具還在原位、只是焦黑
// 家具長什麼樣子在 tac-room-art*.js，各種房間擺什麼在 tac-room-fit-*.js，地板在 tac-room-floor.js
'use strict';

/**
 * 一件家具：k 畫法（FN_ART）；x, y 中心；w 沿牆寬、d 深；rot 0 背靠北牆、1 東、2 南、3 西；o 其他設定
 * @typedef {{ k: string, x: number, y: number, w: number, d: number, rot: number, o: any }} FnItem
 */
const FN_SIDE = { n: 0, e: 1, s: 2, w: 3 };

/** 房間裡一公尺是幾個像素：和人的大小相配，小房間的家具跟著縮小；住家與浴室的家具畫大一點，才不會空蕩蕩 @param {number} u 房間短邊 @param {number} t 格子大小 @param {string} [kd] */
function fnScale(u, t, kd = '') {
  const g = FN_FLOOR_KIND[kd],
    [cap, short] = /^(bath|wc|infirm)$/.test(kd)
      ? [3.9, 2.5]
      : g === 'home' || g === 'kitchen' || kd === 'guestrm'
        ? [3.3, 3.5]
        : [2.7, 3.5];
  return Math.min(tacPR(t) * cap, u / short);
}

class FnRoom {
  /** @param {number[]} r @param {number} M @param {number} seed @param {number[][]} [doors] 門口位置 @param {string} [win] 有窗的牆 */
  constructor(r, M, seed, doors, win) {
    this.x = r[0];
    this.y = r[1];
    this.w = r[2];
    this.h = r[3];
    this.M = M;
    this.W = r[2] / M; // 公尺
    this.H = r[3] / M;
    this.win = win || '';
    this.sd = (seed * 9301 + 49297) % 233280;
    /** @type {FnItem[]} */
    this.it = [];
    const q = 0.55 * M;
    /** @type {number[][]} */
    this.occ = (doors || []).map((p) => [p[0] - q, p[1] - q, q * 2, q * 2]);
    this.nd = this.occ.length;
  }
  rnd() {
    return (this.sd = (this.sd * 9301 + 49297) % 233280) / 233280;
  }
  /** @template T @param {T[]} a @returns {T} */
  pick(a) {
    return a[Math.floor(this.rnd() * a.length)];
  }
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} [gap] */
  free(x, y, w, h, gap = 0) {
    const e = gap * this.M - 0.5;
    if (x < this.x - 1 || y < this.y - 1 || x + w > this.x + this.w + 1 || y + h > this.y + this.h + 1) return false;
    return !this.occ.some((o) => x < o[0] + o[2] + e && x + w > o[0] - e && y < o[1] + o[3] + e && y + h > o[1] - e);
  }
  /** @param {string} k @param {number} cx @param {number} cy @param {number} w @param {number} d 像素 @param {number} rot @param {any} o @returns {FnItem} */
  add(k, cx, cy, w, d, rot, o) {
    const it = { k, x: cx, y: cy, w, d, rot, o: { ...o, sd: o.sd === undefined ? this.rnd() : o.sd } },
      hz = rot % 2 === 0;
    this.it.push(it);
    if (!o.flat) this.occ.push([cx - (hz ? w : d) / 2, cy - (hz ? d : w) / 2, hz ? w : d, hz ? d : w]);
    return it;
  }
  /** 靠牆擺一件；擺不下回傳 null。o.s 先試哪幾面牆、o.at 沿牆位置 0–1、o.off 離牆多遠、o.room 前面要留的空間
   * @param {string} k @param {number} w @param {number} d 公尺 @param {any} [o] @returns {FnItem | null} */
  wall(k, w, d, o = {}) {
    const M = this.M,
      ss = o.s || this.pick(['nesw', 'eswn', 'swne', 'wnes', 'nwse', 'senw']),
      at = o.at || (this.rnd() < 0.5 ? [0, 1, 0.5, 0.25, 0.75] : [1, 0, 0.5, 0.75, 0.25]),
      off = (o.off === undefined ? 0.08 : o.off) * M;
    for (const fit of o.fix ? [1] : [1, 0.82])
      for (const s of ss) {
        const rot = FN_SIDE[/** @type {'n'} */ (s)],
          hz = rot % 2 === 0,
          L = hz ? this.w : this.h,
          D = hz ? this.h : this.w,
          pw = Math.min(w * M * fit, L - 0.24 * M),
          pd = d * M * (fit < 1 ? 0.9 : 1);
        if (pw < w * M * 0.6 || pd + off + (o.room || 0) * M > D) continue;
        for (const a of at) {
          const c = 0.12 * M + pw / 2 + a * (L - 0.24 * M - pw),
            e = off + pd / 2,
            cx = hz ? this.x + c : s === 'w' ? this.x + e : this.x + this.w - e,
            cy = hz ? (s === 'n' ? this.y + e : this.y + this.h - e) : this.y + c,
            bw = hz ? pw : pd,
            bh = hz ? pd : pw;
          if (this.free(cx - bw / 2, cy - bh / 2, bw, bh, o.gap === undefined ? 0.04 : o.gap))
            return this.add(k, cx, cy, pw, pd, rot, o);
        }
      }
    return null;
  }
  /** 擺在房間中間（cx, cy 是 0–1 的位置） @param {string} k @param {number} cx @param {number} cy @param {number} w @param {number} d 公尺 @param {any} [o] @returns {FnItem | null} */
  mid(k, cx, cy, w, d, o = {}) {
    const M = this.M,
      rot = o.rot || 0,
      x = this.x + cx * this.w,
      y = this.y + cy * this.h,
      bw = (rot % 2 ? d : w) * M,
      bh = (rot % 2 ? w : d) * M;
    return o.flat || o.force || this.free(x - bw / 2, y - bh / 2, bw, bh, o.gap === undefined ? 0.15 : o.gap)
      ? this.add(k, x, y, w * M, d * M, rot, o)
      : null;
  }
  /** 相對於另一件擺：dx 沿著它的寬、dy 往它的前方（公尺，從中心算） @param {FnItem | null} a @param {string} k @param {number} dx @param {number} dy @param {number} w @param {number} d @param {any} [o] @returns {FnItem | null} */
  near(a, k, dx, dy, w, d, o = {}) {
    if (!a) return null;
    const M = this.M,
      q = (a.rot * Math.PI) / 2,
      c = Math.round(Math.cos(q)),
      s = Math.round(Math.sin(q)),
      x = a.x + (dx * c - dy * s) * M,
      y = a.y + (dx * s + dy * c) * M,
      rot = (a.rot + (o.turn || 0)) % 4,
      bw = (rot % 2 ? d : w) * M,
      bh = (rot % 2 ? w : d) * M;
    return o.flat || o.force || this.free(x - bw / 2, y - bh / 2, bw, bh, o.gap || 0)
      ? this.add(k, x, y, w * M, d * M, rot, o)
      : null;
  }
  /** 一排排擺滿：gx, gy 間距、mx, my 四周留空、head 北側多留的空間（公尺）；fn 可以決定每一格擺什麼 @param {string} k @param {number} w @param {number} d @param {any} o @param {(i: number, j: number) => any} [fn] */
  grid(k, w, d, o, fn) {
    const M = this.M,
      rot = o.rot || 0,
      bw = rot % 2 ? d : w,
      bh = rot % 2 ? w : d,
      mx = o.mx === undefined ? 0.5 : o.mx,
      t = o.head || 0,
      my = o.my === undefined ? 0.5 : o.my,
      nx = Math.max(1, Math.min(o.nx || 99, Math.floor((this.W - 2 * mx + o.gx) / (bw + o.gx)))),
      ny = Math.max(1, Math.min(o.ny || 99, Math.floor((this.H - t - 2 * my + o.gy) / (bh + o.gy)))),
      sx = nx > 1 ? Math.min((this.W - 2 * mx - bw) / (nx - 1), (bw + o.gx) * 1.5) : 0,
      sy = ny > 1 ? Math.min((this.H - t - 2 * my - bh) / (ny - 1), (bh + o.gy) * 1.5) : 0;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = this.x + (this.W / 2 + (i - (nx - 1) / 2) * sx) * M,
          y = this.y + ((this.H + t) / 2 + (j - (ny - 1) / 2) * sy) * M,
          v = fn ? fn(i, j) : {};
        if (v && this.free(x - (bw * M) / 2, y - (bh * M) / 2, bw * M, bh * M))
          this.add(v.k || k, x, y, w * M, d * M, v.rot === undefined ? rot : v.rot, { ...o, ...v });
      }
    return nx * ny;
  }
}

/** 家具畫法，座標以家具中心為原點、-y 是靠牆的那一面 @type {Record<string, (P: FnPen, w: number, d: number, o: any) => void>} */
const FN_ART = {};
/** 各種房間擺什麼 @type {Record<string, (R: FnRoom) => void>} */
const FN_FIT = {};
/** 不適合焦骨架的（金屬、陶瓷、地毯）只變黑 */
const FN_HARD =
  /^(fridge|stove|toilet|basin|tub|shower|washer|drum|gen|panel|pump|srv|cnc|press|conv|fork|tray|rug|mat|line|cyl|tank)$/;

/** 焦黑程度 0–1 把顏色往炭黑拉 @type {Map<string, string>} */
const FN_COL = new Map();
/** @param {string} h #rrggbb @param {number} b @param {number} k 整體明暗 */
function fnMix(h, b, k) {
  const id = h + b + '/' + k;
  let v = FN_COL.get(id);
  if (!v) {
    const n = parseInt(h.slice(1), 16),
      f = (/** @type {number} */ c, /** @type {number} */ to) => Math.round(c * k * (1 - b) + to * b);
    v = 'rgb(' + f(n >> 16, 27) + ',' + f((n >> 8) & 255, 24) + ',' + f(n & 255, 22) + ')';
    FN_COL.set(id, v);
  }
  return v;
}
/** 畫家具用的筆：顏色自動依焦黑程度變暗 */
class FnPen {
  /** @param {any} g @param {number} M @param {number} b @param {number} sc 目前畫面縮放 */
  constructor(g, M, b, sc) {
    this.g = g;
    this.M = M;
    this.b = b;
    this.lo = M * sc < 9; // 螢幕上太小：略過細節
    this.sd = 1;
  }
  rnd() {
    return (this.sd = (this.sd * 9301 + 49297) % 233280) / 233280;
  }
  /** @template T @param {T[]} a @returns {T} */
  pick(a) {
    return a[Math.floor(this.rnd() * a.length)];
  }
  /** @param {string} h */
  c(h) {
    return fnMix(h, this.b, 0.8);
  }
  /** 有描邊的方塊 @param {number} x @param {number} y @param {number} w @param {number} h @param {string} col @param {number} [rad] @param {boolean | number} [bare] 不描邊 */
  box(x, y, w, h, col, rad = 0, bare) {
    const g = this.g;
    g.fillStyle = this.c(col);
    const q = Math.min(rad * this.M, w / 2, h / 2);
    if (q > 0.6) scRR(g, x, y, w, h, q);
    else {
      g.beginPath();
      g.rect(x, y, w, h);
    }
    g.fill();
    if (bare) return;
    g.strokeStyle = 'rgba(0,0,0,.38)';
    g.lineWidth = 0.8;
    g.stroke();
  }
  /** @param {number} x @param {number} y @param {number} q @param {string} col @param {boolean | number} [bare] @param {number} [q2] */
  dot(x, y, q, col, bare, q2) {
    const g = this.g;
    g.fillStyle = this.c(col);
    g.beginPath();
    g.ellipse(x, y, q, q2 || q, 0, 0, TAU);
    g.fill();
    if (bare) return;
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.8;
    g.stroke();
  }
  /** @param {number[]} p x0, y0, x1, y1… @param {string} col @param {number} [lw] */
  line(p, col, lw = 1) {
    const g = this.g;
    g.strokeStyle = this.c(col);
    g.lineWidth = lw;
    g.beginPath();
    for (let i = 0; i < p.length; i += 4) {
      g.moveTo(p[i], p[i + 1]);
      g.lineTo(p[i + 2], p[i + 3]);
    }
    g.stroke();
  }
}

/** 燒成骨架：炭塊、外露的骨料與灰 @param {FnPen} P @param {number} w @param {number} d */
function fnChar(P, w, d) {
  const g = P.g;
  const q = Math.min(w, d);
  g.fillStyle = 'rgba(8,7,6,.5)';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.ellipse((P.rnd() - 0.5) * (w - q * 0.5), (P.rnd() - 0.5) * (d - q * 0.5), q * 0.3, q * 0.2, P.rnd() * 3, 0, TAU);
    g.fill();
  }
  g.strokeStyle = 'rgba(104,95,86,.7)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < 4; i++) {
    const x = -w / 2 + (w * i) / 4;
    g.moveTo(x, -d * 0.46);
    g.lineTo(x + (P.rnd() - 0.5) * w * 0.12, d * (0.1 + P.rnd() * 0.36));
  }
  g.stroke();
  g.fillStyle = 'rgba(160,154,146,.3)';
  g.beginPath();
  g.ellipse((P.rnd() - 0.5) * (w - q * 0.4), 0, q * 0.2, q * 0.13, P.rnd() * 3, 0, TAU);
  g.fill();
}

/**
 * 一個房間的家具；沒有排法的房間回傳 false（由 tacFurn 照舊畫）
 * @param {any} g @param {number[]} r @param {string} kind @param {number} seed @param {number} ch 焦黑程度 @param {number} t 格子大小 @param {number[][]} [doors] @param {string} [win]
 */
function fnRoomDraw(g, r, kind, seed, ch, t, doors, win) {
  const fit = FN_FIT[kind];
  if (!fit) return false;
  const M = fnScale(Math.min(r[2], r[3]), t, kind),
    R = new FnRoom(r, M, seed, doors, win);
  fit(R);
  const m = g.getTransform ? g.getTransform() : null,
    P = new FnPen(g, M, Math.round(Math.min(0.92, ch * 1.25) * 20) / 20, (m && Math.hypot(m.a, m.b)) || 1);
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  for (const q of R.it) {
    g.save();
    g.translate(q.x, q.y);
    if (!q.o.flat) {
      const hz = q.rot % 2 === 0,
        bw = hz ? q.w : q.d,
        bh = hz ? q.d : q.w;
      g.fillStyle = 'rgba(0,0,0,.26)';
      if (q.o.rd) {
        g.beginPath();
        g.ellipse(M * 0.07, M * 0.09, bw / 2, bh / 2, 0, 0, TAU);
        g.fill();
      } else g.fillRect(-bw / 2 + M * 0.07, -bh / 2 + M * 0.09, bw, bh);
    }
    if (q.rot) g.rotate((q.rot * Math.PI) / 2);
    P.sd = Math.floor(q.o.sd * 233280);
    FN_ART[q.k](P, q.w, q.d, q.o);
    if (ch >= 0.62 && !q.o.flat && !q.o.hard && !FN_HARD.test(q.k)) fnChar(P, q.w, q.d);
    g.restore();
  }
  g.restore();
  return true;
}
