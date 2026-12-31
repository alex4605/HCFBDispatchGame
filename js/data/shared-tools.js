// 各層共用的小工具：穩定雜湊、時間格式。只收不碰遊戲狀態、不碰畫布的純函式；排在最前面載入
'use strict';

/** 格子雜湊 0～1：畫面細節都用它決定，穩定不閃動 */
function hsh(k, i) {
  let h = (k * 2654435761 + i * 40503) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** 穩定雜湊 @param {string} s */
function talkHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  return Math.imul(h, 2654435761) >>> 0;
}

const fmt = (s) => {
  s = Math.max(0, Math.round(s));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
