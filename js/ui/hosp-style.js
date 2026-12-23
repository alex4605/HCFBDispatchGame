// 各醫院的布局與制服（右欄急診俯視圖）：左右格局、護理站位置與樣式、急救室位置、後排順序、配色
'use strict';

/**
 * @typedef {object} HospStyle
 * @property {number} mir 1 為左右相反的格局
 * @property {number} st 護理站左邊有幾床（0～6）
 * @property {'u' | 'island' | 'bar'} desk 護理站樣式：ㄇ字形、中島、長櫃檯
 * @property {number} rin 1 為急救室靠近大門、醫局靠主走道
 * @property {number} rev 1 為後排專科空間順序相反
 * @property {string} wall @property {string} floor @property {string} aisle @property {string} wood 櫃檯 @property {string} seat 候診椅 @property {string} cur 隔簾 @property {string} sheet 被子
 * @property {number[]} fl 花上衣用哪幾款（HOSP_FLORAL） @property {number} few 1 為多數護理師穿刷手服、少數穿花上衣
 * @property {'' | 'army' | 'navy'} mil 軍醫院：病人裡有沒穿裝備的軍人，依駐地為陸軍或海軍
 * @property {string} scrub 刷手服顏色 @property {string} porter 傳送員背心
 */
/** @type {HospStyle} */
const HOSP_STYLE_BASE = { mil: '', mir: 0, st: 3, desk: 'u', rin: 0, rev: 0, wall: '#6b7a88', floor: '#cfd8dd', aisle: '#dde5e9', wood: '#8b6b4c', seat: '#5b8fb0', cur: '#7fb5a8', sheet: '#bcd3ec', fl: [0, 1, 2], few: 0, scrub: '#1f3a68', porter: '#0f9f95' }; // prettier-ignore

/** 與基本款不同的地方 @type {Record<string, Partial<HospStyle>>} */
const HOSP_STYLE = {
  大仁醫院: { mir: 1, st: 0, desk: 'bar', wall: '#8a7a66', floor: '#e2dccf', aisle: '#eee9de', wood: '#b08a5b', seat: '#c08a4a', cur: '#d9b98a', sheet: '#cfe3c8', fl: [2, 4], scrub: '#7a2f45', porter: '#d97706' }, // prettier-ignore
  港都榮總: { mir: 1, st: 4, desk: 'island', rin: 1, wall: '#58707a', floor: '#cddad8', aisle: '#deebe8', wood: '#5d7f86', seat: '#4b8b7f', cur: '#8fb4c9', sheet: '#c5dfd9', fl: [5], few: 1, porter: '#7c3aed' }, // prettier-ignore
  小澳醫院: { st: 6, desk: 'bar', rev: 1, wall: '#5f7f95', floor: '#d5e3ea', aisle: '#e6f0f4', wood: '#c2a57a', seat: '#2f7fa3', cur: '#a9d3e0', sheet: '#c9def0', fl: [1, 5], scrub: '#23618c', porter: '#ea580c' }, // prettier-ignore
  港都長青: { st: 2, desk: 'island', rin: 1, rev: 1, wall: '#7b6f86', floor: '#dcd8e2', aisle: '#ebe7ef', wood: '#8a6f94', seat: '#8d76a8', cur: '#c6b3d6', sheet: '#d9cdea', fl: [3, 0], scrub: '#4a3a78', porter: '#0284c7' }, // prettier-ignore
  張綜合醫院: { mir: 1, st: 1, rev: 1, wall: '#8a6f6f', floor: '#e3d9d6', aisle: '#f0e8e5', wood: '#9c6b52', seat: '#b5656c', cur: '#e3b3b3', sheet: '#f0d3d8', fl: [0, 4], scrub: '#1f3a68', porter: '#4d7c0f' }, // prettier-ignore
  勝旋醫院: { st: 5, desk: 'bar', wall: '#6f7d6d', floor: '#dbe2d6', aisle: '#e9eee4', wood: '#a08a63', seat: '#7fa38f', cur: '#b9cfae', sheet: '#d5e3cb', fl: [2, 1], few: 1, scrub: '#3d5a73', porter: '#a16207' }, // prettier-ignore
  旗洲醫院: { mir: 1, st: 0, desk: 'bar', rev: 1, wall: '#5f8a94', floor: '#d6e6e6', aisle: '#e8f2f1', wood: '#c9a878', seat: '#3f93a8', cur: '#a6d6d2', sheet: '#cfe8ea', fl: [1, 3], scrub: '#1d6f7a', porter: '#e11d48' }, // prettier-ignore
  旗峰醫院: { st: 1, desk: 'bar', wall: '#76805c', floor: '#dfe0cf', aisle: '#ebecdf', wood: '#96703f', seat: '#8a9a4a', cur: '#c4cf9a', sheet: '#dde6c4', fl: [2, 0], scrub: '#2f5d46', porter: '#c2410c' }, // prettier-ignore
  陸軍港都總醫院: { mil: 'army', mir: 1, st: 3, desk: 'u', rin: 1, wall: '#5c664e', floor: '#d5d8cc', aisle: '#e3e6da', wood: '#6b6a48', seat: '#66753f', cur: '#a9b58c', sheet: '#ccd6b8', fl: [4], few: 1, scrub: '#3f4f2f', porter: '#1d4ed8' }, // prettier-ignore
  毅大醫院: { mir: 1, st: 5, desk: 'island', rev: 1, wall: '#8a6d5a', floor: '#e6dcd2', aisle: '#f1e9e1', wood: '#a5653c', seat: '#c46a3a', cur: '#ecc3a0', sheet: '#f3dcc8', fl: [0, 5], scrub: '#115e59', porter: '#7c2d12' }, // prettier-ignore
  港都聯合醫院: { st: 4, desk: 'u', rin: 1, wall: '#5a7488', floor: '#d3dde6', aisle: '#e2eaf1', wood: '#7d7a6a', seat: '#4a78a8', cur: '#9fbfdc', sheet: '#c6d8ea', fl: [3, 1], scrub: '#274b7a', porter: '#65a30d' }, // prettier-ignore
  國軍左屯總醫院: { mil: 'navy', mir: 1, st: 2, desk: 'island', wall: '#3f5f7a', floor: '#d6e0e8', aisle: '#e6eef4', wood: '#8a7a5a', seat: '#3a6a9a', cur: '#a9c6dd', sheet: '#d0e0ec', fl: [4, 3], scrub: '#1f3f66', porter: '#b45309' }, // prettier-ignore
  岡原醫院: { st: 1, desk: 'bar', rev: 1, wall: '#8f6a78', floor: '#e6dade', aisle: '#f2e9ec', wood: '#b07f58', seat: '#b0607c', cur: '#e6bccb', sheet: '#f0d5de', fl: [5, 1], few: 1, scrub: '#7a2f4d', porter: '#0f766e' }, // prettier-ignore
  建祐醫院: { mir: 1, st: 4, desk: 'bar', wall: '#7a7466', floor: '#e2ddcd', aisle: '#efebdf', wood: '#8a6236', seat: '#b8862f', cur: '#e6d3a0', sheet: '#efe3c0', fl: [0, 2], scrub: '#4a4458', porter: '#0369a1' }, // prettier-ignore
};

/** @param {string} name @returns {HospStyle} */
const hospStyle = (name) => ({ ...HOSP_STYLE_BASE, ...HOSP_STYLE[name] });

/** 這位病人或訪客是不是軍人；軍醫院約一半是官兵 @param {HospStyle} st @param {number} id @param {{ mil?: number, kid?: number }} [o] 指定時以指定的為準 */
function hospMilLook(st, id, o = {}) {
  const on = st.mil && !o.kid && (o.mil === undefined ? hsh(id + 1, 98) < 0.5 : o.mil);
  // 陸戰隊與海軍共用左屯的醫院，每四位約一位穿綠色迷彩
  return { mil: on ? (st.mil === 'navy' && hsh(id + 1, 99) < 0.25 ? 'army' : st.mil) : '' };
}
