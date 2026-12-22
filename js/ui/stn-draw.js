// 分隊平面圖繪製工具（stn-view.js 的接續檔）：人物、房間外框、門、燈號、車輛、路徑
// 房間配置與家具在 stn-rooms.js，整張圖由 stn-scene.js 組合
// 出勤時（u.st === 'go' 且整裝倒數未完）：牆上燈號依案件類別亮起、播派遣音、馬路上方廣播案件與地址；
// 人員從所在房間起身（被喚醒的從二樓寢室下樓、召回的從馬路騎車回來）、到著裝區換上裝備、走到駕駛室旁上車，
// 倒數最後 2 秒車輛駛出。時間全部取自模擬（u.turn 隨戰略時間倒數），畫面只讀不寫
'use strict';

/** 各車本次整裝倒數的起始秒數（只供畫面算進度） */
const STN_T0 = new Map();
/** 已播過派遣音的出勤（車號｜案件） */
const STN_TONED = new Set();

const STN_LIGHT = { red: '#ef4444', blue: '#3b82f6', yellow: '#f5b81f' };
const STN_HAIR = ['#1f1a17', '#3b2f2a', '#111111', '#4a3b2c', '#2a2522'];
const STN_DUTY = '#2b4a7a'; // 勤務服（深藍）

/** 整裝進度 0～1（開啟平面圖時已經在倒數的，以至少 7 秒估算起點） */
function stnProg(u) {
  const t0 = Math.max(STN_T0.get(u.id) || 0, u.turn, 7);
  STN_T0.set(u.id, t0);
  return Math.max(0, Math.min(1, 1 - u.turn / t0));
}

function stnIncOf(u) {
  return u.inc == null ? null : S.inc.find((i) => i.id === u.inc) || null;
}

// ── 裝備外觀（與戰術模式同一套顏色，跟著局本部裝備線升級） ──

/** 目前全市配發的裝備等級（只讀，沒有紀錄時用預設） */
function stnGear() {
  const G = S.gear || {};
  const f = G.fire || {},
    e = G.ems || {},
    r = G.rescue || {};
  return {
    fire: { helmet: f.helmet || 'en443', suit: f.suit || 'en469', boots: f.boots || 'f2a' },
    ems: { helmet: e.helmet || 'cap', vest: e.vest || 'std' },
    rescue: { helmet: r.helmet || 'abs', suit: r.suit || 'nomex' },
  };
}

/**
 * 各編組的裝備顏色：fire 滅火（藍色消防衣、黃盔）、lead 帶隊官（金色消防衣、白盔紅脊）、
 * resc 救助（黃色救助服、救助盔）、ems 救護（背心、救護帽或岩盔）
 */
function stnKitLook(kit, G) {
  G = G || stnGear();
  const blend = G.fire.suit === 'blend_drd';
  if (kit === 'ems') {
    const v = G.ems.vest;
    return {
      coat: v === 'hiviz' ? '#bef264' : v === 'molle' ? '#1e3a5f' : '#2563eb',
      trim: v === 'hiviz' ? '#f8fafc' : '#93c5fd',
      helmet: G.ems.helmet === 'abs' ? '#f8fafc' : '#1e3a8a',
      ridge: null,
      boots: '#14141a',
    };
  }
  if (kit === 'resc') {
    const h = G.rescue.helmet;
    return {
      coat: G.rescue.suit === 'goretex' ? '#fde047' : '#eab308',
      trim: '#f1f5f9',
      helmet: h === 'kevlar' ? '#1f2937' : h === 'pchdpe' ? '#f97316' : '#f8fafc',
      ridge: null,
      boots: '#14141a',
    };
  }
  const lead = kit === 'lead';
  return {
    coat: lead ? (blend ? '#d6a321' : '#e6b422') : blend ? '#1d4ed8' : '#1e3a8a',
    trim: blend ? '#d9f99d' : lead ? '#e5e7eb' : '#facc15',
    helmet: lead ? '#f8fafc' : '#f3c43b',
    ridge: lead ? '#dc2626' : 'rgba(0,0,0,.18)',
    boots: G.fire.boots === 'hi3' ? '#f59e0b' : '#14141a',
    bone: G.fire.helmet === 'bone',
  };
}

/** 這台車乘員的編組：救護車穿救護背心、救助器材車與特搜穿救助服，其餘穿消防衣（第一位是帶隊官） */
function stnKitOf(u, k) {
  if (typeof isAmb === 'function' && isAmb(u)) return 'ems';
  if (u.code === '71' || u.code === '搜' || u.code === '72') return 'resc';
  return k === 0 && stnCrewN(u) >= 3 ? 'lead' : 'fire';
}

/** 女性隊員（依人物編號固定，約五分之一） */
function stnFemale(i) {
  return ((i * 2654435761) >>> 0) % 5 === 0;
}

// ── 人物（俯視） ──

/** 便服顏色 */
const STN_CIV = ['#be185d', '#0f766e', '#a16207', '#4338ca', '#e5e7eb', '#525252', '#15803d'];

/** 在隊穿著的上衣顏色：duty 勤務服、civ 便服、pj 睡衣、gym 運動背心、vol 義消背心 */
function stnClothCol(cloth, i) {
  if (cloth === 'civ') return STN_CIV[(i * 5 + 3) % STN_CIV.length];
  if (cloth === 'pj') return (i >> 1) % 2 ? '#93c5fd' : '#c4b5fd';
  if (cloth === 'gym') return (i >> 2) % 2 ? '#334155' : '#7f1d1d';
  if (cloth === 'vol') return '#ea580c';
  if (cloth === 'sub') return '#5b7290'; // 消防役男：灰藍色役男服
  if (cloth === 'haz') return '#d4e157'; // 化學防護衣
  if (cloth === 'cppe') return '#f1f5f9'; // C 級防護衣（白色連身）
  return STN_DUTY;
}

/** 頭髮：男性短髮；女性綁馬尾或包頭（在頭的後方）；old 為白髮 */
function stnHair(g, i, helmet, old) {
  const col = old ? '#d1d5db' : STN_HAIR[i % STN_HAIR.length];
  if (stnFemale(i)) {
    g.fillStyle = col;
    if ((i >> 3) % 2) {
      // 馬尾
      g.beginPath();
      g.ellipse(0, 2.6 + (helmet ? 0.8 : 0), 0.9, 1.8, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      // 包頭
      g.beginPath();
      g.arc(0, 2.2 + (helmet ? 0.8 : 0), 1.2, 0, Math.PI * 2);
      g.fill();
    }
    if (helmet) return;
    g.beginPath();
    g.arc(0, 0, 2.2, -0.25, Math.PI + 0.25);
    g.fill();
    return;
  }
  if (helmet) return;
  g.fillStyle = col;
  g.beginPath();
  g.arc(0, 0, 2.1, -0.1, Math.PI + 0.1);
  g.fill();
}

/**
 * 俯視的人：肩膀橢圓、雙臂、頭（髮色、女性綁頭髮）；ang 為面向角度（0 朝右、-π/2 朝上）
 * o.gear 0～1：穿上裝備的程度；o.kit：fire／lead／resc／ems；o.walk 走路；o.sit 坐著（手臂前伸）
 * o.cloth：在隊穿著（見 stnClothCol）；o.old 白髮；o.pose：mop 拖地、wash 洗車、run 跑步機、lift 臥推、stretch 伸展
 */
function stnPerson(g, x, y, ang, o) {
  if (o.pose === 'run' && !o.walk) o = { ...o, walk: true };
  const i = o.i || 0,
    gear = o.gear || 0;
  const K = gear > 0 ? stnKitLook(o.kit || 'fire', o.G) : null;
  g.save();
  g.translate(x, y);
  // 待著的人會慢慢晃、偶爾轉頭看旁邊；吃飯的手會夾菜
  let look = 0;
  if (!o.walk && !gear && o.t) {
    const q = Math.sin(o.t * 0.37 + i * 2.3);
    look =
      Math.sin(o.t * 0.9 + i * 1.7) * 0.05 + (q > 0.82 ? (i % 2 ? 1 : -1) * Math.min(1, (q - 0.82) * 12) * 0.4 : 0);
  }
  g.rotate(ang + Math.PI / 2 + look); // 本地座標：-y 為面向
  if (o.walk) {
    const s = Math.sin((o.t || 0) * 12 + i) * 1.6;
    g.fillStyle = K && gear > 0.5 ? K.boots : '#1a1a1a';
    g.beginPath();
    g.ellipse(-1.5, -s, 1, 1.5, 0, 0, Math.PI * 2);
    g.ellipse(1.5, s, 1, 1.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  const fem = stnFemale(i);
  const pose = o.pose || '';
  const cloth = o.cloth || 'duty';
  const body = K && gear > 0.5 ? K.coat : o.col || stnClothCol(cloth, i);
  g.fillStyle = body;
  // 坐著雙手前伸；走路時前後擺動；站著自然下垂
  const sw = o.walk ? Math.sin((o.t || 0) * 12 + i) * 1.2 : 0;
  let armL = o.sit ? -2.4 : 0.4 + sw,
    armR = o.sit ? -2.4 : 0.4 - sw;
  if (o.eat) armR = -2.4 + Math.max(0, Math.sin((o.t || 0) * 2.4 + i * 1.3)) * 2;
  if (pose === 'mop' || pose === 'wash' || pose === 'lift' || pose === 'board' || pose === 'tool') armL = armR = -2.6;
  const sh = fem ? 3.5 : 3.9;
  // 運動背心露出手臂
  if (cloth === 'gym' && !(K && gear > 0.5)) g.fillStyle = '#d8b08c';
  const ax = pose === 'stretch' ? 2.2 : 0;
  g.beginPath();
  g.ellipse(-sh + 0.3 - ax, armL, 1.05, 2, ax ? Math.PI / 2 : 0, 0, Math.PI * 2);
  g.ellipse(sh - 0.3 + ax, armR, 1.05, 2, ax ? Math.PI / 2 : 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 0.4, sh, 2.3, 0, 0, Math.PI * 2);
  g.fill();
  if (!(K && gear > 0.5) && !o.col) {
    if (cloth === 'duty') {
      // 勤務服左胸的局徽
      g.fillStyle = '#facc15';
      g.fillRect(-sh * 0.55, -0.6, 1, 1);
    } else if (cloth === 'pj') {
      g.strokeStyle = 'rgba(255,255,255,.55)';
      g.lineWidth = 0.4;
      for (const xx of [-2, 0, 2]) {
        g.beginPath();
        g.moveTo(xx, -1.6);
        g.lineTo(xx, 2.4);
        g.stroke();
      }
    } else if (cloth === 'vol') {
      g.fillStyle = 'rgba(214,255,110,.9)';
      g.fillRect(-sh + 0.6, 1, sh * 2 - 1.2, 0.6);
    }
  }
  // 手上的東西
  if (pose === 'mop') {
    g.strokeStyle = '#a16207';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(0, -3);
    g.lineTo(0, -8);
    g.stroke();
    g.fillStyle = '#e5e7eb';
    g.fillRect(-2.5 + Math.sin((o.t || 0) * 3 + i) * 1.5, -9.5, 5, 1.6);
  } else if (pose === 'wash') {
    g.fillStyle = '#facc15';
    g.fillRect(-1.2, -5 + Math.sin((o.t || 0) * 4 + i), 2.4, 1.6);
    g.fillStyle = 'rgba(147,197,253,.6)';
    g.beginPath();
    g.arc(1.5, -6.5, 0.7, 0, Math.PI * 2);
    g.fill();
  } else if (pose === 'tool') {
    // 油壓破壞器材（擴張器）
    g.fillStyle = '#facc15';
    g.fillRect(-1.6, -8, 3.2, 4.2);
    g.fillStyle = '#374151';
    const op = Math.abs(Math.sin((o.t || 0) * 1.6 + i)) * 1.4;
    g.fillRect(-1.4 - op, -10.2, 1, 2.4);
    g.fillRect(0.4 + op, -10.2, 1, 2.4);
  } else if (pose === 'hazsuit' || pose === 'cppe') {
    // 防護衣面罩（C 級是護目鏡加 N95）
    g.fillStyle = pose === 'cppe' ? 'rgba(148,163,184,.9)' : 'rgba(186,230,253,.85)';
    g.fillRect(-1.6, -2.6, 3.2, 1.6);
  } else if (pose === 'board') {
    // 器材清點：手上拿著夾板，筆在上面打勾
    g.fillStyle = '#a16207';
    g.fillRect(-2.4, -6.2, 4.8, 3.6);
    g.fillStyle = '#f8fafc';
    g.fillRect(-1.9, -5.8, 3.8, 2.8);
    g.fillStyle = '#16a34a';
    g.fillRect(-1.4, -5.2 + (Math.floor((o.t || 0) * 1.5 + i) % 3) * 0.8, 1.6, 0.5);
  } else if (pose === 'lift') {
    const up = Math.sin((o.t || 0) * 2.5 + i) * 1.2;
    g.fillStyle = '#9ca3af';
    g.fillRect(-8, -4.2 + up, 16, 1);
    g.fillStyle = '#111827';
    g.fillRect(-8.5, -5.4 + up, 1.8, 3.4);
    g.fillRect(6.7, -5.4 + up, 1.8, 3.4);
  }
  if (K && gear > 0.05) {
    // 反光條：先出現在肩上，再整件換成裝備顏色
    g.strokeStyle = K.trim;
    g.globalAlpha = 0.35 + 0.6 * gear;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-sh + 0.3, 1.2);
    g.lineTo(sh - 0.3, 1.2);
    g.stroke();
    g.globalAlpha = 1;
  }
  if (K && gear > 0.7) {
    stnHair(g, i, true, o.old);
    g.fillStyle = K.helmet;
    g.beginPath();
    g.ellipse(0, -0.2, 2.9, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    if (K.ridge) {
      g.fillStyle = K.ridge;
      g.fillRect(-0.45, -2.8, 0.9, 5);
    }
    if (K.bone) {
      g.fillStyle = '#38bdf8';
      g.fillRect(-2.4, -0.6, 0.8, 0.8);
      g.fillRect(1.6, -0.6, 0.8, 0.8);
    }
  } else {
    g.fillStyle = '#d8b08c';
    g.beginPath();
    g.arc(0, -0.5, 2.1, 0, Math.PI * 2);
    g.fill();
    stnHair(g, i, false, o.old);
  }
  g.restore();
}

/** 床上睡覺的人：頭在枕頭上，棉被蓋到肩膀；女性的長髮散在枕頭上 */
function stnSleeper(g, x, y, w, h, headTop, i, fem) {
  const hx = x + w / 2,
    hy = headTop ? y + 4 : y + h - 4;
  const col = STN_HAIR[i % STN_HAIR.length];
  if (fem ?? stnFemale(i)) {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(hx + 1.5, hy + (headTop ? -1 : 1), 3.2, 1.6, 0.3, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#d8b08c';
  g.beginPath();
  g.arc(hx, hy, 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = col;
  g.beginPath();
  g.arc(hx, hy + (headTop ? -0.6 : 0.6), 2, headTop ? Math.PI : 0, headTop ? Math.PI * 2 : Math.PI);
  g.fill();
  // 棉被下的身體起伏
  g.fillStyle = 'rgba(125,160,205,.55)';
  const by = headTop ? y + 7 : y + 2,
    bh = h - 9;
  scRR(g, x + 1.5, by, w - 3, bh, 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.12)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x + 2, by + bh * 0.4);
  g.lineTo(x + w - 2, by + bh * 0.45);
  g.stroke();
}

// ── 房間與家具 ──

function stnRoom(g, x, y, w, h, title, floor, dash) {
  g.fillStyle = floor || 'rgba(255,255,255,.035)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(203,213,225,.28)';
  g.lineWidth = 1.4;
  if (dash) g.setLineDash([4, 3]);
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.setLineDash([]);
  if (title) {
    g.fillStyle = 'rgba(203,213,225,.78)';
    g.font = '600 8.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(title, x + 4, y + 3);
  }
}

/** 牆上的門洞（在房間上牆挖一段） */
function stnDoor(g, x, y, w) {
  g.fillStyle = '#12161c';
  g.fillRect(x, y - 1, w, 3);
  g.strokeStyle = 'rgba(203,213,225,.25)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.arc(x, y + 1, w, 0, Math.PI / 2);
  g.stroke();
}

function stnBox(g, x, y, w, h, fill, r) {
  g.fillStyle = fill;
  scRR(g, x, y, w, h, r || 1.5);
  g.fill();
}

/** 牆上燈號：平時暗綠，出勤時依案件類別閃爍 */
function stnLamp(g, x, y, col, t) {
  const on = col && Math.sin(t * 9) > -0.2;
  g.fillStyle = col ? (on ? col : 'rgba(80,80,80,.6)') : 'rgba(34,197,94,.35)';
  g.beginPath();
  g.arc(x, y, 2.6, 0, Math.PI * 2);
  g.fill();
  if (on) {
    g.fillStyle = col + '40';
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
}

// ── 車輛 ──

/** 車位內的車身尺寸（戰術模式同比例，縮到車位大小） */
function stnVehSize(u, maxL, maxW) {
  if (typeof tacVehDim !== 'function') return { L: maxL * 0.8, W: maxW * 0.6 };
  const [l1, w1] = tacVehDim(u.code, 1, 0, u, true);
  const k = Math.min(maxL / l1, maxW / w1);
  return { L: l1 * k, W: w1 * k };
}

/** 點陣快取：不常變的部分（在隊的車、個人裝備櫃、寢室的床）畫一次存成小畫布，之後直接貼上 */
const STN_BMP = new Map();
function stnBlit(g, key, x, y, w, h, fn) {
  const d = g.getTransform ? g.getTransform().a : 1;
  const k =
    key + '|' + d.toFixed(2) + '|' + x.toFixed(1) + ',' + y.toFixed(1) + '|' + w.toFixed(1) + 'x' + h.toFixed(1);
  let c = STN_BMP.get(k);
  if (!c) {
    if (STN_BMP.size > 160) STN_BMP.clear();
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * d));
    c.height = Math.max(1, Math.ceil(h * d));
    const cg = c.getContext('2d');
    if (!cg) return fn(g);
    cg.setTransform(d, 0, 0, d, -x * d, -y * d);
    fn(cg);
    STN_BMP.set(k, c);
  }
  // 以點陣的實際大小貼回，邊長有小數時才不會被縮放變糊
  g.drawImage(c, x, y, c.width / d, c.height / d);
}

/** 停在車位的車：戰術模式同款車輛圖（車頭朝上、在隊時警示燈不亮）；新式車接廢氣排除管 */
function stnDrawVeh(g, u, cx, cy, sz, t, out, rail) {
  const { L, W: Wd } = sz;
  const y = cy - out;
  if (stnNewVeh(u) && rail !== undefined && out < 2) {
    // 廢氣排除管：天花板滑軌垂下，接在車尾右後方的排氣管
    const tx = cx + Wd * 0.3,
      ty = y + L / 2;
    g.strokeStyle = '#d97706';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx + Wd * 0.3, rail);
    g.quadraticCurveTo(cx + Wd * 0.75, (rail + ty) / 2, tx, ty + 1);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.8;
    g.setLineDash([1.5, 1.5]);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#111';
    g.fillRect(tx - 2, ty - 1, 4, 3);
  }
  const paint = (gg) => {
    gg.save();
    gg.translate(cx, y);
    gg.rotate(-Math.PI / 2);
    if (typeof tacVeh === 'function') tacVeh(gg, u, S.t || t, L, Wd, out > 0 ? 1 : 0);
    else {
      gg.fillStyle = '#c0392b';
      gg.fillRect(-L / 2, -Wd / 2, L, Wd);
    }
    gg.restore();
  };
  // 在隊不動、警示燈不亮的車每次都長一樣：用點陣快取
  const still = out === 0 && !stnPrep(u) && typeof TAC_LIGHT_OFF_ST !== 'undefined' && TAC_LIGHT_OFF_ST.has(u.st);
  if (!still) return paint(g);
  const body = u.cfg && u.cfg.body ? JSON.stringify(u.cfg.body) : '';
  const lv = typeof tacVehLv === 'function' ? tacVehLv(u) : 0;
  const m = Math.max(L, Wd) / 2 + 3;
  stnBlit(g, 'veh|' + u.id + '|' + u.code + '|' + u.st + '|' + lv + '|' + body, cx - m, y - m, m * 2, m * 2, paint);
}

/** 新一筆出勤：播派遣音（只在平面圖開著時） */
function stnTone(u, inc, p) {
  // 同一分隊同一案件只響一次（多台車一起出勤不重複響）
  const key = u.si + '|' + u.inc;
  if (STN_TONED.has(key)) return;
  STN_TONED.add(key);
  if (STN_TONED.size > 200) STN_TONED.clear();
  // 打開分隊平面圖時剛好在整裝前段就響派遣音（與地圖上分隊警鈴同一套：火警急促電鈴、其他 Pi-Po）；整裝快結束才打開的不補響
  if (p >= 0.85) return;
  const light = inc ? ccCallLight(inc) : 'yellow';
  if (typeof sfxStationBell === 'function') sfxStationBell(light === 'red' ? 'st_fire' : 'st_ems');
  else if (typeof sfxStation === 'function') sfxStation(light);
  // 門口的黑狗「水帶」一聽到警鈴就跟著吠
  if (typeof sfxDog === 'function' && typeof stnLore === 'function' && stnLore(u.si).dog)
    setTimeout(() => sfxDog('bark', 0.4), 700);
}

// ── 路徑 ──

/** 沿折線走到比例 k（0～1）的位置與面向 */
function stnAlong(pts, k) {
  let tot = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    tot += d;
  }
  let r = Math.max(0, Math.min(1, k)) * tot;
  for (let i = 0; i < seg.length; i++) {
    if (r <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, r / seg[i]) : 1,
        a = pts[i],
        b = pts[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
    }
    r -= seg[i];
  }
  const z = pts[pts.length - 1];
  return [z[0], z[1], -Math.PI / 2];
}
