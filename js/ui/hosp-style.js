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
 * @property {string} scrub 刷手服顏色 @property {string} porter 傳送員背心
 */
/** @type {HospStyle} */
const HOSP_STYLE_BASE = { mir: 0, st: 3, desk: 'u', rin: 0, rev: 0, wall: '#6b7a88', floor: '#cfd8dd', aisle: '#dde5e9', wood: '#8b6b4c', seat: '#5b8fb0', cur: '#7fb5a8', sheet: '#bcd3ec', fl: [0, 1, 2], few: 0, scrub: '#1f3a68', porter: '#0f9f95' }; // prettier-ignore

/** 與基本款不同的地方 @type {Record<string, Partial<HospStyle>>} */
const HOSP_STYLE = {
  大仁醫院: { mir: 1, st: 0, desk: 'bar', wall: '#8a7a66', floor: '#e2dccf', aisle: '#eee9de', wood: '#b08a5b', seat: '#c08a4a', cur: '#d9b98a', sheet: '#cfe3c8', fl: [2, 4], scrub: '#7a2f45', porter: '#d97706' }, // prettier-ignore
  港都榮總: { mir: 1, st: 4, desk: 'island', rin: 1, wall: '#58707a', floor: '#cddad8', aisle: '#deebe8', wood: '#5d7f86', seat: '#4b8b7f', cur: '#8fb4c9', sheet: '#c5dfd9', fl: [5], few: 1, porter: '#7c3aed' }, // prettier-ignore
  小澳醫院: { st: 6, desk: 'bar', rev: 1, wall: '#5f7f95', floor: '#d5e3ea', aisle: '#e6f0f4', wood: '#c2a57a', seat: '#2f7fa3', cur: '#a9d3e0', sheet: '#c9def0', fl: [1, 5], scrub: '#23618c', porter: '#ea580c' }, // prettier-ignore
  港都長青: { st: 2, desk: 'island', rin: 1, rev: 1, wall: '#7b6f86', floor: '#dcd8e2', aisle: '#ebe7ef', wood: '#8a6f94', seat: '#8d76a8', cur: '#c6b3d6', sheet: '#d9cdea', fl: [3, 0], scrub: '#4a3a78', porter: '#0284c7' }, // prettier-ignore
  張綜合醫院: { mir: 1, st: 1, rev: 1, wall: '#8a6f6f', floor: '#e3d9d6', aisle: '#f0e8e5', wood: '#9c6b52', seat: '#b5656c', cur: '#e3b3b3', sheet: '#f0d3d8', fl: [0, 4], scrub: '#1f3a68', porter: '#4d7c0f' }, // prettier-ignore
  勝旋醫院: { st: 5, desk: 'bar', wall: '#6f7d6d', floor: '#dbe2d6', aisle: '#e9eee4', wood: '#a08a63', seat: '#7fa38f', cur: '#b9cfae', sheet: '#d5e3cb', fl: [2, 1], few: 1, scrub: '#3d5a73', porter: '#a16207' }, // prettier-ignore
};

/** @param {string} name @returns {HospStyle} */
const hospStyle = (name) => ({ ...HOSP_STYLE_BASE, ...HOSP_STYLE[name] });
