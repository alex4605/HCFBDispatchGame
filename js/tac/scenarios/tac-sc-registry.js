// 戰術場景模組註冊表：統一管理各場景（vehgas、struct、indus、major、minor、watrtf、complex、plant）的生命週期、指令、AI、UI 與繪製分派
'use strict';

/** @type {TacScenarioModule[]} 依 priority 升冪排序（供 post／step／structHTML／rows／postDraw／overlay） */
const TAC_SC_MODS = [];
/** @type {TacScenarioModule[]} 依 priority 降冪排序（供 first-match 與高優先覆寫 hook） */
const TAC_SC_DESC = [];

/**
 * 註冊一個戰術場景模組（相同 id 會覆蓋更新）
 * @param {TacScenarioModule} mod
 */
function registerTacScenario(mod) {
  const idx = TAC_SC_MODS.findIndex((m) => m.id === mod.id);
  if (idx >= 0) TAC_SC_MODS[idx] = mod;
  else TAC_SC_MODS.push(mod);
  TAC_SC_MODS.sort((a, b) => a.priority - b.priority);
  TAC_SC_DESC.length = 0;
  for (let i = TAC_SC_MODS.length - 1; i >= 0; i--) TAC_SC_DESC.push(TAC_SC_MODS[i]);
  return mod;
}

// ===== 版面與初始化 =====
function tacScLay(T, K, L, add, room, cuts, R) {
  for (const m of TAC_SC_DESC) {
    if (m.lay && m.lay(T, K, L, add, room, cuts, R)) return;
  }
}

/** @param {Incident} inc @param {TacticalState} B @param {any} T */
function tacScInit(inc, B, T) {
  const sc = T.sc;
  B.sc = { k: sc };
  for (const x of B.cells) {
    x.vic = 0;
    x.hid = 0;
  }
  // 事先模擬氣體擴散（受困者狀態不受影響，報案時的狀態另外設定）
  const seed = (n, air) => {
    const vh = B.cells.map((x) => x.vh);
    for (let i = 0; i < n; i++) {
      tacChemStep(inc, B, 1);
      if (air) tacScAir(B);
      if (sc === 'tanker') tacYardStep(inc, B, 1);
    }
    B.cells.forEach((x, i) => (x.vh = vh[i]));
  };
  let vt = 0;
  const put = (f, c, n, vh, rep) => {
    const x = tacCel(B, f, c);
    x.vic += n;
    x.vh = vh;
    if (rep) x.rep = 1;
    x.sl = 0;
    x.srch = 0;
    vt += n;
  };
  if (B.out) {
    // 場區：只有受困者所在需要搜索；入口都沒上鎖
    for (const x of B.cells)
      if (x.ty === 'room') {
        x.srch = 1;
        x.sl = 2;
      }
    for (const x of B.cells) {
      x.h = 0;
      x.s = 0;
    }
  }
  tacRsPsSides(B);
  for (const m of TAC_SC_DESC) {
    if (m.init && m.init(inc, B, T, put, seed)) break;
  }
  for (const m of TAC_SC_MODS) {
    if (!m.post) continue;
    const d = m.post(inc, B, T, seed);
    if (typeof d === 'number') vt += d;
  }
  if (B.L.varN && B.sc.brief) B.sc.brief = B.sc.brief.replace('：', '（' + B.L.varN + '）：');
  // 有馬路的場景都掛道路模型（js/tac/road/tac-road.js）
  tacRoadAttach(inc, B);
  vt += tacRescInit(B);
  B.vtot = vt;
  if (vt) {
    let h = -1;
    for (const x of B.cells)
      if (x.vic) {
        h = x.f;
        break;
      }
    B.hint = h;
  }
}

// ===== 每幀更新 =====
/** @param {Incident} inc @param {TacticalState} B @param {number} dt */
function tacScStep(inc, B, dt) {
  if (!B.sc) return;
  for (const m of TAC_SC_MODS) if (m.step) m.step(inc, B, dt);
  tacRescStep(inc, B, dt);
}

// ===== 能力、拒絕、下令、任務與移動 =====
/**
 * 高優先級能力判定（回傳 null 表示不由此層處理，回傳 '' 表示允許，非空字串為拒絕原因）
 * @param {TacticalState} B @param {Squad} q @param {string} k @param {number} [f] @param {number} [c]
 * @returns {string | null}
 */
function tacScCanOverride(B, q, k, f, c) {
  for (const m of TAC_SC_DESC) {
    if (!m.can) continue;
    const r = m.can(B, q, k, f, c);
    if (r !== null && r !== undefined) return r;
  }
  return null;
}

/**
 * 通用場景能力限制（回傳 '' 表示允許，非空字串為拒絕原因）
 * @param {TacticalState} B @param {Squad} q @param {string} k @param {number} [f] @param {number} [c]
 * @returns {string}
 */
function tacScCan(B, q, k, f, c) {
  for (const m of TAC_SC_DESC) {
    if (!m.canFallback) continue;
    const w = m.canFallback(B, q, k, f, c);
    if (w) return w;
  }
  return '';
}

/**
 * 拒絕命令（回傳 '' 表示接受，非空字串為拒絕原因）
 * @param {TacticalState} B @param {Squad} q @param {string} k @param {number} [f] @param {number} [c]
 * @returns {string}
 */
function tacScRefuse(B, q, k, f, c) {
  if (!B.sc || f === undefined || f < 0) return '';
  const rt = tacRoute(B, q, f, c).concat([[f, c]]);
  for (const m of TAC_SC_DESC) {
    if (!m.refuse) continue;
    const w = m.refuse(B, q, k, f, c || 0, rt);
    if (w) return w;
  }
  return '';
}

/**
 * 下令前置攔截（在 tacCan/tacRefuse 之前執行，如繩索救援）
 * @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {string} k
 * @param {number} f @param {number} c @param {boolean | number} [quiet]
 * @returns {boolean | null}
 */
function tacScPreOrder(inc, B, q, k, f, c, quiet) {
  for (const m of TAC_SC_DESC) {
    if (!m.preOrder) continue;
    const r = m.preOrder(inc, B, q, k, f, c, quiet);
    if (r !== null && r !== undefined) return r;
  }
  return null;
}

/**
 * 場景專屬下令處理（回傳 null 表示走一般下令流程）
 * @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {string} k
 * @param {number} f @param {number} c @param {boolean | number} [quiet]
 * @returns {boolean | null}
 */
function tacScOrder(inc, B, q, k, f, c, quiet) {
  for (const m of TAC_SC_DESC) {
    if (!m.order) continue;
    const r = m.order(inc, B, q, k, f, c, quiet);
    if (r !== null && r !== undefined) return r;
  }
  return null;
}

/**
 * 屋外專屬任務步進（如抽水排水、救生氣墊）
 * @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {string} k @param {number} dt
 * @returns {boolean}
 */
function tacScOutTask(inc, B, q, k, dt) {
  for (const m of TAC_SC_DESC) {
    if (m.outTask && m.outTask(inc, B, q, k, dt)) return true;
  }
  return false;
}

/**
 * 空間內專屬任務步進
 * @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {string} k @param {Cell} cl @param {number} dt
 * @returns {boolean}
 */
function tacScTask(inc, B, q, k, cl, dt) {
  for (const m of TAC_SC_DESC) {
    if (m.task && m.task(inc, B, q, k, cl, dt)) return true;
  }
  return false;
}

/** @param {Incident} inc @param {TacticalState} B @param {Squad} q */
function tacScOutside(inc, B, q) {
  for (const m of TAC_SC_MODS) if (m.outside) m.outside(inc, B, q);
}

/** @param {TacticalState} B @param {Squad} q */
function tacScNext(B, q) {
  for (const m of TAC_SC_DESC) {
    if (!m.next) continue;
    const r = m.next(B, q);
    if (r !== undefined) return r;
  }
  return undefined;
}

// ===== 戰術 AI、結案、進度、提示與民眾問答 =====
/** @param {Incident} inc @param {TacticalState} B @param {Squad[]} free @param {Function} take @param {any} M */
function tacScAI(inc, B, free, take, M) {
  if (!B.sc) {
    if (M.attack) tacRubbleAI(inc, B, free, take);
    return;
  }
  if (M.safety) {
    for (const m of TAC_SC_MODS) if (m.safetyAI) m.safetyAI(inc, B, free, take, M);
  }
  if (!M.attack) return;
  for (const m of TAC_SC_DESC) if (m.ai) m.ai(inc, B, free, take, M);
  tacRescAI(inc, B, free, take);
}

/** @param {TacticalState} B @returns {boolean} */
function tacScReadyDone(B) {
  for (const m of TAC_SC_DESC) {
    if (m.readyDone && !m.readyDone(B)) return false;
  }
  return true;
}

/** @param {TacticalState} B @returns {number | null} */
function tacScProg(B) {
  for (const m of TAC_SC_DESC) {
    if (!m.prog) continue;
    const p = m.prog(B);
    if (p !== null && p !== undefined) return p;
  }
  return null;
}

/** @param {TacticalState} B @returns {string} */
function tacScDone(B) {
  if (B.sc && B.sc.done) return B.sc.done;
  for (const m of TAC_SC_DESC) {
    if (!m.done) continue;
    const s = m.done(B);
    if (s) return s;
  }
  return '';
}

/** @param {Incident} inc @param {TacticalState} B @param {(p: number, s: string) => void} add */
function tacScHints(inc, B, add) {
  for (const m of TAC_SC_DESC) if (m.hints) m.hints(inc, B, add);
}

/** @param {Incident} inc @param {TacticalState} B @param {string} k */
function tacScCiv(inc, B, k) {
  {
    const a = tacCivKind(inc, B, k);
    if (a !== undefined) return a;
  }
  for (const m of TAC_SC_DESC) {
    if (!m.civ) continue;
    const a = m.civ(inc, B, k);
    if (a !== undefined) return a;
  }
  return '';
}

// ===== 面板 HTML 與 2D 繪製 =====
/** @param {Incident} inc @param {TacticalState} B @returns {string} */
function tacScSideHTML(inc, B) {
  for (const m of TAC_SC_DESC) {
    if (!m.sideHTML) continue;
    const h = m.sideHTML(inc, B);
    if (h) return h;
  }
  return '';
}

/** @param {Incident} inc @param {TacticalState} B @returns {string} */
function tacScStructHTML(inc, B) {
  let h = '';
  for (const m of TAC_SC_MODS) if (m.structHTML) h += m.structHTML(inc, B) || '';
  return h;
}

/** @param {TacticalState} B @param {Cell} x @returns {Array<[string, string]>} */
function tacScRows(B, x) {
  /** @type {Array<[string, string]>} */
  const out = [];
  for (const m of TAC_SC_MODS) {
    if (!m.rows) continue;
    for (const rr of m.rows(B, x)) out.push(rr);
  }
  return out;
}

function tacScDraw(g, G, B, n, x, r, k, dark, rnd) {
  for (const m of TAC_SC_DESC) {
    if (m.draw && m.draw(g, G, B, n, x, r, k, dark, rnd)) return;
  }
}

/** @param {CanvasRenderingContext2D} g @param {TacticalState} B @param {Cell} x @param {number[]} r */
function tacScPostDraw(g, B, x, r) {
  for (const m of TAC_SC_MODS) if (m.postDraw) m.postDraw(g, B, x, r);
}

function tacScOverlay(g, G, B, vf, T) {
  for (const m of TAC_SC_MODS) if (m.overlay) m.overlay(g, G, B, vf, T);
}
