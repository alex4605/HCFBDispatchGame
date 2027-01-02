// 車輛跌落農田、魚塭的地點：農田只挑稻田與旱作（不會開進溫室、果園），魚塭不挑水面上蓋光電板的
'use strict';

/** 這一格會不會發生這種案件 @param {string} k @param {number} x @param {number} y */
function farmCarOK(k, x, y) {
  const q = K(x, y),
    cp = CROP[q];
  if (inCity(x, y) || zoneOf(x, y) === 'hiway' || !nbRoad(x, y)) return false;
  return k === 'pondcar' ? TR[q] === 6 && cp !== 7 : TR[q] === 5 && (!cp || cp === 1 || cp === 6);
}
/** 候選地點 @param {string} k @param {number[][]} cand @returns {number[][]} */
const farmCarCands = (k, cand) => cand.filter((c) => farmCarOK(k, c[0], c[1]));
