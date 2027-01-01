// 局部倒塌後沒有樓板的地方：地面層塌掉的房間，正上方每一層樓板與屋頂都一起掉下來，成為缺口
// B.gone 記地面層塌掉的房間編號；人員路徑、下令與繪圖都看這裡
'use strict';

/** 這裡的樓板（或屋頂）塌掉了，站不了人 @param {any} B @param {number} f @param {number} c */
const tacGone = (B, f, c) => !!B.gone && f > B.bf && B.gone.has(c);

/** 相鄰的格子裡去掉缺口 @param {any} B @param {number} f @param {number} c @param {number[]} nb */
const tacGoneNb = (B, f, c, nb) => (!B.gone || f <= B.bf ? nb : B.gone.has(c) ? [] : nb.filter((o) => !B.gone.has(o)));

/** 塌掉的房間連成一片：從第一間往隔壁長，隔壁都用完才跳到別間 @param {any[]} rooms 已洗牌 @param {number} n */
function tacGonePick(rooms, n) {
  const got = rooms.slice(0, 1);
  while (got.length < n && got.length < rooms.length) {
    const left = rooms.filter((r) => !got.includes(r));
    got.push(left.find((r) => got.some((o) => o.wl.includes(r.c) || o.nb.includes(r.c))) || left[0]);
  }
  return got;
}

/** 把這些房間以上的樓板全部拿掉 @param {any} B @param {number[]} cs */
function tacGoneSet(B, cs) {
  B.gone = new Set(cs);
  for (const x of B.cells) if (tacGone(B, x.f, x.c)) Object.assign(x, { fu: 0, h: 0, s: 0, sl: 2, srch: 1, rub: 0 });
}
