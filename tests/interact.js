// 核心互動自動化回歸測試（零外部相依，以 Node VM + 互動式 DOM/Canvas 測試殼執行真實 dist/app.bundle.js）
// 涵蓋：戰略路況車流與塞車改道、派遣與局本部／名冊／ROE／改裝、歷史性案件雙動線／警力增援／醫療站併車順位／防誤觸退出、Ctrl+K 指令面板、介面密度、通知中心、手機版分頁切換與確定性驗證
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const BUNDLE_PATH = path.resolve(__dirname, '..', 'dist', 'app.bundle.js');
if (!fs.existsSync(BUNDLE_PATH)) {
  console.error('找不到 dist/app.bundle.js，請先執行 npm run bundle');
  process.exit(1);
}
const BUNDLE_CODE = fs.readFileSync(BUNDLE_PATH, 'utf8');

let passCount = 0;
let failCount = 0;

function check(name, cond, detail) {
  if (cond) {
    passCount++;
    console.log('PASS ' + name + (detail ? '  ' + JSON.stringify(detail) : ''));
  } else {
    failCount++;
    console.error('FAIL ' + name + (detail ? '  ' + JSON.stringify(detail) : ''));
  }
}

/** 建立可互動、具事件與樹狀結構的輕量 DOM/Canvas 測試殼 */
function createAppSandbox(opts = {}) {
  const seed = opts.seed ?? 5;
  const width = opts.width ?? 1440;
  const height = opts.height ?? 900;
  const storage = new Map();
  const elsById = new Map();
  const canvasStats = { draws: 0 };

  function makeClassList(el) {
    const set = new Set();
    return {
      add(...cls) {
        for (const c of cls) if (c) set.add(c);
        el._className = [...set].join(' ');
      },
      remove(...cls) {
        for (const c of cls) set.delete(c);
        el._className = [...set].join(' ');
      },
      toggle(c, force) {
        if (force === undefined) {
          if (set.has(c)) set.delete(c);
          else set.add(c);
        } else if (force) {
          set.add(c);
        } else {
          set.delete(c);
        }
        el._className = [...set].join(' ');
        return set.has(c);
      },
      contains(c) {
        return set.has(c);
      },
      _syncFromString(str) {
        set.clear();
        for (const part of String(str || '').split(/\s+/)) {
          if (part) set.add(part);
        }
      },
    };
  }

  function makeCanvasCtx() {
    const grad = { addColorStop() {} };
    return new Proxy(
      {
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        globalAlpha: 1,
        shadowColor: '',
        shadowBlur: 0,
        lineCap: 'butt',
        lineJoin: 'miter',
        measureText(t) {
          return { width: String(t || '').length * 7 };
        },
        createLinearGradient() {
          return grad;
        },
        createRadialGradient() {
          return grad;
        },
        getImageData(_x, _y, w, h) {
          return { data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h };
        },
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          return () => {
            canvasStats.draws++;
          };
        },
      },
    );
  }

  class MockElement {
    constructor(tag = 'div', id = '') {
      this.tagName = String(tag).toUpperCase();
      this.nodeType = 1;
      this.id = id;
      this.style = {};
      this.dataset = {};
      this._attrs = new Map();
      this._listeners = new Map();
      this._children = [];
      this._innerHTML = '';
      this._textContent = '';
      this._className = '';
      this.classList = makeClassList(this);
      this.parentNode = null;
      this.parentElement = null;
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.checked = false;
      this.width = width;
      this.height = height;
      this.clientWidth = width;
      this.clientHeight = height;
      this.scrollHeight = 200;
      this.scrollTop = 0;
      this.onclick = null;
      this.oninput = null;
      this.onchange = null;
      if (this.tagName === 'TEMPLATE') {
        this.content = new MockElement('#fragment');
      }
      if (id) {
        this._attrs.set('id', id);
        elsById.set(id, this);
      }
    }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode._children.indexOf(this);
      return idx >= 0 ? this.parentNode._children[idx + 1] || null : null;
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      const idx = this._children.indexOf(ref);
      if (idx < 0) return this.appendChild(child);
      child.parentNode = this;
      child.parentElement = this;
      this._children.splice(idx, 0, child);
      return child;
    }
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    }
    get className() {
      return this._className;
    }
    set className(v) {
      this._className = String(v || '');
      this.classList._syncFromString(this._className);
    }
    get children() {
      return this._children;
    }
    get childNodes() {
      return this._children;
    }
    get firstChild() {
      return this._children[0] || null;
    }
    get firstElementChild() {
      return this._children[0] || null;
    }
    get innerHTML() {
      return this._innerHTML;
    }
    set innerHTML(html) {
      this._innerHTML = String(html == null ? '' : html);
      // 同步解析主要 id（例如 cmdInput / cmdList）以便事件測試直接取得
      const idMatches = this._innerHTML.matchAll(/id="([^"]+)"/g);
      for (const m of idMatches) {
        const subId = m[1];
        if (!elsById.has(subId)) {
          const sub = new MockElement('div', subId);
          sub.parentNode = this;
          sub.parentElement = this;
        }
      }
    }
    get textContent() {
      return this._textContent;
    }
    set textContent(v) {
      this._textContent = String(v == null ? '' : v);
    }
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      child.parentElement = this;
      this._children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this._children.indexOf(child);
      if (idx >= 0) {
        this._children.splice(idx, 1);
        child.parentNode = null;
        child.parentElement = null;
      }
      return child;
    }
    replaceChildren(...nodes) {
      this._children = [];
      for (const n of nodes) this.appendChild(n);
    }
    setAttribute(k, v) {
      const sv = String(v);
      this._attrs.set(k, sv);
      if (k === 'id') {
        this.id = sv;
        elsById.set(sv, this);
      } else if (k === 'class') {
        this.className = sv;
      } else if (k.startsWith('data-')) {
        const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[dk] = sv;
      }
    }
    getAttribute(k) {
      if (k.startsWith('data-')) {
        const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        if (dk in this.dataset) return this.dataset[dk];
      }
      return this._attrs.has(k) ? this._attrs.get(k) : null;
    }
    removeAttribute(k) {
      this._attrs.delete(k);
      if (k.startsWith('data-')) {
        const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        delete this.dataset[dk];
      }
    }
    hasAttribute(k) {
      return this.getAttribute(k) !== null;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this._listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    dispatchEvent(ev) {
      const event = Object.assign(
        {
          target: this,
          currentTarget: this,
          preventDefault() {},
          stopPropagation() {
            this._stopped = true;
          },
          stopImmediatePropagation() {
            this._immStopped = true;
            this._stopped = true;
          },
        },
        ev,
      );
      if (event.type === 'click' && typeof this.onclick === 'function') this.onclick(event);
      if (event.type === 'input' && typeof this.oninput === 'function') this.oninput(event);
      const list = this._listeners.get(event.type) || [];
      for (const fn of list.slice()) {
        if (event._immStopped) break;
        fn.call(this, event);
      }
      if (!event._stopped && this.parentElement) {
        this.parentElement.dispatchEvent(event);
      }
      return true;
    }
    click() {
      this.dispatchEvent({ type: 'click', target: this });
    }
    matches(sel) {
      for (const part of String(sel).split(',')) {
        const s = part.trim();
        if (!s) continue;
        if (s.startsWith('#') && this.id === s.slice(1)) return true;
        if (s.startsWith('.') && this.classList.contains(s.slice(1))) return true;
        const m = s.match(/^([a-z0-9]*)?\[data-([a-z0-9-]+)(?:="([^"]*)")?\]$/i);
        if (m) {
          const [, tag, attr, val] = m;
          if (tag && this.tagName !== tag.toUpperCase()) continue;
          const got = this.getAttribute('data-' + attr);
          if (got !== null && (val === undefined || got === val)) return true;
        }
      }
      return false;
    }
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const ch of node._children) {
          if (ch.matches && ch.matches(sel)) out.push(ch);
          if (ch._children && ch._children.length) walk(ch);
        }
      };
      walk(this);
      return out;
    }
    getContext() {
      return makeCanvasCtx();
    }
    getBoundingClientRect() {
      return {
        left: 0,
        top: 0,
        width: this.clientWidth,
        height: this.clientHeight,
        right: this.clientWidth,
        bottom: this.clientHeight,
      };
    }
    focus() {}
    blur() {}
    select() {}
    scrollIntoView() {}
    cloneNode() {
      return new MockElement(this.tagName);
    }
  }

  // 建立核心介面骨架（與 index.html 對應）
  const docEl = new MockElement('html');
  const body = new MockElement('body');
  const app = new MockElement('div', 'app');
  app.setAttribute('data-mobtab', 'map');
  body.appendChild(app);

  for (const id of [
    'cv',
    'sc',
    'tcv',
    'hDay',
    'hClock',
    'hMoney',
    'hRep',
    'hScore',
    'hIdle',
    'hHold',
    'hTraffic',
    'chipTraffic',
    'btnSday',
    'btnCmd',
    'btnPause',
    'btnSfx',
    'btnMobMenu',
    'btnHQ',
    'btnRoster',
    'btnRoe',
    'btnHelp',
    'btnFs',
    'calls',
    'mapwrap',
    'scenewrap',
    'detail',
    'roster',
    'zMin',
    'zMax',
    'zIn',
    'zOut',
    'zFit',
    'zTraf',
    'zHeat',
    'zSwap',
    'zLeg',
    'sIn',
    'sOut',
    'sFit',
    'tac',
    'tacTop',
    'tacWarn',
    'tacSide',
    'tacBot',
    'tacRep',
    'roe',
    'garage',
    'helpModal',
    'sfxPop',
    'cmdPalette',
    'toastStack',
    'mobCallCnt',
    'mobHqCnt',
  ]) {
    const el = new MockElement(id === 'cv' || id === 'sc' || id === 'tcv' ? 'canvas' : 'div', id);
    app.appendChild(el);
  }

  const mobNav = new MockElement('nav', 'mobNav');
  for (const tab of ['map', 'calls', 'detail', 'hq']) {
    const b = new MockElement('button');
    b.setAttribute('data-mobtab', tab);
    if (tab === 'map') b.classList.add('on');
    mobNav.appendChild(b);
  }
  app.appendChild(mobNav);

  const winListeners = new Map();
  const docListeners = new Map();

  const ctx = {
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    TypeError,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    Symbol,
    Proxy,
    Reflect,
    URLSearchParams,
    Int32Array,
    Uint8Array,
    Uint8ClampedArray,
    Float32Array,
    Float64Array,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    Element: MockElement,
    HTMLElement: MockElement,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    performance: { now: () => 1000 },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    location: { search: `?seed=${seed}&pause=1`, href: `http://localhost:3000/?seed=${seed}&pause=1` },
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: 1,
    getComputedStyle: () => ({ position: 'static', display: 'block', paddingLeft: '0', paddingRight: '0' }),
    addEventListener(type, fn, capture) {
      const key = `${type}:${capture ? 'cap' : 'bub'}`;
      if (!winListeners.has(key)) winListeners.set(key, []);
      winListeners.get(key).push(fn);
    },
    removeEventListener() {},
    document: {
      getElementById: (id) => {
        if (!elsById.has(id)) {
          const el = new MockElement('div', id);
          app.appendChild(el);
        }
        return elsById.get(id);
      },
      querySelector: (sel) => {
        if (sel === 'main') return app;
        if (sel.startsWith('#')) return elsById.get(sel.slice(1)) || null;
        return app.querySelector(sel);
      },
      querySelectorAll: (sel) => app.querySelectorAll(sel),
      createElement: (tag) => new MockElement(tag),
      addEventListener(type, fn) {
        if (!docListeners.has(type)) docListeners.set(type, []);
        docListeners.get(type).push(fn);
      },
      removeEventListener() {},
      documentElement: docEl,
      body,
      activeElement: null,
      fullscreenElement: null,
    },
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;

  function fireKey(key, extra = {}) {
    const ev = {
      type: 'keydown',
      key,
      ctrlKey: Boolean(extra.ctrlKey),
      metaKey: Boolean(extra.metaKey),
      shiftKey: Boolean(extra.shiftKey),
      target: extra.target || body,
      preventDefault() {
        this._defaultPrevented = true;
      },
      stopPropagation() {
        this._stopped = true;
      },
      stopImmediatePropagation() {
        this._immStopped = true;
        this._stopped = true;
      },
    };
    for (const fn of winListeners.get('keydown:cap') || []) {
      if (ev._immStopped) break;
      fn(ev);
    }
    if (!ev._stopped) {
      for (const fn of winListeners.get('keydown:bub') || []) {
        if (ev._immStopped) break;
        fn(ev);
      }
      for (const fn of docListeners.get('keydown') || []) {
        if (ev._immStopped) break;
        fn(ev);
      }
    }
    return ev;
  }

  vm.createContext(ctx);
  vm.runInContext(BUNDLE_CODE, ctx, { filename: 'dist/app.bundle.js' });
  // 測試用：spawn 抽到不可達的位置會回傳 undefined；指定案類時重抽到成功為止，避免亂數順序一變就拿到前一件案件
  vm.runInContext(
    "globalThis.spawnK = (o, n = 40) => { for (let i = 0; i < n; i++) { const x = spawn(o); if (x) return x; } throw new Error('spawnK：' + JSON.stringify(o) + ' 連續 ' + n + ' 次產生失敗'); };",
    ctx,
  );

  return {
    ctx,
    elsById,
    storage,
    canvasStats,
    fireKey,
    MockElement,
    run: (code) => vm.runInContext(code, ctx),
  };
}

// ============================================================
// 測試 1：核心載入、畫面渲染與 HUD 遙測
// ============================================================
const sb = createAppSandbox({ seed: 5 });
sb.run('ui(); draw();');
// 閃燈序列（記法：左側由外往內、右側由內往外）、爆閃加白光、整裝中不上路、6 大關係溫度計
const lightChk = sb.run(`(() => {
  const sym = (f) => f.L.slice().reverse().map((x) => (x ? '閃' : '暗')).join('') + '/' + f.R.map((x) => (x ? '閃' : '暗')).join('');
  const seqOf = (lv, strobe, mode) => {
    const out = [];
    for (let t = 0; t < 2.6; t += 0.01) {
      const s = sym(tacLightPat(false, lv, strobe, t, mode));
      if (out[out.length - 1] !== s) out.push(s);
    }
    return out.filter((x) => x !== '暗暗暗/暗暗暗').filter((x, i, a) => x !== a[i - 1]);
  };
  const l1 = seqOf(1, false), l2 = seqOf(2, false), l3 = seqOf(3, false);
  const seqOk =
    l1.slice(0, 2).join() === '閃閃閃/暗暗暗,暗暗暗/閃閃閃' &&
    l2.slice(0, 4).join() === '暗暗閃/閃暗暗,暗閃暗/暗閃暗,閃暗暗/暗暗閃,暗暗閃/閃暗暗' &&
    l2.includes('閃閃閃/閃閃閃') &&
    l3.slice(0, 2).join() === '閃閃暗/暗閃閃,暗暗閃/閃暗暗' &&
    seqOf(2, true).join() === l2.join();
  // 閃燈模式：棋盤交替、單向追逐、對角交替、方向導引（停車作業自動）
  const modeOk =
    seqOf(1, false, 'checker').slice(0, 2).join() === '閃暗閃/暗閃暗,暗閃暗/閃暗閃' &&
    seqOf(1, false, 'chase').slice(0, 6).join() === '閃暗暗/暗暗暗,暗閃暗/暗暗暗,暗暗閃/暗暗暗,暗暗暗/閃暗暗,暗暗暗/暗閃暗,暗暗暗/暗暗閃' &&
    seqOf(1, false, 'diag').slice(0, 2).join() === '閃暗暗/閃暗暗,暗暗閃/暗暗閃' &&
    seqOf(1, false, 'guide').slice(0, 3).join() === '暗暗暗/暗暗閃,暗暗暗/暗閃閃,暗暗暗/閃閃閃' &&
    vehFlashMode({ st: 'work', cfg: { body: { light: 'strobe' } } }) === 'guide' &&
    vehFlashMode({ st: 'go', cfg: { body: { light: 'strobe', flash: 'diag' } } }) === 'diag' &&
    vehFlashMode({ st: 'work', cfg: { body: { light: 'std', flash: 'auto' } } }) === '' &&
    VEH_CLASSES['11'].bodyKeys.includes('flash');
  const strobeOk = modeOk && tacLightPat(false, 2, true, 0).col.includes('#ffffff') && !tacLightPat(false, 2, false, 0).col.includes('#ffffff');
  const u = S.units.find((x) => SPOT[x.si] && SPOT[x.si].x);
  const sv = { st: u.st, turn: u.turn, x: u.x, y: u.y };
  u.st = 'go'; u.turn = 4; u.x = SPOT[u.si].x[0]; u.y = SPOT[u.si].x[1];
  const garA = mapInGarage(u);
  u.turn = 0;
  const garB = mapInGarage(u);
  Object.assign(u, sv);
  const rg = relGaugeHTML();
  const gaugeOk = (rg.match(/data-hq=/g) || []).length === 6 && /民意/.test(rg) && /義消/.test(rg);
  // 港務消防隊：開局即成立、獨立招考（不計人事）、只派港區；舊存檔索引遷移
  const pu = S.units.filter((x) => SPOT[x.si] && isPortSt(SPOT[x.si].n));
  const pInc = { id: -9, k: 'fire', x: PORT_ABS['港務一'][0] + 1, y: PORT_ABS['港務一'][1], z: 'port' };
  const cInc = { id: -8, k: 'fire', x: SPOT[13].p[0], y: SPOT[13].p[1], z: 'city' };
  const mig = saveMigrate({ v: 1, s: { nst: 20, tp: Array(51).fill(1), hr: { st: Array(20).fill({ auth: 9, staff: 9 }), pipe: [{ si: 15, to: 3 }] } }, units: [{ si: 13 }, { si: 14 }] });
  const portOk =
    S.nst === NST0 && pu.length === 8 && pu.every((x) => x.lim === 'port' && !hrCounted(x)) &&
    limOK(pu[0], ['11'], null, pInc) && !limOK(pu[0], ['11'], { lim: 'port' }, cInc) &&
    !send(cInc, pu[0], null) && hrWant(SNAME.indexOf('港務一')) === 0 &&
    mig.v === 2 && mig.s.nst === 22 && mig.s.tp.length === 53 && mig.s.tp[14] === 0 && mig.s.hr.st.length === 22 &&
    mig.s.hr.pipe[0].si === 17 && mig.s.hr.pipe[0].to === 3 && mig.units[0].si === 13 && mig.units[1].si === 16;
  // 名冊移撥：待命車輛改隸其他分隊、呼號重編；特殊編制與出勤中車輛不可移撥
  const mvU = S.units.find((x) => SPOT[x.si].n === '前津' && x.code === '11' && x.st === 'idle');
  const mvTo = SNAME.indexOf('小澳');
  const mvBad = unitRehomeWhy(pu[0], mvTo) !== '' && unitRehomeWhy(S.units.find((x) => x.code === '機'), mvTo) !== '';
  const mvRes = unitRehome(mvU, mvTo);
  const moveOk = mvBad && mvRes === '' && mvU.si === mvTo && /^小澳/.test(mvU.cs) && S.ix.bySt[mvTo].includes(mvU);
  return { seqOk, modeOk, strobeOk: strobeOk && portOk && moveOk, portOk, moveOk, garOk: garA && !garB, gaugeOk };
})()`);
check(
  '1. 啟動載入、戰略地圖繪製與 HUD 同步無錯誤（含閃燈序列、出車庫、關係溫度計）',
  sb.canvasStats.draws > 50 &&
    sb.elsById.get('hTraffic').textContent.length > 0 &&
    lightChk.seqOk &&
    lightChk.strobeOk &&
    lightChk.garOk &&
    lightChk.gaugeOk,
  {
    draws: sb.canvasStats.draws,
    trafficHud: sb.elsById.get('hTraffic').textContent,
    ...lightChk,
  },
);

// ============================================================
// 測試 2：戰略背景路況模擬（潮汐波浪、路網回堵與消散尾流、警力疏導、BPR 降速、避塞改道與路況疊層）
// ============================================================
const trfCheck = sb.run(`(() => {
  const dayLenOk = DAY_LEN === 360;
  const pNight = trafficPhase(DAY_LEN * 0.7); // dayT=0.70 夜間順暢
  const pMorn = trafficPhase(DAY_LEN * 0.125); // dayT=0.125 早尖峰（進城潮汐）
  const pMid = trafficPhase(DAY_LEN * 0.3); // dayT=0.30 日間（商務貨運）
  const pEven = trafficPhase(DAY_LEN * 0.49); // dayT=0.49 晚尖峰（出城潮汐）
  const tideOk =
    pMorn.tide === 'inbound' &&
    pEven.tide === 'outbound' &&
    pMid.tide === 'freight' &&
    pNight.tide === 'balanced';

  // 推演 4 秒，確認背景遲滯網格與動態瓶頸正常更新
  for (let i = 0; i < 80; i++) step(0.05);
  const snap1 = trafficSnapshot();
  const hudSum = trafficHudSummary();

  // 找一格市區主幹道，驗證「沿路網 BFS 事故回堵」、「警方到場疏導」與「結案後車潮消散尾流」
  const ox = OX, oy = OY;
  let roadX = -1, roadY = -1;
  for (let x = ox + 10; x < ox + CITY - 10 && roadX < 0; x++) {
    for (let y = oy + 10; y < oy + CITY - 10; y++) {
      if (RD[K(x, y)] === 3) { roadX = x; roadY = y; break; }
    }
  }
  const densBefore = trafficDensityXY(roadX, roadY);
  const fakeInc = { id: 99901, k: 'pileup', x: roadX, y: roadY, ax: roadX, ay: roadY, pol: 0, pm: { lvl: 2 } };
  S.inc.push(fakeInc);
  trafficRebuildGrid(true);
  const densCrash = trafficDensityXY(roadX, roadY);
  fakeInc.pol = 2; // 警力到場交管
  trafficRebuildGrid(true);
  const densPol = trafficDensityXY(roadX, roadY);
  // 移除案件並執行非即時平滑更新，驗證會留下漸進消散尾流（clearing）
  fakeInc.pol = 0;
  trafficRebuildGrid(true);
  S.inc.pop();
  trafficRebuildGrid(false);
  const clearingTailOk = trafficSnapshot().jams.some(j => j.kind === 'clearing');
  trafficRebuildGrid(true);

  // 驗證消防車、大型車、船艇與 V2X 降速係數
  fakeInc.pol = 0;
  S.inc.push(fakeInc);
  trafficRebuildGrid();
  const tk = K(roadX, roadY);
  const uSmall = { id: 1, cs: '測試11', code: '11', x: roadX, y: roadY, st: 'go', inc: null, path: [], vstats: null };
  const uBig = { id: 2, cs: '測試31', code: '31', x: roadX, y: roadY, st: 'go', inc: null, path: [], vstats: null };
  const uV2x = { id: 3, cs: '測試12', code: '11', x: roadX, y: roadY, st: 'go', inc: null, path: [], vstats: { safetyTier: 'adas_pro' } };
  const uBoat = { id: 4, cs: '測試艇', code: '艇', x: roadX, y: roadY, st: 'go', inc: null, path: [], vstats: null };
  const mulSmall = trafficUnitSlow(uSmall, tk);
  const mulBig = trafficUnitSlow(uBig, tk);
  const mulV2x = trafficUnitSlow(uV2x, tk);
  const mulBoat = trafficUnitSlow(uBoat, tk);

  // 驗證嚴重塞車觸發避塞改道（找一條長度 >= 14 的真實路徑，在中段放重度事故塞車）
  let rerouted = false;
  let validDetour = false;
  let detourDiff = false;
  const srcUnit = S.units.find(u => u.code === '11');
  if (srcUnit) {
    let targetCell = null;
    for (let x = ox + 15; x < ox + CITY - 15 && !targetCell; x += 3) {
      for (let y = oy + 15; y < oy + CITY - 15; y += 3) {
        if (RD[K(x, y)] === 3 && Math.hypot(x - srcUnit.x, y - srcUnit.y) > 22) {
          const f = field(x, y, 0);
          const p = chase(f, srcUnit);
          if (p && p.length >= 16) { targetCell = { x, y, p }; break; }
        }
      }
    }
    if (targetCell) {
      const mid = targetCell.p[Math.floor(targetCell.p.length * 0.45)];
      const mid2 = targetCell.p[Math.floor(targetCell.p.length * 0.55)];
      S.inc.push({ id: 99902, k: 'pileup', x: mid[0], y: mid[1], ax: mid[0], ay: mid[1], pol: 0, pm: { lvl: 3 } });
      S.inc.push({ id: 99903, k: 'tanker', x: mid2[0], y: mid2[1], ax: mid2[0], ay: mid2[1], pol: 0, pm: { lvl: 3 } });
      trafficRebuildGrid();
      const origLen = targetCell.p.length;
      const origSig = targetCell.p.map(q => q[0] + ',' + q[1]).join(';');
      const testU = {
        id: 888, cs: '改道11', code: '11', x: srcUnit.x, y: srcUnit.y, st: 'go',
        inc: null, path: targetCell.p.map(q => q.slice()), vstats: null,
      };
      rerouted = trafficTryReroute(testU);
      const newSig = testU.path.map(q => q[0] + ',' + q[1]).join(';');
      detourDiff = newSig !== origSig;
      // 確認改道路徑每一步相鄰且皆可通行
      validDetour = testU.path.length >= 8 && testU.path.every((pt, idx) => {
        if (!RD[K(pt[0], pt[1])]) return false;
        if (idx === 0) return true;
        const prev = testU.path[idx - 1];
        return Math.abs(pt[0] - prev[0]) + Math.abs(pt[1] - prev[1]) === 1;
      });
      S.inc = S.inc.filter(x => x.id !== 99902 && x.id !== 99903);
    }
  }
  // 驗證高架道路（layer=1）不可錯誤改道至平面道路
  const overpassU = {
    id: 889, cs: '高架11', code: '11', x: roadX, y: roadY, st: 'go',
    inc: null, path: Array.from({ length: 12 }, (_, i) => [roadX + i, roadY, 1]), vstats: null,
  };
  const overpassGuardOk = trafficTryReroute(overpassU) === false;

  S.inc = S.inc.filter(x => x.id !== 99901);
  trafficRebuildGrid();

  // 驗證中觀幹道路口號誌、未鳴笛停等紅燈、鳴笛闖紅燈減速確認／車陣卡線、V2X EVP 優先綠波與停電全暗路口連動
  let jx = -1, jy = -1;
  for (const x of RC) {
    for (const y of RR) {
      if (RD[K(x, y)] === 3) { jx = x; jy = y; break; }
    }
    if (jx >= 0) break;
  }
  const jk = K(jx, jy);
  const prevT = S.t;
  let redTime = -1, greenTime = -1;
  for (let dtTry = 0; dtTry < 24; dtTry += 0.5) {
    const st = trafficSignalState(jk, 'ew', dtTry);
    if (st === 'red' && redTime < 0) redTime = dtTry;
    if (st === 'green' && greenTime < 0) greenTime = dtTry;
  }
  S.t = redTime;
  // 1) 未鳴笛返隊車從上一格（dist=1.0）接近紅燈時不提前放行，抵達停止線應正常停等（sigMul === 0, sigWait === 2），轉綠燈後放行
  const uBack = { id: 901, cs: '測試返隊', code: '11', x: jx - 1, y: jy, st: 'back', inc: null, path: [[jx, jy]], vstats: null };
  const backApproachMul = trafficStepSignal(uBack, jk, 0.2);
  uBack.x = jx - 0.5;
  const backRedMul = trafficStepSignal(uBack, jk, 0.2);
  const backRedWait = uBack.sigWait;
  S.t = greenTime;
  const backGreenMul = trafficStepSignal(uBack, jk, 0.2);

  // 2) 鳴笛一般車遇紅燈：空路減速確認（sigWait=1）；高壅塞車陣卡線再降速（sigWait=2）
  S.t = redTime;
  const uEmerg = { id: 902, cs: '測試出勤', code: '11', x: jx - 0.5, y: jy, st: 'go', inc: null, path: [[jx, jy]], vstats: null };
  const emergRedMulLow = trafficStepSignal(uEmerg, jk, 0.2);
  const emergWaitLow = uEmerg.sigWait;
  const emergCrashRed = trafficCrashFactor(uEmerg);
  const queueInc = { id: 99904, k: 'pileup', x: jx, y: jy, ax: jx, ay: jy, pol: 0, pm: { lvl: 3 } };
  S.inc.push(queueInc);
  trafficRebuildGrid(true);
  const emergRedMulQueue = trafficStepSignal(uEmerg, jk, 0.2);
  const emergWaitQueue = uEmerg.sigWait;
  S.inc = S.inc.filter(x => x.id !== 99904);
  trafficRebuildGrid(true);

  // 3) V2X（adas_pro）鳴笛車於紅燈前觸發 EVP 優先綠波，直接放行且降低路口風險
  const uEvp = { id: 903, cs: '測試V2X', code: '11', x: jx - 0.5, y: jy, st: 'go', inc: null, path: [[jx, jy]], vstats: { safetyTier: 'adas_pro' } };
  const evpRedMul = trafficStepSignal(uEvp, jk, 0.2);
  const evpEngaged = uEvp.evp === 1 && trafficSnapshot().evpCount >= 1;
  const evpCrashMul = trafficCrashFactor(uEvp);

  // 4) 停電特殊日（outage）：該區號誌轉為全暗（outage），EVP 失效、車速受限且觸發安民停電號誌無線電回報
  const prevSdayCur = S.sday ? S.sday.cur : null;
  S.sday = S.sday || {};
  S.sday.cur = { k: 'outage', lv: 1, area: [0, 0, N, N] };
  const outageState = trafficSignalState(jk, 'ew', S.t);
  const outInc = { id: 99905, k: 'mfire', x: jx, y: jy, ax: jx, ay: jy, pol: 0, log: [], t0: S.t, pm: { lvl: 1 } };
  S.inc.push(outInc);
  const uOut = { id: 904, cs: '停電11', code: '11', x: jx - 0.5, y: jy, st: 'go', inc: outInc.id, path: [[jx, jy]], vstats: { safetyTier: 'adas_pro' } };
  const outageMul = trafficStepSignal(uOut, jk, 0.2);
  const outageEvpDisabled = uOut.evp === 0;
  const outageRadioOk = outInc.log.some(l => l.s.includes('安民，停電11呼叫') && l.s.includes('停電號誌不亮'));
  S.inc = S.inc.filter(x => x.id !== 99905);
  S.sday.cur = prevSdayCur;
  S.t = prevT;
  trafficStep(10); // 清除剛才測試殘留的 EVP 過期鎖定

  const signalOk =
    snap1.signalCount > 10 &&
    redTime >= 0 &&
    greenTime >= 0 &&
    backApproachMul === 1 &&
    backRedMul === 0 &&
    backRedWait === 2 &&
    backGreenMul === 1 &&
    emergRedMulLow > 0.3 &&
    emergRedMulLow < 0.65 &&
    emergWaitLow >= 1 &&
    emergRedMulQueue < emergRedMulLow &&
    emergWaitQueue === 2 &&
    evpRedMul >= 0.85 &&
    evpEngaged &&
    evpCrashMul < emergCrashRed &&
    outageState === 'outage' &&
    outageMul < 0.7 &&
    outageEvpDisabled &&
    outageRadioOk;

  // 5) 颱風與其他特殊日對市區背景車流之動態影響（強颱／演習車流大幅稀少，輕颱中度減量）
  S.t = DAY_LEN * 0.49; // 晚尖峰基準
  S.sday.cur = null;
  trafficRebuildGrid(true);
  const avgNormalRush = trafficSnapshot().avgDensity;
  S.sday.cur = { k: 'typhoon', lv: 1 };
  trafficRebuildGrid(true);
  const avgSevTyphoon = trafficSnapshot().avgDensity;
  const hudSevTyphoon = trafficHudSummary();
  S.sday.cur = { k: 'typhoon', lv: 0 };
  trafficRebuildGrid(true);
  const avgMildTyphoon = trafficSnapshot().avgDensity;
  S.sday.cur = { k: 'resilience', lv: 1 };
  trafficRebuildGrid(true);
  const avgDrill = trafficSnapshot().avgDensity;
  S.sday.cur = prevSdayCur;
  S.t = prevT;
  trafficRebuildGrid(true);
  const sdayTrafficOk =
    avgSevTyphoon < avgMildTyphoon &&
    avgMildTyphoon < avgNormalRush &&
    avgSevTyphoon < avgNormalRush * 0.45 &&
    avgDrill < avgNormalRush * 0.45 &&
    /強颱/.test(hudSevTyphoon.label);

  // 開關路況疊層並繪製地圖（含放大 c>=14 繪製路口號誌）驗證無錯誤
  $('zTraf').click();
  const overlayOn = mapTrafficOn;
  draw();
  $('chipTraffic').click();
  const overlayOff = mapTrafficOn;

  return {
    dayLenOk,
    phaseOrder: pNight.base < pMorn.base && pMorn.base < pEven.base,
    tideOk,
    telemetryOk: snap1.avgDensity > 0.05 && snap1.congestedRatio >= 0 && hudSum.tooltip.includes('負荷'),
    spillbackOk: densCrash > densBefore + 0.25 && densPol < densCrash && clearingTailOk,
    slowOk: mulSmall < 0.78 && mulBig < mulSmall && mulV2x > mulSmall && mulBoat === 1 && uSmall.jam >= 1,
    rerouteOk: rerouted && detourDiff && validDetour && overpassGuardOk,
    signalOk,
    sdayTrafficOk,
    toggleOk: overlayOn === true && overlayOff === false,
  };
})()`);
check(
  '2. 戰略路況與中觀號誌系統（360秒日週期、潮汐回堵、BPR降速、改道、未鳴笛等紅燈、V2X優先綠波、停電與颱風特殊日車流）',
  trfCheck.dayLenOk &&
    trfCheck.phaseOrder &&
    trfCheck.tideOk &&
    trfCheck.telemetryOk &&
    trfCheck.spillbackOk &&
    trfCheck.slowOk &&
    trfCheck.rerouteOk &&
    trfCheck.signalOk &&
    trfCheck.sdayTrafficOk &&
    trfCheck.toggleOk,
  trfCheck,
);

// ============================================================
// 測試 3：戰略派遣、局本部、名冊、ROE 與改裝車庫互動
// ============================================================
const stratCheck = sb.run(`(() => {
  S.spawn = 999;
  const inc = spawnK({ k: 'mfire' });
  selInc(inc.id);
  const selOk = sel === inc.id;
  auto(inc);
  reindex();
  const dispatched = onScene(inc).length > 0;
  // 驗證出勤遇塞車無線電回報格式（「安民，OO呼叫，OO於XX路上遇塞車」）與戰略安民呼號
  const u0 = onScene(inc)[0];
  let jamRoadX = -1, jamRoadY = -1;
  for (let x = OX + 10; x < OX + CITY - 10 && jamRoadX < 0; x++) {
    for (let y = OY + 10; y < OY + CITY - 10; y++) {
      if (RD[K(x, y)] === 3) { jamRoadX = x; jamRoadY = y; break; }
    }
  }
  // 驗證一般車多緩行（非完全停滯）不會觸發遇塞車無線電回報
  const prevTJam = S.t;
  S.t = DAY_LEN * 0.28;
  trafficRebuildGrid(true);
  u0.x = jamRoadX;
  u0.y = jamRoadY;
  u0.st = 'go';
  u0.jam = 0;
  u0._jamRepAt = undefined;
  const slowLogBefore = inc.log.length;
  const slowMul = trafficUnitSlow(u0, K(jamRoadX, jamRoadY));
  const slowNoRadioOk = slowMul < 0.92 && inc.log.length === slowLogBefore;
  S.t = prevTJam;

  const jamFakeInc = { id: 99988, k: 'pileup', x: jamRoadX, y: jamRoadY, ax: jamRoadX, ay: jamRoadY, pol: 0, pm: { lvl: 3 } };
  S.inc.push(jamFakeInc);
  trafficRebuildGrid(true);
  u0.x = jamRoadX;
  u0.y = jamRoadY;
  u0.st = 'go';
  u0.jam = 0;
  u0._jamRepAt = undefined;
  const logLenBefore = inc.log.length;
  trafficUnitSlow(u0, K(jamRoadX, jamRoadY));
  // 連續同格呼叫應受冷卻保護不重複洗版
  trafficUnitSlow(u0, K(jamRoadX, jamRoadY));
  S.inc = S.inc.filter(x => x.id !== 99988);
  trafficRebuildGrid(true);
  const jamLogs = inc.log.slice(logLenBefore).map(l => l.s);
  const expectedRoad = roadNameAt(jamRoadX, jamRoadY, false);
  const jamRadioOk =
    slowNoRadioOk &&
    jamLogs.length === 1 &&
    jamLogs[0].includes('安民，' + u0.cs + '呼叫，' + u0.cs + '於' + expectedRoad + '上遇塞車') &&
    jamLogs[0].includes('完全停滯');

  // 驗證戰略無線電通聯紀錄皆以「安民」呼號呈現
  callPol(inc);
  dTab = 'log';
  const detInc = detailHTML();
  selU = u0.id;
  const detUnit = detailHTML();
  selU = null;
  const jamBadgeOk = detInc.includes('塞車') && detUnit.includes('塞車');
  const anminRadioOk = detInc.includes('安民') && inc.log.some(l => l.w === '台' && l.r && l.s.includes('安民通報'));

  // 驗證返隊與存檔讀取（含兩段確認）皆清除殘留塞車狀態
  home(u0);
  const homeClearOk = u0.jam === 0;
  u0.jam = 2;
  saveAction('save');
  saveAction('load');
  saveAction('confirm');
  const loadedU = S.units.find(x => x.id === u0.id);
  const saveClearOk = Boolean(loadedU && !loadedU.jam);

  // 驗證嚴格 TypeScript 會計帳務模組（acctLog / acctSum 忽略 0 與 NaN）
  const beforeSum = acctSum(S.acct && S.acct.tot);
  acctLog('bonus', 50);
  acctLog('veh', -20);
  acctLog('veh', 0);
  acctLog('veh', NaN);
  const afterSum = acctSum(S.acct && S.acct.tot);
  const acctOk =
    afterSum.inc === beforeSum.inc + 50 &&
    afterSum.out === beforeSum.out + 20 &&
    afterSum.net === beforeSum.net + 30 &&
    acctSum(null).net === 0;

  // 測試局本部、名冊、ROE、改裝中心開關
  hqFocus();
  const hqOk = sel === HQ_ID && detailHTML().length > 100;
  $('btnRoster').click();
  const rosterOpened = rosterOn === true;
  $('btnRoster').click();
  const rosterClosed = rosterOn === false;
  roeOpen();
  const roeOpened = roeOn === true;
  roeClose();
  garageOpen();
  const garOpened = garageOn === true;
  garageClose();

  // 驗證無線電與通聯文本標點一致性（全形句尾標點、統一安民呼號逗號、半形／重複標點正規化）
  const pInc = { id: 99989, k: 'mfire', t0: S.t, log: [], train: 1 };
  radio(pInc, '鼓嶺11', '到達現場，火勢猛烈');
  radio(pInc, '鼓嶺11', '請求增派水箱車一組');
  radio(pInc, '鼓嶺11', '水線佈設完成,水壓正常');
  radio(pInc, '110', '現場已淨空');
  radio(pInc, '受理', '已通報台電12:30斷電');
  const normUnitOk =
    radioNormText('現場無異狀') === '現場無異狀。' &&
    radioNormText('你們派人了嗎') === '你們派人了嗎？' &&
    radioNormText('安民 鼓嶺11,回報現場,水壓正常,,') === '安民，鼓嶺11，回報現場，水壓正常。' &&
    radioNormText('時間12:30，SpO2 95%') === '時間12:30，SpO2 95%。';
  const callAnsPunctOk =
    pInc.log.some((l) => l.s === '（鼓嶺11）安民，鼓嶺11呼叫。') &&
    pInc.log.some((l) => l.s === '安民回答。') &&
    pInc.log.some((l) => l.s === '（鼓嶺11）安民，鼓嶺11，請求增派水箱車一組。');
  const allLogsClean = [...inc.log, ...pInc.log].every((l) => {
    const t = String(l.s || '').trim();
    return (
      /(?:[。！？…]|[。！？…][」』”’])$/.test(t) &&
      !/[\\u4e00-\\u9fff][,!?;]|[,!?;][\\u4e00-\\u9fff]/.test(t) &&
      !/(?:^|）)安民\\s+/.test(t) &&
      !/\\S\\s+回報安民/.test(t)
    );
  });
  const radioPunctOk = normUnitOk && callAnsPunctOk && allLogsClean;

  return {
    selOk,
    dispatched,
    jamRadioOk,
    anminRadioOk,
    jamBadgeOk,
    homeClearOk,
    saveClearOk,
    acctOk,
    hqOk,
    rosterOpened,
    rosterClosed,
    roeOpened,
    garOpened,
    radioPunctOk,
  };
})()`);
check(
  '3. 戰略派遣、遇塞車安民無線電回報、塞車清除與存讀、TS 帳務、局本部／名冊／ROE／改裝',
  Object.values(stratCheck).every(Boolean),
  stratCheck,
);

// ============================================================
// 測試 4：歷史性案件核心互動（雙封路、雙後送動線、警力增援、醫療站併車與順位、家屬／降落場、防誤觸退出）
// ============================================================
const histCheck = sb.run(`(() => {
  const errLaunch = tacHistLaunchScenario('gasblast');
  const inc = S.inc.find(x => x.id === sel);
  if (!inc) return { ok: false, errLaunch };
  inc.rev = 1;
  sendLv(inc, 2);
  reindex();
  auto(inc);
  reindex();
  tacOpen(inc);
  const H = inc.hist;
  if (!H) return { ok: false, noHist: true, k: inc.k, tacS: Boolean(inc.tacS) };
  tacHistMapEnsure(inc);
  const mapReady = Boolean(H && H.map && H.map.spaces.length >= 6 && H.map.hospExits.length >= 2);
  tacHistAutoPlanMap(inc, true);
  tacHistFinishAll(inc); // 勘查／洽借與搭設需時，這裡直接完成
  // 驗證雙醫療站＋四動線自動規劃與評量
  tacHistRouteAutoOne(inc, 'fireIn', true);
  tacHistRouteAutoOne(inc, 'in', true);
  tacHistRouteAutoOne(inc, 'out', true);
  tacHistRouteAutoOne(inc, 'out2', true);
  const m0 = tacHistRouteEval(inc);
  const routesOk = m0.validFireIn && m0.validIn && m0.validOut;

  // 切換救護車進場模式（集結區／直達）
  tacHistSetAmbMode(inc, 'direct', true);
  const ambDirect = H.routes.ambMode === 'direct';
  tacHistSetAmbMode(inc, 'stage', true);

  // 申請交通隊／保大／義交增援並推演到場 + 自動派交管哨
  const capBefore = tacHistTrafficCaps(inc);
  const reqT = tacHistReqPolSup(inc, 'traffic', true);
  const reqY = tacHistReqPolSup(inc, 'yijiao', true);
  // 同時送入 3 名傷患至二次檢傷口（H.med.intake）
  const B0 = tacHistBoards(inc)[0];
  tacHistMedPush(inc, B0, { sev: 'yellow', hp: 0.72, cont: 0 });
  tacHistMedPush(inc, B0, { sev: 'green', hp: 0.9, cont: 0 });
  tacHistMedPush(inc, B0, { sev: 'red', hp: 0.45, cont: 0 });
  for (let i = 0; i < 200; i++) tacHistStep(inc, 0.2);
  const capAfter = tacHistTrafficCaps(inc);
  const polReinfOk = reqT && reqY && (capAfter.trafficCap > capBefore.trafficCap || capAfter.yijiaoCap > capBefore.yijiaoCap);
  tacHistAutoPostTraffic(inc, true);

  // 驗證二次檢傷完成進入 H.med.queue、批次登錄、同車併載配對與順位調整
  const qList = H.med.queue;
  const triagedOk = qList.length >= 3;
  tacHistMedRegAll(inc, true);
  const py = qList.find(x => x.sev === 'yellow') || qList[0];
  const pg = qList.find(x => x.id !== py.id && x.sev !== 'red') || qList[1];
  const pr = qList.find(x => x.id !== py.id && x.id !== pg.id) || qList[2];
  tacHistMedTogglePair(inc, py.id, true);
  tacHistMedTogglePair(inc, pg.id, true);
  const pairedOk = Boolean(py && pg && py.pairId > 0 && py.pairId === pg.pairId);
  const sortedBefore = qList.slice().sort((a, b) => (b.pri || 0) - (a.pri || 0) || (a.order || a.id) - (b.order || b.id));
  const lastP = sortedBefore[sortedBefore.length - 1];
  const ordBefore = lastP.order;
  const movedRet = tacHistMedMoveOrder(inc, lastP.id, -1, true);
  const orderMovedOk = movedRet && lastP.order < ordBefore;

  // 家屬等候區與降落場空運補給操作
  tacHistFamilyProcess(inc, true);
  tacHistLzCall(inc, 'supply', true);

  // 測試總覽畫布繪製無錯
  const g = document.getElementById('tcv').getContext('2d');
  tacHistDrawOverview(g, 900, 640, inc, S.t);

  // 防誤觸退出驗證：站點視圖按 Esc 只退回總覽不離開案件
  H.view = 'stn';
  H.stnView = 'treat';
  const backFromStn = (() => {
    if (H.view !== 'ov') { tacHistOpenOverview(inc); return H.view === 'ov' && TAC.open; }
    return false;
  })();
  tacClose();
  return {
    ok: !errLaunch && mapReady && routesOk && ambDirect && polReinfOk && triagedOk && pairedOk && orderMovedOk && backFromStn,
    mapReady, routesOk, ambDirect, polReinfOk, triagedOk, pairedOk, orderMovedOk, backFromStn,
  };
})()`);
check(
  '4. 歷史性案件核心互動（雙動線規劃、警力增援、醫療站併車配對／順位、總覽繪製與防誤觸返回）',
  histCheck.ok,
  histCheck,
);

// ============================================================
// 測試 5：第三階段現代化 UI（Ctrl+K 指令面板、介面密度、速查表、通知中心、手機版分頁）
// ============================================================
const uiCheck = (() => {
  // Ctrl+K 開啟指令面板、搜尋、執行與關閉
  sb.fireKey('k', { ctrlKey: true });
  const openedByShortcut = sb.run('cmdPaletteOn') === true;
  const inp = sb.elsById.get('cmdInput');
  inp.value = '路況';
  sb.elsById.get('cmdPalette').dispatchEvent({ type: 'input', target: inp });
  const filteredHasTraffic = sb.elsById.get('cmdList').innerHTML.includes('路況');
  // 按 Enter 執行切換路況
  sb.fireKey('Enter');
  const closedAfterEnter = sb.run('cmdPaletteOn') === false;
  const trafficToggledByCmd = sb.run('mapTrafficOn') === true;
  // 恢復關閉路況
  sb.run('toggleMapTrafficOn()');

  // 介面密度切換與持久化
  const d0 = sb.run('uiDensityGet()');
  const d1 = sb.run('uiDensityToggle()');
  const appHasCompact = sb.elsById.get('app').getAttribute('data-density') === 'compact';
  const storedDensity = sb.storage.get('hcfb.ui.density') === 'compact';
  sb.run('uiDensityToggle()');
  // 改名 Harbor City：舊 kcfb.* 鍵搬到 hcfb.*，既有新鍵不被覆蓋
  const migOk =
    sb.run(`(() => {
    const m = new Map([['kcfb.save', 'A'], ['kcfb.sfx', 'old'], ['hcfb.sfx', 'new'], ['other', 'x']]);
    const st = { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    const n = migrateStorageKeys(st);
    return n === 1 && m.get('hcfb.save') === 'A' && m.get('hcfb.sfx') === 'new' && !m.has('kcfb.save') && !m.has('kcfb.sfx') && m.get('other') === 'x';
  })()`) === true;
  const appCleared = sb.elsById.get('app').getAttribute('data-density') === null;

  // 快捷鍵速查表（含 TAC_GRP 與密度鈕）
  sb.run('helpOpen()');
  const helpHtml = sb.elsById.get('helpModal').innerHTML;
  const helpOk =
    sb.run('helpOn') === true &&
    helpHtml.includes('Ctrl+K') &&
    helpHtml.includes('hlpc') &&
    helpHtml.includes('data-uidensity');
  sb.run('helpClose()');

  // 通知堆疊上限（最多 3 則）與點擊關閉
  const stack = sb.elsById.get('toastStack');
  stack.replaceChildren();
  sb.run(
    `uiToast('通知1','細節1','info',0); uiToast('通知2','細節2','ok',0); uiToast('通知3','細節3','warn',0); uiToast('通知4','細節4','err',0);`,
  );
  const toastCapOk = stack.children.length === 3 && stack.children[2].className.includes('err');
  stack.children[0].click();
  const toastDismissOk = stack.children.length === 2;

  // 行動版（<= 820px）底部 4 分頁切換驗證
  sb.ctx.innerWidth = 390;
  sb.run(`setMobTab('calls')`);
  const mobCalls = sb.elsById.get('app').dataset.mobtab === 'calls';
  sb.run(`setMobTab('hq')`);
  const mobHq = sb.elsById.get('app').dataset.mobtab === 'detail' && sb.run('sel === HQ_ID');
  sb.run(`setMobTab('map')`);
  const mobMap = sb.elsById.get('app').dataset.mobtab === 'map';
  sb.ctx.innerWidth = 1440;

  return {
    openedByShortcut,
    filteredHasTraffic,
    closedAfterEnter,
    trafficToggledByCmd,
    densityOk: d0 === 'comfortable' && d1 === 'compact' && appHasCompact && storedDensity && appCleared,
    migOk,
    helpOk,
    toastCapOk,
    toastDismissOk,
    mobOk: mobCalls && mobHq && mobMap,
  };
})();
check(
  '5. 第三階段 UI 與行動版互動（Ctrl+K 搜尋執行、密度持久化、速查表、通知堆疊與手機分頁）',
  Object.values(uiCheck).every(Boolean),
  uiCheck,
);

// ============================================================
// 測試 6：含戰略交通系統之雙次獨立確定性驗證（同種子逐位元一致）
// ============================================================
function runDetHash(seed) {
  const s = createAppSandbox({ seed });
  const raw = s.run(`(() => {
    for (let i = 0; i < 600; i++) step(0.05);
    const ts = trafficSnapshot();
    return JSON.stringify({
      t: +S.t.toFixed(4), day: S.day, money: S.money, rep: +S.rep.toFixed(4),
      rng: RNG_ST, trfAvg: +ts.avgDensity.toFixed(5), trfCong: +ts.congestedRatio.toFixed(5),
      jams: ts.jams.map(j => [j.x, j.y, j.kind, +j.severity.toFixed(3), +j.buildup.toFixed(3)]),
      inc: S.inc.map(x => [x.id, x.k, x.x, x.y, +x.work.toFixed(3)]),
      u: S.units.map(u => [u.id, u.st, +u.x.toFixed(2), +u.y.toFixed(2), u.jam || 0]),
    });
  })()`);
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}
const hA = runDetHash(7);
const hB = runDetHash(7);
check('6. 含動態車流之雙次獨立模擬完全確定性一致', hA === hB, { hashA: hA, hashB: hB });

// ============================================================
// 測試 7：同格不卡死、紅燈靜止免車禍、路名無重複、車頭指向、車道對齊與三段縮放 LOD
// ============================================================
const lodAndFixCheck = (() => {
  const s = createAppSandbox({ seed: 19 });
  return s.run(`(() => {
    // 1. 路名掃描：全市道路不得出現「大道路」重複字樣
    let badRoadNames = 0;
    for (let x = OX; x < OX + CITY; x += 2) {
      for (let y = OY; y < OY + CITY; y += 2) {
        if (!RD[K(x, y)]) continue;
        const rn = roadNameAt(x, y, false);
        if (rn.includes('大道路') || rn.includes('路路')) badRoadNames++;
      }
    }

    // 2. 同格出發（path.length === 0）不再卡死於 go / dgo / fill
    spawn();
    const inc = S.inc[0];
    const uGo = S.units.find(u => u.st === 'idle' && u.code === '11');
    uGo.x = inc.ax; uGo.y = inc.ay; uGo.st = 'go'; uGo.inc = inc.id; uGo.path = []; uGo.turn = 0; uGo.parked = 1;
    stepUnit(uGo, 0.05);
    const goUnstuck = uGo.st === 'work';

    const uFill = S.units.find(u => u.st === 'idle' && u.code === '61');
    uFill.st = 'fill'; uFill.path = []; uFill.turn = 0;
    stepUnit(uFill, 0.05);
    const fillUnstuck = uFill.st === 'filling';

    const uDgo = S.units.find(u => u.st === 'idle' && u.code === '91');
    S.duties.push({ id: 99901, n: '測試戒護', code: '91', dur: 30, rep: 1, sc: 10, x: uDgo.x, y: uDgo.y, ax: uDgo.x, ay: uDgo.y, left: 60, unit: uDgo.id, run: 0, addr: '中華路' });
    uDgo.st = 'dgo'; uDgo.duty = 99901; uDgo.path = []; uDgo.turn = 0;
    stepUnit(uDgo, 0.05);
    const dgoUnstuck = uDgo.st === 'duty';

    // 3. 紅燈靜止（sigWait === 2）未鳴笛車 crashFactor 為 0
    const sigNodes = trafficSignalNodes();
    const jCell = sigNodes.length ? [(sigNodes[0] / N) | 0, sigNodes[0] % N] : null;
    let redStopSafe = false;
    if (jCell) {
      const uBack = S.units.find(u => u.st === 'idle' && u.code === '11');
      uBack.st = 'back';
      uBack.sigWait = 2;
      uBack.path = [[jCell[0], jCell[1]]];
      redStopSafe = trafficCrashFactor(uBack) === 0;
      uBack.st = 'idle'; uBack.path = []; uBack.sigWait = 0;
    }

    // 4. 行進車頭指向（四方向皆準確更新 u.hd）
    const uMove = S.units.find(u => u.st === 'idle' && u.code === '11');
    const dirs = [
      [1, 0, 0],
      [-1, 0, Math.PI],
      [0, 1, Math.PI / 2],
      [0, -1, -Math.PI / 2],
    ];
    let headingOk = true;
    for (const [dx, dy, exp] of dirs) {
      uMove.x = 50; uMove.y = 50; uMove.st = 'go'; uMove.turn = 0; uMove.hd = 0;
      uMove.path = [[50 + dx, 50 + dy], [50 + dx * 2, 50 + dy * 2]];
      stepUnit(uMove, 0.05);
      const diff = Math.abs(Math.atan2(Math.sin(uMove.hd - exp), Math.cos(uMove.hd - exp)));
      if (diff > 0.02) headingOk = false;
    }

    // 5. 車道對齊與最放大真實比例（對齊標線）+ 三段縮放 LOD 繪製
    let mainRoadCell = null, indCell = null;
    for (let x = OX + 2; x < OX + CITY - 2; x++) {
      for (let y = OY + 2; y < OY + CITY - 2; y++) {
        const k = K(x, y);
        if (!mainRoadCell && RG[k] === RGK.CITY && RD[k] === 3) mainRoadCell = [x, y];
        if (!indCell && RG[k] === RGK.IND && RD[k]) indCell = [x, y];
      }
    }
    let laneAlignOk = false;
    if (mainRoadCell) {
      const offEmerg = mapLaneOffsetM(mainRoadCell[0], mainRoadCell[1], { st: 'go', path: [] });
      const offNorm = mapLaneOffsetM(mainRoadCell[0], mainRoadCell[1], { st: 'back', path: [] });
      const offInd = indCell ? mapLaneOffsetM(indCell[0], indCell[1], { st: 'go', path: [] }) : 0;
      // CITY_MAIN: inner = 1.7m, outer = 5.1m; 11車寬 2.5m 在 c=72 (ppm=3.6) 應為 9.0px < 3.4m車道(12.24px)
      const [vl72, vw72] = tacVehDim('11', 72 / MAP_SIG_CELL_M, 0, uMove, true);
      const laneW72 = 3.4 * (72 / MAP_SIG_CELL_M);
      laneAlignOk =
        Math.abs(offEmerg - 1.7) < 0.05 &&
        Math.abs(offNorm - 5.1) < 0.05 &&
        offInd === 0 &&
        vw72 < laneW72 &&
        vl72 > vw72 * 2;
    }
    const lodTiersOk = mapVehLod(12) === 0 && mapVehLod(32) === 1 && mapVehLod(72) === 2;
    // 6. CAD 配色三分類：救護(紅條/白底)、救助(紅條/黃底)、其他(黃條/紅底)
    const pEms = mapCadPalette('91'),
      pResc = mapCadPalette('71'),
      pOther = mapCadPalette('11');
    const cadColorsOk =
      pEms.bar === '#d92d20' && pEms.bg === '#f4f6f8' &&
      pResc.bar === '#d92d20' && pResc.bg === '#f5c438' &&
      pOther.bar === '#f5c438' && pOther.bg === '#d92d20';

    // 7. 轉角平滑不彈跳：90 度轉角單步視覺位移受控
    let smoothCornerOk = false;
    if (mainRoadCell) {
      uMove.x = mainRoadCell[0];
      uMove.y = mainRoadCell[1];
      uMove.st = 'back';
      uMove.hd = 0;
      uMove.path = [[mainRoadCell[0] + 1, mainRoadCell[1]], [mainRoadCell[0] + 1, mainRoadCell[1] + 1]];
      const v0 = mapUnitVisual(uMove, 72);
      S.t += 0.05;
      uMove.hd = Math.PI / 2;
      uMove.path = [[mainRoadCell[0], mainRoadCell[1] + 1]];
      const v1 = mapUnitVisual(uMove, 72);
      smoothCornerOk = Math.hypot(v1.cx - v0.cx, v1.cy - v0.cy) < 12;
    }

    // 8. 紅綠燈僅於最放大圖層繪製；「塞」「燈」僅於無紅綠燈圖層繪製
    let sigDrawCallsMid = 0, sigDrawCallsMax = 0;
    const probeCtx = {
      save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {},
      fill() { sigDrawCallsMid++; }, fillRect() { sigDrawCallsMid++; }, fillText() { sigDrawCallsMid++; },
      translate() {}, rotate() {}, createRadialGradient() { return { addColorStop() {} }; },
      measureText() { return { width: 10 }; },
    };
    mapSignalsDraw(probeCtx, 40, 0, N - 1, 0, N - 1);
    mapFlashDraw(probeCtx, 40, 0, N - 1, 0, N - 1);
    const sigMidHidden = sigDrawCallsMid === 0;
    probeCtx.fill = () => { sigDrawCallsMax++; };
    probeCtx.fillRect = () => { sigDrawCallsMax++; };
    probeCtx.fillText = () => { sigDrawCallsMax++; };
    mapSignalsDraw(probeCtx, 72, 0, N - 1, 0, N - 1);
    const sigMaxVisible = sigDrawCallsMax > 0;

    // 檢驗「燈」「塞」於 c<SC_MAP 顯示、c>=SC_MAP 隱藏
    uMove.st = 'back';
    uMove.jam = 2;
    uMove.sigWait = 2;
    const origFillText = ctx.fillText.bind(ctx);
    const drawnMidTexts = [], drawnMidLightTexts = [], drawnMaxTexts = [];
    let drawOk = true;
    try {
      ctx.fillText = function(t) { drawnMidTexts.push(String(t)); return origFillText.apply(this, arguments); };
      setZoom(32 / base);
      draw();
      uMove.jam = 0;
      ctx.fillText = function(t) { drawnMidLightTexts.push(String(t)); return origFillText.apply(this, arguments); };
      draw();
      uMove.jam = 2;
      ctx.fillText = function(t) { drawnMaxTexts.push(String(t)); return origFillText.apply(this, arguments); };
      setZoom(72 / base);
      draw();
      ctx.fillText = origFillText;
      setZoom(12 / base);
      draw();
    } catch (e) {
      ctx.fillText = origFillText;
      drawOk = false;
    }
    const badgeLayerOk =
      drawnMidTexts.includes('塞') &&
      drawnMidLightTexts.includes('燈') &&
      !drawnMaxTexts.includes('塞') &&
      !drawnMaxTexts.includes('燈');

    return {
      ok:
        badRoadNames === 0 &&
        goUnstuck &&
        fillUnstuck &&
        dgoUnstuck &&
        redStopSafe &&
        headingOk &&
        laneAlignOk &&
        lodTiersOk &&
        cadColorsOk &&
        smoothCornerOk &&
        sigMidHidden &&
        sigMaxVisible &&
        badgeLayerOk &&
        drawOk,
      badRoadNames,
      goUnstuck,
      fillUnstuck,
      dgoUnstuck,
      redStopSafe,
      headingOk,
      laneAlignOk,
      lodTiersOk,
      cadColorsOk,
      smoothCornerOk,
      sigMidHidden,
      sigMaxVisible,
      badgeLayerOk,
      drawOk,
    };
  })()`);
})();
check('7. 同格不卡死、紅燈靜止免車禍、路名無重複、車頭指向、車道對齊與三段縮放 LOD', lodAndFixCheck.ok, lodAndFixCheck);

// ============================================================
// 測試 8：輿情與新聞跑馬燈（無俚頭日常＋戰南北字庫、零政治擦邊、平時約 8 成日常、車輛目擊貼文、特殊日、短址、爆裂物）
// ============================================================
const opinionCheck = (() => {
  const sOp = createAppSandbox({ seed: 23 });
  return sOp.run(`(() => {
    const cats = ['debate', 'econ', 'livelihood', 'traffic', 'life', 'culture', 'tech'];
    const newsCats = new Set(OP_CIVIC_NEWS.map((x) => x.cat));
    const cmtCats = new Set(OP_CIVIC_COMMENTS.map((x) => x.cat));
    const allCivicText =
      OP_CIVIC_NEWS.map((x) => x.text).join('\\n') + '\\n' + OP_CIVIC_COMMENTS.map((x) => x.text).join('\\n');
    const noPoliticsOk = !/議會|立院|政論|選舉|朝野|議員|官員|政見/.test(allCivicText);
    const noBlameOk = !/主計|房東|薪資面議|共體時艱/.test(allCivicText);
    const noNamedGameOk = !/Steam|PS5|Switch|iPhone|GTA|原神|英雄聯盟|RTX|薩爾達|寶可夢/i.test(allCivicText);
    const kaomojiCnt = OP_CIVIC_COMMENTS.filter((x) => /= =|QQ|XD|orz|><|T_T|QAQ|ˊ_>ˋ|´|Σ|ヽ/.test(x.text)).length;
    const debateTopicsOk =
      allCivicText.includes('3D') &&
      allCivicText.includes('芋頭') &&
      allCivicText.includes('香菜') &&
      allCivicText.includes('三色豆') &&
      allCivicText.includes('40k') &&
      allCivicText.includes('9 萬 1') &&
      allCivicText.includes('45 塊') &&
      allCivicText.includes('大作') &&
      allCivicText.includes('隱藏版') &&
      allCivicText.includes('臭豆腐') &&
      allCivicText.includes('美乃滋') &&
      allCivicText.includes('邪教') &&
      allCivicText.includes('崩潰日記') &&
      allCivicText.includes('吐司') &&
      /濕度|自然捲|瀏海/.test(allCivicText) &&
      /協尋|失物招領|藍白拖/.test(allCivicText) &&
      kaomojiCnt >= 115;
    const corpusOk =
      OP_CIVIC_NEWS.length >= 165 &&
      OP_CIVIC_COMMENTS.length >= 190 &&
      cats.every((c) => newsCats.has(c) && cmtCats.has(c)) &&
      noPoliticsOk &&
      noBlameOk &&
      noNamedGameOk &&
      debateTopicsOk;

    // 1) 平靜與日常小案狀態：多時段抽樣確認無關日常占比約 8 成以上、同槽不重複帳號且零 rng 消耗
    S.inc = [];
    S.rep = 82;
    OPINION.hist.length = 0;
    if (S.sday) { S.sday.cur = null; S.sday.sched = null; }
    let calmNewsTot = 0, calmNewsCivic = 0, calmCmtTot = 0, calmCmtCivic = 0;
    let uniqueUsersOk = true;
    const rngBefore = rng();
    const detA = opinionHeadlines().map((x) => x.text).join('|') + '||' + opinionComments().map((x) => x.text).join('|');
    const detB = opinionHeadlines().map((x) => x.text).join('|') + '||' + opinionComments().map((x) => x.text).join('|');
    const deterministicOk = detA === detB && typeof rngBefore === 'number';
    for (let s = 0; s < 12; s++) {
      S.t = s * 35;
      const hl = opinionHeadlines();
      const cm = opinionComments();
      for (const h of hl) { calmNewsTot++; if (h.civic) calmNewsCivic++; }
      const uSet = new Set(cm.map((c) => c.user));
      if (uSet.size !== cm.length) uniqueUsersOk = false;
      for (const c of cm) { calmCmtTot++; if (c.civic) calmCmtCivic++; }
    }
    const calmRatioOk =
      calmNewsCivic / calmNewsTot >= 0.78 &&
      calmCmtCivic / calmCmtTot >= 0.78 &&
      opinionStatusLevel() === 'ok';

    // 2) 短址淨化：不殘留未閉合左括號，且口語留言不出現生硬電桿代碼
    const a1 = opShortAddr('電桿 H9859 FB53（靠海側轉彎處）', false);
    const a2 = opShortAddr('電桿 H9859 FB53（靠海側轉彎處）', true);
    const a3 = opShortAddr('港都國際機場 滑行道／停機坪（北側）', true);
    const addrOk =
      !a1.includes('（') &&
      !a2.includes('（') &&
      !a3.includes('（') &&
      a2 === '附近路段' &&
      a1.length > 0 &&
      a3.length > 0;

    // 3) 爆裂物查處（hazmat）與案類專屬直擊（異味破門 odor、情侶家暴 dv、火災看到煙）
    S.inc = [{ id: 88001, k: 'hazmat', nm: '爆裂物查處', addr: '四季路380號', al: 0, pm: {}, left: 150, max: 200, log: [] }];
    const eodHl = opinionHeadlines();
    const eodCm = opinionComments();
    const eodOk =
      opinionStatusLevel() === 'crit' &&
      eodHl.some((h) => h.tag === '防爆警戒' && h.text.includes('防爆小組')) &&
      eodCm.some((c) => c.incId === 88001 && !c.text.includes('救護車'));
    const odorCmt = opIncidentComment(
      { inc: { id: 88010, k: 'odor', nm: '異味破門', addr: '中正路50號', al: 0, pm: {} }, Kd: KIND.odor || { n: '異味破門', cls: '救助', lv: 0 }, kind: 'rescue', urg: 0, major: false },
      1, 0, new Set(),
    );
    const dvCmt = opIncidentComment(
      { inc: { id: 88011, k: 'dv', nm: '家暴／親密關係衝突', addr: '中山路12號', al: 0, pm: {} }, Kd: KIND.dv || { n: '家暴／親密關係衝突', cls: '救護', lv: 0 }, kind: 'ems', urg: 0, major: false },
      1, 0, new Set(),
    );
    let fireSmokeOk = true;
    for (let sl = 0; sl < 6; sl++) {
      const fc0 = opIncidentComment(
        { inc: { id: 88012 + sl, k: 'mfire', nm: '雜物火警', addr: '民權路30號', al: 0, pm: {} }, Kd: KIND.mfire || { n: '雜物火警', cls: '火警', lv: 0, w: 1 }, kind: 'fire', urg: 0, major: false },
        sl, 0, new Set(),
      );
      const fc2 = opIncidentComment(
        { inc: { id: 88022 + sl, k: 'house', nm: '住宅火警', addr: '民生路88號', al: 2, pm: {} }, Kd: KIND.house || { n: '住宅火警', cls: '火警', lv: 1, w: 1 }, kind: 'fire', urg: 2, major: true },
        sl, 0, new Set(),
      );
      if (!/煙/.test(fc0.text) || !/煙/.test(fc2.text)) fireSmokeOk = false;
    }
    const linkedWitnessOk =
      /阿伯|怪味|異味/.test(odorCmt.text) &&
      /吵架|摔東西|砸東西|報警/.test(dvCmt.text) &&
      fireSmokeOk;

    // 4) 媒體關係連動：關係佳偶爾出現消防局正面報導與口碑，關係差時降為 0
    S.inc = [];
    S.rep = 85;
    // 輿情是民意的可見版本：民意 75 時正面口碑才會出現
    pubEnsure().v = 75;
    S.hz = S.hz || { rel: {} };
    S.hz.rel = S.hz.rel || {};
    S.hz.rel.med = 90;
    let goodMedNews = 0, goodMedCmt = 0;
    for (let s = 0; s < 20; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.mediaGood)) goodMedNews++;
      if (opinionComments().some((c) => c.mediaGood)) goodMedCmt++;
    }
    S.hz.rel.med = 35;
    let badMedGoodNews = 0, badMedGoodCmt = 0;
    for (let s = 0; s < 20; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.mediaGood)) badMedGoodNews++;
      if (opinionComments().some((c) => c.mediaGood)) badMedGoodCmt++;
    }
    S.hz.rel.med = 60;
    const mediaRelOk = goodMedNews > 0 && goodMedCmt > 0 && badMedGoodNews === 0 && badMedGoodCmt === 0;

    // 4.5) 義消規模提升：基線不出現，擴編義消後偶爾出現義消分享日常與知名義消人物專訪
    let baseVolNews = 0, baseVolCmt = 0;
    for (let s = 0; s < 20; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.volPost)) baseVolNews++;
      if (opinionComments().some((c) => c.volPost)) baseVolCmt++;
    }
    const savedUrbanSpecs = S.civ && S.civ.sectors && S.civ.sectors.urban ? { ...S.civ.sectors.urban.specs } : null;
    if (S.civ && S.civ.sectors && S.civ.sectors.urban) {
      S.civ.sectors.urban.specs = { ems: 3, resc: 2, log: 2 };
    }
    let highVolNews = 0, highVolCmt = 0;
    for (let s = 0; s < 24; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.volPost)) highVolNews++;
      if (opinionComments().some((c) => c.volPost)) highVolCmt++;
    }
    if (savedUrbanSpecs && S.civ && S.civ.sectors && S.civ.sectors.urban) {
      S.civ.sectors.urban.specs = savedUrbanSpecs;
    }
    const volOpinionOk = baseVolNews === 0 && baseVolCmt === 0 && highVolNews > 0 && highVolCmt > 0;

    // 5) 路上移動車輛即時目擊貼文＋過度誇張派車回饋＋急救先鋒持 AED 狂奔＋結案家屬感謝貼文
    const sampleRoute = (ROUTES || []).find((r) => r && r.cells && r.cells.length > 2 && !/^國|^台/.test(r.n || ''));
    const samplePt = sampleRoute ? sampleRoute.cells[Math.floor(sampleRoute.cells.length / 2)] : [30, 30];
    const savedUnits = S.units;
    S.inc = [{ id: 88002, k: 'house', nm: '住宅火警', addr: '中正一路12號', al: 1, pm: {}, left: 140, max: 180, log: [] }];
    S.units = [
      { id: 'test_lad_1', code: '21', st: 'go', x: samplePt[0], y: samplePt[1], inc: 88002, path: [[samplePt[0], samplePt[1], 0]] },
    ];
    const emgSight = opVehicleSightingComment(7, new Set(), false);
    const expectedRoad = opUnitRoad(S.units[0]);
    const emgSightOk =
      !!emgSight &&
      emgSight.sighting === 1 &&
      emgSight.incId === 88002 &&
      emgSight.text.includes('雲梯車') &&
      emgSight.text.includes(expectedRoad) &&
      /發生什麼事|怎麼了|狀況/.test(emgSight.text);
    S.inc = [];
    S.units = [
      { id: 'test_eng_2', code: '11', st: 'back', x: samplePt[0], y: samplePt[1], inc: null, path: [[samplePt[0], samplePt[1], 0]] },
    ];
    const calmSight = opVehicleSightingComment(8, new Set(), true);
    const calmSightOk =
      !!calmSight &&
      calmSight.sighting === 1 &&
      calmSight.incId === 0 &&
      calmSight.text.includes('消防車') &&
      /沒鳴笛|沒開警笛|停紅燈|沒閃燈/.test(calmSight.text);

    // 5.2) 過度誇張派遣（小案捕蜂派了 5 台車含雲梯車）
    S.inc = [{ id: 88050, k: 'bee', nm: '摘除蜂窩', addr: '成功一路5號', al: 0, pm: {}, left: 150, max: 180, log: [] }];
    S.units = [
      { id: 'od1', code: '11', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od2', code: '11', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od3', code: '21', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od4', code: '61', st: 'go', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od5', code: '71', st: 'go', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
    ];
    const odHl = opinionHeadlines();
    const odCm = opinionComments();
    const overdispatchOk =
      odHl.some((h) => h.overdispatch === 1 && h.text.includes('5 輛')) &&
      odCm.some((c) => c.overdispatch === 1 && c.incId === 88050 && /停了|排滿|來了/.test(c.text));

    // 5.3) 通報急救先鋒（有人抱著 AED 狂奔）
    S.inc = [{ id: 88060, k: 'ohca', nm: 'OHCA 倒地', addr: '五福三路20號', al: 0, pm: { ohca: 1 }, pio: 1, pioAed: 1, left: 120, max: 150, log: [] }];
    S.units = [];
    const pioCm = opinionComments();
    const pioneerOk = pioCm.some((c) => c.pioneerPost === 1 && c.incId === 88060 && c.text.includes('AED') && /跑|奔|衝/.test(c.text));

    // 5.4) 處理妥善結案後觸發家屬感謝貼文
    S.inc = [];
    S.t = 500;
    OPINION.hist.length = 0;
    opinionEvent('close', { id: 88070, k: 'ohca', nm: 'OHCA 倒地', addr: '建國二路66號', pm: { ohca: 1 }, left: 80, max: 150 }, { rg: 3.6 });
    const thxCm = opinionComments();
    const familyThanksOk = thxCm.some((c) => c.familyThanks === 1 && /家屬|家人/.test(c.text) && /謝謝|感謝|感激/.test(c.text));
    OPINION.hist.length = 0;

    // 5.5) 民間捐車交車、跨縣市支援、罕見特種裝備現場作業、急診救護排隊、分隊連軸轉、新分隊開幕與四季換季
    S.inc = [];
    S.units = [];
    S.donDone = [{ day: S.day, donor: '港都慈愛宮', cs: '成功91', code: '91', st: '成功分隊' }];
    const donOk =
      opinionHeadlines().some((h) => h.donPost === 1 && h.text.includes('港都慈愛宮')) &&
      opinionComments().some((c) => c.donPost === 1 && c.text.includes('港都慈愛宮'));
    S.donDone = [];

    S.mr = [{ sent: 1, from: '府城', n: '建物倒塌', need: [{ c: 'usar', n: 2 }], us: [] }];
    const maOutOk =
      opinionHeadlines().some((h) => h.mutualPost === 1 && h.usarPost === 1 && h.text.includes('府城') && /特搜|搜救隊/.test(h.text)) &&
      opinionComments().some((c) => c.mutualPost === 1 && c.usarPost === 1 && c.text.includes('府城') && /特搜|搜救隊/.test(c.text));
    S.mr = [];
    S.units = [{ id: 'ma_1', code: '搜', st: 'work', ma: 'nfa', stn: '署特搜', gone: 0, x: samplePt[0], y: samplePt[1], inc: null, path: [] }];
    const maInOk =
      opinionHeadlines().some((h) => h.mutualPost === 1 && h.usarPost === 1 && /消防署特種搜救隊|特搜/.test(h.text)) &&
      opinionComments().some((c) => c.mutualPost === 1 && c.usarPost === 1 && /消防署特種搜救隊|特搜|搜救隊/.test(c.text));
    const mutualOk = maOutOk && maInOk;

    S.inc = [{ id: 88081, k: 'house', nm: '住宅火警', addr: '中華三路10號', al: 1, pm: {}, left: 120, max: 180, log: [] }];
    S.units = [{ id: 'rob_1', code: '履', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88081, path: [] }];
    const rareWorkOk = opinionComments().some((c) => c.rareWorkPost === 1 && c.incId === 88081 && c.text.includes('消防機器人'));

    S.inc = [];
    S.units = [
      { id: 'hb1', code: '91', st: 'hosp', si: 0, x: 10, y: 10, inc: null, path: [] },
      { id: 'hb2', code: '91', st: 'hosp', si: 1, x: 10, y: 10, inc: null, path: [] },
      { id: 'hb3', code: '91', st: 'tx', si: 2, x: 10, y: 10, inc: null, path: [] },
      { id: 'hb4', code: '91', st: 'hosp', si: 3, x: 10, y: 10, inc: null, path: [] },
    ];
    const hospBusyOk =
      opinionHeadlines().some((h) => h.hospBusyPost === 1 && /急診/.test(h.text)) &&
      opinionComments().some((c) => c.hospBusyPost === 1 && /急診|救護車/.test(c.text));

    S.units = Array.from({ length: 9 }, (_, i) => ({
      id: 'bc' + i, code: '11', st: 'work', si: i < 5 ? 0 : 1, x: 10, y: 10, inc: null, path: [],
    }));
    const busyCrewOk = opinionComments().some((c) => c.busyCrewPost === 1 && /便當|捲門|警鈴/.test(c.text));

    S.units = [];
    const savedNst = S.nst;
    S.nst = Math.min(SPOT.length, 15);
    let newStnNews = 0, newStnCmt = 0;
    for (let s = 0; s < 16; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.newStnPost === 1)) newStnNews++;
      if (opinionComments().some((c) => c.newStnPost === 1)) newStnCmt++;
    }
    S.nst = savedNst;
    const newStnOk = newStnNews > 0 && newStnCmt > 0;

    const savedDay = S.day;
    S.day = 22; // 第 4 週 -> winter
    let winNews = 0, winCmt = 0;
    for (let s = 0; s < 12; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.season === 'winter' && h.civic === 1)) winNews++;
      if (opinionComments().some((c) => c.season === 'winter' && c.civic === 1)) winCmt++;
    }
    const seasonOk = opSeasonKey() === 'winter' && winNews > 0 && winCmt > 0;
    S.day = savedDay;
    S.units = savedUnits;

    // 6) 特殊日 S.sday.cur（地震文、颱風假文、淹水咕嚕文、演習被手機嚇到文）
    S.inc = [];
    S.sday = S.sday || {};
    const sdTests = [
      ['quake', /地震|搖|吊燈|晃/],
      ['typhoon', /颱風假|全聯|衣架|招牌/],
      ['rain', /咕嚕|泳池|臉盆|地下道/],
      ['resilience', /警報|手機|演習|嚇/],
    ];
    let sdayOk = true;
    for (const [sk, re] of sdTests) {
      S.sday.cur = { k: sk, lv: 0 };
      const cm = opinionComments();
      const hl = opinionHeadlines();
      if (opinionStatusLevel() !== 'crit' || !hl.some((h) => h.lv === 'crit') || !cm.some((c) => c.sdayPost && re.test(c.text))) {
        sdayOk = false;
      }
    }
    S.sday.cur = null;

    // 6.5) 特殊日整備連動（開設應變中心、預置機具新聞；義消待命、細胞廣播嚇到貼文）＋颱風逼近討論熱度漸進升溫
    S.sday.cur = null;
    S.t = 400;
    S.sday.sched = {
      k: 'typhoon',
      lv: 1,
      ann: 200,
      at: 440,
      hide: false,
      prep: { eoc: 1, boat: 1, vol: 1, warn: 1 },
    };
    const prepHl = opinionHeadlines();
    const prepCm = opinionComments();
    const sdayPrepOk =
      prepHl.some((h) => h.sdayPrepPost === 1 && /應變中心/.test(h.text)) &&
      prepHl.some((h) => h.sdayPrepPost === 1 && /救生艇|抽水機|預置/.test(h.text)) &&
      prepCm.some((c) => c.sdayPrepPost === 1 && /細胞廣播|防災警報|嚇|彈起來/.test(c.text)) &&
      prepCm.some((c) => c.sdayPrepPost === 1 && c.volPost === 1 && /義消|待命/.test(c.text));

    // 颱風遠距 vs 迫近討論數對比
    let farTyphoonCmt = 0, nearTyphoonCmt = 0;
    for (let s = 0; s < 8; s++) {
      S.t = 600 + s * 16;
      S.sday.sched = { k: 'typhoon', lv: 1, ann: S.t, at: S.t + 220, hide: false, prep: {} };
      farTyphoonCmt += opinionComments().filter((c) => c.sdayPost === 1).length;
      S.sday.sched = { k: 'typhoon', lv: 1, ann: S.t - 220, at: S.t + 20, hide: false, prep: {} };
      nearTyphoonCmt += opinionComments().filter((c) => c.sdayPost === 1).length;
    }
    const sdayApproachOk = nearTyphoonCmt > farTyphoonCmt;
    S.sday.sched = null;

    // 6.6) 城鎮韌性演習專屬驗證：含教召／國軍動態新聞／防空警報未停車／街頭見國軍驚訝／裝備帥氣與辛苦了，且即使演習大傷也不出現捐款文
    S.sday.sched = null;
    S.sday.cur = { k: 'resilience', lv: 1, t0: 700 };
    S.inc = [
      { id: 88088, k: 'collapse', nm: '演習建物倒塌', addr: '中山路1號', al: 3, pm: { trap: 6, mci: 8 }, left: 160, max: 220, log: [] },
    ];
    let resNoDonateOk = true;
    let resMilNewsOk = false;
    let resAllTexts = '';
    for (let s = 0; s < 12; s++) {
      S.t = 700 + s * 16;
      const rhl = opinionHeadlines();
      const rcm = opinionComments();
      if (rhl.some((h) => /捐款/.test(h.text)) || rcm.some((c) => c.severePost || /捐款/.test(c.text))) {
        resNoDonateOk = false;
      }
      if (rhl.some((h) => h.resiliencePost === 1 && /國軍|教召/.test(h.text))) resMilNewsOk = true;
      resAllTexts += ' | ' + rcm.map((c) => c.text).join(' | ');
    }
    const resilienceOk =
      resNoDonateOk &&
      resMilNewsOk &&
      /教召/.test(resAllTexts) &&
      /沒停車|沒在停車/.test(resAllTexts) &&
      /電影現場|裝甲軍車|國軍機動/.test(resAllTexts) &&
      /帥|專業/.test(resAllTexts) &&
      /辛苦了/.test(resAllTexts);

    // 6.7) 地震剛發生瞬間（45 秒內）全版 4 卡洗版「地震！」，過後恢復震後災情與報平安討論
    S.inc = [];
    S.t = 910;
    S.sday.cur = { k: 'quake', lv: 1, t0: 900 };
    const qfCm = opinionComments();
    const qfHl = opinionHeadlines();
    const quakeFloodNowOk =
      qfCm.length === 4 &&
      qfCm.every((c) => c.quakeFlood === 1 && /^地震/.test(c.text)) &&
      qfHl.some((h) => h.tag === '地震快訊');
    S.t = 970; // 超過 45 秒後解除洗版
    const qAfterCm = opinionComments();
    const quakeFloodAfterOk = !qAfterCm.some((c) => c.quakeFlood === 1);
    const quakeFloodOk = quakeFloodNowOk && quakeFloodAfterOk;
    S.sday.cur = null;

    // 6.8) 台灣網路迷因與玩梗語料覆蓋確認
    const memeCmtTexts = OP_CIVIC_COMMENTS.map((c) => c.text).join(' | ');
    const memeOk =
      /已購買，小孩愛吃/.test(memeCmtTexts) &&
      /小孩子才做選擇/.test(memeCmtTexts) &&
      /真香/.test(memeCmtTexts) &&
      /第五層|大氣層/.test(memeCmtTexts) &&
      /我就爛/.test(memeCmtTexts) &&
      /大意了沒有閃/.test(memeCmtTexts) &&
      /我的超人/.test(memeCmtTexts) &&
      /歸剛欸/.test(memeCmtTexts);

    // 7) 嚴重災害門檻驗證：二級資源回收場火警不可誤觸發捐款文，達建物倒塌多人受困才湧現報平安與捐款文
    S.inc = [
      { id: 88089, k: 'majorind', nm: '資源回收場火警', addr: '大寮路99號', al: 2, pm: {}, left: 160, max: 220, log: [] },
    ];
    const yardHl = opinionHeadlines();
    const yardCm = opinionComments();
    const noEarlyDonationOk =
      !yardHl.some((h) => h.tag === '災情匯整' || /捐款/.test(h.text)) &&
      !yardCm.some((c) => c.severePost || /捐款/.test(c.text));

    S.inc = [
      { id: 88090, k: 'collapse', nm: '建物倒塌', addr: '中山二路88號', al: 2, pm: { trap: 4 }, left: 160, max: 220, log: [] },
    ];
    const sevHl = opinionHeadlines();
    const sevCm = opinionComments();
    const severeOk =
      noEarlyDonationOk &&
      sevHl.some((h) => h.tag === '災情匯整' && /捐款/.test(h.text)) &&
      sevCm.filter((c) => c.severePost).length >= 2 &&
      sevCm.some((c) => /報平安|確認平安|還好嗎|安全嗎/.test(c.text)) &&
      sevCm.some((c) => /捐款|物資|災情回報/.test(c.text));

    // 7.5) 滾動留言、跨天後續／每週回顧、派遣缺口、組合留言與嚴肅案件去顏文字
    const KAO = /(QQ|QAQ|T_T|><|= =|XD|orz|ˊ_>ˋ|Σ\\(|ヽ\\(|\\(´|\\(ง|\\(・|\\(ﾟ)\\s*$/;
    opinionReset();
    S.inc = [];
    if (S.sday) { S.sday.cur = null; S.sday.sched = null; }
    S.day = 3;
    S.t = DAY_LEN * 2 + 20;
    const feed0 = opinionFeedTick().map((c) => c.fid);
    let pushedNew = false, replied = false, feedUniqOk = true;
    for (let i = 0; i < 24; i++) {
      S.t += 8;
      const f = opinionFeedTick();
      if (f.length !== 4 || new Set(f.map((c) => c.user)).size !== 4) feedUniqOk = false;
      if (f[0].fid > Math.max(...feed0) && f[0].fid === Math.max(...f.map((c) => c.fid))) pushedNew = true;
      if (f.some((c) => c.replies.length > 0)) replied = true;
    }
    const feedOk = feed0.length === 4 && pushedNew && replied && feedUniqOk;

    opinionReset();
    S.day = 5;
    S.t = DAY_LEN * 4 + 100;
    opinionEvent('close', { id: 88101, k: 'mfire', nm: '住宅火警', addr: '自由路18號', al: 1, pm: {}, left: 30, max: 200 }, { rg: 1 });
    opinionEvent('timeout', { id: 88102, k: 'ems', nm: '路倒', addr: '博愛路99號', pm: {}, left: 0, max: 120 }, { pen: 4 });
    S.day = 6;
    let followFire = false, followTimeout = false;
    for (let i = 0; i < 6; i++) {
      S.t = DAY_LEN * 5 + 4 + i * 32;
      for (const h of opinionHeadlines()) {
        if (h.followUp && /昨天/.test(h.text) && /初步研判/.test(h.text)) followFire = true;
        if (h.followUp && /延誤/.test(h.text)) followTimeout = true;
      }
    }
    const followOk = (followFire || followTimeout);
    opinionReset();
    for (let d = 1; d <= 7; d++) {
      S.day = d;
      S.t = DAY_LEN * (d - 1) + 50;
      opinionEvent('close', { id: 88200 + d, k: 'mfire', nm: '住宅火警', addr: '中華路' + d + '號', al: 1, pm: {}, left: 30, max: 200 }, { rg: 1 });
    }
    S.day = 8;
    let weeklyNews = false;
    for (let i = 0; i < 6; i++) {
      S.t = DAY_LEN * 7 + 4 + i * 32;
      if (opinionHeadlines().some((h) => h.weekly && /上週/.test(h.text) && /火警 7 起/.test(h.text))) weeklyNews = true;
    }
    const crossDayOk = followOk && weeklyNews;

    opinionReset();
    S.day = 9;
    S.t = DAY_LEN * 8 + 30;
    S.inc = [{ id: 88301, k: 'mfire', nm: '住宅火警', addr: '七賢路5號', al: 1, pm: {}, left: 120, max: 200, log: [], ph: 1, phs: ['佈線', '攻擊'], fl: { g1: 1 }, need: [{ k: 'stage', item: '雲梯', l: '雲梯' }] }];
    const gapHl = opinionHeadlines();
    const gapCm = opinionComments();
    const gapNow = gapHl.some((h) => h.dispatchIssue && h.text.includes('雲梯')) && gapCm.some((c) => c.dispatchIssue && c.text.includes('雲梯'));
    S.t += 60;
    const gapExpired = !opinionHeadlines().some((h) => h.dispatchIssue);
    const dispatchGapOk = gapNow && gapExpired;

    let seriousKaoOk = true;
    const composed = new Set();
    for (let sl = 0; sl < 30; sl++) {
      for (const [k, nm, kind] of [['dv', '家暴／親密關係衝突', 'ems'], ['odor', '異味破門', 'rescue'], ['ohca', 'OHCA 倒地', 'ohca'], ['hazmat', '爆裂物查處', 'eod']]) {
        const c = opIncidentComment({ inc: { id: 88400 + sl, k, nm, addr: '中山路12號', al: 0, pm: {} }, Kd: { n: nm, cls: '救護', lv: 0 }, kind, urg: 0, major: false }, sl, 0, new Set());
        if (KAO.test(c.text)) seriousKaoOk = false;
      }
      const fc = opIncidentComment({ inc: { id: 88500 + sl, k: 'mfire', nm: '雜物火警', addr: '民權路30號', al: 0, pm: {} }, Kd: { n: '雜物火警', cls: '火警', lv: 0, w: 1 }, kind: 'fire', urg: 0, major: false }, sl, 0, new Set());
      if (/^(早上出門|上班路上|送小孩上學|買早餐的時候|中午買便當|午休出來|下午跑外務|剛去郵局辦事|下班路上|去接小孩|出來買晚餐|傍晚騎車|半夜買宵夜|剛下小夜班|深夜騎車回家|睡前下樓倒垃圾)經過/.test(fc.text)) composed.add(fc.text);
    }
    const composeOk = composed.size >= 3;
    S.inc = [];

    // 7.6) 多樣化貼文類型（祭品／做夢／創作／業配／通靈／裝備讚嘆）與回文適配性驗證（含平台隔離與嚴肅貼文不刷梗）
    const styleCnt = {};
    for (const c of OP_CIVIC_COMMENTS) {
      if (c.style) styleCnt[c.style] = (styleCnt[c.style] || 0) + 1;
    }
    const postStyleOk =
      (styleCnt.offering || 0) >= 4 &&
      (styleCnt.dream || 0) >= 4 &&
      (styleCnt.fiction || 0) >= 4 &&
      (styleCnt.ad || 0) >= 4 &&
      (styleCnt.psychic || 0) >= 4 &&
      (styleCnt.sighting || 0) >= 2;

    const sampleReplies = (tgt, activeIds, n = 40) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push(opPickReply(tgt, activeIds, 'rm|' + i));
      return out;
    };
    const emptyAct = new Set();
    const oneAct = new Set([99001]);
    const JOKE_RE = /創作文|業配|葉佩雯|電梯向下|雀食|推簽名檔|專業五樓|笑死|媽我在這|雞排/;
    const seriousReplies = [
      ...sampleReplies({ src: 'PTT 港都板', user: 'a', mood: 'pos', text: '謝謝救護員把家人救回來', incId: 0, familyThanks: 1 }, emptyAct),
      ...sampleReplies({ src: 'Threads', user: 'b', mood: 'urg', text: '剛剛報平安了大家還好嗎', incId: 0, severePost: 1 }, emptyAct),
      ...sampleReplies({ src: 'PTT 港都板', user: 'c', mood: 'neg', text: '現場好像少了雲梯車', incId: 99001, dispatchIssue: 1 }, oneAct),
      ...sampleReplies({ src: 'PTT 港都板', user: 'd', mood: 'urg', text: '中山路有人 OHCA 倒地救護員在壓胸', incId: 99001, style: 'serious' }, oneAct),
    ];
    const seriousGuardOk = seriousReplies.every((r) => !JOKE_RE.test(r));

    const pttReps = sampleReplies({ src: 'PTT 八卦板', user: 'u1', mood: 'neu', text: '南部粽才是王道', incId: 0 }, emptyAct);
    const threadsReps = sampleReplies({ src: 'Threads', user: 'u2', mood: 'neu', text: '南部粽才是王道', incId: 0 }, emptyAct);
    const bahaReps = sampleReplies({ src: '巴哈場外', user: 'u3', mood: 'neu', text: '南部粽才是王道', incId: 0 }, emptyAct);
    const platformMatchOk =
      pttReps.some((r) => /專業五樓|推簽名檔|低調推|專業推/.test(r)) &&
      threadsReps.every((r) => !/專業五樓|推簽名檔|電梯向下/.test(r)) &&
      bahaReps.some((r) => /電梯向下|神串留名|朝聖/.test(r)) &&
      threadsReps.some((r) => /確實|雀食\\.jpg|同感|留友看|鴿子封包/.test(r));

    const offReps = sampleReplies({ src: 'PTT 棒球板', user: 'u4', mood: 'pos', text: '祭品紅茶', incId: 0, style: 'offering' }, emptyAct);
    const drmReps = sampleReplies({ src: 'PTT 八卦板', user: 'u5', mood: 'neu', text: '夢到內幕', incId: 0, style: 'dream' }, emptyAct);
    const ficReps = sampleReplies({ src: 'Dcard 閒聊', user: 'u6', mood: 'neu', text: '超扯故事', incId: 0, style: 'fiction' }, emptyAct);
    const adReps = sampleReplies({ src: 'Threads', user: 'u7', mood: 'pos', text: '非業配分享', incId: 0, style: 'ad' }, emptyAct);
    const psySongReps = sampleReplies({ src: 'PTT 港都板', user: 'u8', mood: 'neu', text: '有一首歌副歌一直喵喵喵', incId: 0, style: 'psychic' }, emptyAct);
    const psyShopReps = sampleReplies({ src: 'Threads', user: 'u8b', mood: 'neu', text: '港都有一間紅色招牌的麵線', incId: 0, style: 'psychic' }, emptyAct);
    const sgtReps = sampleReplies({ src: 'Threads', user: 'u9', mood: 'pos', text: '裝備超帥', incId: 0, style: 'sighting' }, emptyAct);
    const liveIncReps = sampleReplies({ src: '港都爆料公社', user: 'u10', mood: 'neu', text: '中山路消防車停路邊', incId: 99001 }, oneAct);
    const styleReplyOk =
      offReps.some((r) => /卡祭品/.test(r)) &&
      offReps.every((r) => !/雞排/.test(r)) &&
      drmReps.some((r) => /低調推|記者快來抄|夢/.test(r)) &&
      ficReps.some((r) => /這是創作文吧|沒圖沒真相|圖勒/.test(r)) &&
      adReps.some((r) => /被燒到/.test(r)) &&
      adReps.some((r) => /業配|葉佩雯|留友看/.test(r)) &&
      psySongReps.some((r) => /你是要我通靈嗎，太多歌都這樣了/.test(r)) &&
      psyShopReps.some((r) => /你是要我通靈嗎/.test(r)) &&
      psyShopReps.every((r) => !/太多歌/.test(r)) &&
      sgtReps.some((r) => /同感|確實|雀食\\.jpg|圖勒|沒圖沒真相|專業推/.test(r)) &&
      liveIncReps.some((r) => /查報案系統/.test(r));

    // 地震不可出現「提早進駐」「來襲前」「預置」「提早準備」「提早防備」
    S.sday.cur = { k: 'quake', lv: 1, t0: S.t - 60, prep: { eoc: 1, usar: 1, vol: 1, warn: 1 } };
    const qPrepHl = opinionHeadlines();
    const qPrepCm = opinionComments();
    const qPrepAll = qPrepHl.map((h) => h.text).concat(qPrepCm.map((c) => c.text)).join(' | ');
    const quakeNoPreDeployOk = !/提早進駐|提早準備|提早防備|來襲前|預置|預先部署/.test(qPrepAll);
    S.sday.cur = null;

    const replyMatchOk = seriousGuardOk && platformMatchOk && styleReplyOk && quakeNoPreDeployOk;

    // 8) DOM 更新與收合展開正常無錯
    // 預設收合：按一次展開、再按一次收回
    opinionUpdate();
    const defColl = OPINION.collapsed === true;
    opinionToggle();
    const toggledOn = OPINION.collapsed === false;
    opinionToggle();
    const toggledOff = defColl && OPINION.collapsed === true;

    return {
      ok:
        corpusOk &&
        deterministicOk &&
        uniqueUsersOk &&
        calmRatioOk &&
        addrOk &&
        eodOk &&
        linkedWitnessOk &&
        mediaRelOk &&
        volOpinionOk &&
        emgSightOk &&
        calmSightOk &&
        overdispatchOk &&
        pioneerOk &&
        familyThanksOk &&
        donOk &&
        mutualOk &&
        rareWorkOk &&
        hospBusyOk &&
        busyCrewOk &&
        newStnOk &&
        seasonOk &&
        sdayOk &&
        sdayPrepOk &&
        sdayApproachOk &&
        resilienceOk &&
        quakeFloodOk &&
        memeOk &&
        severeOk &&
        feedOk &&
        crossDayOk &&
        dispatchGapOk &&
        seriousKaoOk &&
        composeOk &&
        postStyleOk &&
        replyMatchOk &&
        toggledOff &&
        toggledOn,
      newsPool: OP_CIVIC_NEWS.length,
      cmtPool: OP_CIVIC_COMMENTS.length,
      kaomojiCnt,
      calmNewsPct: Math.round((calmNewsCivic / calmNewsTot) * 100),
      calmCmtPct: Math.round((calmCmtCivic / calmCmtTot) * 100),
      noPoliticsOk,
      noBlameOk,
      noNamedGameOk,
      debateTopicsOk,
      corpusOk,
      deterministicOk,
      uniqueUsersOk,
      calmRatioOk,
      addrOk,
      eodOk,
      fireSmokeOk,
      linkedWitnessOk,
      mediaRelOk,
      volOpinionOk,
      emgSightOk,
      calmSightOk,
      overdispatchOk,
      pioneerOk,
      familyThanksOk,
      donOk,
      mutualOk,
      rareWorkOk,
      hospBusyOk,
      busyCrewOk,
      newStnOk,
      seasonOk,
      sdayOk,
      sdayPrepOk,
      sdayApproachOk,
      farTyphoonCmt,
      nearTyphoonCmt,
      resilienceOk,
      quakeFloodOk,
      memeOk,
      severeOk,
      feedOk,
      followOk,
      weeklyNews,
      dispatchGapOk,
      seriousKaoOk,
      composeOk,
      postStyleOk,
      replyMatchOk,
      toggledOff,
      toggledOn,
    };
  })()`);
})();
check(
  '8. 輿情與新聞跑馬燈（迷因玩梗、跨縣特搜、特殊日整備與逼近升溫、捐車、特種裝備、急診塞車、新分隊與四季）',
  opinionCheck.ok,
  opinionCheck,
);

// ===== 9. 戰術平均耗時校正、歷史性案件電腦自動耗時大幅拉長與歷史性案件介面升級 =====
const histCalCheck = (() => {
  const sb = createAppSandbox({ seed: 13 });
  return sb.run(`(() => {
    const tacKeys = Object.keys(KIND).filter((k) => !!TACK[k]);
    const calCovered = tacKeys.every((k) => typeof STRAT_TAC_CAL[k] === 'number' && STRAT_TAC_CAL[k] > 0);
    // 找市區可進大型車的格位生成各類案件
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) {
        const ax = c[0] + d[0], ay = c[1] + d[1];
        if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; }
      }
      if (cPos) break;
    }
    const probe = { ax: cPos.a[0], ay: cPos.a[1], F: {} };
    const collapseInc = makeInc('collapse', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const terrorInc = makeInc('terror', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const marketInc = makeInc('market', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const trainCollapse = makeInc('collapse', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} }, { train: true });
    const normalFire = makeInc('hospfire', cPos.c, cPos.a, 'city', true, probe);
    const histDurOk =
      collapseInc.histAuto === 1 &&
      collapseInc.dur >= HIST_AUTO_MIN_DUR &&
      collapseInc.dur >= trainCollapse.dur * 2.5 &&
      collapseInc.left >= 220 &&
      terrorInc.dur >= 1000 &&
      marketInc.histAuto === 1 &&
      marketInc.dur >= HIST_AUTO_MIN_DUR &&
      normalFire.histAuto === 0 &&
      normalFire.dur >= 180;

    // 進入歷史性案件總指揮並檢查升級後 UI 結構
    S.inc = [collapseInc];
    collapseInc.rev = 1;
    for (const u of S.units.slice(0, 6)) {
      u.inc = collapseInc.id; u.st = 'work'; u.x = collapseInc.ax; u.y = collapseInc.ay;
    }
    reindex();
    tacInit(collapseInc);
    tacHistAutoUpwind(collapseInc, true);
    tacHistFinishAll(collapseInc);
    const tabsH = tacHistTabsHTML(collapseInc);
    const cmdH = tacHistSideHTML(collapseInc);
    collapseInc.hist.ovTab = 'site';
    collapseInc.hist.map.selStn = 'icp';
    const siteH = tacHistSideHTML(collapseInc);
    collapseInc.hist.map.selStn = null;
    collapseInc.hist.ovTab = 'med';
    collapseInc.hist.med.queue.push({ id: 901, sev: 'red', hp: 0.42, fromNm: 'A區', reg: false, pri: 0, hospIdx: 0 });
    const medH = tacHistSideHTML(collapseInc);
    collapseInc.hist.view = 'stn';
    collapseInc.hist.stnView = 'treat';
    const stnH = tacHistStnSideHTML(collapseInc);

    const uiOk =
      tabsH.includes('th-tsep') &&
      tabsH.includes('th-tbar') &&
      cmdH.includes('th-hero') &&
      cmdH.includes('th-ready') &&
      cmdH.includes('th-sbar') &&
      cmdH.includes('th-dep-det') &&
      siteH.includes('th-modebar') &&
      siteH.includes('th-palette') &&
      medH.includes('sev-red') &&
      medH.includes('th-hpbar') &&
      stnH.includes('th-stn-title') &&
      stnH.includes('th-hpbar');

    return {
      ok: calCovered && histDurOk && uiOk,
      tacKeysN: tacKeys.length,
      calCovered,
      collapseDur: collapseInc.dur,
      trainCollapseDur: trainCollapse.dur,
      terrorDur: terrorInc.dur,
      marketDur: marketInc.dur,
      hospfireDur: normalFire.dur,
      histDurOk,
      uiOk,
    };
  })()`);
})();
check('9. 戰術平均耗時校正、歷史性案件電腦自動耗時大幅拉長與歷史性案件介面升級', histCalCheck.ok, histCalCheck);

// ===== 10. EMS Phase 1：OHCA 五態狀態機與 ROSC 回傳、全 EMS 立繪、無線電防洗版＋危急到院前預告、分流護理師檢傷 =====
const emsPhase1Check = (() => {
  const sb = createAppSandbox({ seed: 31 });
  return sb.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) {
        const ax = c[0] + d[0], ay = c[1] + d[1];
        if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; }
      }
      if (cPos) break;
    }
    const mkProbe = () => ({ ax: cPos.a[0], ay: cPos.a[1], F: {} });

    // 1) OHCA 五態狀態機與五張專屬 SVG 立繪 + ROSC 真實生命徵象回傳
    const ohcaInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { ohca: true, als: true, cc: 24 } });
    delete ohcaInc.pm.ohcaStage;
    initOhcaState(ohcaInc);
    ohcaInc.pm.ohcaRhythm = 'vf';
    ohcaInc.pm.ohcaShockable = 1;
    ohcaInc.pm.ohcaStage = 'arrest';
    const svgArrest = portraitOhcaHTML(ohcaInc);
    ohcaInc.pio = 2; ohcaInc.pioAed = 1;
    stepOhcaState(ohcaInc, 1, null);
    const stgPio = ohcaStageOf(ohcaInc);
    const svgPio = portraitOhcaHTML(ohcaInc);

    const amb = S.units.find((u) => isAmb(u) && u.tp) || S.units.find((u) => isAmb(u));
    S.inc = [ohcaInc];
    amb.inc = ohcaInc.id; amb.st = 'work'; amb.x = ohcaInc.ax; amb.y = ohcaInc.ay;
    ohcaInc.rev = 1; ohcaInc.work = 3;
    reindex();
    stepOhcaState(ohcaInc, 6, amb);
    const stgShock = ohcaStageOf(ohcaInc);
    const shocksAfter = ohcaInc.pm.ohcaShocks;
    const svgShock = portraitOhcaHTML(ohcaInc);

    ohcaInc.pm.ohcaRhythm = 'asystole'; ohcaInc.pm.ohcaShockable = 0;
    stepOhcaState(ohcaInc, 1, amb);
    const stgNonShock = ohcaStageOf(ohcaInc);
    const svgNonShock = portraitOhcaHTML(ohcaInc);

    const rvs = vsRosc(MED[24]);
    ohcaInc.pm.ohcaRosc = 1; ohcaInc.pm.ohcaStage = 'rosc'; ohcaInc.pm.roscVs = rvs; ohcaInc.pm.vs2 = rvs;
    const stgRosc = ohcaStageOf(ohcaInc);
    const svgRosc = portraitOhcaHTML(ohcaInc);
    const ohcaFiveOk =
      svgArrest.includes('OHCA · 0 BPM') &&
      stgPio === 'pioneer' && svgPio.includes('PIONEER') &&
      stgShock === 'cpr_shock' && shocksAfter >= 1 && svgShock.includes('可電擊') &&
      stgNonShock === 'cpr_nonshock' && svgNonShock.includes('不可電擊') &&
      stgRosc === 'rosc' && rvs.hr >= 74 && rvs.sp >= 93 && rvs.etco2 >= 34 &&
      svgRosc.includes('ROSC · HR ' + rvs.hr) && svgRosc.includes(rvs.bp);

    // 2) 全 EMS 救護案類均有專屬臨床 SVG 立繪卡
    const emsKinds = Object.keys(KIND).filter((k) => KIND[k].cls === '救護');
    const emsPortraitsOk = emsKinds.every((k) => {
      const inc = makeInc(k, cPos.c, cPos.a, 'city', true, mkProbe());
      const html = portraitEmsHTML(inc);
      return html.includes('<svg') && html.includes('aria-label="EMS ');
    });

    // 3) 無線電瘦身：一般 BLS 救護到場僅報 1 則到達現場，無呼叫禮儀／二人編組／階段／例行閒聊洗版
    amb.inc = null; amb.st = 'idle'; amb.tp = false;
    const blsInc = makeInc('sport', cPos.c, cPos.a, 'city', true, mkProbe());
    blsInc.log = [];
    S.inc = [blsInc];
    amb.inc = blsInc.id; amb.st = 'go'; amb.x = blsInc.ax; amb.y = blsInc.ay;
    reindex();
    arrive(amb);
    const revLogs = blsInc.log.filter((e) => e.w === '場').length;
    const noCeremonyOk =
      blsInc.log.length === 1 &&
      !blsInc.log.some((e) => e.s.includes('呼叫') || e.s.includes('安民回答') || e.s.includes('二人編組'));
    medReports(blsInc, '初步評估', amb);
    medReports(blsInc, '次評處置', amb);
    medReports(blsInc, '車內照護', amb);
    blsInc.ambT = 0;
    stepChatter(blsInc, KIND[blsInc.k], 1, amb);
    const blsLogsAfter = blsInc.log.filter((e) => e.w === '場');
    const blsQuietOk =
      noCeremonyOk &&
      revLogs === 1 &&
      blsLogsAfter.length === 1 &&
      blsLogsAfter[0].s.includes('到達現場') &&
      !!blsInc.pm.vs1 &&
      !!blsInc.pm.vs2;

    // 4) 危急個案（如重大創傷／ALS）：出發送醫時發一則含狀況、生命徵象、ETA 分鐘與醫院準備急救的預告
    amb.inc = null; amb.st = 'idle'; amb.path = [];
    const critInc = makeInc('majortrauma', cPos.c, cPos.a, 'city', true, mkProbe());
    critInc.log = [];
    S.inc = [critInc];
    amb.inc = critInc.id; amb.st = 'work'; amb.x = critInc.ax; amb.y = critInc.ay;
    reindex();
    reveal(critInc, amb);
    const critRevN = critInc.log.filter((e) => e.w === '場').length;
    medReports(critInc, '初步評估', amb);
    medReports(critInc, '車內照護', amb);
    const critLogs = critInc.log.filter((e) => e.w === '場').map((e) => e.s);
    const preLine = critLogs.find((s) => s.includes('危急個案：')) || '';
    const critPreOk =
      critLogs.length === critRevN + 1 &&
      preLine.includes('HR ') &&
      /約 \\d+ 分鐘到/.test(preLine) &&
      preLine.includes('請備');

    // 5) 分流護理師：自動篩檢 TTAS 4-5 級不緊急案件、衛教勸導免派車、次優先緩派、惡化複評與危急預警
    amb.inc = null; amb.st = 'idle'; amb.path = [];
    S.cc = { disp: 1, nurse: 1, dispOn: 1, nurseOn: 1, t: 0 };
    S.nurseSaved = 0;
    let nonUrg = makeInc('sport', cPos.c, cPos.a, 'city', true, mkProbe());
    // 隨機主訴可能落在危急：重抽到真正不緊急的案件
    for (let i = 0; i < 30 && !(nonUrg.nurseTriage && nonUrg.nurseTriage.nonUrgent); i++)
      nonUrg = makeInc('sport', cPos.c, cPos.a, 'city', true, mkProbe());
    const critScreen = makeInc('majortrauma', cPos.c, cPos.a, 'city', true, mkProbe());
    const cardHtml = dNurseTriage(nonUrg);
    const leftBefore = nonUrg.left;
    S.inc = [nonUrg, critScreen];
    handleIncidentClick(nonUrg, { ntriage: 'defer' });
    const deferOk = nonUrg.nurseTriage.action === 'defer' && nonUrg.left >= leftBefore + 119;
    nonUrg.nurseTriage.hiddenCrit = 0;
    handleIncidentClick(nonUrg, { ntriage: 'advise' });
    const adviseOk = !S.inc.includes(nonUrg) && S.nurseSaved === 1;

    const escInc = makeInc('kidfever', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: medIdxByImp('發熱待查'), als: false } });
    S.inc = [escInc];
    escInc.nurseTriage.hiddenCrit = 1;
    handleIncidentClick(escInc, { ntriage: 'advise' });
    const escOk = escInc.nurseTriage.action === 'escalated' && escInc.nurseTriage.nonUrgent === 0 && !!escInc.pm.als;
    const nurseOk =
      !!cardHtml.includes('data-ntriage="advise"') &&
      !!cardHtml.includes('data-ntriage="defer"') &&
      !!critScreen.nurseTriage &&
      critScreen.nurseTriage.flaggedCrit === 1 &&
      critScreen.nurseTriage.nonUrgent === 0 &&
      deferOk &&
      adviseOk &&
      escOk;

    // 6) 新主訴：極度不緊急 TTAS 5、稍不緊急 TTAS 4 藏危急（頭暈→小腦中風）、STEMI／中風差分立繪與醫囑禁忌
    const mi = (imp) => medIdxByImp(imp);
    const mkCc = (imp) => makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi(imp), als: false, ohca: false } });
    const nu5 = mkCc('門診檢驗異常待追蹤');
    const nu4 = mkCc('眩暈待查（周邊或中樞）');
    const ttasOk = nu5.nurseTriage && nu5.nurseTriage.ttas === 5 && nu4.nurseTriage && nu4.nurseTriage.ttas === 4;
    S.inc = [nu4];
    nu4.nurseTriage.hiddenCrit = 1;
    handleIncidentClick(nu4, { ntriage: 'advise' });
    const hidOk = MED[nu4.pm.cc].imp === '疑似小腦中風' && nu4.log.some((e) => /小腦中風/.test(e.s));
    const nNu5 = MED.filter((m) => m.nu === 5).length;
    const nNu4 = MED.filter((m) => m.nu === 4).length;
    const dxs = MED.filter((m) => m.dx).map((m) => m.dx);
    const dxArtOk = dxs.every((dx) => {
      const i = MED.findIndex((m) => m.dx === dx);
      const inc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: i, als: true } });
      inc.rev = 1;
      const h = portraitEmsHTML(inc);
      const cat = emsDxCat(dx);
      // 未開設判讀複訓時顯示現場判讀（可能判錯）與判讀來源
      const rd = emsDxRead(inc);
      return (
        h.includes(EMS_DX_ART[rd.read].lbl) &&
        h.includes('EMS ' + cat + ' ') &&
        (!rd.src || h.includes(EMS_DX_SRC_N[rd.src]))
      );
    });
    // 右心室梗塞：已核定 NTG、無判讀能力 → 照給（禁忌）；核定 12 導程判讀且 EMT-P 在場 → 避開
    const Pp = emsSkillEnsure();
    const unl0 = Object.assign({}, Pp.unlocked);
    const sk0 = Pp.skill;
    Pp.skill = 40;
    const rvInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('急性下壁合併右心室梗塞'), als: true, ohca: false } });
    const medic = Object.assign({}, amb, { code: '91', tp: 1, volEms: 0, st: 'work' });
    Pp.unlocked = Object.assign({}, unl0, { ntg_sl: 1 });
    delete Pp.unlocked.stemi_read;
    // 初判誤讀（沒加做 V4R）的案號與判讀正確的案號；誤讀依案號雜湊固定
    let misId = 1;
    while (emsIdHash(misId, 7) >= 0.6) misId++;
    let okId = 1;
    while (emsIdHash(okId, 7) < 0.6) okId++;
    rvInc.id = misId;
    const apA = emsAppliedOrders(rvInc, [medic]);
    const shownA = emsShownDx(rvInc, [medic]);
    Pp.unlocked.stemi_read = 1;
    const apB = emsAppliedOrders(rvInc, [medic]);
    delete Pp.unlocked.stemi_read;
    rvInc.id = okId;
    const apC = emsAppliedOrders(rvInc, [medic]);
    // 下壁梗塞誤讀成右心室梗塞、但血壓穩定：右心室梗塞非絕對禁忌，NTG 照給
    const infInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('急性下壁心肌梗塞'), als: true, ohca: false } });
    infInc.id = 1;
    while (emsIdHash(infInc.id, 7) >= 0.15) infInc.id++;
    const apD = emsAppliedOrders(infInc, [medic]);
    // 只有 EMT-2：12 導程上傳醫療指導醫師群組，判斷為急性心肌梗塞，依流程協助給 NTG（右心室梗塞合併低血壓 → 禁忌照給）
    const emt2 = Object.assign({}, amb, { code: '91', tp: 0, volEms: 0, st: 'work' });
    rvInc.id = misId;
    const apT = emsAppliedOrders(rvInc, [emt2]);
    const shownE = emsShownDx(Object.assign({}, rvInc));
    // 右心室梗塞但現場血壓穩定：NTG 可謹慎給予
    rvInc.pm.vs1 = { bp: '126/80', hr: 70, sp: 96, bt: 36.5, av: 'A' };
    Pp.unlocked.stemi_read = 1;
    const apF = emsAppliedOrders(rvInc, [medic]);
    delete rvInc.pm.vs1;
    Pp.unlocked = unl0;
    Pp.skill = sk0;
    const ciOk =
      apA.read.mis &&
      !apA.read.rev &&
      apA.read.src === 'tp' &&
      apA.ciGiven.some((c) => c.id === 'ntg_sl') &&
      !apA.ids.includes('ntg_sl') &&
      shownA.mis &&
      /下壁/.test(shownA.imp) &&
      !/右心室/.test(shownA.imp) &&
      /EMT-P/.test(shownA.note) &&
      apB.read.rev &&
      apB.held.length > 0 &&
      !apB.ciGiven.length &&
      !apC.read.mis &&
      apC.held.length > 0 &&
      !apD.misHeld.length &&
      apD.ids.includes('ntg_sl') &&
      apT.read.src === 'tele' &&
      apT.read.read === 'teleAmi' &&
      apT.ciGiven.some((c) => c.id === 'ntg_sl') &&
      /醫療指導/.test(shownE.imp + shownE.f) &&
      apF.ids.includes('ntg_sl') &&
      !apF.ciGiven.length;
    // 7) 創傷／小兒差分、專屬案類接主訴、報案講不清楚（小朋友報案、惡作劇、SWATTING、謊報病情）
    const nTr = MED.filter((m) => /^tr/.test(m.dx || '')).length;
    const nPeds = MED.filter((m) => /^p/.test(m.dx || '')).length;
    const strokeK = makeInc('stroke', cPos.c, cPos.a, 'city', true, mkProbe());
    const kindCcOk = strokeK.pm.cc !== undefined && isEmsCritical(strokeK) && strokeK.need.some((g) => g.als);
    const kid = makeInc('kidcall', cPos.c, cPos.a, 'city', true, mkProbe(), {
      pm: { cc: mi('疑似急性腦中風'), alsH: 1, unk: 1, als: false },
    });
    const kidHidOk = !isEmsCritical(kid) && !kid.nurseTriage && kid.log.some((e) => /小朋友/.test(e.s)) && kid.addrAt >= 9;
    const blsU = Object.assign({}, amb, { tp: 0, cs: '測試91', inc: kid.id, st: 'work', x: kid.ax, y: kid.ay });
    S.inc = [kid];
    S.ix.m.set(kid.id, [blsU]);
    reveal(kid, blsU);
    const kidRevOk = !!kid.req && kid.req.als === 1 && kid.pm.als === true && isEmsCritical(kid);
    const pr = makeInc('prank', cPos.c, cPos.a, 'city', true, mkProbe());
    const prDisgOk = pr.nm !== KIND.prank.n && KIND.prank.disguise.includes(pr.nm);
    reveal(pr, blsU);
    const prRevOk = pr.nm === KIND.prank.n && emsEvaluateCase(pr, 1) === null;
    S.ix.m.delete(kid.id);
    let prClosed = false;
    for (let i = 0; i < 20 && !prClosed; i++) {
      const p2 = makeInc('prank', cPos.c, cPos.a, 'city', true, mkProbe());
      S.inc = [p2];
      handleIncidentClick(p2, { cb: 1 });
      prClosed = !S.inc.includes(p2);
    }
    const sw = makeInc('swat', cPos.c, cPos.a, 'city', true, mkProbe());
    const swCb = unclearCallback(sw);
    const swOk = isEmsCritical(sw) && /網路電話/.test(swCb.msg) && !swCb.closePrank && sw.log.some((e) => /網路電話/.test(e.s));
    let kidCbOk = false;
    for (let i = 0; i < 20 && !kidCbOk; i++) {
      const k2 = makeInc('kidcall', cPos.c, cPos.a, 'city', true, mkProbe());
      unclearCallback(k2);
      kidCbOk = k2.pm.cbOk === 1 && !k2.pm.unk;
    }
    const unclearOk = kidHidOk && kidRevOk && prDisgOk && prRevOk && prClosed && swOk && kidCbOk;
    // 8) 內科差分：心律不整／過敏／中毒的初判誤讀與禁忌、PHPLS 小兒證照
    const nMedDx = MED.filter((m) => /^(ar|al|tx|ab|gu|v)[A-Z]/.test(m.dx || '')).length;
    /** 找初判會（或不會）誤讀的案號 @param {string} dx @param {boolean} want */
    const idFor = (dx, want) => {
      let id = 1;
      while (emsIdHash(id, 7) < EMS_DX_MISREAD[dx][1] !== want) id++;
      return id;
    };
    const medIncOf = (imp, id) => {
      const x = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi(imp), als: true, ohca: false } });
      x.id = id;
      return x;
    };
    const unl1 = Object.assign({}, Pp.unlocked);
    const sk1 = Pp.skill;
    Pp.skill = 40;
    Pp.unlocked = Object.assign({}, unl1, { adenosine_iv: 1, epi_im: 1, haloperidol: 1, midazolam: 1 });
    delete Pp.unlocked.basic_diag;
    const preInc = medIncOf('預激症候群合併心房顫動', idFor('arWctIrr', true));
    const apP = emsAppliedOrders(preInc, [medic]);
    const anaInc = medIncOf('過敏性休克（食物誘發）', idFor('alAna', true));
    const apN = emsAppliedOrders(anaInc, [medic]);
    const epsInc = medIncOf('藥物引起之錐體外症候群', idFor('txEps', true));
    const apE = emsAppliedOrders(epsInc, [medic]);
    Pp.unlocked.basic_diag = 1;
    const apP2 = emsAppliedOrders(preInc, [medic]);
    const apN2 = emsAppliedOrders(anaInc, [medic]);
    // 特殊差分：子癇誤判癲癇漏給硫酸鎂、巴拉刈誤判照給高濃度氧、高滲狀態誤判中風照給溶栓
    Object.assign(Pp.unlocked, { magnesium_sulfate: 1, hfnc: 1, alteplase: 1 });
    delete Pp.unlocked.basic_diag;
    const eclInc = medIncOf('子癇（妊娠高血壓併抽搐）', idFor('obEclampsia', true));
    const apEc = emsAppliedOrders(eclInc, [medic]);
    const apPq = emsAppliedOrders(medIncOf('巴拉刈中毒', idFor('txPq', true)), [medic]);
    const apHh = emsAppliedOrders(medIncOf('高血糖高滲狀態', idFor('mdHhs', true)), [medic]);
    Pp.unlocked.basic_diag = 1;
    const apEc2 = emsAppliedOrders(eclInc, [medic]);
    const apHh2 = emsAppliedOrders(medIncOf('高血糖高滲狀態', idFor('mdHhs', true)), [medic]);
    Pp.unlocked = unl1;
    Pp.skill = sk1;
    const medDxOk =
      nMedDx >= 24 &&
      apP.ciGiven.some((c) => c.id === 'adenosine_iv' && c.sev === 4) &&
      apP2.read.rev &&
      !apP2.ciGiven.length &&
      !apP2.ids.includes('adenosine_iv') &&
      apN.missed.length > 0 &&
      !apN.ids.includes('epi_im') &&
      apN2.ids.includes('epi_im') &&
      apE.ciGiven.some((c) => c.id === 'haloperidol');
    const bxInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('重量級病患呼吸衰竭'), als: true, ohca: false } });
    const bx1 = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('重量級病患跌倒無法起身'), als: false, ohca: false } });
    const msInc = medIncOf('疑似麻疹', 1);
    const ciOf = (imp, rd) => emsCaseCi(new Set(EMS_MED_TAGS[imp]), new Set(EMS_DX_READ_TAGS[rd]), 120);
    const ciPq = ciOf('巴拉刈中毒', 'txUnk');
    const ciHh = ciOf('高血糖高滲狀態', 'strokeRead');
    const specOk =
      apEc.missed.length > 0 &&
      !apEc.ids.includes('magnesium_sulfate') &&
      apEc2.ids.includes('magnesium_sulfate') &&
      apPq.read.read === 'txUnk' &&
      ciPq.hfnc.real &&
      !ciPq.hfnc.seen &&
      apHh.read.read === 'strokeRead' &&
      ciHh.alteplase.real &&
      !ciHh.alteplase.seen &&
      ciHh.alteplase.sev === 4 &&
      apHh2.read.read === 'mdHhs' &&
      bxInc.need.some((g) => g.k === 'aerial') &&
      bx1.need.some((g) => g.k === 'manpower') &&
      emsCaseDownWait(msInc) > 0 &&
      emsCaseDownWait(eclInc) === 0;
    // 電梯受困：預設轉電梯公司，內有急病才由消防破門＋救護；演唱會改消防車煙火駐點
    let liftSp = null,
      liftN = null;
    for (let i = 0; i < 40 && !(liftSp && liftN); i++) {
      const L = makeInc('lift', cPos.c, cPos.a, 'city', true, mkProbe());
      if (L.pm.special) liftSp = L;
      else liftN = L;
    }
    const liftOk =
      KIND.lift.defl === '電梯公司' &&
      !!liftSp &&
      !!liftN &&
      liftSp.need.some((g) => g.k === 'ems') &&
      liftSp.pm.cc !== undefined &&
      !liftN.need.some((g) => g.k === 'ems');
    const dutyOk = DUTY.some((t) => t.ev && KIND[t.ev[0]] && t.ev[2]) && !DUTY.some((t) => /救護站/.test(t.n));
    const ph = CERT_BY.phpls;
    const pedInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('哮吼（中重度）') } });
    const phplsOk =
      !!ph &&
      ph.pre.includes('emt2') &&
      ph.fx.some((f) => certFxHit(f, pedInc, KIND[pedInc.k])) &&
      !ph.fx.some((f) => certFxHit(f, preInc, KIND[preInc.k]));
    const newCcOk2 = nTr >= 10 && nPeds >= 10 && kindCcOk && unclearOk;
    const newCcOk = newCcOk2 && ttasOk && hidOk && nNu5 >= 10 && nNu4 >= 10 && dxs.length >= 11 && dxArtOk && ciOk && medDxOk && phplsOk && specOk && liftOk && dutyOk;

    return {
      ok: ohcaFiveOk && emsPortraitsOk && blsQuietOk && critPreOk && nurseOk && newCcOk,
      newCcOk, nTr, nPeds, kindCcOk, kidHidOk, kidRevOk, prDisgOk, prRevOk, prClosed, swOk, kidCbOk, ttasOk, hidOk, nNu5, nNu4, nDx: dxs.length, dxArtOk, ciOk, nMedDx, medDxOk, phplsOk, specOk, liftOk, dutyOk,
      ohcaFiveOk,
      emsKindsN: emsKinds.length,
      emsPortraitsOk,
      blsQuietOk,
      critPreOk,
      nurseOk,
      deferOk,
      adviseOk,
      escOk,
    };
  })()`);
})();
check(
  '10. EMS Phase 1（OHCA 五態與 ROSC 回傳、全 EMS 立繪、無線電防洗版＋危急預告、分流護理師篩檢）',
  emsPhase1Check.ok,
  emsPhase1Check,
);

// ============================================================
// 測試 11：緊急救護科 Phase 2（EMOC 急救室看板、預立醫囑科技樹、整合人員裝備條目、五等救護品質評價）
// ============================================================
const emsPhase2Check = (() => {
  const s2 = createAppSandbox({ seed: 37 });
  return s2.run(`(() => {
    // 1) EMOC 急診監控：7 家醫院（含精神專科）、重度 2 急救室、中度/一般 1 急救室、即時後送連動且零 rng 消耗
    const rngBefore = RNG_ST;
    const snap0 = emocSnapshot();
    const heavyOk = snap0.hospitals
      .filter((h) => h.tier === 'heavy')
      .every((h) => h.resusCap === 2);
    const nonHeavyOk = snap0.hospitals
      .filter((h) => h.tier !== 'heavy')
      .every((h) => h.resusCap === 1);
    const amb = S.units.find((u) => u.code === '91');
    const targetH = HOSP[0];
    const critInc = {
      id: 77001, k: 'majortrauma', nm: 'OHCA 倒地', addr: '中正一路10號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 80, max: 140, work: 0, dur: 40, rev: 1, t0: S.t,
      pm: { ohca: true, als: true, cc: 0 }, need: [{ c: ['91'], n: 1, als: true }], log: [],
    };
    S.inc = [critInc];
    amb.st = 'tx';
    amb.inc = critInc.id;
    amb.path = [[targetH.x, targetH.y]];
    const snap1 = emocSnapshot();
    const h0 = snap1.hospitals[0];
    const emocOk =
      snap0.hospitals.length === HNAME.length && HNAME.length === 7 &&
      (() => {
        // 勝旋醫院（精神專科）只收非危急精神個案；危急或一般個案改送綜合醫院
        const P = HOSP.find((h) => HPSY.has(h.n));
        const D = baseF(P, 0).D;
        let q = [P.p[0], P.p[1]];
        for (let r = 1; r < 6 && D[K(q[0], q[1])] === INF; r++)
          for (const o of [[r, 0], [0, r], [-r, 0], [0, -r], [r, r]])
            if (D[K(P.p[0] + o[0], P.p[1] + o[1])] < INF) q = [P.p[0] + o[0], P.p[1] + o[1]];
        const at = (inc) => (hospFor(q[0], q[1], inc).h || { n: '' }).n;
        return at({ k: 'psych', pm: {} }) === P.n && at({ k: 'psych', pm: { als: true } }) !== P.n && at(null) !== P.n;
      })() &&
      heavyOk &&
      nonHeavyOk &&
      snap0.heavyResusCap === 6 &&
      h0.inbound >= 1 &&
      h0.inboundCrit >= 1 &&
      h0.resusUsed >= 1 &&
      RNG_ST === rngBefore;

    // 2) 預立醫囑科技樹：預設解鎖 3 項、含全部 43 節點與新支線、嚴格由左至右無重疊、硬體門檻驗證
    emsProtoEnsure();
    const defaultOk =
      emsProtoHas('acls_recert') &&
      emsProtoHas('epi_ohca') &&
      emsProtoHas('amio_arr') &&
      !emsProtoHas('manual_defib') &&
      emsProtoEffects().roscBonus === 0 &&
      emsProtoEffects().spdMult === 1;
    const reqNodes = [
      'acls_recert', 'epi_ohca', 'amio_arr', 'manual_defib', 'basic_diag', 'basic_pharm',
      'atropine_iv', 'adenosine_iv', 'sync_cardio', 'tcp', 'stemi_read', 'pocus_cert',
      'epi_im', 'combivent', 'd50w_gluc', 'txa', 'naloxone', 'acetaminophen', 'metoclopramide', 'ctrl_drug',
      'aspirin_po', 'ntg_sl', 'prasugrel', 'efast', 'dexamethasone', 'cpap_bipap', 'adv_pharm', 'midazolam', 'tramadol',
      'blue_pocus', 'rush_pocus', 'needle_decomp', 'finger_decomp', 'hfnc', 'prehosp_md', 'haloperidol',
      'magnesium_sulfate', 'calcium_gluconate', 'cold_chain', 'ketamine',
      'crit_pharm', 'ltowb', 'rocuronium',
      'ecpr', 'norepi', 'alteplase', 'abx_steward', 'vent_train', 'pfc_care', 'ri_d50w',
    ];
    const hasPrereq = (id, reqs) => {
      const n = emsProtoNode(id);
      return !!n && reqs.every((r) => n.prereqs.includes(r));
    };
    const lineageOk =
      hasPrereq('atropine_iv', ['amio_arr']) &&
      hasPrereq('adenosine_iv', ['amio_arr']) &&
      hasPrereq('stemi_read', ['basic_diag']) &&
      hasPrereq('aspirin_po', ['basic_diag']) &&
      hasPrereq('prasugrel', ['stemi_read']) &&
      hasPrereq('pocus_cert', ['basic_diag']) &&
      hasPrereq('efast', ['pocus_cert']) &&
      hasPrereq('blue_pocus', ['pocus_cert']) &&
      hasPrereq('rush_pocus', ['pocus_cert']) &&
      hasPrereq('finger_decomp', ['prehosp_md', 'efast']) &&
      hasPrereq('surgical_cric', ['prehosp_md', 'needle_cric']) &&
      hasPrereq('dexamethasone', ['epi_im']) &&
      hasPrereq('cpap_bipap', ['combivent']) &&
      hasPrereq('hfnc', ['cpap_bipap']) &&
      hasPrereq('haloperidol', ['adv_pharm']) &&
      hasPrereq('magnesium_sulfate', ['adv_pharm']) &&
      hasPrereq('calcium_gluconate', ['adv_pharm']) &&
      hasPrereq('ri_d50w', ['calcium_gluconate', 'cold_chain']) &&
      hasPrereq('ecpr', ['doctor_car']) &&
      EMS_PROTO_TIERS.length === 8 &&
      EMS_PROTO_TIERS[5] === '到院前醫師與外科介入' &&
      EMS_PROTO_TIERS[7] === '前瞻與次世代救護' &&
      // 第 6 層一律以到院前醫師制度為前置、第 8 層一律以人體試驗委員會核准為前置
      EMS_PROTO_TREE.filter((n) => n.col === 5).every((n) => n.prereqs.includes('prehosp_md')) &&
      EMS_PROTO_TREE.filter((n) => n.col === 7).every((n) => n.prereqs.includes('irb')) &&
      emsProtoNode('cpap_bipap').col >= 2 &&
      Math.abs(emsProtoNode('magnesium_sulfate').row - emsProtoNode('calcium_gluconate').row) <= 1.2;

    // 幾何拓樸不重疊與由左至右連線不回折檢查
    let topoOk = true;
    for (const n of EMS_PROTO_TREE) {
      for (const pid of n.prereqs) {
        const pn = emsProtoNode(pid);
        if (!pn || pn.col >= n.col) topoOk = false;
      }
      for (const m of EMS_PROTO_TREE) {
        if (m.id !== n.id && m.col === n.col && Math.abs(m.row - n.row) < 0.95) topoOk = false;
      }
    }

    const allNodesPresent =
      reqNodes.every((id) => !!emsProtoNode(id)) &&
      lineageOk &&
      topoOk &&
      EMS_PROTO_TREE.every((n) => n.indication.length >= 15 && typeof n.contra === 'string' && n.contra.length >= 15);

    S.money = 20000;
    const blockLtowb = emsProtoUnlock('ltowb');
    const blockEcpr = emsProtoUnlock('ecpr');
    const blockRi = emsProtoUnlock('ri_d50w');
    const prereqBlockedOk = Boolean(
      blockLtowb && blockEcpr && blockRi && !emsProtoHas('ltowb') && !emsProtoHas('ecpr') && !emsProtoHas('ri_d50w'),
    );

    // 衛生局保守度：高於門檻時不核准；國賠會讓醫囑退回線上醫療指導；平安無事逐日下降
    const D0 = emsDohEnsure();
    const doh0 = JSON.stringify(D0);
    D0.c = 90;
    const dohBlock = emsProtoUnlock('manual_defib');
    const dohBlockOk = /衛生局保守度/.test(dohBlock) && !emsProtoHas('manual_defib') && emsProtoStatus('manual_defib').doh > 0;
    const gateOrder = emsDohGate('ecpr') < emsDohGate('prehosp_md') && emsDohGate('prehosp_md') < emsDohGate('aspirin_po');
    D0.c = 30;
    D0.bad = 0;
    const dayS = S.day;
    S.day = 10;
    emsDohDaily();
    const decayOk = D0.c < 30;
    emsDohOnError({ id: 'x', name: 'x', sev: 4 });
    const bumpOk = D0.c > 38;
    D0.bad = 10;
    const c1 = D0.c;
    emsDohDaily();
    const holdOk = D0.c === c1;
    S.day = dayS;
    Object.assign(D0, JSON.parse(doh0));
    D0.c = 5;
    // 逐案審查：核定一項後要等審查期才能送下一件
    D0.next = 0;
    const avail = () => EMS_PROTO_TREE.filter((n) => n.col >= 2 && emsProtoStatus(n.id).state === 'available');
    const q1 = avail()[0];
    const q1Err = q1 ? emsProtoUnlock(q1.id) : 'none';
    const q2 = EMS_PROTO_TREE.find((n) => n.col >= 1 && !emsProtoHas(n.id) && emsProtoStatus(n.id).rev > 0);
    const q2Err = q2 ? emsProtoUnlock(q2.id) : '';
    const daySq = S.day;
    S.day += emsDohRevLeft();
    const revDone = emsDohRevLeft() === 0;
    S.day = daySq;
    const revOk = q1Err === '' && !!q2 && /審查/.test(q2Err) && !emsProtoHas(q2.id) && revDone;
    if (q1) delete emsProtoEnsure().unlocked[q1.id];
    D0.next = 0;
    const revAdd0 = emsDohRevAdd;
    emsDohRevAdd = () => {};
    const dohOk = dohBlockOk && gateOrder && decayOk && bumpOk && holdOk && revOk;
    // 依前置順序逐一核定（含前置的前置）
    const unlockDeep = (id, seen = new Set()) => {
      if (seen.has(id) || emsProtoHas(id)) return [];
      seen.add(id);
      const out = [];
      for (const p of emsProtoNode(id).prereqs) out.push(...unlockDeep(p, seen));
      out.push(emsProtoUnlock(id));
      return out;
    };
    const unlocks = [
      'manual_defib', 'stemi_read', 'aspirin_po', 'ntg_sl', 'prasugrel', 'ltowb', 'tcp', 'midazolam',
      'ecpr', 'ri_d50w', 'vent_train', 'pfc_care',
    ].flatMap((id) => unlockDeep(id));

    // 2.5) 救護車新裝備（保冷箱、血型試劑卡、輸液加溫器、管制藥品櫃）與硬體門檻聯動驗證
    const newItemsExist =
      ['cooler', 'bloodtype', 'fluidwarmer', 'ctrlbox'].every(
        (k) => !!VEH_ITEMS[k] && VEH_CLASSES['91'].itemKeys.includes(k) && VEH_CLASSES['95'].itemKeys.includes(k) && VEH_CLASSES['99'].itemKeys.includes(k),
      );
    // 測試未裝配硬體之出廠 91：手動電擊、ECPR 不應給予 ROSC 加成，Midazolam 與 LTOWB 應列入缺件
    const raw91 = { code: '91', tp: true, cfg: vehFactoryCfg('91'), vstats: vehEval('91', vehFactoryCfg('91')).stats };
    // 可電擊心律 OHCA（VF）：手動電擊／ECPR 的適應症
    const vfInc = {
      id: 77004, k: 'cardiac', nm: '到院前心跳停止', addr: '中華一路7號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      // 目擊倒下、旁人立即壓胸、55 歲：ECPR 候選
      pm: { cc: 19, ohca: 1, ohcaShockable: 1, als: 1, ohcaWit: 1, ohcaAge: 55, ohcaNf: 3, ohcaLf: 4, ohcaEtio: 1, ohcaRhy0: 'vf' }, log: [],
    };
    const roscNoEquip = emsAppliedOrders(vfInc, [raw91]).rosc;
    const ordNoEquip = emsAppliedOrders(vfInc, [raw91]);
    const neuroInc = {
      id: 77002, k: 'seizure', nm: '癲癇抽搐', addr: '中華一路5號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      pm: { cc: 16, als: 1 }, log: [],
    };
    const traumaInc = {
      id: 77003, k: 'majortrauma', nm: '重大創傷大出血', addr: '中山二路9號',
      ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      pm: { cc: 73, als: 1 }, log: [],
    };
    const neuroNoBox = emsAppliedOrders(neuroInc, [raw91]);
    const traumaNoBlood = emsAppliedOrders(traumaInc, [raw91]);

    // 升級 91 裝上複合生理監視器、保冷箱、輸液加溫器、血型試劑卡、管制藥品櫃，檢查空間／載重／電力合法且能力立即啟動
    const upgCfg = vehFactoryCfg('91');
    upgCfg.body.chassis = 2;
    const monIt = upgCfg.items.find((x) => x.slot === 'monitor');
    if (monIt) monIt.tier = 'portable';
    upgCfg.items.push(
      { slot: 'cooler', tier: 'med_cooler', x: 0, y: 1, rot: 0 },
      { slot: 'bloodtype', tier: 'eldon', x: 1, y: 1, rot: 0 },
      { slot: 'fluidwarmer', tier: 'warmer39', x: 4, y: 0, rot: 0 },
      { slot: 'ctrlbox', tier: 'elock', x: 4, y: 1, rot: 0 },
    );
    const upgEv = vehEval('91', upgCfg);
    const upg91 = { code: '91', tp: true, cfg: upgCfg, vstats: upgEv.stats };
    const roscWithEquip = emsAppliedOrders(vfInc, [upg91]).rosc;
    const ordWithEquip = emsAppliedOrders(vfInc, [upg91]);
    // 適應症與 EMT-P 門檻：發燒不得套創傷醫囑、PEA 不得手動電擊、無 EMT-P（含鳳凰義消補位）不得執行 ALS 醫囑
    const feverOrd = emsAppliedOrders({ k: 'ems', pm: { cc: 3 } }, [upg91]);
    const peaOrd = emsAppliedOrders({ k: 'cardiac', pm: { cc: 20, ohca: 1, ohcaShockable: 0, als: 1 } }, [upg91]);
    const amiNoTp = emsAppliedOrders({ k: 'cardiac', pm: { cc: 12, als: 1 } }, [{ code: '91', tp: false, cfg: upgCfg, vstats: upgEv.stats }]);
    const amiVol = emsAppliedOrders({ k: 'cardiac', pm: { cc: 12, als: 1 } }, [{ code: '91', tp: true, volEms: 1, cfg: upgCfg, vstats: upgEv.stats }]);
    const indicationOk =
      !feverOrd.ids.some((id) => ['txa', 'ltowb', 'ketamine', 'efast'].includes(id)) &&
      !peaOrd.ids.includes('manual_defib') &&
      peaOrd.ids.includes('epi_ohca') &&
      amiNoTp.ids.join() === 'aspirin_po' &&
      amiNoTp.noMedic.includes('Nitroglycerin SL') &&
      amiVol.ids.join() === 'aspirin_po' &&
      ordWithEquip.mult <= 1.4 &&
      roscWithEquip <= 0.2;
    const neuroWithBox = emsAppliedOrders(neuroInc, [upg91]);
    const traumaWithBlood = emsAppliedOrders(traumaInc, [upg91]);

    const equipGateOk =
      newItemsExist &&
      upgEv.valid &&
      upgEv.stats.hasPortableMonitor === 1 &&
      upgEv.stats.coolerOn === 1 &&
      upgEv.stats.bloodTypeOn === 1 &&
      upgEv.stats.fluidWarmerOn === 1 &&
      upgEv.stats.ctrlBoxOn === 1 &&
      roscNoEquip < roscWithEquip &&
      ordNoEquip.missingEquip.some((m) => m.id === 'manual_defib') &&
      ordWithEquip.orders.includes('手動電擊') &&
      neuroNoBox.missingEquip.some((m) => m.id === 'midazolam') &&
      neuroWithBox.orders.includes('Midazolam') &&
      traumaNoBlood.missingEquip.some((m) => m.id === 'ltowb') &&
      traumaWithBlood.orders.includes('LTOWB 低效價全血') &&
      traumaWithBlood.orders.includes('快速血型定型協同') &&
      indicationOk;

    // EMT-P 能力值：醫囑負擔拉低目標、教育訓練拉高；能力不足時高風險醫囑易出錯，重度失誤列國賠並扣款
    const P0 = emsSkillEnsure();
    const sk0 = P0.skill, tr0 = P0.train, money0 = S.money, err0 = JSON.stringify(P0.err);
    P0.train = 0;
    const tgLow = emsSkillTarget();
    P0.train = 4;
    const tgHigh = emsSkillTarget();
    P0.skill = 20;
    const daySkill0 = P0.skill;
    const mBefore = S.money;
    emsSkillDaily();
    const dailyOk = P0.skill > daySkill0 && S.money === mBefore - EMS_TRAIN_LV[4].cost - emsOpDaily() && emsOpDaily() > 0 && emsProtoPrice('ecpr').op === EMS_OP_COST.ecpr;
    const pLow = emsOrderErrP('rocuronium', 20, false);
    const pHigh = emsOrderErrP('rocuronium', 95, false);
    const pMd = emsOrderErrP('rocuronium', 20, true);
    const liabInc = { id: 77010, k: 'cardiac', nm: '重大創傷', addr: '測試路1號', rev: 1, max: 100, left: 50, pm: { cc: 73, als: 1 }, need: [], log: [] };
    P0.skill = 5;
    let liabRec = null;
    for (let i = 0; i < 40 && !(liabRec && liabRec.err && liabRec.err.sev >= 4); i++) {
      liabInc.emsRating = null;
      liabInc.id = 77010 + i;
      const ap = emsAppliedOrders(liabInc, [upg91]);
      const roll = ap.ids.length ? emsRollOrderErrors(ap.ids) : null;
      if (roll && roll.sev >= 4) {
        const scoreBefore = 64;
        liabRec = { err: roll, scoreBefore };
        emsApplyOrderError(liabInc, roll);
      }
    }
    const skillOk =
      tgHigh > tgLow &&
      dailyOk &&
      pLow > pHigh &&
      pMd < pLow &&
      !!(liabRec && liabRec.err.sev >= 4) &&
      P0.err.sev >= 1 &&
      P0.err.paid > 0 &&
      emsAppliedOrders(liabInc, [upg91]).mult < 1.4 &&
      hqEmsSkillHTML().includes('data-emstrain="4"') &&
      emsSkillReqHTML('rocuronium').includes('門檻 85');
    P0.skill = sk0;
    P0.train = tr0;
    P0.err = JSON.parse(err0);
    S.money = money0;

    const unlockErr = unlocks.filter((e) => e !== '').slice(0, 3);
    const chainOk =
      unlocks.every((e) => e === '') &&
      emsProtoHas('ltowb') &&
      emsProtoHas('ecpr') &&
      emsProtoHas('ri_d50w') &&
      S.money < 20000 &&
      emsProtoEffects().roscBonus >= 0.2 &&
      ordWithEquip.orders.length > ordNoEquip.orders.length &&
      skillOk;

    // Doctor Car：分流護理師在極端個案向重度級醫院請求，玩家無法主動派遣；醫師到場後 ECPR 等外科介入才能執行、線上醫療指導改為直接授權
    const ecprNoDoc = emsAppliedOrders(vfInc, [upg91]);
    const vfDoc = Object.assign({}, vfInc, { dc: 2 });
    const ecprDoc = emsAppliedOrders(vfDoc, [upg91]);
    const P3 = emsProtoEnsure();
    P3.unlocked.manual_defib = 1;
    const olmcNoDoc = emsAppliedOrders(vfInc, [upg91]).olmc.length;
    const olmcDoc = emsAppliedOrders(vfDoc, [upg91]).olmc.length;
    const usar99 = { code: '99', tp: true, st: 'work', cfg: upgCfg, vstats: upgEv.stats };
    const by99 = emsAppliedOrders(vfInc, [upg91, usar99]).doc;
    // 請求流程：需分流護理師在席；同一家醫院同時只有一台
    const cc0 = { nurse: S.cc.nurse, on: S.cc.nurseOn };
    S.cc.nurse = 1;
    S.cc.nurseOn = 1;
    const dcInc = Object.assign({}, vfInc, { id: 77100, k: 'ems', pio: 0, train: 0, dc: 0, msu: 0, x: 40, y: 40, ax: 40, ay: 40 });
    S.inc.push(/** @type {any} */ (dcInc));
    const u0 = S.units.find((u) => u.code === '91');
    const inc0 = u0.inc;
    u0.inc = dcInc.id;
    P3.unlocked.doctor_car = 2;
    const dcSave = S.emsDc;
    S.emsDc = { busy: {}, msu: 0, n: 0, nMsu: 0 };
    emsDcTick(dcInc, 0.1);
    const reqOk = dcInc.dc === 1 && dcInc.dcT > 0 && Object.values(S.emsDc.busy).includes(dcInc.id);
    emsDcTick(dcInc, 999);
    const arrOk = dcInc.dc === 2;
    // 中風：請求 MSU（全市一台）
    P3.unlocked.msu = 2;
    const stCc = MED.findIndex((m) => (EMS_MED_TAGS[m.imp] || []).includes('stroke'));
    const stInc = Object.assign({}, dcInc, { id: 77101, k: 'ems', pm: { cc: stCc, als: 1 }, dc: 0, msu: 0 });
    S.inc.push(/** @type {any} */ (stInc));
    u0.inc = stInc.id;
    emsDcTick(stInc, 0.1);
    const msuReq = stCc >= 0 && emsMsuNeed(stInc) && stInc.msu === 1;
    S.inc = S.inc.filter((x) => x !== dcInc && x !== stInc);
    emsDcPrune();
    const freed = !Object.values(S.emsDc.busy).includes(dcInc.id) && !S.emsDc.msu;
    u0.inc = inc0;
    S.emsDc = dcSave;
    S.cc.nurse = cc0.nurse;
    S.cc.nurseOn = cc0.on;
    // OHCA 救活度：目擊 VF 為 ECPR 候選、未目擊久未壓胸的心搏停止為極低（可 TOR）；DA-CPR 報案人可能拒絕
    const witVf = Object.assign({}, vfInc, { pm: Object.assign({}, vfInc.pm) });
    const unwAsy = Object.assign({}, vfInc, {
      pio: 0, dai: '',
      pm: { cc: 19, ohca: 1, ohcaShockable: 0, als: 1, ohcaWit: 0, ohcaAge: 80, ohcaNf: 70, ohcaLf: 0, ohcaEtio: 1, ohcaRhy0: 'asystole' },
    });
    const noWit = Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm, { ohcaWit: 0 }) });
    const pBls = emsOhcaRoscP(Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm) }), { als: false, lucas: false, orders: { rosc: 0, ids: [] } });
    const pAls = emsOhcaRoscP(Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: [] } });
    const pEcpr = emsOhcaRoscP(Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: ['ecpr'] } });
    let refused = 0, accepted = 0;
    for (let i = 0; i < 40; i++) {
      const dInc = { id: 88000 + i, t0: S.t, dai: '', log: [], pm: { ohca: 1, ohcaAge: 60 } };
      if (emsDaCpr(dInc, '')) accepted++;
      else if (dInc.daiRef) refused++;
    }
    const refVf = Object.assign({}, witVf, { pm: Object.assign({}, witVf.pm, { ohcaShocks: 4 }) });
    P3.unlocked.dsed = 2;
    const dsed1 = emsAppliedOrders(refVf, [upg91]);
    // 5H5T：高血鉀疑似後才加 hyperk 標籤、才會給 CaGlu；給對藥 ROSC 較高；疑似可逆病因不得 TOR；心因性不加標籤
    P3.unlocked.calcium_gluconate = 2;
    const hkPm = Object.assign({}, unwAsy.pm, { ohcaHT: 'hyperk' });
    const hkHid = Object.assign({}, unwAsy, { id: 88100, pm: Object.assign({}, hkPm) });
    const hkSeen = Object.assign({}, unwAsy, { id: 88101, pm: Object.assign({}, hkPm, { ohcaCauseSeen: 1 }) });
    const hkOrd = emsAppliedOrders(hkSeen, [upg91]);
    const pHkNo = emsOhcaRoscP(Object.assign({}, hkSeen, { pm: Object.assign({}, hkSeen.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: [] } });
    const pHkFix = emsOhcaRoscP(Object.assign({}, hkSeen, { pm: Object.assign({}, hkSeen.pm) }), { als: true, lucas: false, orders: { rosc: 0, ids: ['calcium_gluconate'] } });
    const cardSeen = Object.assign({}, unwAsy, { pm: Object.assign({}, unwAsy.pm, { ohcaHT: 'cardiac', ohcaCauseSeen: 1 }) });
    let causeN = 0;
    for (let i = 0; i < 400; i++) if (emsOhcaPickCause({ id: 90000 + i, k: 'ohca' }, '到院前心跳停止', false) === 'cardiac') causeN++;
    const htOk =
      !emsCaseTags(hkHid).tags.has('hyperk') &&
      emsCaseTags(hkSeen).tags.has('hyperk') &&
      hkOrd.ids.includes('calcium_gluconate') &&
      !emsAppliedOrders(hkHid, [upg91]).ids.includes('calcium_gluconate') &&
      pHkFix > pHkNo * 2 &&
      !emsOhcaTorOk(hkSeen) &&
      emsOhcaTorOk(cardSeen) &&
      emsCaseTags(cardSeen).tags.size === emsCaseTags(unwAsy).tags.size &&
      causeN > 240 && causeN < 320;
    const ohcaInfo = {
      htOk, causeN,
      ecprCand: emsOhcaEcprCand(witVf),
      noWitCand: emsOhcaEcprCand(noWit),
      gHigh: emsOhcaGrade(witVf).k,
      gFutile: emsOhcaGrade(unwAsy).k,
      torOk: emsOhcaTorOk(unwAsy) && !emsOhcaTorOk(witVf),
      pBls, pAls, pEcpr,
      refused, accepted,
      dsedNeed2: dsed1.missingEquip.some((m) => m.id === 'dsed'),
      tele5gCol: emsProtoNode('tele5g').col,
      newNodes: ['oxytocin', 'sodium_bicarb', 'push_epi', 'glucagon', 'hydroxocobalamin', 'nicardipine', 'labetalol', 'dsed'].every((id) => !!emsProtoNode(id) && !!EMS_ORDER_RISK[id]),
    };
    const ohcaOk =
      htOk && ohcaInfo.ecprCand && !ohcaInfo.noWitCand && ohcaInfo.gHigh === 'high' && ohcaInfo.gFutile === 'futile' && ohcaInfo.torOk &&
      pAls > pBls && pEcpr > pAls && refused > 0 && accepted > refused && ohcaInfo.dsedNeed2 && ohcaInfo.tele5gCol === 1 && ohcaInfo.newNodes;
    const dcInfo = {
      ecprNoDoc: ecprNoDoc.ids.includes('ecpr'),
      noDoc: ecprNoDoc.noDoc,
      ecprDoc: ecprDoc.ids.includes('ecpr'),
      olmcNoDoc,
      olmcDoc,
      by99,
      reqOk,
      arrOk,
      msuReq,
      freed,
    };
    const dcOk =
      !dcInfo.ecprNoDoc &&
      ecprNoDoc.noDoc.includes('Prehospital ECPR') &&
      dcInfo.ecprDoc &&
      ecprDoc.doc &&
      olmcNoDoc > 0 &&
      olmcDoc === 0 &&
      by99 &&
      reqOk &&
      arrOk &&
      msuReq &&
      freed;

    emsTreeOpen('manual_defib');
    const modalHtml = $('emsTreeModal').innerHTML;
    const modalOk =
      emsTreeOn === true &&
      modalHtml.includes('手動電擊') &&
      modalHtml.includes('車載必要器材') &&
      modalHtml.includes('禁忌症與臨床注意事項') &&
      modalHtml.includes('data-garage="tpl:91"') &&
      modalHtml.includes('<svg') &&
      modalHtml.includes('data-emsnode="ri_d50w"');
    emsTreeClose();
    const modalClosedOk = emsTreeOn === false;

    // 3) 人員裝備歸屬災害搶救科子分頁（非獨立局處），整合消防・救助・救護三線並由緊急救護科提供快捷跳轉
    const noStandaloneGearTab = !HQ_TABS.some((t) => t[0] === 'gear');
    hqTab = 'rescue';
    hqRescTab = 'fleet';
    const rescFleetHtml = hqRescueHTML();
    hqRescTab = 'gear';
    hqGearTab = 'all';
    const rescGearHtml = hqRescueHTML();
    hqTab = 'ems';
    hqEmsTab = 'ops';
    const emsOpsHtml = hqEmsHTML();
    const gearUnifiedOk =
      noStandaloneGearTab &&
      rescFleetHtml.includes('data-resctab="gear"') &&
      !rescFleetHtml.includes('data-hqgear="fire:') &&
      rescGearHtml.includes('消防裝備線') &&
      rescGearHtml.includes('救助裝備線') &&
      rescGearHtml.includes('救護裝備線') &&
      emsOpsHtml.includes('data-hqtab="rescue:gear"') &&
      !emsOpsHtml.includes('data-hqgear="ems:');

    // 4) 救護案件五等品質評價（優秀／良好／普通／缺失／國賠）
    S.emsEval = undefined;
    amb.st = 'work';
    amb.tp = true;
    amb.inc = 77010;
    const incExc = {
      id: 77010, k: 'majortrauma', nm: 'OHCA 倒地', addr: '三多一路1號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 110, max: 140, rev: 1, dai: 'cpr', pio: 2, pioAed: 1,
      pm: { ohca: true, ohcaRosc: 1, als: true, cc: 0 }, need: [{ c: ['91'], n: 1, als: true }],
    };
    const incDef = {
      id: 77011, k: 'sport', nm: '運動扭傷', addr: '和平一路5號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 0, max: 140, rev: 1, pm: { cc: 2 }, need: [{ c: ['91'], n: 1 }],
    };
    const incLiab = {
      id: 77012, k: 'majortrauma', nm: 'OHCA 倒地', addr: '中華三路88號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 0, max: 140, rev: 0, pm: { ohca: true, als: true, cc: 0 }, need: [{ c: ['91'], n: 1, als: true }],
    };
    const incNorm = {
      id: 77013, k: 'sport', nm: '運動扭傷', addr: '五福二路20號', ax: targetH.x, ay: targetH.y, x: targetH.x, y: targetH.y,
      left: 10, max: 140, rev: 1, pm: { cc: 2 }, need: [{ c: ['91'], n: 1 }],
    };
    // 暫時還原基礎科技以驗證普通分檔
    S.emsProto = { unlocked: { acls_recert: 1, epi_ohca: 1, amio_arr: 1 } };
    S.inc = [incExc, incDef, incLiab, incNorm];
    reindex();
    const rExc = emsEvaluateCase(incExc, 1);
    const rDef = emsEvaluateCase(incDef, 0);
    const rLiab = emsEvaluateCase(incLiab, 0);
    const rNorm = emsEvaluateCase(incNorm, 1);
    statsRecord(incExc, 1, 2);
    const histRec = S.stats.hist[0];
    const evalHtml = hqEmsEvalHTML();
    const evalOk =
      rExc.label === '優秀' &&
      rDef.label === '缺失' &&
      rLiab.label === '國賠' &&
      (rNorm.label === '普通' || rNorm.label === '良好') &&
      S.emsEval.counts.exc === 1 &&
      S.emsEval.counts.def === 1 &&
      S.emsEval.counts.liab === 1 &&
      histRec.emsGradeLabel === '優秀' &&
      evalHtml.includes('優秀') &&
      evalHtml.includes('良好') &&
      evalHtml.includes('普通') &&
      evalHtml.includes('缺失') &&
      evalHtml.includes('國賠');

    // 兩階段醫囑：首次核定為線上醫療指導（請示醫師：較慢、能力不足時失誤率降低），再升級為預立醫囑；
    // 到院前醫師制度及其後續項目單一層次
    S.money = 1e6;
    const tid = [...emsOlmcIds()].find((id) => emsProtoLv(id) === 0 && emsProtoStatus(id).state === 'available');
    const r1 = emsProtoUnlock(tid);
    const lv1 = emsProtoLv(tid), st1 = emsProtoStatus(tid).state;
    const rk = EMS_ORDER_RISK[tid] || [3, 60];
    const pOl = emsOrderErrP(tid, rk[1] - 30, false, true), pSo = emsOrderErrP(tid, rk[1] - 30, false, false);
    const pOkHi = emsOrderErrP(tid, rk[1] + 20, false, true) === emsOrderErrP(tid, rk[1] + 20, false, false);
    const r2 = emsProtoUnlock(tid);
    const twoOk =
      r1 === '' && lv1 === 1 && st1 === 'olmc' && pOl < pSo && pOkHi && r2 === '' && emsProtoLv(tid) === 2 &&
      !emsOlmcIds().has('prehosp_md') && !emsOlmcIds().has('ecpr') && emsOlmcIds().has('stemi_read');
    emsDohRevAdd = revAdd0;
    return {
      ok:
        twoOk &&
        emocOk &&
        defaultOk &&
        allNodesPresent &&
        prereqBlockedOk &&
        equipGateOk &&
        chainOk && dcOk && dohOk && ohcaOk &&
        modalOk &&
        modalClosedOk &&
        gearUnifiedOk &&
        evalOk,
      emocOk,
      defaultOk,
      allNodesPresent,
      lineageOk,
      topoOk,
      prereqBlockedOk,
      equipGateOk,
      chainOk, unlockErr, dcOk, dcInfo, dohOk, ohcaOk, ohcaInfo, dohBlock: dohBlock.slice(0, 30), gateOrder, decayOk, bumpOk, holdOk, 
      modalOk,
      modalClosedOk,
      gearUnifiedOk,
      evalOk,
      twoOk,
      tid,
    };
  })()`);
})();
check(
  '11. 緊急救護科 Phase 2（EMOC 看板、擴充預立醫囑樹與線上醫療指導兩階段、救護車四項新裝備與硬體門檻、五等救護評價）',
  emsPhase2Check.ok,
  emsPhase2Check,
);

const hrCheck12 = (() => {
  const s3 = createAppSandbox({ seed: 41 });
  return s3.run(`(() => {
    const H = hrEnsure();
    const T0 = hrTotals();
    const seeded = H.st.length === S.nst && T0.auth > 0 && T0.staff === T0.auth;
    // 1) 出勤人力分級：清醒→喚醒→召回→不足
    const si = 0;
    const pump = S.units.find((u) => u.si === si && u.code === '11');
    H.st[si].staff = 30;
    hrDirty();
    const sh = hrShift(si);
    const others = S.units.filter((u) => u.si === si && u !== pump);
    for (const u of others) u.crew = 0;
    hrDirty();
    const t0 = hrCheck(pump, false);
    // 以其他車輛佔用人力，逼出喚醒／召回／不足
    const filler = others[0];
    const seat0 = HR_SEATS[filler.code];
    const tiers = [];
    for (const k of [sh.awake - 4 + 1, sh.on - 4 + 1]) {
      filler.crew = 1;
      HR_SEATS[filler.code] = Math.max(0, k);
      hrDirty();
      tiers.push(hrCheck(pump, false).tier);
    }
    // 平時不召回：當班不足即無法出勤；停休命令只能在災害時下達，返隊人員補位（tier 2），災害解除自動撤銷
    const noDisaster = hrStopOrder(1) === false && !H.stop;
    sdayS().cur = { id: 99, k: 'typhoon', lv: 0, t0: S.t, t1: S.t + 999, st: {}, prep: {} };
    const stopOn = hrStopOrder(1) && H.stop === 1 && hrShift(si).stopX > 0;
    hrDirty();
    tiers.push(hrCheck(pump, false).tier);
    sdayS().cur = null;
    hrStep(0.1);
    const stopOff = H.stop === 0;
    hrDirty();
    tiers.push(hrCheck(pump, false).tier);
    filler.crew = 0;
    const tierOk = t0.tier === 0 && tiers[0] === 1 && tiers[1] === 3 && tiers[2] === 2 && tiers[3] === 3 && noDisaster && stopOn && stopOff && !HR_REST[6];
    // send() 遇人力不足拒絕出勤
    const inc = { id: 88001, k: 'fire', nm: '測試', addr: 'x', ax: pump.x, ay: pump.y, x: pump.x + 30, y: pump.y, need: [], pm: {}, log: [] };
    S.inc.push(inc);
    reindex();
    filler.crew = 1;
    hrDirty();
    const refused = send(inc, pump) === false && /人力不足/.test(msg);
    filler.crew = 0;
    if (seat0 === undefined) delete HR_SEATS[filler.code];
    else HR_SEATS[filler.code] = seat0;
    hrDirty();
    // 2) 政策：勤二休一 20/4 當班人多、超勤費高、士氣目標低
    H.st[si].staff = H.st[si].auth;
    hrSetPolicy('rest', '8'); // 基準：勤一休一 16/8（開局為 20/4）
    const on1 = hrTotals().on;
    const m1 = hrMoraleTarget().t;
    const ot1 = hrOtPerDay();
    hrSetPolicy('rot', 'd2');
    hrSetPolicy('rest', '4');
    const on2 = hrTotals().on;
    const m2 = hrMoraleTarget().t;
    const ot2 = hrOtPerDay();
    const face2 = hrCouncilFace();
    // 16/8：超勤領不滿（士氣扣在收入）但議會好交代；勤二休一 20/4：收入滿但過勞、議會觀感差
    hrSetPolicy('rot', 'd1');
    hrSetPolicy('rest', '8');
    const P1 = hrMoraleTarget().parts;
    const face1 = hrCouncilFace();
    hrSetPolicy('ot', 'comp');
    const faceC = hrCouncilFace();
    hrSetPolicy('ot', 'full');
    hrSetPolicy('rot', 'd2');
    hrSetPolicy('rest', '4');
    const P2 = hrMoraleTarget().parts;
    const otModelOk = P1.pay < 0 && P1.fat === 0 && P2.pay > 0 && P2.fat < -10 && face1 > 0 && face2 < 0 && faceC >= face1;
    const policyOk = on2 > on1 && ot2 > ot1 * 2 && m2 < m1 && /勤二休一/.test(msg) && otModelOk;
    // 3) 每日：支付超勤費、士氣下滑、低士氣離職、缺額招募與結訓分發
    const money0 = S.money = 50000;
    H.morale = 30;
    const staff0 = hrTotals().staff;
    hrDaily();
    const L = H.log[0];
    const dailyOk = L.ot > 0 && S.money < money0 && L.quit > 0 && hrTotals().staff < staff0 && L.hired > 0 && H.pipe.length > 0;
    const day0 = S.day;
    S.day = day0 + HR_TRAIN_DAYS;
    const before = hrTotals().staff;
    hrDaily();
    const arriveOk = H.log[0].arrived > 0 && hrTotals().staff > before - H.log[0].quit;
    // 4) 低士氣效應
    const effOk = hrErrMult() > 1 && hrCrashMult() > 1 && hrWorkMult() < 1;
    // 6) 議會員額審議：需求缺口依議會關係核准；關係惡劣刪減出缺
    for (let i = 0; i < S.nst; i++) H.st[i].auth = hrWant(i);
    H.st[1].auth = hrWant(1) - 10;
    H.req = 'need';
    hazEnsure();
    S.hz.rel.pol = 70;
    const c1 = hrCouncil();
    const fullOk = c1.asked === 10 && c1.approved === 10 && H.st[1].auth === hrWant(1);
    H.st[1].auth -= 10;
    S.hz.rel.pol = 50;
    const c2 = hrCouncil();
    const halfOk = c2.approved === 5;
    S.hz.rel.pol = 20;
    H.st[2].staff = H.st[2].auth - 10;
    H.pipe = [];
    const auth2 = H.st[2].auth;
    const c3 = hrCouncil();
    const cutOk = c3.approved === 0 && c3.cut > 0 && H.st[2].auth === auth2 - 3;
    const councilOk = fullOk && halfOk && cutOk;
    // 7) EMT-P 比例政策：送訓扣款、結訓後增加分隊 EMT-P
    S.money = 50000;
    hrSetPlan('emtp', 'p15');
    const tp0 = S.tp.reduce((a, b) => a + b, 0);
    const r1 = hrEmtpDaily();
    const sentOk = r1.sent === HR_EMTP_SEATS && H.tpPipe.length === HR_EMTP_SEATS;
    S.day += HR_EMTP_DAYS;
    const r2 = hrEmtpDaily();
    const emtpOk = sentOk && r2.grad === HR_EMTP_SEATS && S.tp.reduce((a, b) => a + b, 0) === tp0 + HR_EMTP_SEATS;
    // EMT-P 由分隊現員報考：受訓期間計入離開勤務
    H.tpPipe.push({ si: 3, day: S.day + 5 });
    const away3 = certAway(3);
    H.tpPipe.pop();
    const tpAwayOk = away3 === certAway(3) + 1;
    // 特搜擴編：一般分隊轉調（編制、現員各減一）→ NAP 訓練 → 編入特搜；NAP 持證＝特搜現員
    const us = hrUsarSts();
    const napBase = certCnt('nap', us[0]) === H.st[us[0]].staff && certCnt('nap', 0) === (us.includes(0) ? H.st[0].staff : 0);
    const tot0 = hrTotals();
    const usStaff0 = us.reduce((a, i) => a + H.st[i].staff, 0);
    hrSetPlan('usar', '1');
    const u1 = hrUsarDaily();
    const midT = hrTotals();
    S.day += HR_NAP_DAYS;
    const u2 = hrUsarDaily();
    const usStaff1 = us.reduce((a, i) => a + H.st[i].staff, 0);
    const usarOk = us.length === 2 && napBase && u1.sent === 2 && midT.staff === tot0.staff - 2 && midT.auth === tot0.auth - 2 && u2.grad === 2 && usStaff1 === usStaff0 + 2 && H.usarN === 2 && hrUsarFrac() > 0;
    hqTab = 'ems';
    hqEmsTab = 'ops';
    const emsHtml = hqEmsHTML();
    CERT_SEL = 'emtp';
    const trHtml = hqTrainHTML();
    CERT_SEL = 'nap';
    const napHtml = hqTrainHTML();
    const emtpUiOk = napHtml.includes('data-hrplan="usar:3"') && trHtml.includes('data-hrplan="emtp:p25"') && emsHtml.includes('data-hqtab="train"') && !emsHtml.includes('data-hire');
    // 5) 人事室分頁
    hqTab = 'hr';
    const html = hqHTML();
    const uiOk = html.includes('基層士氣') && html.includes('data-hrpol="rot:d1"') && html.includes('各分隊人力') && html.includes('data-hrplan="req:plus"') && emtpUiOk;
    return { ok: seeded && tierOk && refused && policyOk && dailyOk && arriveOk && effOk && uiOk && councilOk && emtpOk && tpAwayOk && usarOk,
      councilOk, c1, c2, c3, emtpOk, r1, r2, tpAwayOk, usarOk, napBase, u1, u2, otModelOk, P1, P2, face1, face2, faceC, noDisaster, stopOn, stopOff,
      seeded, tierOk, tiers, t0: t0.tier, refused, policyOk, dailyOk, arriveOk, effOk, uiOk };
  })()`);
})();
check(
  '12. 人事室（勤休制度、出勤人力分級、士氣、超勤加班費、離職與招募、議會員額審議、EMT-P 比例政策）',
  hrCheck12.ok,
  hrCheck12,
);

const fleetCheck13 = (() => {
  const s4 = createAppSandbox({ seed: 43 });
  return s4.run(`(() => {
    // 1) 收納系統：救護艙三階（塑膠玻璃收納格→快拆式裝備袋→裝備攜行箱），各車系皆有收納升級
    const stowNames = VEH_BODY.stow_ems.order.map((k) => VEH_BODY.stow_ems.tiers[k].n).join('>');
    const namesOk = stowNames === '塑膠玻璃收納格>快拆式裝備袋>裝備攜行箱';
    const allHave = Object.values(VEH_CLASSES).every((c) => c.noGrid || !!c.stowKey);
    const cfg = vehFactoryCfg('91', false);
    const g0 = vehGrid('91', cfg.body);
    cfg.body.stow_ems = 'case';
    const g2 = vehGrid('91', cfg.body);
    const ev = vehEval('91', cfg);
    // 裝滿全部救護器材：出廠格數放不下、攜行箱可以
    // 大傷巴士裝滿全部救護器材（各取最小規格）：出廠 6×4 放不下、攜行箱 7×5 可以
    const full = { body: vehFactoryCfg('95', false).body, items: [] };
    for (const sk of VEH_CLASSES['95'].itemKeys) {
      const tks = VEH_ITEMS[sk].order.filter((k) => k !== 'none' && vehTierAllowed('95', sk, k));
      if (!tks.length) continue;
      const area = (k) => VEH_ITEMS[sk].tiers[k].gw * VEH_ITEMS[sk].tiers[k].gh;
      const tk = tks.reduce((m, k) => (area(k) < area(m) ? k : m), tks[0]);
      full.items.push({ slot: sk, tier: tk, x: -1, y: -1, rot: 0 });
    }
    const packBase = vehAutoPack('95', full);
    full.body.stow_ems = 'case';
    const packCase = vehAutoPack('95', full);
    const evFull = vehEval('95', full);
    const stowOk = namesOk && allHave && g0.w === 5 && g0.h === 3 && g2.w === 6 && g2.h === 4 &&
      ev.gridW === 6 && ev.totalSlots === 24 && !packBase && packCase && !evFull.outOfBounds.length;
    // 2) 車況：開局依車號分歧、出勤磨耗、低車況故障、停駛不派遣
    fleetEnsure();
    const amb = S.units.find((u) => u.code === '91' && fleetCounted(u));
    const ensureOk = S.units.filter(fleetCounted).every((u) => u.cond >= 55 && u.cond <= 100);
    amb.cond = 60;
    fleetWear(amb);
    const wearOk = amb.cond === 59 && amb.runs === 1;
    amb.cond = 5;
    const stopOk = !fleetCanRun(amb) && fleetBreakP({ cond: 30 }) > 0 && fleetBreakP({ cond: 80 }) === 0 && fleetCrashMult(amb) > 1;
    // 3) 大修延役（效益遞減）、汰換新車
    S.money = 50000;
    const I1 = fleetOvhInfo(amb);
    fleetAct('ovh', amb.id);
    const ovh1 = amb.cond === I1.cap && amb.st === 'oos' && amb.oosReason === '大修延役';
    amb.st = 'idle';
    amb.cond = 5;
    const I2 = fleetOvhInfo(amb);
    const ovhOk = ovh1 && I2.cap < I1.cap;
    fleetAct('replace', amb.id);
    const replOk = amb.cond === 100 && amb.runs === 0 && amb.ovh === 0;
    amb.st = 'idle';
    amb.oosReason = '';
    // 4) 備用車：不派遣、不佔人力；同型車送修時自動頂替，修復後退回備用
    const si = amb.si;
    const r = addU(si, '91');
    fleetInit(r);
    fleetAct('rsv', r.id);
    hrDirty();
    const seatsBefore = hrStationSeats(si);
    const rsvOk = r.rsv === 1 && !fleetCanRun(r) && !hrCounted(r);
    amb.st = 'oos';
    amb.oosT = 50;
    amb.oosReason = '故障送修';
    fleetStep(1.1);
    const subOk = r.rsv === 2 && r.sub === amb.id && fleetCanRun(r);
    amb.st = 'idle';
    amb.oosReason = '';
    fleetStep(1.1);
    const backOk = r.rsv === 1;
    // 5) 每日維護費入帳、復歸鍵不能跳過送修
    const m0 = S.money;
    const cost = fleetDaily();
    const maintOk = cost > 0 && S.money === m0 - cost;
    amb.st = 'oos';
    amb.oosReason = '故障送修';
    const panelOk = !unitHTML(amb, false).includes('data-ret=') && unitHTML(amb, false).includes('data-flt="replace:');
    hqTab = 'rescue';
    hqRescTab = 'fleet';
    const hqOk = hqRescueHTML().includes('車隊車況');
    return { ok: stowOk && ensureOk && wearOk && stopOk && ovhOk && replOk && rsvOk && subOk && backOk && maintOk && panelOk && hqOk,
      stowOk, namesOk, allHave, packBase, packCase, ensureOk, wearOk, stopOk, ovhOk, replOk, rsvOk, subOk, backOk, maintOk, panelOk, hqOk, seatsBefore };
  })()`);
})();
check(
  '13. 車體收納系統（器材櫃擴充）與車隊生命週期（車況、故障、停駛、大修延役、汰換、備用車、維護費）',
  fleetCheck13.ok,
  fleetCheck13,
);

const certCheck14 = (() => {
  const s5 = createAppSandbox({ seed: 44 });
  return s5.run(`(() => {
    // 1) 七張畢業證照預設全員持有；證照總數涵蓋救災救護救助（含 NAP、POCUS 兩階）
    const inits = CERTS.filter((c) => c.init && c.pool !== 'tp').map((c) => c.id).sort().join(',');
    const initOk = inits === 'cdl,emt1,emt2,ff1,h470,life,r1' && certFrac('ff1', 0) === 1 && certFrac('cdl', 3) === 1;
    const listOk = CERTS.length >= 45 && !!CERT_BY.nap && !!CERT_BY.pocus1 && !!CERT_BY.pocus2 && CERT_BY.nap.pre.includes('coll');
    // 2) 開辦課程：扣開辦費、送訓（人員離開勤務）、結訓後持證比例上升、每日複訓費
    S.money = 1e6;
    const m0 = S.money;
    const lockMsg = certOpen('r3');
    const openErr = certOpen('ff2');
    const openOk = !openErr && certOpened('ff2') && S.money === m0 - CERT_BY.ff2.open && !!lockMsg;
    certSetTgt('ff2', 3);
    const on0 = hrShift(0).on;
    certDaily();
    const away = certAway(0);
    const awayOk = S.cert.pipe.length > 0 && hrShift(0).on <= on0;
    for (let d = 0; d < CERT_BY.ff2.days + 2; d++) { S.day++; certDaily(); }
    const gradOk = certCityFrac('ff2') > 0 && S.cert.last.grad >= 0;
    // 3) 證照影響作業：救助案件車禍救援班證照比例提高作業倍率
    // 4) 醫囑樹：POCUS 中階節點需先開辦證照；TOR 位於醫囑樹末端
    const P = emsProtoEnsure();
    for (const pid of emsProtoNode('efast').prereqs) P.unlocked[pid] = 1;
    const gate = emsProtoStatus('efast');
    const gateMsg = emsProtoUnlock('efast');
    const gateOk = gate.state === 'locked' && gate.cert === 'pocus2' && /訓練中心/.test(gateMsg);
    certOpen('pocus1');
    certOpen('pocus2');
    const openGate = emsProtoStatus('efast').state === 'available';
    const tor = emsProtoNode('tor');
    const torOk = !!tor && tor.prereqs.includes('manual_defib') && tor.cert === 'acls' && emsProtoNode('pocus_cert').cert === 'pocus1';
    // 醫囑樹調整：TOR 與 LTOWB 同層；rt-PA 前須 MSU＋POCT；抗生素管理前須 POCT 並開出 Ceftriaxone／Cefazolin；止吐、HTS、Fentanyl
    const pn = (id) => emsProtoNode(id);
    const treeOk =
      tor.col === pn('ltowb').col &&
      ['msu', 'poct'].every((x) => pn('alteplase').prereqs.includes(x)) &&
      pn('abx_steward').prereqs.includes('poct') &&
      pn('ceftriaxone').prereqs.includes('abx_steward') &&
      pn('cefazolin').prereqs.includes('abx_steward') &&
      pn('ondansetron').prereqs.includes('metoclopramide') &&
      pn('fentanyl').col === pn('ketamine').col &&
      pn('hts').col === pn('ketamine').col &&
      !!pn('needle_cric') &&
      pn('surgical_cric').md === 1 &&
      pn('doctor_car').prereqs.includes('prehosp_md');
    // 價格：線上醫療指導＝藥材佈點（每分隊×分隊數）＋系統＋共用設備；升級預立醫囑＝教育訓練；IV Pump 只付一次
    const prA = emsProtoPrice('aspirin_po'),
      prN = emsProtoPrice('norepi');
    const priceOk =
      prA.two &&
      prA.first === Math.max(1, Math.round(prA.stock + prA.sys)) &&
      prA.second === Math.max(1, Math.round(prA.train)) &&
      prA.stock === Math.round(pn('aspirin_po').px.s * S.nst * 10) / 10 &&
      prN.infra > 0 &&
      pn('msu').px.sys > pn('ecpr').px.sys;
    const P2 = emsProtoEnsure();
    const sv = { m: S.money, u: Object.assign({}, P2.unlocked), inf: P2.infra };
    S.money = 99999;
    emsDohEnsure().c = 5;
    emsDohEnsure().next = 0;
    for (const id of ['basic_pharm', 'adv_pharm', 'ctrl_drug', 'prehosp_md', 'crit_pharm']) P2.unlocked[id] = 2;
    emsProtoUnlock('norepi');
    const pumpOnce = emsProtoPrice('alteplase').infra === 0;
    S.money = sv.m;
    P2.unlocked = sv.u;
    P2.infra = sv.inf;
    // 5) 院際轉送由民護執行（無消防轉送案類）；急診滿床／無專科時低機率拒收，改送重度級醫院
    const iftGone = !KIND.ift;
    const realSnap0 = emsXSnap;
    const midIdx = HOSP.findIndex((h, i) => EMOC_HOSP_META[i] && EMOC_HOSP_META[i].tier !== 'heavy');
    emsXSnap = () => ({ hospitals: HOSP.map((h, i) => ({ idx: i, tier: EMOC_HOSP_META[i].tier, edPct: i === midIdx ? 100 : 50, resusAvail: i === midIdx ? 0 : 2 })) });
    const ra = S.units.find((u) => u.code === '91');
    // 救護車實際抵達該院的路口位置
    ra.hTo = midIdx;
    const rp = toHosp(ra).p;
    const at = rp[rp.length - 1];
    let refused = 0, redirTo = -1;
    for (let k = 0; k < 60 && !refused; k++) {
      ra.x = at[0]; ra.y = at[1]; ra.hTo = undefined; ra.hcrit = 1; ra.st = 'hosp';
      if (emsHospRefuse(ra)) { refused = 1; redirTo = ra.hTo; }
    }
    ra.x = at[0]; ra.y = at[1];
    const again = emsHospRefuse(ra);
    emsXSnap = realSnap0;
    const iftOk = iftGone && refused === 1 && EMOC_HOSP_META[redirTo].tier === 'heavy' && !again && emsXEnsure().ref >= 1;
    ra.hTo = undefined; ra.st = 'idle'; ra.path = [];
    // 5b) 證照修正：EMT-P 特考內含 PHTLS／ACLS／TECC／ETTC；ARFF、NAP 特考不抽調人力；PFA、NRP、CIT 在 EMT-2 之後；雲梯與駕駛不是證照
    S.tp[0] = 5;
    certDirty();
    const bundleOk = certCnt('acls', 0) === 5 && certCnt('ettc', 0) === 5 && certCnt('phtls', 0) >= 5 && certCnt('tecc', 0) >= 5 && certOpened('acls');
    const recOk = CERT_BY.arff.rec && CERT_BY.nap.usar && CERT_BY.emtp.rec && !CERT_BY.dro && !CERT_BY.aer;
    const preOk = ['pfa', 'nrp', 'cit'].every((id) => CERT_BY[id].pre.join() === 'emt2' && CERT_BY[id].col === 2) && CERT_BY.pfa.n === '心理急救' && CERT_BY.pfa.ab === 'PFA';
    S.hr.tpPipe.push({ si: 0, day: S.day + 5 });
    // EMT-P 由分隊現員報考：受訓期間離開勤務；ARFF（民航局特考）不抽調
    const tpAwayOk = certAway(0) === S.cert.pipe.filter((p) => p.si === 0 && !p.rec).length + 1;
    S.hr.tpPipe.pop();
    // 5c) 民意輿情：逾時扣分、OHCA 救回加分；議會關係往民意回歸
    const P0 = pubEnsure();
    P0.spk = 0;
    P0.v = 60;
    pubOnCase('timeout', { k: 'ems', pm: {}, left: 0, max: 100 }, 10);
    const pubDown = pubGet() < 60;
    const pv0 = pubGet();
    pubOnCase('close', { k: 'ems', pm: { ohcaRosc: 1 }, left: 50, max: 100 }, 0);
    const pubUp = pubGet() > pv0;
    // 議會觀感歸零（勤一休一 20/4 全額給付：帳面超勤 30 小時）
    hrSetPolicy('rest', '4');
    const face0 = hrCouncilFace() === 0;
    P0.v = 80;
    hazEnsure().rel.pol = 50;
    hazRelDaily();
    const polUp = S.hz.rel.pol === 53; // 差距 30 → 每日拉近一成
    P0.v = 20;
    hazRelDaily();
    const polDown = S.hz.rel.pol === 50;
    S.hz.rel.pol = 60;
    P0.v = 59;
    hazRelDaily();
    const polMin1 = S.hz.rel.pol === 59;
    hrSetPolicy('rest', '8');
    const facePull = hrCouncilFace() > 0;
    // 5d) 民意不一定尊重專業：窗口火煙未過渡射水、臨窗呼救、休息組過多、重大案件未開聯訪處（謠言）
    hazEnsure().rel.med = 50;
    P0.v = 60;
    const cells = [{ h: 0.5, s: 0.6 }, { h: 0, s: 0 }];
    const fB = { L: { N: [{ c: 0, wins: ['n'] }] }, bf: 0, F: 2, W: 1, cells, sq: [{ task: 'idle' }], civs: [{ state: 'window' }], st: {} };
    const fInc = { id: 77001, k: 'mci', pm: {} };
    for (let i = 0; i < 70; i++) pubTacStep(fInc, fB, 1);
    const winHit = fB.pubT.nWin === 1 && fB.civs[0].pubHit === 1 && pubGet() < 60;
    fB.sq[0].task = 'trans';
    const nw = fB.pubT.nWin;
    for (let i = 0; i < 70; i++) pubTacStep(fInc, fB, 1);
    const transOk = fB.pubT.nWin === nw;
    const rumOk = fB.pubT.nRum >= 1 && S.hz.rel.med < 50 && /謠言/.test(fB.ev.map((e) => e.s).join());
    const med1 = S.hz.rel.med;
    const fB2 = { L: { N: [] }, bf: 0, F: 1, W: 1, cells: [{ h: 0, s: 0 }], sq: [{ task: 'idle' }], st: { media: 1 } };
    for (let i = 0; i < 200; i++) pubTacStep(fInc, fB2, 1);
    const mediaOk = !fB2.pubT.nRum && S.hz.rel.med === med1;
    // 媒體放大：關係差時壞消息放大；發言人政策減輕
    S.hz.rel.med = 20;
    P0.v = 60;
    pubAdd(-1, 't');
    const bad = 60 - pubGet();
    S.hz.rel.med = 80;
    P0.v = 60;
    pubAdd(-1, 't');
    const good = 60 - pubGet();
    pubSetSpk('1');
    P0.v = 60;
    pubAdd(-1, 't');
    const spk = 60 - pubGet();
    pubSetSpk('0');
    // 期待落差：民意高時加分遞減
    P0.v = 95;
    pubAdd(1, 't');
    const hiGain = pubGet() - 95;
    const ampOk = bad > 1.2 && good < 0.8 && spk < good && hiGain < 0.2;
    // 轉報動保處／認定非緊急：約三成五機率扣民意
    P0.v = 60;
    for (let i = 0; i < 40; i++) pubOnRefer(i % 2 ? 'animal' : 'nonemg');
    const referOk = pubGet() < 60 && pubGet() > 60 - 40 * 0.5;
    const secHtml = (hqTab = 'sec', hqHTML());
    // 5e) 輿情是民意的可見版本：現場畫面被轉傳時社群出現負面貼文
    opinionViral('win', { addr: '測試路1號', nm: '火警' });
    const virOk = opinionComments().some((c) => c.mood === 'neg' && /射水|灑水/.test(c.text));
    // 5f) 評鑑 → 議會交代、預算 × 議會審議係數
    S.hz.rel.pol = 100;
    const bHi = econDailyBudget(10, 100, S.nst);
    S.hz.rel.pol = 0;
    const bLo = econDailyBudget(10, 100, S.nst);
    S.hz.rel.pol = 50;
    const polBudOk = bHi.polFac.toFixed(2) === '1.20' && bLo.polFac.toFixed(2) === '0.80' && bHi.gross > bLo.gross;
    const rep0 = S.rep;
    S.rep = 300;
    const fHi = hazRepFace();
    S.rep = 40;
    const fLo = hazRepFace();
    S.rep = rep0;
    const repFaceOk = fHi === 5 && fLo < 0;
    // 5g) 人事負擔：超出市府補助基準的現員每人每日負擔
    const Hh = hrEnsure();
    const bz0 = hrBurden();
    Hh.st[0].staff += 10;
    const bz1 = hrBurden();
    Hh.st[0].staff -= 10;
    const burdenOk = bz1 - bz0 === Math.round(10 * HR_STAFF_DAY) || (bz0 === 0 && bz1 === Math.round(Math.max(0, hrTotals().staff + 10 - Hh.base) * HR_STAFF_DAY));
    // 5h) 證照效期屆滿：一次付清全體持證者複訓費；付不出則三成失效
    const Cc = certEnsure();
    Cc.open.r2 = 1;
    Cc.tgt.r2 = 2;
    Cc.cnt.r2 = [10];
    Cc.due.r2 = S.day;
    S.money = 100000;
    const fee = certRefreshFee('r2');
    const mny0 = S.money;
    certDaily();
    const paidOk = fee > 0 && Cc.due.r2 === S.day + CERT_BY.r2.renew && S.cert.last.refresh === fee && mny0 - S.money >= fee;
    Cc.due.r2 = S.day;
    Cc.tgt.r2 = 0;
    const c0 = Cc.cnt.r2[0];
    certDaily();
    const lapseOk = Math.abs(Cc.cnt.r2[0] - c0 * 0.7) < 0.01 && Cc.due.r2 === S.day + 7;
    // 士氣事件：殉職重扣、每日消退，計入士氣目標；分隊越多預算上限越高
    const He = hrEnsure();
    He.ev = 0;
    He.evLog = [];
    const tA = hrMoraleTarget().t;
    hrMoraleEv(-8, '同袍殉職');
    const tB = hrMoraleTarget().t;
    hrMoraleEv(20, 'x');
    const evClamp = He.ev === 10;
    He.ev = -8;
    hrDaily();
    const evDecay = Math.abs(He.ev - -6.8) < 0.01;
    He.ev = 0;
    const evOk = tA - tB === 8 && evClamp && evDecay && He.evLog.some((e) => e.why === '同袍殉職') && typeof hrMoraleTarget().parts.pub === 'number';
    const capOk = econBudgetCap(SPOT.length) === ECON.dailyBudgetCap + (SPOT.length - NST0) * ECON.capPerSt && econBudgetCap(NST0) === ECON.dailyBudgetCap;
    const econOk = virOk && polBudOk && repFaceOk && burdenOk && paidOk && lapseOk && evOk && capOk;
    const pub2Ok = winHit && transOk && rumOk && mediaOk && ampOk && referOk && secHtml.includes('data-pubspk="1"') && econOk;
    const pubOk = pubDown && pubUp && polUp && polDown && polMin1 && face0 && facePull && pub2Ok;
    // 6) 急診壓床延誤：急診滿床時交接變久，分流協調員減半
    const realSnap = emsXSnap;
    emsXSnap = () => ({ hospitals: HOSP.map(() => ({ edPct: 100, resusAvail: 0 })) });
    const amb = S.units.find((u) => u.code === '91') || S.units.find((u) => u.cls === '救護');
    const H0 = HOSP[0];
    amb.x = H0.p[0]; amb.y = H0.p[1]; amb.inc = null;
    const w1 = emsHandoverWait(amb);
    emsXSet('coord');
    const w2 = emsHandoverWait(amb);
    emsXSet('coord');
    emsXSnap = realSnap;
    const handOk = w1 > 9 && w2 < w1 && w2 > 9;
    // 7) 心理負荷：OHCA 未恢復累積壓力、超過 30 拉低士氣、心理支持方案加速消化
    const X = emsXEnsure();
    X.stress = 10;
    emsStressOnClose({ k: 'ems', pm: { ohca: 1, dead: 1 } });
    const stOk = X.stress > 10;
    X.stress = 70;
    const morOk = emsStressMor() > 0 && hrMoraleTarget().parts.psy < 0;
    emsXSet('psy', 'pro');
    const s1 = X.stress;
    emsXDaily();
    const psyOk = X.psy === 'pro' && s1 - X.stress >= 7;
    // 8) 介面：訓練中心（證照科技樹）、會計人事合併（心理支持、民意）、EMOC 協調員
    CERT_SEL = 'nap';
    tcOpen();
    const ui1 = schoolHTML();
    hqTab = 'hr';
    const ui2 = hqHTML();
    const ui3 = hqEmocHTML();
    const tabsOk = HQ_TABS.some((t) => t[2] === '會計人事') && !HQ_TABS.some((t) => t[0] === 'hr' || t[0] === 'train');
    const uiOk = tabsOk && sel === SCHOOL_ID && /NAP/.test(ui1) && ui1.includes('data-cert="sel:ff2"') && ui1.includes('INSARAG') && ui1.includes('data-tctab="lv"') &&
      ui2.includes('data-emsx="psy:pro"') && ui2.includes('民意輿情') && ui2.includes('data-hqtab="acct:acct"') && ui3.includes('data-emsx="coord:1"');
    return { ok: initOk && listOk && openOk && awayOk && gradOk && gateOk && openGate && torOk && treeOk && priceOk && pumpOnce && iftOk && bundleOk && recOk && preOk && tpAwayOk && pubOk && handOk && stOk && morOk && psyOk && uiOk,
      initOk, inits, listOk, n: CERTS.length, openOk, openErr, awayOk, away, gradOk, gateOk, gate, openGate, torOk, treeOk, priceOk, pumpOnce, iftOk, refused, bundleOk, recOk, preOk, tpAwayOk, pubOk, pubDown, pubUp, polUp, polDown, winHit, transOk, rumOk, mediaOk, ampOk, referOk, virOk, polBudOk, repFaceOk, burdenOk, paidOk, lapseOk, evOk, capOk, fee, bad, good, spk, hiGain, handOk, w1, w2, stOk, morOk, psyOk, uiOk, tabsOk };
  })()`);
})();
check(
  '14. 訓練中心證照科技樹（七張畢業證照、送訓與特考、EMT-P 內含證照、持證比例、POCUS 醫囑門檻、TOR）、醫院拒收改送、急診壓床、心理負荷、民意輿情與議會回歸、會計人事',
  certCheck14.ok,
  certCheck14,
);

// 15. 升級前效果預估、評鑑追蹤後續、三格存檔、新手引導、醫囑樹分層清單
const newCheck15 = (() => {
  const s6 = createAppSandbox({ seed: 45 });
  return s6.run(`(() => {
    // 1) 以假評鑑紀錄驗證效果預估：OHCA 未恢復、可逆病因未處理 → 對因醫囑有預估多救回
    const ev = emsEvalEnsure();
    const base = { day: S.day, ok: true, diverted: false, grade: 'norm', label: '普通', score: 70, hosp: 'H', orders: [], ids: [], lv: 2, sc: 300 };
    ev.log.unshift(Object.assign({}, base, { id: 90001, name: 'OHCA', ohca: true, rosc: false, sv: 0.4, ht: 'hyperk', htFix: false, tags: ['ohca', 'hyperk', 'crit'] }));
    ev.log.unshift(Object.assign({}, base, { id: 90002, name: '胸痛', tags: ['acs', 'crit'], lv: 1, sc: 200 }));
    const pv = emsProtoPreview('calcium_gluconate');
    const pvOk = pv.n >= 1 && pv.ht === 1 && pv.rosc > 0 && emsPreviewText(pv, '本項').includes('可逆病因');
    const pvNone = emsProtoPreview('alteplase').n === 0;
    // 2) 追蹤後續：加入、到期回報、結果固定（雜湊決定，不耗 rng）
    const m1 = emsFuAdd(90001);
    const m2 = emsFuAdd(90001);
    const q = S.emsFu.q[0];
    const o1 = JSON.stringify(emsFuOutcome(ev.log[1]));
    const o2 = JSON.stringify(emsFuOutcome(ev.log[1]));
    S.day = q.due;
    emsFuDaily();
    const r = emsFuRec(90001);
    const fuOk = /Day/.test(m1) && m2 === '已在追蹤中' && o1 === o2 && !!r.fu && S.emsFu.q.length === 0 && S.emsFu.log.length === 1 && /死亡/.test(r.fu.txt);
    emsFuAdd(90002);
    const evHtml = hqEmsEvalHTML();
    const fuUi = evHtml.includes('個案追蹤') && evHtml.includes('data-emsfu="del:90002"');
    // 3) 三格存檔：各格獨立、讀檔後自動存檔改到該格、刪除只刪該格
    for (const k of [SAVE_KEY, SAVE_KEY + ".2", SAVE_KEY + ".3"]) localStorage.removeItem(k);
    saveAction('save:2');
    S.money += 321;
    saveAction('save:3');
    const m2a = saveRead(2).s.money, m3a = saveRead(3).s.money;
    saveAction('load:3');
    saveAction('confirm');
    const slotOk = m3a - m2a === 321 && saveSlot === 3 && !saveRead(1) && saveNewest().slot === 3;
    saveAction('del:2');
    saveAction('confirm');
    const delOk = !saveRead(2) && !!saveRead(3);
    hqTab = 'sec'; sel = HQ_ID;
    const sv = saveHTML();
    const saveUi = (sv.match(/class="save-slot/g) || []).length === 3 && sv.includes('data-save="auto:1"');
    // 4) 新手引導：步驟完成條件依實際狀態
    guideRestart();
    const g0 = GUIDE.i;
    sel = S.inc.length ? S.inc[0].id : sel;
    guideTick();
    const guideOk = g0 === 0 && GUIDE_STEPS.length === 9 && (S.inc.length ? GUIDE.i >= 1 : true);
    guideAct('skip');
    // 5) 醫囑樹分層清單：篩選與展開
    emsTreeView = 'list';
    emsTreeOpen('amio_arr');
    emsTreeAct('f:on');
    const htm = $('emsTreeModal').innerHTML;
    const listOk = htm.includes('ems-list') && htm.includes('data-emsnode="amio_arr"') && !htm.includes('ems-canvas"') && htm.includes('data-emstree="view:tree"');
    emsTreeClose();
    emsTreeView = 'auto';
    return { ok: pvOk && pvNone && fuOk && fuUi && slotOk && delOk && saveUi && guideOk && listOk, pvOk, pv, pvNone, fuOk, m1, fu: r.fu, fuUi, slotOk, delOk, saveUi, guideOk, listOk };
  })()`);
})();
check('15. 升級前效果預估、評鑑追蹤後續、三格存檔、新手引導、醫囑樹分層清單', newCheck15.ok, newCheck15);

// 16. 受訓意願上限與戰略模式受訓不足請求支援
const skillCheck16 = (() => {
  const s7 = createAppSandbox({ seed: 46 });
  return s7.run(`(() => {
    const C = certEnsure();
    // 1) 受訓意願：教官／師資班遠低於基礎班；士氣越高越多人願意
    const H = hrEnsure();
    H.morale = 90;
    const wHi = certWill('mtn2');
    H.morale = 20;
    const wLo = certWill('mtn2');
    H.morale = 70;
    const willOk = certWill('rinst') < 0.25 && certWill('mtn') > 0.5 && wHi > wLo && certWill('ff1') === 1;
    // 2) 送訓只送到意願上限：前置山難搜救訓練全員持有，教官訓目標 85%
    S.money = 1e8;
    C.open.mtn = 1;
    C.open.mtn2 = 1;
    C.cnt.mtn = [];
    for (let si = 0; si < S.nst; si++) C.cnt.mtn[si] = certStaff(si);
    C.tgt.mtn2 = 3;
    for (let d = 0; d < 60; d++) { S.day++; certDaily(); }
    const capFrac = certCityFrac('mtn2');
    const capOk = capFrac > 0 && capFrac <= certWill('mtn2') + 0.06;
    // 3) 戰略模式：侷限空間救援（Lv.2）現場人員未受訓、全市也沒人受訓 → 基本技術處置
    S.spawn = 999;
    const inc = spawnK({ k: 'confined' });
    auto(inc);
    reindex();
    const us = onScene(inc);
    for (const u of us) u.st = 'work';
    inc.ph = 1;
    const log0 = inc.log.length;
    certSkillCheck(inc, 20, us[0]);
    const basicOk = !inc.req && inc.log.slice(log0).some((l) => /以基本技術處置/.test(l.s));
    // 4) 有分隊受過訓：改為請求該分隊支援，同意後派出該分隊車輛
    const onSi = new Set(us.map((u) => u.si));
    const tu = S.units.find((u) => u.code === '71' && u.st === 'idle' && !onSi.has(u.si) && limOK(u, ['71'], null, inc) && etaTo(u, inc) !== null);
    C.open.conf = 1;
    C.cnt.conf = [];
    C.cnt.conf[tu.si] = certStaff(tu.si);
    certDirty();
    inc.fl.sk = 0;
    inc.skT = 0;
    certSkillCheck(inc, 20, us[0]);
    const req = inc.req;
    const reqOk = !!req && req.cert === 'conf' && req.s.includes(SPOT[tu.si].n);
    answer(inc, true, false);
    reindex();
    const sentOk = onScene(inc).some((u) => u.si === tu.si && u.code === '71');
    // 5) 低複雜度案件不觸發
    const inc2 = spawnK({ k: 'rtc' });
    auto(inc2);
    reindex();
    for (const u of onScene(inc2)) u.st = 'work';
    inc2.ph = 1;
    certSkillCheck(inc2, 20, onScene(inc2)[0]);
    const lowOk = !inc2.req && !inc2.fl.sk;
    // 6) 介面：送訓目標超過意願時提示
    CERT_SEL = 'mtn2';
    tcOpen();
    const ui = schoolHTML();
    const uiOk = ui.includes('受訓意願') && ui.includes('目前目標超過意願');
    return { ok: willOk && capOk && basicOk && reqOk && sentOk && lowOk && uiOk, willOk, wHi, wLo, capOk, capFrac, basicOk, reqOk, req: req && req.s, sentOk, lowOk, uiOk };
  })()`);
})();
check('16. 受訓意願上限、戰略模式高複雜度救助受訓不足請求支援', skillCheck16.ok, skillCheck16);

// 17. 開局零星持證、新證照班別、訓練第一關教官提示
const seedCheck17 = (() => {
  const s8 = createAppSandbox({ seed: 47 });
  return s8.run(`(() => {
    // 1) 名稱與新班別
    const nameOk =
      CERT_BY.r1.n === '初級急流救援訓' && CERT_BY.r2.n === '進階急流救援訓' &&
      ['irb', 'irb2', 'irb3', 'dive', 'dive2', 'dive3', 'uas', 'uas2'].every((id) => CERT_BY[id]) &&
      CERT_BY.irb3.pre.includes('irb2') && CERT_BY.dive3.pre.includes('dive2') && CERT_BY.uas2.pre.includes('uas');
    // 2) 未開辦課程也有零星持證，但比例低；特搜分隊無人機持證較多
    const usar = [], gen = [];
    for (let si = 0; si < S.nst; si++) (/^特/.test(SPOT[si].n) ? usar : gen).push(si);
    const avg = (a, id) => a.reduce((t, si) => t + certFrac(id, si), 0) / Math.max(1, a.length);
    const seedOk =
      !certOpened('ff2') && certTotal('ff2') > 0 && certCityFrac('ff2') < 0.1 &&
      certTotal('rinst') <= certTotal('ff2') && certCityFrac('emtp') === certCityFrac('emtp') &&
      (!usar.length || avg(usar, 'uas') > avg(gen, 'uas'));
    // 零星持證不付複訓費
    const feeOk = certRefreshFee('irb') === 0;
    // 3) EMT-P 顯示訓練天數與實際時數
    CERT_SEL = 'emtp';
    tcOpen();
    const hrsOk = schoolHTML().includes(HR_EMTP_HRS + ' 小時');
    // 4) 第一關教官提示依操作前進
    const B = { sq: [{ u: 1, ty: 'pump' }, { u: 2, ty: 'resc' }], vtot: 1, resc: 0, tx: 0, cells: [] };
    const inc = { train: 1 };
    TAC.sq = null; TAC.ord = null;
    const c1 = trainCoach(inc, B);
    TAC.sq = 1;
    const c2 = trainCoach(inc, B);
    TAC.ord = 'attack';
    const c3 = trainCoach(inc, B);
    B.trAtk = 1;
    const c4 = trainCoach(inc, B);
    B.trSrch = 1;
    const c7 = trainCoach(inc, B);
    TAC.sq = null; TAC.ord = null;
    const coachOk = /^①.*數字鍵 1/.test(c1) && /^②/.test(c2) && /^③/.test(c3) && /^④.*數字鍵 2/.test(c4) && /^⑦/.test(c7) && trainCoach({ train: 2 }, B) === '';
    // 5) 新手引導帶到訓練中心第一關
    const gi = GUIDE_STEPS.findIndex((g) => g.t === '完成訓練第一關');
    const guideOk = gi > 0 && GUIDE_STEPS[gi - 1].t === '前往訓練中心' && GUIDE_STEPS.some((g) => g.goTxt === '開啟證照科技樹');
    return { ok: nameOk && seedOk && feeOk && hrsOk && coachOk && guideOk, nameOk, seedOk, ff2: certTotal('ff2'), feeOk, hrsOk, coachOk, c1, c4, guideOk };
  })()`);
})();
check('17. 開局零星持證、急流船艇／公共安全潛水／無人機分級、訓練第一關教官提示', seedCheck17.ok, seedCheck17);

// 18. 秘書室主任秘書：沒事分享 Tip、可換下一則；有因公傷亡、議會質詢、捐贈待辦時改提醒
const secCheck18 = (() => {
  const s9 = createAppSandbox({ seed: 48 });
  return s9.run(`(() => {
    S.donations = [];
    S.money = Math.max(S.money, 1000);
    const a = secChiefSay();
    secTipNext();
    const b = secChiefSay();
    const tipOk = a.tip && b.tip && b.i === (a.i + 1) % SEC_TIPS.length && SEC_TIPS.length >= 20;
    hqTab = 'sec';
    const html = hqSecHTML();
    const uiOk = html.includes('主任秘書') && html.includes('data-sectip="next"') && html.includes('<svg');
    S.donations = [{ id: 1 }];
    const c = secChiefSay();
    const todoOk = !c.tip && c.h.includes('捐贈');
    // 因公傷亡待裁示、議會質詢待回覆優先於捐贈提醒
    const L = lodEnsure();
    L.cases.push({ id: 999, st: 'report', decDue: S.day + 3 });
    const d = secChiefSay();
    L.cases.pop();
    const C = councilEnsure();
    C.cur = { day: S.day, due: S.day + 2, ans: '', good: 0 };
    const e = secChiefSay();
    C.cur = null;
    const urgentOk = !d.tip && d.h.includes('因公傷亡') && !e.tip && e.h.includes('質詢');
    // 提示內容：20/4、派遣台氣氛、因公死亡、三方通譯；不說發言人要「聘」
    const fresh = ['20/4', '派遣台氣氛', '因公死亡', '三方通譯', '岸際搜索'].every((w) => SEC_TIPS.some((x) => x.includes(w)));
    const stale = SEC_TIPS.some((x) => /聘了新聞發言人/.test(x));
    const freshOk = fresh && !stale;
    S.donations = [];
    return { ok: tipOk && uiOk && todoOk && urgentOk && freshOk, tipOk, uiOk, todoOk, urgentOk, freshOk };
  })()`);
})();
check('18. 秘書室主任秘書立繪與遊戲小提示', secCheck18.ok, secCheck18);

// 19. 新的輿情類型：官方粉專防災宣導、議會、民意、衛生局、經費赤字；Tips & Tricks 數量
const opMoreCheck19 = (() => {
  const s10 = createAppSandbox({ seed: 49 });
  return s10.run(`(() => {
    S.inc = [];
    S.units = [];
    S.hz = S.hz || {};
    S.hz.rel = Object.assign({}, S.hz.rel || {}, { pol: 20 });
    S.doh = Object.assign({}, S.doh || {}, { c: 90 });
    const m0 = S.money;
    S.money = -50;
    const news = new Set(), cm = new Set();
    for (let k = 0; k < 160; k++) {
      S.t = k * 37;
      for (const h of opinionHeadlines()) news.add(h.text);
      for (const c of opinionComments(k)) cm.add(c.user + '|' + c.text);
    }
    S.money = m0;
    const N = [...news], C = [...cm];
    const polOk = N.some((t) => /議員|議會/.test(t));
    const dohOk = N.some((t) => /衛生局/.test(t));
    const moneyOk = N.some((t) => /赤字/.test(t));
    const fanOk = C.some((t) => /^(港都市政府消防局|hcfb[.]official|港都消防小編)[|]【/.test(t));
    const tipsOk = SEC_TIPS.length >= 45;
    return { ok: polOk && dohOk && moneyOk && fanOk && tipsOk, polOk, dohOk, moneyOk, fanOk, tipsOk, nNews: N.length, nCm: C.length };
  })()`);
})();
check('19. 新輿情類型（官方粉專、議會、衛生局、經費）與 Tips & Tricks', opMoreCheck19.ok, opMoreCheck19);

// 20. 再擴充的輿情類型：在地社團、評核成績、上任滿月；Tips & Tricks 數量
const opMoreCheck20 = (() => {
  const s11 = createAppSandbox({ seed: 50 });
  return s11.run(`(() => {
    S.inc = [];
    S.units = [];
    const d0 = S.day, r0 = S.rep;
    S.day = 30;
    S.rep = 10;
    const news = new Set(), cm = new Set();
    for (let k = 0; k < 200; k++) {
      S.t = k * 37;
      for (const h of opinionHeadlines()) news.add(h.text);
      for (const c of opinionComments(k)) cm.add(c.user + '|' + c.text);
    }
    S.day = d0;
    S.rep = r0;
    const N = [...news], C = [...cm];
    const repOk = N.some((t) => /評核成績下滑/.test(t));
    const dayOk = N.some((t) => /上任滿 30 天/.test(t));
    const comOk = C.some((t) => /^(港都在地生活圈|小澳里社區群組|前津區媽媽交流|巷口觀察員)[|]/.test(t));
    const tipsOk = SEC_TIPS.length >= 65;
    return { ok: repOk && dayOk && comOk && tipsOk, repOk, dayOk, comOk, tipsOk, nNews: N.length, nCm: C.length };
  })()`);
})();
check('20. 再擴充輿情類型（在地社團、評核、上任滿月）與 Tips & Tricks', opMoreCheck20.ok, opMoreCheck20);

// 21. 山區案件道路標示不自相矛盾；訓練第一關選到一般義消時教官提示說明不能進入煙熱空間
const mtnVolCheck21 = (() => {
  const s12 = createAppSandbox({ seed: 51 });
  return s12.run(`(() => {
    S.spawn = 999;
    let both = 0, nMtn = 0;
    for (let k = 0; k < 12; k++) {
      spawn({ k: 'mfire', where: (x, y) => zoneOf(x, y) === 'forest' });
      const inc = S.inc[S.inc.length - 1];
      if (!inc || inc.z !== 'forest') continue;
      nMtn++;
      sel = inc.id;
      const h = detailHTML();
      if (/大型車禁入/.test(h) && /大型車可進/.test(h)) both++;
    }
    const brief = TRAIN_LV[0].brief;
    const briefOk = /一般義消/.test(brief) && /有煙、有熱/.test(brief);
    const B = { sq: [{ u: 1, ty: 'pump', cs: '訓中11' }, { u: 2, ty: 'crew', sk: 'vol', cs: '訓中義' }] };
    const t0 = TAC.sq;
    TAC.sq = 2;
    const coach = trainCoach({ train: 1 }, B);
    TAC.sq = t0;
    const coachOk = /不能進入有煙、有熱的空間/.test(coach);
    const tipOk = SEC_TIPS.some((x) => /一般義消/.test(x) && /義消[+]/.test(x));
    return { ok: nMtn > 0 && both === 0 && briefOk && coachOk && tipOk, nMtn, both, briefOk, coachOk, tipOk };
  })()`);
})();
check('21. 山區道路標示一致、訓練第一關說明一般義消不能進入煙熱空間', mtnVolCheck21.ok, mtnVolCheck21);

// 22. ARR 適切性：明顯死亡只派一輛救護車、OHCA 建議 ALS＋幫浦、危急主訴不建議 BLS；ARR 可自訂並隨存檔保存；存檔頁說明不存進行中案件
const arrCheck22 = (() => {
  const s13 = createAppSandbox({ seed: 52 });
  return s13.run(`(() => {
    S.spawn = 999;
    const sug = (inc) => {
      sel = inc.id;
      dTab = 'disp';
      const m = /建議<[/]span>([^<]*)</.exec(detailHTML());
      return m ? m[1] : '';
    };
    const only91 = (inc) => inc.need.every((g) => g.c.indexOf('91') >= 0);
    const bad = [];
    let nDead = 0, nOhca = 0, nStroke = 0;
    for (let t = 0; t < 30; t++) {
      for (const k of ['doa', 'doacrime', 'traumaohca', 'stroke']) {
        spawn({ k });
        const inc = S.inc[S.inc.length - 1];
        if (!inc || inc.k !== k) continue;
        const s = sug(inc);
        if (inc.pm.dead || k === 'doa') {
          nDead++;
          if (!only91(inc) || arrText(arrFor(inc)) !== '救護車×1') bad.push(k + ':dead:' + s);
        } else if (k === 'traumaohca') {
          nOhca++;
          if (arrKey(inc) !== '@ohca' || s !== 'OHCA 雙軌') bad.push(k + ':' + s);
        } else if (k === 'stroke') {
          nStroke++;
          if (s === 'BLS 救護' || !arrFor(inc).some((x) => x[0] === '91' && x[2])) bad.push(k + ':' + s);
        }
        S.inc = S.inc.filter((x) => x.id !== inc.id);
      }
    }
    arrEdit('stroke', 'add', '11');
    arrEdit('stroke', 'als', 0);
    const custom = arrCustom('stroke') && /幫浦車×1/.test(arrText(arrGet('stroke')));
    const saved = JSON.stringify(saveSnapshot().s.arr || {}).indexOf('stroke') >= 0;
    arrEdit('stroke', 'reset');
    const reset = !arrCustom('stroke');
    const note = /進行中的案件與在外車輛不會存入/.test(saveHTML());
    const ok = !bad.length && nDead > 0 && nOhca > 0 && nStroke > 0 && custom && saved && reset && note;
    return { ok, bad: bad.slice(0, 8), nDead, nOhca, nStroke, custom, saved, reset, note };
  })()`);
})();
check('22. ARR 適切性（明顯死亡一車、OHCA 雙軌、危急主訴 ALS）、自訂 ARR 存檔、存檔頁說明', arrCheck22.ok, arrCheck22);

// 23. 增聘派遣員自動指派公務勤務（不需開戰術畫面）；指定車種無待命時以相近車種代替
const dutyCheck23 = (() => {
  const s14 = createAppSandbox({ seed: 53 });
  return s14.run(`(() => {
    S.spawn = 999;
    S.dspawn = 999;
    S.inc = [];
    S.duties = [];
    S.cc.disp = 1;
    S.cc.dispOn = 1;
    for (let k = 0; k < 4 && !S.duties.length; k++) spawnDuty();
    const dd = S.duties[0];
    if (!dd) return { ok: false, why: 'no duty' };
    dd.code = '11';
    let t = 0;
    while (!dd.unit && t < 40) {
      step(0.5);
      t += 0.5;
    }
    const autoOk = !!dd.unit && dd.left > 0;
    // 沒有小型幫浦車待命時，公務改派幫浦車代替
    S.duties = [];
    spawnDuty();
    const d2 = S.duties[0];
    d2.code = '16';
    for (const u of S.units) if (u.code === '16' && u.st === 'idle') u.st = 'oos';
    const c = dutyCands(d2);
    const altOk = c.length > 0 && c[0].code === '11';
    // 暫停自動派遣時不代派
    S.duties = [];
    spawnDuty();
    const d3 = S.duties[0];
    S.cc.dispOn = 0;
    for (let k = 0; k < 40; k++) step(0.5);
    const pauseOk = !d3.unit;
    return { ok: autoOk && altOk && pauseOk, autoOk, t, altOk, pauseOk };
  })()`);
})();
check('23. 增聘派遣員自動指派公務勤務、相近車種代替、暫停時不代派', dutyCheck23.ok, dutyCheck23);

// 24. 管理暫停只在管理頁面真的看得到時生效（手機切分頁、開戰術畫面、關閉車庫都恢復時間）；歷史案件同一救護車只畫一個
const mgmtCheck24 = (() => {
  const s15 = createAppSandbox({ seed: 57 });
  return s15.run(`(() => {
    paused = false;
    mgmtRun = false;
    sel = HQ_ID;
    hqTab = 'sec';
    const heldHq = mgmtHeld();
    const wOrig = window.innerWidth;
    window.innerWidth = 400;
    mobTab = 'map';
    const mobMap = !mgmtHeld();
    mobTab = 'hq';
    const mobHq = mgmtHeld();
    window.innerWidth = wOrig;
    TAC.open = true;
    const tacOk = !mgmtHeld();
    TAC.open = false;
    sel = null;
    garageOn = true;
    const garHeld = mgmtHeld();
    garageClose();
    const garOk = !mgmtHeld();
    const t0 = S.t;
    for (let k = 0; k < 4; k++) step(0.5);
    const runs = S.t > t0;
    const ok = heldHq && mobMap && mobHq && tacOk && garHeld && garOk && runs;
    return { ok, heldHq, mobMap, mobHq, tacOk, garHeld, garOk, runs };
  })()`);
})();
// 歷史案件街道動畫：每次推入救護車角色前都先移除同一車的舊角色（避免前一趟離場動畫未跑完時同呼號出現兩次）
{
  // 醫療站程式拆成 tac-hist-med.js 與 tac-hist-medstn.js，兩個一起檢查
  const medSrc = ['tac-hist-med.js', 'tac-hist-medstn.js']
    .map((f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'tac', f), 'utf8'))
    .join('\n');
  const pushes = medSrc.split('H.routes.ambActors.push(').length - 1;
  const deduped = (
    medSrc.match(
      /ambActors = H\.routes\.ambActors\.filter\(\(a\) => a\.uid !== u\.id\);\s*H\.routes\.ambActors\.push\(/g,
    ) || []
  ).length;
  mgmtCheck24.ambPush = pushes;
  mgmtCheck24.ambDedupe = deduped;
  mgmtCheck24.ok = mgmtCheck24.ok && pushes > 0 && deduped === pushes;
}
check(
  '24. 離開管理頁面（手機切分頁、戰術畫面、關閉車庫）即恢復時間；歷史案件同車不重複顯示',
  mgmtCheck24.ok,
  mgmtCheck24,
);

// 25. 時刻一致：民力出勤的「目前小時」與頂欄時鐘一致；跨午夜時鐘正常歸零、現場經過時間不回捲；滿 1 小時改 h:mm:ss
const clockCheck25 = (() => {
  const s16 = createAppSandbox({ seed: 61 });
  return s16.run(`(() => {
    const hrs = [];
    let hourOk = true;
    for (const t of [0, 45, 90, 180, 269, 271, 300, 359, 361]) {
      S.t = t;
      const h = civHourNow();
      hrs.push(gameClock() + '=' + h);
      if (h !== +gameClock().slice(0, 2)) hourOk = false;
    }
    S.t = 269.9;
    const before = gameClock();
    S.t = 270.1;
    const after = gameClock();
    const wrapOk = before === '23:59' && after === '00:00';
    const B = { ti: 260 };
    S.t = 280;
    const e1 = (S.t - B.ti) * TAC_RT;
    S.t = 290;
    const e2 = (S.t - B.ti) * TAC_RT;
    const monoOk = e2 > e1;
    const fmtOk = tacFmt(1830) === '30:30' && tacFmt(7830) === '2:10:30' && tacFmt(3600) === '1:00:00';
    const ok = hourOk && wrapOk && monoOk && fmtOk;
    return { ok, hourOk, wrapOk, before, after, monoOk, fmtOk, hrs: hrs.join(' ') };
  })()`);
})();
check('25. 時刻一致（民力時段與頂欄時鐘）、跨午夜不回捲、長時間現場以 h:mm:ss 顯示', clockCheck25.ok, clockCheck25);

// 26. 報地址方式比例：電桿／電箱／路燈編號以戶外案件為主，室內案件多半報門牌
const addrCheck26 = (() => {
  const s17 = createAppSandbox({ seed: 7 });
  return s17.run(`(() => {
    let n = 0, odd = 0, inN = 0, inOdd = 0, outN = 0, outOdd = 0;
    for (let i = 0; i < 1500; i++) {
      S.inc = [];
      spawn();
      for (const inc of S.inc) {
        n++;
        const o = inc.addrKind === 'pole' || inc.addrKind === 'lamp';
        if (o) odd++;
        const d = KIND[inc.k] || {};
        const out = !!d.road || !!d.wild || SPAWN_OUTDOOR.test(inc.k);
        if (out) { outN++; if (o) outOdd++; } else { inN++; if (o) inOdd++; }
      }
    }
    const rate = odd / n, inRate = inOdd / Math.max(1, inN), outRate = outOdd / Math.max(1, outN);
    const ok = n > 1000 && rate < 0.1 && inRate < 0.06 && outRate > inRate * 2;
    return { ok, n, rate: +rate.toFixed(3), inRate: +inRate.toFixed(3), outRate: +outRate.toFixed(3) };
  })()`);
})();
check('26. 報地址方式：電桿／路燈編號不過度常見、以戶外案件為主', addrCheck26.ok, addrCheck26);

// 27. 到場時間 KPI：跨區支援判定、每日結算影響評鑑與議會、議員質詢通知；成立分隊前效益預覽
const kpiCheck27 = (() => {
  const s18 = createAppSandbox({ seed: 7 });
  const stack = s18.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s18.run(`(() => {
    S.kpi = { rec: [], last: null };
    S.day = 3;
    // 跨區支援判定：案件在 A 分隊旁，首車來自 B 分隊
    const A = SPOT[0].x, bSi = 1;
    const inc = { k: 'ems', x: A[0], y: A[1], t0: 10, tArr: 0 };
    kpiOnArrive({ si: bSi }, inc);
    inc.tArr = 50;
    kpiRecord(inc);
    const r0 = S.kpi.rec[0];
    const crossOk = r0.c === 1 && r0.l === 1 && r0.h === kpiHome(A[0], A[1]) && r0.h !== bSi;
    // 前一天（第 2 天）大量逾時 → 扣評鑑與議會關係並點名最差轄區
    S.kpi.rec = [];
    for (let i = 0; i < 8; i++) S.kpi.rec.push({ d: 2, x: A[0], y: A[1], a: i < 6 ? 40 : 10, l: i < 6 ? 1 : 0, c: i < 3 ? 1 : 0, h: kpiHome(A[0], A[1]) });
    const rep0 = S.rep, pol0 = hazEnsure().rel.pol;
    kpiDaily();
    const L = S.kpi.last;
    const badOk = S.rep < rep0 && S.hz.rel.pol === pol0 && L.rate === 25 && L.worst && L.worst.si === kpiHome(A[0], A[1]);
    // 達成率高 → 加分
    S.day = 4;
    for (let i = 0; i < 8; i++) S.kpi.rec.push({ d: 3, x: A[0], y: A[1], a: 12, l: 0, c: 0, h: 0 });
    const rep1 = S.rep;
    kpiDaily();
    const goodOk = S.rep > rep1 && S.kpi.last.dRep > 0;
    // 件數太少不結算
    S.day = 5;
    const rep2 = S.rep;
    kpiDaily();
    const skipOk = S.kpi.last.skip === 1 && S.rep === rep2;
    // 成立分隊預覽：落在下一個分隊附近的案件會被算進新轄區
    const N = SPOT[S.nst].x;
    for (let i = 0; i < 3; i++) S.kpi.rec.unshift({ d: 5, x: N[0], y: N[1], a: 35, l: 1, c: 1, h: 0 });
    const P = kpiNewStationPreview();
    const prevOk = P && P.n === SPOT[S.nst].n && P.cases >= 3 && P.late >= 3 && P.budget > 0 && P.cost > 0 && (P.net <= 0 || P.payback > 0);
    const html = hqMgmtHTML();
    const htmlOk = html.includes('到場時間 KPI') && html.includes('預估每日淨收支') && html.includes('近 7 天新轄區案件');
    const ok = crossOk && badOk && goodOk && skipOk && prevOk && htmlOk;
    return { ok, crossOk, badOk, goodOk, skipOk, prevOk, htmlOk, P };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  // 議員質詢是每週週報，每日結算不跳質詢卡片
  r.noDailyToast = !cards.some((c) => c.children[0] && /議員質詢/.test(c.children[0].textContent));
  r.ok = r.ok && r.noDailyToast;
  return r;
})();
check('27. 到場時間 KPI（跨區判定、每日結算只動評鑑）與成立分隊效益預覽', kpiCheck27.ok, kpiCheck27);

// ============================================================
// 測試 28：家屬要求遠送（分隊作風、議員關心、貼文串聯）、回程加油、血汙報停清消、KPI 影響民意、分隊補助款
// ============================================================
const farCheck28 = (() => {
  const s28 = createAppSandbox({ seed: 9 });
  const stack = s28.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s28.run(`(() => {
    const R0 = globalThis.rng;
    const seq = (a) => { let i = 0; globalThis.rng = () => (i < a.length ? a[i++] : 0.5); };
    const amb = (si) => S.units.find((u) => u.si === si && isAmb(u) && !u.vol && !u.ma);
    const easy = SPOT.findIndex((p, i) => i < S.nst && farStAccept(i) > 0.5 && amb(i));
    const hard = SPOT.findIndex((p, i) => i < S.nst && farStAccept(i) < 0.5 && amb(i));
    S.emsFar = [];
    // 好說話的分隊＋議員服務處出面：同意遠送、改走較遠醫院、議會關係加分
    const u1 = amb(easy);
    pubEnsure();
    const pol0 = hazEnsure().rel.pol;
    const inc1 = { id: 99901, k: 'ems', pm: {}, fl: {}, addr: '測試路1號', log: [], t0: 0 };
    u1.hTo = undefined; u1.hcrit = 0;
    seq([0, 0, 0, 0, 0]);
    const yes = emsFarReq(u1, inc1);
    const nearH = hospFor(Math.round(u1.x), Math.round(u1.y), inc1).h;
    const acceptOk = yes && u1.hTo != null && HOSP[u1.hTo] !== nearH && toHosp(u1).h === HOSP[u1.hTo] && hazEnsure().rel.pol > pol0;
    // 同一案不再問第二次
    seq([0, 0, 0, 0, 0]);
    const onceOk = emsFarReq(amb(hard), inc1) === false;
    // 照規定的分隊：拒絕遠送，議員關心扣議會關係與民意
    const u2 = amb(hard);
    u2.hTo = undefined; u2.hcrit = 0;
    const inc2 = { id: 99902, k: 'ems', pm: {}, fl: {}, addr: '測試路2號', log: [], t0: 0 };
    const pol1 = hazEnsure().rel.pol, pub1 = S.pub.v;
    seq([0, 0, 0, 0.95, 0]);
    const no = emsFarReq(u2, inc2);
    const refuseOk = no === false && u2.hTo == null && hazEnsure().rel.pol < pol1 && S.pub.v < pub1;
    // 危急個案不會提出遠送
    const inc3 = { id: 99903, k: 'ems', pm: { als: 1 }, fl: {}, log: [], t0: 0 };
    seq([0, 0, 0, 0, 0]);
    const critOk = emsFarReq(amb(easy), inc3) === false && S.emsFar.length === 2;
    // 貼文與新聞串聯
    const st = opAnalyzeState();
    let thank = 0, blame = 0;
    for (let slot = 0; slot < 400; slot++) {
      const c = opPlayerComment(st, [], slot, new Set());
      if (c && /遠送|救護員|送/.test(c.text) && /感謝|謝謝/.test(c.text)) thank++;
      if (c && /沒同理心|不肯|不願意|態度很硬/.test(c.text)) blame++;
    }
    let news = 0;
    for (let slot = 0; slot < 40; slot++) {
      const n = opPlayerNews(st, [], slot);
      if (n && /遠送|拒送/.test(n.text)) news++;
    }
    const postOk = thank > 0 && blame > 0 && news > 0;
    // 血汙案件：送醫前標記，回隊報停清消
    const u3 = amb(easy);
    seq([0]);
    emsGoreMark(u3, { k: 'majortrauma', pm: {} });
    const marked = u3.gore === 1;
    seq([0]);
    const oosOk = unitGoreOos(u3) && u3.st === 'oos' && u3.oosReason === '清消' && u3.oosT > 0 && !u3.gore;
    seq([0]);
    emsGoreMark(u3, { k: 'ems', pm: {} });
    const goreOk = marked && oosOk && !u3.gore;
    // 回程加油：延後出發、每天最多一次
    const u4 = S.units.find((u) => u.code === '11');
    u4.st = 'back'; u4.turn = 0; u4.fuelD = undefined;
    seq([0, 0, 0]);
    unitBackFuel(u4, null);
    const t1 = u4.turn;
    u4.turn = 0;
    seq([0, 0, 0]);
    unitBackFuel(u4, null);
    const fuelOk = t1 >= 8 && u4.fuelD === S.day && u4.turn === 0 && /加油/.test(msg);
    globalThis.rng = R0;
    // KPI 結算影響民意
    S.kpi = { rec: [], last: null };
    S.day = 3;
    const A = SPOT[0].x;
    for (let i = 0; i < 8; i++) S.kpi.rec.push({ d: 2, x: A[0], y: A[1], a: 40, l: 1, c: 0, h: 0 });
    S.pub.v = 60;
    const polK = hazEnsure().rel.pol, repK = S.rep;
    kpiDaily();
    // 每日達成率只動評鑑，不動民意與議會關係（質詢改為週報）
    const dailyOk = S.pub.v === 60 && S.rep < repK && hazEnsure().rel.pol === polK;
    // 個案首車太晚到才當下扣民意；準時不加分
    const t0 = S.t;
    kpiOnArrive({ si: 0 }, { id: 99910, k: 'ems', pm: {}, t0: t0 - 20 });
    const onTimeOk = S.pub.v === 60;
    kpiOnArrive({ si: 0 }, { id: 99911, k: 'ems', pm: {}, t0: t0 - 70 });
    const kpiPubOk = dailyOk && onTimeOk && S.pub.v < 60 && (S.pub.why['到場太慢'] || 0) < 0;
    // 分隊補助款
    const bonusOk = ECON.stBonus >= 75 && ECON.capPerSt >= ECON.stBonus;
    const ok = acceptOk && onceOk && refuseOk && critOk && postOk && goreOk && fuelOk && kpiPubOk && bonusOk;
    return { ok, acceptOk, onceOk, refuseOk, critOk, postOk, thank, blame, news, goreOk, fuelOk, kpiPubOk, bonusOk, easy, hard };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some((c) => c.children[0] && /議員關心/.test(c.children[0].textContent));
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '28. 家屬要求遠送、議員關心與貼文、回程加油、血汙報停清消、KPI 只動評鑑／太晚到扣民意、分隊補助款',
  farCheck28.ok,
  farCheck28,
);

// ============================================================
// 測試 29：議會質詢週報（表揚／質詢三選一／逾期／承諾兌現與跳票）、特別預算、評鑑淡化、日常預算縮緊
// ============================================================
const councilCheck29 = (() => {
  const s29 = createAppSandbox({ seed: 11 });
  const stack = s29.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s29.run(`(() => {
    pubEnsure();
    const H = hazEnsure();
    const A = SPOT[0].x, hA = kpiHome(A[0], A[1]);
    const fill = (lo, hi, lateEach) => {
      S.kpi = { rec: [], last: null };
      for (let d = lo; d <= hi; d++)
        for (let i = 0; i < 4; i++) S.kpi.rec.push({ d, x: A[0], y: A[1], a: i < lateEach ? 50 : 20, l: i < lateEach ? 1 : 0, c: 0, h: hA });
    };
    // 第 8 天換日：結算第 1～7 天；達成率 50% → 質詢、三個選項
    S.council = null;
    fill(1, 7, 2);
    S.day = 8; S.rep = 100; H.rel.pol = 50;
    councilDaily();
    const C = S.council, R = C.cur;
    const badOk = R && !R.good && R.rate === 50 && R.late === 14 && R.worst && R.worst.si === hA && R.due === 10;
    const html = hqMgmtHTML();
    const htmlOk = html.includes('議會週報') && html.includes('data-cwk="st"') && html.includes('data-cwk="rpt"') && html.includes('data-cwk="no"');
    // 承諾增設分隊：議會 +2；期限內成立 → 兌現
    councilAnswer('st');
    const promOk = R.ans === 'st' && H.rel.pol === 52 && C.promise && C.promise.n === S.nst + 1 && C.promise.due === 22;
    const answeredTwice = councilAnswer('no') === false;
    S.nst++;
    S.day = 9;
    const rep9 = S.rep;
    councilDaily();
    const keptOk = !C.promise && H.rel.pol === 55 && S.rep > rep9;
    S.nst--;
    // 下一週：未回應逾期 → 自動低調帶過；承諾跳票
    fill(8, 14, 2);
    S.day = 15; H.rel.pol = 50;
    councilDaily();
    C.promise = { n: S.nst + 1, due: 15, day: 1 };
    S.day = 18; const pub0 = S.pub.v;
    councilDaily();
    const lapseOk = C.cur.ans === 'no' && !C.promise && H.rel.pol === 50 - 4 - 8 && S.pub.v < pub0;
    // 政績報告：評鑑 120 以上才說得動議員
    fill(15, 21, 2);
    S.day = 22; S.rep = 125; H.rel.pol = 50;
    councilDaily();
    const repB = S.rep;
    councilAnswer('rpt');
    const rptOk = S.rep === repB - 5 && H.rel.pol === 52;
    // 達標週報：表揚、特別預算 ×1.25
    fill(22, 28, 0);
    S.day = 29; H.rel.pol = 50;
    councilDaily();
    const goodOk = C.cur.good === 1 && C.cur.ans === 'praise' && H.rel.pol === 52;
    // 特別預算：評鑑不足不能提案；夠了耗用評鑑換經費；冷卻
    S.rep = 120;
    const q0 = spbQuote();
    S.rep = 160;
    const q1 = spbQuote();
    const m0 = S.money;
    const did = spbRequest();
    const spbOk = !q0.ok && /評鑑需達/.test(q0.why) && q1.ok && q1.praise === 1.25 && did && S.money === m0 + q1.amt && S.rep === 135 && !spbQuote().ok && spbQuote().wait === 7 && spbRequest() === false;
    const acctHtml = hqAcctHTML();
    const acctOk = acctHtml.includes('data-spbud="1"') && acctHtml.includes('特別預算');
    // 評鑑淡化：高於 100 的部分每天淡化 10%
    S.council.cur = null; S.day = 30; S.rep = 200;
    councilDaily();
    const fadeOk = Math.abs(S.rep - 190) < 1e-9;
    S.rep = 80; councilDaily();
    const noFadeLow = S.rep === 80;
    // 日常預算縮緊：評鑑係數上限 1.35、基本額度上限 600；開辦期起點 380、前 20 天每天 +4、第 21 天後每天 +1
    const econOk = econRepFactor(300) === 1.35 && econDailyBudget(400, 100, NST0).base === 600 && econDailyBudget(1, 100, NST0).base === 380 && econDailyBudget(16, 100, NST0).base === 440 && econDailyBudget(41, 100, NST0).base === 480 &&
      // 制度內超勤費市府分擔 40%，局內只付 60%；補休不花錢
      Math.abs(hrOtLocal('full') - hrTotals().staff * hrOtPerDay() * HR_OT_RATE * HR_OT.full.pay * 0.6) < 1e-6 && hrOtLocal('comp') === 0;
    const ok = badOk && htmlOk && promOk && answeredTwice && keptOk && lapseOk && rptOk && goodOk && spbOk && acctOk && fadeOk && noFadeLow && econOk;
    return { ok, badOk, htmlOk, promOk, answeredTwice, keptOk, lapseOk, rptOk, goodOk, spbOk, q1, acctOk, fadeOk, noFadeLow, econOk };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some(
    (c) => /warn/.test(c.className) && c.children[0] && /議會質詢週報/.test(c.children[0].textContent),
  );
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '29. 議會質詢週報（表揚、三選一回應、逾期、承諾兌現／跳票）、特別預算、評鑑淡化、日常預算縮緊',
  councilCheck29.ok,
  councilCheck29,
);

// ============================================================
// 測試 30：追加案類（無意義電話＋派遣員研判、酒醉路倒、高鐵／機場轉報待命、收容人戒護、鋰電池復燃、
//          救溺未尋獲轉岸際搜索＋提早結束議員關切、出勤車禍現場傷者與士氣）
// ============================================================
const newKindsCheck30 = (() => {
  const s30 = createAppSandbox({ seed: 7 });
  const stack = s30.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s30.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) { const ax = c[0] + d[0], ay = c[1] + d[1]; if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; } }
      if (cPos) break;
    }
    const mk = (k) => { const inc = makeInc(k, cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} }); return inc; };
    const ks = ['rant', 'szawake', 'fakesick', 'misdial', 'drunkdown', 'hsrmed', 'apmed', 'inmate', 'scrapfire', 'joss', 'shore', 'ucrash'];
    // 1) 資料完整：病況池對得到主訴、受理紀錄有地址、救護類有主訴
    const poolOk = ks.every((k) => (KIND[k].ccPool || []).every(([im]) => medIdxByImp(im) >= 0));
    const built = ks.map(mk);
    const logOk = built.every((inc) => inc.log.some((e) => e.addrLine));
    const ccOk = built.filter((inc) => KIND[inc.k].cls === '救護').every((inc) => inc.pm.cc !== undefined);
    const wOk = KIND_W.shore === 0 && KIND_W.ucrash === 0 && KIND_W.drunkdown > 0 && POOL.airport[3].includes('apmed');
    // 2) 增聘派遣員協助研判
    S.cc.disp = 2;
    const hinted = mk('rant');
    const hintOk = hinted.log.some((e) => /派遣員協助研判/.test(e.s)) && !!hinted.pm.dispHint;
    // 3) 無意義電話到場：改為簽署拒送，救護車不後送
    S.inc = [];
    const ns = mk('rant');
    ns.pm.ns = 1;
    const amb = S.units.find((u) => isAmb(u) && u.st === 'idle');
    amb.inc = ns.id; amb.st = 'go'; amb.x = ns.ax; amb.y = ns.ay;
    reindex();
    arrive(amb);
    const noTxOk = ns.pm.noTx === 1 && !ns.phs.includes('到院交接') && ns.nm === KIND.rant.n;
    release(ns, 1);
    const homeOk = amb.st !== 'hosp' && amb.st !== 'give';
    // 4) 回撥查證可確認失智長者無需救護（免派車）
    let cbClose = 0;
    for (let i = 0; i < 12; i++) { const m = mk('misdial'); m.pm.ns = 1; if (nsCallback(m).closePrank) cbClose++; }
    const cbOk = cbClose > 0 && cbClose < 12;
    // 5) 高鐵行控轉報只在高鐵站進線
    S.inc = [];
    const h = lmkSpawn('hsrmed', true);
    const hsrOk = !!(h && /高鐵/.test(h.lm || ''));
    // 6) 救溺未尋獲 → 結案後成立岸際搜索
    S.inc = []; S.xq = [];
    const dr = mk('drown');
    dr.pm.swept = 1;
    caseXClose(dr);
    const queued = S.xq.some((q) => q.k === 'shore');
    S.t += 5;
    caseXStep();
    const sh = S.inc.find((i) => i.k === 'shore');
    const shoreOk = queued && !!sh && sh.log.some((e) => /岸際搜索/.test(e.s));
    // 7) 提早結束岸際搜索：扣評鑑，中等機率議員關切
    const H = hazEnsure();
    let polHit = 0, repOk = true;
    for (let i = 0; i < 10; i++) {
      const q = mk('shore');
      const r0 = S.rep, p0 = H.rel.pol;
      shoreQuit(q);
      if (S.rep !== r0 - 6) repOk = false;
      if (H.rel.pol < p0) polHit++;
    }
    const quitOk = repOk && polHit > 0 && polHit < 10 && !S.inc.some((i) => i.k === 'shore' && i !== sh);
    // 8) 戰術畫面：溺者被沖出下游
    const tB = { vtot: 2 }, tx = { vic: 1, drift: 1 };
    const tw = mk('drown');
    caseXSwept(tw, tB, tx);
    const sweptOk = tw.pm.swept === 1 && tB.vtot === 1 && tx.vic === 0;
    // 9) 鋰電池復燃與出勤車禍傷者
    S.xq = [];
    for (let i = 0; i < 12; i++) { const f = mk('scrapfire'); caseXClose(f); }
    const relOk = S.xq.some((q) => q.k === 'scrapfire') && S.xq.length < 12;
    S.xq = [];
    const m0 = hrEnsure().morale;
    const cu = S.units.find((u) => !isBoat(u.code));
    for (let i = 0; i < 6; i++) caseXCrash(cu, true);
    const crashOk = S.xq.some((q) => q.k === 'ucrash' || q.k === 'rtc') && Math.abs(hrEnsure().morale - (m0 - 6)) < 1e-6;
    const ok = poolOk && logOk && ccOk && wOk && hintOk && noTxOk && homeOk && cbOk && hsrOk && shoreOk && quitOk && sweptOk && relOk && crashOk;
    return { ok, poolOk, logOk, ccOk, wOk, hintOk, noTxOk, homeOk, cbOk, cbClose, hsrOk, shoreOk, quitOk, polHit, sweptOk, relOk, crashOk, m0, m1: hrEnsure().morale, xq: S.xq.map((q) => q.k) };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some((c) => c.children[0] && /議員關切/.test(c.children[0].textContent));
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '30. 追加案類：無意義電話（派遣員研判、拒送不後送、回撥免派）、高鐵轉報、岸際搜索與議員關切、鋰電池復燃、出勤車禍',
  newKindsCheck30.ok,
  newKindsCheck30,
);

// 31. 語言不通報案（三方通譯）、學校集體食物中毒、強風招牌掉落、颱風路樹封路
const newKindsCheck31 = (() => {
  const s31 = createAppSandbox({ seed: 11 });
  return s31.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) { const ax = c[0] + d[0], ay = c[1] + d[1]; if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; } }
      if (cPos) break;
    }
    const mk = (k, z) => makeInc(k, cPos.c, cPos.a, z || 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    // 1) 自然出現率：一般地區少、機場多；救護案嚴重度先遮住
    const emsK = Object.keys(KIND).filter((k) => KIND[k].cls === '救護' && !/^(ohca|doa|doacrime|birth)$/.test(k) && !KIND[k].call && !KIND[k].lmkOnly && !KIND[k].stby && !KIND[k].ns && !KIND[k].police);
    let nCity = 0, nAir = 0, first = null;
    for (let i = 0; i < 400; i++) {
      S.inc = [];
      const a = mk(emsK[i % emsK.length]);
      if (a.pm.lang) { nCity++; if (!first) first = a; }
      S.inc = [];
      if (mk(emsK[i % emsK.length], 'airport').pm.lang) nAir++;
    }
    const rateOk = nCity > 2 && nCity < 40 && nAir > nCity;
    // 2) 強制一件越南語救護案：紀錄是外語＋手機定位，護理師無法檢傷
    S.inc = [];
    S.cc.disp = 1;
    S.cc.nurse = 1; S.cc.nurseOn = 1;
    const ci = medIdxByImp('急性冠心症');
    const L1 = mk(emsK[0]);
    L1.pm.cc = ci >= 0 ? ci : L1.pm.cc; L1.pm.lang = { k: 'vi', who: '越南籍移工' }; L1.pm.unk = 1; L1.pm.alsH = 1; L1.pm.als = false; L1.nurseTriage = null;
    L1.log = mkLog(L1.k, KIND[L1.k], L1);
    caseXLog(L1, KIND[L1.k]);
    const logOk = L1.log.some((e) => e.addrLine) && L1.log.some((e) => /Cứu|Làm ơn/.test(e.s)) && L1.log.some((e) => /1955/.test(e.s));
    const triageBlk = evalNurseTriage(L1) === null;
    // 3) 轉接三方通譯：花時間、問出原話、嚴重度解開
    const left0 = L1.left;
    const m = langInterp(L1, false);
    const interpOk = !!m && L1.pm.langOk === 1 && L1.left === Math.max(1, left0 - 15) && L1.log.some((e) => /^（通譯）/.test(e.s)) && L1.pm.unk === 0 && L1.pm.als === true && langInterp(L1, false) === null;
    // 4) 英語＋增聘派遣員：直接問案
    S.cc.disp = 2;
    const L2 = mk(emsK[1]);
    L2.pm.lang = { k: 'en', who: '外籍旅客' }; L2.pm.langOk = 0; L2.pm.unk = 1; L2.pm.alsH = 0;
    L2.log = mkLog(L2.k, KIND[L2.k], L2);
    caseXLog(L2, KIND[L2.k]);
    const enOk = L2.pm.langOk === 1 && L2.log.some((e) => /英語問案/.test(e.s));
    // 5) 沒通譯就到場：比手畫腳，危急者請求 ALS
    S.inc = [];
    const L3 = mk(emsK[0]);
    L3.pm.cc = ci >= 0 ? ci : L3.pm.cc; L3.pm.lang = { k: 'th', who: '泰國籍移工' }; L3.pm.langOk = 0; L3.pm.unk = 1; L3.pm.alsH = 1; L3.pm.als = false; L3.req = null;
    const amb = S.units.find((u) => isAmb(u) && u.st === 'idle' && !u.tp);
    amb.inc = L3.id; amb.st = 'go'; amb.x = L3.ax; amb.y = L3.ay;
    reindex();
    arrive(amb);
    const revOk = L3.pm.langRev === 1 && L3.pm.unk === 0 && !!L3.req && L3.req.als === 1;
    // 6) 學校集體食物中毒：只在學校、到場回報人數與檢傷
    S.inc = [];
    const sf = lmkSpawn('schoolfood', true);
    let sfOk = false;
    if (sf) {
      const a2 = S.units.find((u) => isAmb(u) && u.st === 'idle');
      a2.inc = sf.id; a2.st = 'go'; a2.x = sf.ax; a2.y = sf.ay;
      reindex();
      arrive(a2);
      sfOk = sf.pm.sfN >= 12 && sf.pm.sfN <= 35 && LMK_KIND.edu.includes('schoolfood');
    }
    // 7) 強風招牌：拖太久會掉下來，部分砸傷路人
    S.inc = [];
    let hurt = 0, fell = 0;
    for (let i = 0; i < 16; i++) { const g = mk('signfall'); g.left = g.max * 0.5; }
    const ems0 = S.inc.map((g) => g.need.filter((x) => x.k === 'ems').length);
    caseXStep();
    S.inc.forEach((g, i) => { if (g.pm.fell) fell++; if (g.need.filter((x) => x.k === 'ems').length > ems0[i]) hurt++; });
    const signOk = fell === 16 && hurt > 0 && hurt < 16 && SDAY.typhoon.pool.some((p) => p[0] === 'signfall');
    // 8) 路樹倒塌封路：處理完才恢復車速
    S.inc = []; S.blk = {};
    const tr = mk('tree');
    const tks = Object.keys(S.blk).filter((k) => S.blk[k] === tr.id).map(Number);
    const slowOk = tks.length > 0 && cxRoadSlow(tks[0]) === 0.3;
    S.inc = [];
    const clearOk = cxRoadSlow(tks[0]) === 1 && S.blk[tks[0]] === undefined;
    const ok = rateOk && logOk && triageBlk && interpOk && enOk && revOk && sfOk && signOk && slowOk && clearOk;
    return { ok, nCity, nAir, rateOk, logOk, triageBlk, interpOk, enOk, revOk, sfOk, sfN: sf && sf.pm.sfN, signOk, fell, hurt, slowOk, clearOk };
  })()`);
})();
check(
  '31. 語言不通報案（三方通譯／英語問案／到場比手畫腳）、學校集體食物中毒、強風招牌掉落、颱風路樹封路',
  newKindsCheck31.ok,
  newKindsCheck31,
);

// 32. 因公受傷／因公死亡／因公殉職、EMT-P 養成難度與士氣、捐贈看民意
const lodEmsCheck32 = (() => {
  const s32 = createAppSandbox({ seed: 13 });
  return s32.run(`(() => {
    // 1) 職災分類：火場、救助、救生、救護（暴力案另計）
    const catOk = lodRiskCat({ k: 'mfire' }) === 'fire' && lodRiskCat({ k: 'swift' }) === 'water' && lodRiskCat({ k: 'shore' }) === 'water' &&
      lodRiskCat({ k: 'ems' }) === 'ems' && lodRiskCat({ k: 'brawl' }) === 'emsViol' && lodRiskCat({ k: 'psych' }) === 'emsViol';
    // 2) 三類傷亡立案：撫卹殉職 > 因公死亡 > 受傷；受傷車組報停
    const L = lodEnsure();
    const u = S.units.find((x) => x.st === 'idle' && !isAmb(x));
    const rep0 = S.rep;
    const cI = lodRiskHit(null, u, 'injury', '搬運病患下樓時腰部扭傷');
    const injOk = cI.kind === 'injury' && u.st === 'oos' && u.oosT > 100;
    const u2 = S.units.find((x) => x.st === 'idle' && !isAmb(x));
    const cD = lodRiskHit(null, u2, 'death', '出勤途中發生交通事故');
    const u3 = S.units.find((x) => x.st === 'idle' && !isAmb(x));
    const cL = lodRiskHit(null, u3, 'lodd', '下水救援時遭急流捲入殉職');
    const killOk = cD.kind === 'death' && cL.kind === 'lodd' && cL.baseComp > cD.baseComp && cD.baseComp > cI.baseComp &&
      L.tot.death === 1 && L.tot.lodd === 1 && S.rep === rep0 - 16;
    // 3) 因公死亡走完調查與裁示（撫卹選項）
    lodStartInv(cD.id, 'int');
    S.day += 1;
    lodDaily();
    const repOk = cD.st === 'report' && cD.report.opts.some((o) => /撫卹/.test(o.n)) && /因公死亡/.test(cD.report.summary);
    // 4) 風險倍率：士氣低落與過勞會放大
    const H = hrEnsure();
    const fi = { k: 'mfire', need: [{ n: 4 }] };
    H.morale = 80;
    const mHi = lodRiskMult(fi, 'fire', u);
    H.morale = 30;
    const mLo = lodRiskMult(fi, 'fire', u);
    const multOk = mLo > mHi * 1.3;
    // 5) 出勤嚴重車禍：約三成受傷、少數因公死亡
    let crashN = 0;
    const tot0 = L.tot.inj + L.tot.death;
    for (let i = 0; i < 300; i++) { const v = S.units[i % S.units.length]; v.st = 'go'; if (lodRiskCrash(v, true)) crashN++; v.st = 'idle'; }
    const crashOk = crashN > 60 && crashN < 150 && L.tot.inj + L.tot.death - tot0 === crashN && lodRiskCrash(u, false) === null;
    // 6) EMT-P 養成：最高訓練、士氣 80，30 天仍到不了 80；120 天才到頂尖（≥88）
    S.money = 1e7;
    const P = emsSkillEnsure();
    P.train = 4; P.skill = 50; H.morale = 80;
    for (let d = 0; d < 30; d++) emsSkillDaily();
    const sk30 = P.skill;
    for (let d = 0; d < 90; d++) emsSkillDaily();
    const sk120 = P.skill;
    // 同樣 30 天，士氣 50 進步慢很多，且上限 86
    P.skill = 50; H.morale = 50;
    for (let d = 0; d < 30; d++) emsSkillDaily();
    const sk30lo = P.skill;
    const capLo = emsSkillTarget() <= EMS_SKILL_TOP;
    const skillOk = sk30 > 65 && sk30 < 80 && sk120 >= 88 && sk30lo < sk30 - 8 && capLo;
    // 7) 跨縣市調動：士氣低出 > 入、走的是有能力的人；士氣高入 > 出、高分調入（含 EMT-P）
    const tpSum = () => S.tp.reduce((a, b) => a + (b || 0), 0);
    const xfRun = (m, days) => {
      let o = 0, i = 0, ot = 0, it = 0;
      for (let d = 0; d < days; d++) {
        H.morale = m;
        const r = hrXferDaily(H, hrTotals());
        o += r.out; i += r.in; ot += r.outTp; it += r.inTp;
      }
      return { o, i, ot, it };
    };
    hrXfEnsure(H);
    H.q = 60;
    for (const s of H.st) if (s) s.staff = Math.max(3, s.auth - 2);
    const tpLo0 = tpSum();
    const lo = xfRun(25, 10);
    const qLo = H.q;
    const loOk = lo.o > lo.i * 3 && lo.o >= 10 && qLo < 58.5 && tpSum() === tpLo0 - lo.ot;
    const tpHi0 = tpSum(), sk0 = emsSkillEnsure().skill;
    const hi = xfRun(85, 10);
    const hiOk = hi.i > hi.o * 3 && H.q > qLo + 1.5 && hi.it > 0 && tpSum() === tpHi0 + hi.it - hi.ot && emsSkillEnsure().skill > sk0;
    H.morale = 60;
    const R60 = hrXfRates(60);
    const eqOk = R60.out === R60.in && hrXfInQ(85) > hrXfInQ(40);
    const xfOk = loOk && hiOk && eqOk;
    H.morale = 80;
    // 8) 捐贈觸發率看民意
    const pe = pubEnsure();
    pe.v = 40; const dLo = econDonChance();
    pe.v = 90; const dHi = econDonChance();
    pe.v = 60; const dMid = econDonChance();
    S.rep = 300; const dRep = econDonChance();
    const donOk = dLo < 0.05 && dHi >= 0.74 && dMid > dLo && dMid < dHi && dRep === dMid;
    const ok = catOk && injOk && killOk && repOk && multOk && crashOk && skillOk && xfOk && donOk;
    return { ok, catOk, injOk, killOk, repOk, multOk, mHi, mLo, crashOk, crashN, skillOk, sk30, sk120, sk30lo, capLo, xfOk, lo, hi, qLo, q: H.q, loOk, hiOk, eqOk, donOk, dLo, dMid, dHi };
  })()`);
})();
check(
  '32. 因公受傷／因公死亡／因公殉職（戰略職災、車禍、撫卹）、EMT-P 養成難度與士氣積極度、跨縣市調動與素質、捐贈看民意',
  lodEmsCheck32.ok,
  lodEmsCheck32,
);

// 33) 士氣外化：低士氣倦怠行為（民意下降、負評）、高士氣暖心舉動（民意上升、好評）、為保護民眾受傷、駕駛穩定度
const moodCheck33 = (() => {
  const s33 = createAppSandbox({ seed: 21 });
  return s33.run(`(() => {
    const H = hrEnsure();
    const pe = pubEnsure();
    const pLo = hrMoodP(25), pMid = hrMoodP(60), pHi = hrMoodP(92);
    const pOk = pLo[0] > 0.2 && pLo[1] === 0 && pMid[0] === 0 && pMid[1] === 0 && pHi[1] > 0.2 && pHi[0] === 0;
    const run = (m, k, n, base) => {
      H.morale = m;
      const cnt = {};
      let neg = 0, pos = 0;
      for (let i = 0; i < n; i++) {
        S.t += 1;
        const r = hrMoodClose({ id: base + i, k, nm: '測試', addr: '中山路' + i + '號', pm: {}, left: 50, max: 100 });
        if (!r) continue;
        cnt[r.k] = (cnt[r.k] || 0) + 1;
        if (r.pos) pos++; else neg++;
      }
      return { cnt, neg, pos };
    };
    // 低士氣：倦怠外化，民意下降，社群出現負評
    opinionReset();
    pe.v = 60;
    const lo = run(25, 'ems', 300, 91000);
    const pubLo = pe.v;
    const cmLo = opinionComments();
    const loCmt = cmLo.find((c) => c.mood === 'neg' && !c.text.includes('{a}'));
    const loOk = lo.neg > 40 && lo.pos === 0 && Object.keys(lo.cnt).length >= 6 && lo.cnt.cold > 0 && !lo.cnt.mess && pubLo < 55 && Boolean(loCmt);
    // 非救護案不會出現「對病患家屬冷漠」
    const loFire = run(25, 'mfire', 200, 92000);
    const fireNoCold = !loFire.cnt.cold && !loFire.cnt.rough && !loFire.cnt.mock && loFire.cnt.mess > 0 && loFire.neg > 20;
    // 高士氣：暖心舉動，民意上升，社群出現好評
    opinionReset();
    pe.v = 60;
    const hi = run(92, 'ems', 300, 93000);
    const pubHi = pe.v;
    const cmHi = opinionComments();
    const hiCmt = cmHi.find((c) => c.mood === 'pos' && !c.text.includes('{a}'));
    const hiOk = hi.pos > 40 && hi.neg === 0 && Object.keys(hi.cnt).length >= 6 && !hi.cnt.pet && pubHi > 65 && Boolean(hiCmt);
    const catchRun = run(92, 'psych', 200, 94000);
    const catchOk = catchRun.cnt.catch > catchRun.pos * 0.4 && catchRun.pos > 20;
    // 危機案倦怠時會說教；語言不通案熱忱時會用翻譯 App 安撫
    const lecRun = run(25, 'psych', 200, 94500);
    const langRun = (() => {
      H.morale = 92;
      let tr = 0;
      for (let i = 0; i < 200; i++) {
        const r = hrMoodClose({ id: 94800 + i, k: 'ems', nm: '測試', addr: '五福路', pm: { lang: { k: 'en' } } });
        if (r && r.k === 'translate') tr++;
      }
      return tr;
    })();
    const specialOk = lecRun.cnt.lecture > 10 && langRun > 10;
    // 中間士氣：沒有外化行為
    const mid = run(60, 'ems', 300, 95000);
    const midOk = mid.neg === 0 && mid.pos === 0;
    // 人事紀錄結算後歸零
    // 人事室不逐件記錄（局裡只能從網路輿論察覺）
    const takeOk = !('mood' in H) && typeof hrMoodTake === 'undefined';
    // 為保護民眾受傷：高士氣才有、民意上升、社群聲援
    opinionReset();
    H.morale = 92;
    pe.v = 60;
    let guardN = 0;
    for (let i = 0; i < 200; i++) if (hrMoodGuard({ id: 96000 + i, addr: '自由路' + i + '號' }, 'emsViol')) guardN++;
    const guardCmt = opinionComments().some((c) => c.mood === 'pos' && /集氣|擋在|受傷/.test(c.text));
    H.morale = 60;
    let guardMid = 0;
    for (let i = 0; i < 200; i++) if (hrMoodGuard({ id: 97000 + i, addr: '自由路' + i + '號' }, 'emsViol')) guardMid++;
    const guardOk = guardN > 50 && guardMid === 0 && pe.v > 60 && guardCmt;
    // 駕駛：低士氣車禍風險上升、高士氣下降
    H.morale = 30; const cLo = hrCrashMult();
    H.morale = 60; const cMid = hrCrashMult();
    H.morale = 92; const cHi = hrCrashMult();
    const crashOk = cLo > cMid && cHi < cMid && cHi >= cMid * 0.8 - 1e-9;
    const ok = pOk && loOk && fireNoCold && hiOk && catchOk && specialOk && midOk && takeOk && guardOk && crashOk;
    return { ok, pOk, loOk, lo, pubLo, fireNoCold, hiOk, hi, pubHi, catchOk, specialOk, lec: lecRun.cnt.lecture, langRun, midOk, takeOk, guardOk, guardN, guardMid, crashOk, cLo, cMid, cHi };
  })()`);
})();
check(
  '33. 士氣外化：低士氣倦怠（開車忽快忽慢、出氣、碎碎念、冷漠）與高士氣暖心（同理、接住人、為保護民眾受傷）反映在民意與網路評論',
  moodCheck33.ok,
  moodCheck33,
);

// 34) 勤一休一 20/4 為實務常態（超勤領滿士氣最高）；派遣員士氣影響應答語氣與自動派遣策略
const ccMoodCheck34 = (() => {
  const s34 = createAppSandbox({ seed: 22 });
  return s34.run(`(() => {
    const H = hrEnsure();
    // 1) 勤休：開局 20/4，勤一休一 20/4＋全額超勤的士氣目標最高
    const tgt = (rot, rest, ot) => { H.rot = rot; H.rest = rest; H.ot = ot; return hrMoraleTarget().t; };
    const t14 = tgt('d1', 4, 'full'), t18 = tgt('d1', 8, 'full'), t24 = tgt('d2', 4, 'full'), t28 = tgt('d2', 8, 'full'), t14c = tgt('d1', 4, 'comp');
    tgt('d1', 4, 'full');
    const restOk = S.hr.rest === 4 && t14 >= 76 && t14 > t18 + 8 && t14 > t24 + 10 && t14 > t28 && t14 > t14c + 10;
    // 2) 派遣員士氣分級、進線壓力
    S.inc = [];
    H.morale = 30; const tBurn = ccMoodTier();
    H.morale = 60; const tStd = ccMoodTier();
    H.morale = 80; const tWarm = ccMoodTier();
    for (let i = 0; i < 12; i++) S.inc.push({ id: 99000 + i, k: 'ems', pm: {}, log: [], t0: S.t });
    const loadPen = ccLoadPen();
    const tLoaded = ccMoodTier();
    S.inc = [];
    const tierOk = tBurn === 'burn' && tStd === 'std' && tWarm === 'warm' && loadPen >= 10 && tLoaded === 'std';
    // 3) 派遣策略
    const f3 = { calls: 3 }, f5 = { calls: 5 };
    const lvOk = ccFireLv(f3, 30) === 1 && ccFireLv(f5, 30) === 1 && ccFireLv(f3, 60) === 1 && ccFireLv(f5, 60) === 2 && ccFireLv(f3, 80) === 2;
    const paceOk = ccPaceMult(30) > 1.3 && ccPaceMult(60) === 1 && ccPaceMult(80) < 1;
    const fresh = { t0: S.t };
    const notifyOk = !ccNotifyReady(fresh, 30) && ccNotifyReady(fresh, 60) && ccNotifyReady({ t0: S.t - 30 }, 30) && !ccRefillOk(30) && ccRefillOk(80);
    // 4) 應答語氣：倦怠冷淡（扣民意、負評），熱忱安撫（加民意、好評）
    const pe = pubEnsure();
    const toneRun = (m, base) => {
      H.morale = m; pe.v = 60; opinionReset();
      let n = 0;
      for (let i = 0; i < 200; i++) {
        S.t += 1;
        const inc = { id: base + i, k: 'ems', addr: '中正路' + i + '號', pm: {}, log: [{ w: '台', s: '119', t: 0 }], t0: S.t };
        if (ccMoodLog(inc)) n++;
      }
      return { n, pub: pe.v, cm: opinionComments() };
    };
    const lo = toneRun(25, 99100);
    const hi = toneRun(85, 99400);
    const mid = toneRun(60, 99700);
    const toneOk = lo.n > 70 && lo.pub < 60 && lo.cm.some((c) => c.mood === 'neg' && /119|派遣員|報案/.test(c.text)) &&
      hi.n > 50 && hi.pub > 60 && hi.cm.some((c) => c.mood === 'pos' && /派遣員|119/.test(c.text)) && mid.n === 0;
    const replyOk = ccNoteReply('第一分隊', 30).length < ccNoteReply('第一分隊', 60).length && /辛苦/.test(ccNoteReply('第一分隊', 80));
    // 5) DA-CPR：熱忱比倦怠更容易說服報案人
    const daRun = (m) => {
      H.morale = m;
      let ok = 0;
      for (let i = 0; i < 400; i++) if (emsDaCpr({ t0: S.t, log: [], pm: { ohca: 1 } }, '')) ok++;
      return ok / 400;
    };
    const daLo = daRun(25), daHi = daRun(85);
    const daOk = daHi - daLo > 0.15;
    H.morale = 70;
    const ok = restOk && tierOk && lvOk && paceOk && notifyOk && toneOk && replyOk && daOk;
    return { ok, restOk, t14, t18, t24, t28, t14c, tierOk, loadPen, lvOk, paceOk, notifyOk, toneOk, lo: { n: lo.n, pub: lo.pub }, hi: { n: hi.n, pub: hi.pub }, midN: mid.n, replyOk, daOk, daLo, daHi };
  })()`);
})();
check(
  '34. 勤一休一 20/4 實務常態（超勤領滿士氣最高）；派遣員士氣影響應答語氣、DA-CPR 說服力與自動派遣策略',
  ccMoodCheck34.ok,
  ccMoodCheck34,
);

// 35) 局長任期制：年度施政目標、年終考核（用多少編多少、結餘繳回）、議會凍結與員額刪減、續聘／未續聘
const termCheck35 = (() => {
  const s35 = createAppSandbox({ seed: 23 });
  return s35.run(`(() => {
    S.day = 1;
    const T = termEnsure();
    const M = TERM_MAYORS[T.mayor];
    const gs0 = termGoalState(T);
    const pickOk = gs0.length === 3 && T.y.goals[0] === M.pref && new Set(T.y.goals).size === 3 && termDaysLeft(T) === TERM_YR - 1;
    const rel = hazEnsure().rel;
    const yearEnd = (setup) => {
      S.day = T.y.d0 + TERM_YR;
      setup();
      return termReview(T);
    };
    // 1) 囤錢：收入高、幾乎沒支出 → 執行率低、結餘繳回、明年預算縮編
    rel.pol = 50;
    S.cc.disp = 2;
    const r1 = yearEnd(() => {
      T.y.acct0 = {};
      S.acct = { days: [], tot: { budget: 12000, veh: -1500 } };
      S.money = 30000;
    });
    const hoardOk = r1.exec < 20 && r1.ret > 5000 && S.money < 30000 && T.budMul < 1 && !r1.cut && T.yr === 2;
    const mulLow = T.budMul;
    // 2) 用在刀口上：執行率 100% → 明年預算回升
    const r2 = yearEnd(() => {
      T.y.acct0 = {};
      S.acct = { days: [], tot: { budget: 12000, veh: -9000, maint: -3000 } };
      S.money = 1000;
    });
    const spendOk = r2.exec >= 100 && r2.ret === 0 && T.budMul > mulLow + 0.15;
    // 3) 年度預算係數反映在每日公務預算
    T.budMul = 0.8;
    const g08 = econDailyBudget(5, 100, S.nst);
    T.budMul = 1;
    const g10 = econDailyBudget(5, 100, S.nst);
    const budOk = g08.yrFac === 0.8 && g08.gross < g10.gross && g10.bld === S.nst * ECON.bldUpkeep && g10.net === g10.gross - g10.upkeep - g10.bld;
    // 4) 議會關係過低：特別預算凍結、年終刪減員額
    S.rep = 200;
    rel.pol = 10;
    const q = spbQuote();
    const freezeOk = !q.ok && /凍結/.test(q.why);
    const r3 = yearEnd(() => {
      rel.pol = 10;
      S.money = 0;
    });
    const cutOk = /派遣員/.test(r3.cut) && S.cc.disp === 1 && T.yr === 4;
    rel.pol = 50;
    // 5) 第 4 年度：累計達成太少 → 未續聘、遊戲結束
    const snap = JSON.stringify(T);
    T.met = 0;
    pubEnsure().v = 40;
    const r4 = yearEnd(() => {});
    const outOk = r4.end === 'out' && S.over === true && !!T.out && /未續聘/.test(termOverTitle()) && /任期/.test(msg);
    // 6) 累計達成夠多 → 換新市長續聘，任期重新起算
    S.term = JSON.parse(snap);
    S.over = false;
    const T2 = S.term;
    T2.met = 12;
    const oldMayor = T2.mayor;
    S.day = T2.y.d0 + TERM_YR;
    termDaily();
    const stayOk = T2.n === 2 && T2.yr === 1 && T2.met === 0 && T2.mayor !== oldMayor && !S.over && T2.y.goals[0] === TERM_MAYORS[T2.mayor].pref;
    // 7) 秘書室介面與主秘提醒
    S.day = T2.y.d0 + TERM_YR - 2;
    pubEnsure().v = 0;
    rel.pol = 0;
    const html = hqTermHTML();
    const hint = termChiefHint();
    const uiOk = /施政目標/.test(html) && /年度預算係數/.test(html) && /考核/.test(hint) && /年度考核/.test(secChiefSay().h);
    const ok = pickOk && hoardOk && spendOk && budOk && freezeOk && cutOk && outOk && stayOk && uiOk;
    return { ok, pickOk, hoardOk, r1: { exec: r1.exec, ret: r1.ret, mul: r1.mul }, spendOk, r2: { exec: r2.exec, mul: r2.mul }, budOk, freezeOk, cutOk, outOk, stayOk, uiOk, hint };
  })()`);
})();
check(
  '35. 局長任期制：年度施政目標、年終考核（用多少編多少、結餘繳回）、議會關係過低凍結特別預算與刪減員額、續聘／未續聘',
  termCheck35.ok,
  termCheck35,
);

// 36) 分階段開放：局本部科室依天數分四階段開放、有待辦提前開放、可提前或全部開放；只影響介面
const stageCheck36 = (() => {
  const s36 = createAppSandbox({ seed: 24 });
  return s36.run(`(() => {
    const testAll = stageLv() === STAGES.length;
    stageSetAll(false);
    S.day = 1;
    const lv1 = stageLv();
    const lock1 = !stageLocked('cc') && !stageLocked('sec') && stageLocked('acct') && stageLocked('hr') && stageLocked('ems') && stageLocked('civil');
    hqTab = 'ems';
    const html1 = hqHTML();
    const pageOk = /🔒/.test(html1) && /提前開放第 3 階段/.test(html1) && /全部開放/.test(html1);
    const chief1 = /歡迎上任/.test(secChiefSay().h);
    const guideStep = GUIDE_STEPS.find((g) => /預立醫囑/.test(g.t));
    const guideOk = !!guideStep && guideStep.done();
    S.day = 6;
    stageDaily();
    const lv2 = stageLv();
    const lock2 = !stageLocked('acct') && !stageLocked('mgmt') && !stageLocked('rescue') && !stageLocked('insp') && stageLocked('ems') && S.stageSeen === 2;
    const chief2 = /第 2 階段/.test(secChiefSay().h);
    // 有待辦的科室提前開放，待辦處理完也不再鎖回去
    S.fi = S.fi || {};
    S.fi.cases = S.fi.cases || [];
    const fc = { st: 'open' };
    S.fi.cases.push(fc);
    const early = !stageLocked('prev') && !!(S.stageOpen && S.stageOpen.prev);
    S.fi.cases.splice(S.fi.cases.indexOf(fc), 1);
    const stays = !stageLocked('prev') && stageLocked('civil');
    // 提前開放第 3 階段
    stageAct('3');
    const up3 = stageLv() === 3 && !stageLocked('ems') && stageLocked('civil');
    S.day = 31;
    const lv4 = stageLv() === 4 && !stageLocked('civil');
    // 全部開放（存在瀏覽器）
    S.day = 1;
    S.stageUp = 0;
    S.stageOpen = {};
    stageAct('all');
    const allOk = stageLv() === 4 && !stageLocked('civil') && localStorage.getItem('hcfb.stage') === 'all' && /改回分階段/.test(stageSecHTML());
    const ok = testAll && lv1 === 1 && lock1 && pageOk && chief1 && guideOk && lv2 === 2 && lock2 && chief2 && early && stays && up3 && lv4 && allOk;
    return { ok, testAll, lv1, lock1, pageOk, chief1, guideOk, lv2, lock2, chief2, early, stays, up3, lv4, allOk };
  })()`);
})();
check('36. 分階段開放：局本部依天數分四階段開放、有待辦提前開放、可提前或全部開放', stageCheck36.ok, stageCheck36);

// 37) 外部協作默契：合作累積（每日上限、越熟越慢）、久未合作生疏、聯合演練、默契影響警方到場／斷電／交接時間
const syncCheck37 = (() => {
  const s37 = createAppSandbox({ seed: 25 });
  return s37.run(`(() => {
    S.sync = null;
    const Y = syncEnsure();
    const startOk = Object.keys(SYNC_AG).every((k) => Y[k].v === SYNC_START) && syncMult('pol') === 1 && Math.abs(syncErMult() - 1) < 1e-9;
    // 1) 實際合作累積，每天有上限
    for (let i = 0; i < 50; i++) syncOp('pol');
    const capOk = Math.abs(Y.pol.v - (SYNC_START + SYNC_DAY_CAP)) < 0.01 && syncMult('pol') < 1;
    S.day += 1;
    syncOp('pol');
    const nextDay = Y.pol.v > SYNC_START + SYNC_DAY_CAP;
    // 2) 久未合作生疏，但不低於下限
    const v0 = Y.tpc.v;
    S.day += 5;
    syncDaily();
    const decayOk = Y.tpc.v < v0;
    Y.tpc.v = SYNC_FLOOR;
    syncDaily();
    const floorOk = Y.tpc.v === SYNC_FLOOR && syncMult('tpc') > 1;
    // 3) 聯合演練：花錢、冷卻
    S.money = 5000;
    const m0 = S.money, e0 = Y.epa.v;
    const d1 = syncDrill('epa');
    const d2 = syncDrill('epa');
    const drillOk = d1 && !d2 && Y.epa.v === e0 + SYNC_DRILL.gain && S.money === m0 - SYNC_AG.epa.cost && /天後/.test(syncDrillQuote('epa').why);
    // 4) 默契影響警方到場預估
    const polT = (v) => {
      Y.pol.v = v;
      rngSeed(77);
      const inc = { id: 99901, k: 'fire', pol: 0, log: [], t0: S.t, pm: {} };
      callPol(inc);
      return { t: inc.polT, log: inc.log.map((l) => l.s).join('|') };
    };
    const lo = polT(10), hi = polT(95);
    const polOk = lo.t > hi.t * 1.4 && /窗口/.test(lo.log) && !/窗口/.test(hi.log);
    // 5) 到院交接
    Y.er.v = 0;
    const er0 = syncErMult();
    Y.er.v = 100;
    const er1 = syncErMult();
    const erOk = er0 > 1.1 && er1 < 0.9;
    // 6) 介面
    const html = syncHTML();
    const uiOk = /外部協作默契/.test(html) && /聯合演練/.test(html) && /毒化災應變隊/.test(html) && /各急診/.test(html) && /不熟|流程/.test(html);
    const ok = startOk && capOk && nextDay && decayOk && floorOk && drillOk && polOk && erOk && uiOk;
    return { ok, startOk, capOk, nextDay, decayOk, floorOk, drillOk, polOk, lo, hi: hi.t, erOk, er0, er1, uiOk };
  })()`);
})();
check(
  '37. 外部協作默契：合作累積、久未合作生疏、聯合演練，默契影響警方到場、斷電、到院交接（低默契＝較慢，不是不配合）',
  syncCheck37.ok,
  syncCheck37,
);

// 38) 警車閃燈模式多樣化＋SUV 型警車
const polCarCheck38 = (() => {
  const s38 = createAppSandbox({ seed: 26 });
  return s38.run(`(() => {
    const modes = new Set();
    for (let id = 0; id < 20; id++) modes.add(polFlashMode(id, false));
    const parked = new Set();
    for (let id = 0; id < 20; id++) parked.add(polFlashMode(id, true));
    const modeOk = modes.size >= 5 && parked.has('cruise') && !modes.has('cruise');
    const frameOk = Object.keys(POL_FLASH).every((k) => POL_FLASH[k][2].every((f) => f.length === 4));
    // 每種模式在一個週期內都有亮有滅，且不同模式的亮滅序列不同
    const sig = {};
    const varyOk = Object.keys(POL_FLASH).every((k) => {
      const seen = new Set();
      for (let i = 0; i < 40; i++) seen.add(tacPolFlashSegs(k, i * 0.031).join(''));
      sig[k] = [...seen].sort().join(',');
      return seen.size >= 2;
    });
    const distinct = new Set(Object.values(sig)).size === Object.keys(POL_FLASH).length;
    // SUV 與轎車都能繪製（含停車警戒的尾門爆閃）
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');
    let drawOk = true;
    try {
      for (const v of ['sedan', 'suv']) for (const b of [0, 1]) tacRtfCar(g, 'patrol', 60, 24, 0, 0, 5, 0, v, b);
      tacRtfCar(g, 'patrol', 60, 24, 0, 0, 2, 0);
      for (const v of ['police', 'cib', undefined]) for (const d of [0, 1]) tacRtfCar(g, 'swat', 70, 26, 0, d, 3, 0, v, 0);
    } catch (e) {
      drawOk = String(e);
    }
    const livOk = tacPolVanLivery(1) !== tacPolVanLivery(2) && tacPolVanLivery(1, 'police') === 'police' && tacPolVanLivery(2, 'cib') === 'cib';
    const ok = modeOk && frameOk && varyOk && distinct && drawOk === true && livOk;
    return { ok, modes: [...modes], modeOk, frameOk, varyOk, distinct, drawOk, livOk };
  })()`);
})();
check(
  '38. 警車閃燈模式多樣化（紅藍交替、四連閃、左右雙閃、掃描、同閃、停車巡邏警戒）＋SUV 型警車＋霹靂小組廂型車兩種塗裝',
  polCarCheck38.ok,
  polCarCheck38,
);

// 39) 工作犬俯視圖：特搜搜救犬（瓦礫嗅聞、趴下吠叫示警）＋警犬隊偵爆犬（防爆現場二次爆裂物搜索）
const k9Check39 = (() => {
  const s39 = createAppSandbox({ seed: 27 });
  return s39.run(`(() => {
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');
    let drawOk = true;
    try {
      for (const kind of ['sar', 'eod'])
        for (const pose of ['', 'sniff', 'sit', 'down']) tacK9Dog(g, 5, { kind, pose, step: 0.5, t: 1, bark: pose === 'down' });
      tacK9EodTeam(g, [50, 50], 0.4, 1);
      tacK9EodTeam(g, [50, 50], 1, 1);
    } catch (e) {
      drawOk = String(e);
    }
    // 搜救犬：生命探測中在目標周圍嗅聞、進度過八成趴下吠叫；平時隨隊坐在身側
    const sn = tacK9SarPos([0, 0], 0, [100, 100], 5, 1, 0.3, false, 0);
    const al = tacK9SarPos([0, 0], 0, [100, 100], 5, 1, 0.9, false, 0);
    const hl = tacK9SarPos([0, 0], 0, null, 5, 1, null, false, 0);
    const posOk =
      sn.pose === 'sniff' && Math.hypot(sn.x - 100, sn.y - 100) <= 16 && al.pose === 'down' && al.bark && hl.pose === 'sit' && Math.hypot(hl.x, hl.y) < 15;
    // 只有特搜帶犬，且只在瓦礫／山搜現場；火場室內不帶
    const Bf = { W: 1, cells: [{ f: 0, c: 0, rub: 0 }], sq: [] }, Br = { W: 1, cells: [{ f: 0, c: 0, rub: 1 }], sq: [] };
    const onOk =
      tacK9SarOn(Br, { usar: 1, f: 0, c: 0, task: 'idle' }) &&
      !tacK9SarOn(Bf, { usar: 1, f: 0, c: 0, task: 'attack' }) &&
      !tacK9SarOn(Br, { ty: 'resc', f: 0, c: 0, task: 'idle' }) &&
      tacK9SarOn({ sar: {}, cells: [], sq: [] }, { usar: 1, f: -1, c: 0 });
    // 防爆現場：警方到場後偵爆犬搜索二次爆裂物，約 16 秒完成並回報
    const inc = { id: 99039, pol: 2, polT: 0, tac: 1, log: [], rl: [], u: [] };
    const B = { eod: { c: 0, found: 1, disarm: 0, disarmed: 0, polCall: 0, warnT: 0 }, cells: [], sq: [], zone: 1, ev: [] };
    let stepOk = true;
    try {
      for (let i = 0; i < 20; i++) tacSc7Step(inc, B, 1);
    } catch (e) {
      stepOk = String(e);
    }
    const sweepOk = B.eod.k9 === 1 && B.eod.disarm > 0.5;
    const ok = drawOk === true && posOk && onOk && stepOk === true && sweepOk;
    return { ok, drawOk, posOk, onOk, stepOk, sweepOk, k9: B.eod.k9, disarm: B.eod.disarm };
  })()`);
})();
check('39. 工作犬俯視圖：特搜搜救犬嗅聞示警＋警犬隊偵爆犬搜索二次爆裂物', k9Check39.ok, k9Check39);

// 40) 供水計畫：戰略與戰術共用 inc.wsp；中繼台數、供水管線流量、管網分流與 lineCap 依 A3 水力公式
const wspCheck40 = (() => {
  const s40 = createAppSandbox({ seed: 40 });
  return s40.run(`(() => {
    const oldRoles = (inc, pumps) => {
      const near = (l) => l.slice().sort((a, b) => Math.hypot(a.x - inc.x, a.y - inc.y) - Math.hypot(b.x - inc.x, b.y - inc.y));
      if (inc.tender || inc.shuttle) return { sup: [], atk: near(pumps) };
      const n = 1 + inc.relay;
      return { sup: pumps.slice(0, n), atk: near(pumps.length > n ? pumps.slice(n) : pumps) };
    };
    // A3 中繼台數：雙線 65 mm、每台幫浦車克服 9 kgf/cm²；與原本「每 6 格一台」只差在 13 格（原本 2 台、現在 1 台）
    const relayTbl = [], diff = [];
    for (let d = 0; d <= 18; d++) {
      const r = wspRelayNeed(wspM(d)), old = Math.max(0, Math.ceil(d / 6) - 1);
      relayTbl.push(r);
      if (r !== old) diff.push(d);
    }
    const relayOk = diff.length === 1 && diff[0] === 13 && relayTbl[6] === 0 && relayTbl[7] === 1 && relayTbl[14] === 2;
    // 供水管線流量上限：越長越少、多一台中繼就回升
    const capOk =
      wspChainCap(70, 1) > wspChainCap(140, 1) &&
      wspChainCap(140, 1) > wspChainCap(245, 1) &&
      wspChainCap(245, 2) > wspChainCap(245, 1) &&
      wspChainCap(10, 1) * LPS > 0;
    const wk = Object.keys(KIND).filter((k) => KIND[k].w);
    const kinds = {};
    let n = 0, bad = [], farN = 0;
    for (let i = 0; i < 400; i++) {
      spawn({ k: wk[i % wk.length] });
      const inc = S.inc[S.inc.length - 1];
      if (!inc || !KIND[inc.k].w) continue;
      n++;
      const w = inc.wsp;
      if (!w) { bad.push(['nowsp', inc.k]); continue; }
      const sk = w.src[0].kind;
      kinds[sk] = (kinds[sk] || 0) + 1;
      // 遠距消防栓需要中繼
      if (/^hyd/.test(sk) && w.src[0].d >= 7) {
        farN++;
        if (w.chains[0].relayN < 1) bad.push(['far', inc.k, w.src[0].d]);
      }
      if (i % 3 === 0) inc.hooked = 1;
      const pumps = S.units.slice(0, 1 + (i % 5));
      const a = oldRoles(inc, pumps), b = waterRoles(inc, pumps);
      const same = (x, y) => x.length === y.length && x.every((u, j) => u === y[j]);
      if (!same(a.sup, b.sup) || !same(a.atk, b.atk)) bad.push(['roles', inc.k]);
      if (tenderOn(inc) !== !!(inc.tender && !inc.shuttle)) bad.push(['tender', inc.k]);
      if (wspChain(inc).n !== (inc.shuttle || inc.tender ? 0 : 1 + inc.relay)) bad.push(['n', inc.k]);
      if (b.sup.length && wspChain(inc).hook !== b.sup[0].id) bad.push(['hook', inc.k]);
      // 主水源水量不超過栓量，也不超過管線上限
      const s0 = w.src[0];
      if (/^hyd/.test(sk) && wspSupply(inc, wspChain(inc).n) > Math.min(s0.q, wspChainCap(s0.m, wspChain(inc).n)) + 1e-9)
        bad.push(['supply', inc.k]);
    }
    // 中繼不足時 lineCap 下降：同一個遠距案件，鏈上少一台幫浦車，供水與可帶線數都變少
    const far = S.inc.find((x) => x.wsp && /^hyd/.test(x.wsp.src[0].kind) && x.wsp.chains[0].relayN >= 1 && x.wsp.src[0].q >= 480);
    let lcOk = false, lc = null;
    if (far) {
      far.hooked = 1;
      const full = wspSupply(far, wspChain(far).n), short = wspSupply(far, 1);
      const capL = (v) => Math.max(1, Math.floor(v / LPS));
      lc = [Math.round(full), Math.round(short)];
      lcOk = short < full && capL(short) <= capL(full);
    }
    // 同管網共用：同一支栓每案算 1（數值與原本相同），同管網其他栓每案算 0.5
    const mk = (x, y, hx, hy) => {
      const o = { id: 990000 + x * 100 + y, k: 'house', x, y, hy: [hx, hy], hd: 2, hin: 600, relay: 0, hooked: 1 };
      o.wsp = wspBuild(o);
      return o;
    };
    const keepInc = S.inc;
    const A = mk(10, 10, 9, 9), Bs = mk(11, 10, 9, 9), Cm = mk(12, 12, 10, 10), Dx = mk(40, 40, 41, 41);
    S.inc = [A, Bs];
    const shSame = hydShare(A);
    S.inc = [A, Cm];
    const shMain = hydShare(A);
    S.inc = [A, Dx];
    const shNone = hydShare(A);
    S.inc = keepInc;
    const shareOk = Math.abs(shSame - 0.5) < 1e-9 && Math.abs(shMain - 1 / 1.5) < 1e-9 && shNone === 1;
    // 舊存檔沒有 wsp：讀取時自動補建，內容相同；改欄位時依簽章重建
    const inc0 = S.inc.find((x) => KIND[x.k].w && x.wsp);
    const keep = JSON.stringify(inc0.wsp.src);
    delete inc0.wsp;
    const rebuilt = JSON.stringify(wspOf(inc0).src) === keep;
    const r0 = wspChain(inc0).relayN, was = inc0.relay;
    inc0.relay = (inc0.relay || 0) + 1;
    const resig = inc0.tender || inc0.draft ? true : wspChain(inc0).relayN === r0 + 1;
    inc0.relay = was;
    const ok = n > 100 && !bad.length && relayOk && capOk && farN > 5 && lcOk && shareOk && rebuilt && resig && Object.keys(kinds).length >= 3;
    return { ok, n, kinds, farN, relayTbl, diff, capOk, lc, shSame, shMain, shNone, bad: bad.slice(0, 5), rebuilt, resig };
  })()`);
})();
check(
  '40. 供水計畫：A3 中繼台數、管線越長供水越少、中繼不足時可帶線數下降、同管網分流，戰略與戰術共用，舊存檔自動補建',
  wspCheck40.ok,
  wspCheck40,
);

// 41) 供水計畫（水源管理）：候選水源、改接、加中繼、水源狀況、水源組長與供水鏈卡片
const wspCheck41 = (() => {
  const s41 = createAppSandbox({ seed: 41 });
  return s41.run(`(() => {
    const wk = Object.keys(KIND).filter((k) => KIND[k].w && KIND[k].fire);
    let inc = null;
    for (let i = 0; i < 300 && !inc; i++) {
      spawn({ k: wk[i % wk.length] });
      const o = S.inc[S.inc.length - 1];
      if (o && o.wsp && /^hyd/.test(o.wsp.src[0].kind) && wspAlts(o).length >= 3) inc = o;
      else S.inc.pop();
    }
    if (!inc) return { ok: false, why: 'noinc' };
    // 現場作業中的幫浦車 4 輛（測試直接放進現場索引）
    const pumps = S.units.filter((u) => CODE[u.code].cap && u.code !== '61').slice(0, 4);
    for (const u of pumps) { u.st = 'work'; u.inc = inc.id; }
    S.ix = S.ix || { m: new Map(), bySt: new Map(), idle: [] };
    S.ix.m.set(inc.id, pumps);
    inc.hooked = 1;
    inc.lines = 3;
    // 候選水源：確定性（兩次結果相同）、依距離排序、主水源仍是 src[0]
    const alts = wspAlts(inc), again = JSON.stringify(wspAlts(inc).map((s) => s.at));
    const altOk = alts.length >= 3 && again === JSON.stringify(alts.map((s) => s.at)) &&
      alts.slice(1).filter((s) => /^hyd/.test(s.kind)).every((s, i, a) => i === 0 || a[i - 1].d <= s.d);
    // 水源狀況：無水時主水源斷水
    const s0 = wspSrc(inc);
    s0.flt = 'dry';
    const dryOk = wspSupply(inc) === 0 && wspDown(inc);
    // 沒人管（none）只建議不改接；水源組長（off）改接到可用的候選
    const sel0 = inc.wsp.sel || 0;
    wspManage(inc, 30, 'none');
    const noneOk = (inc.wsp.sel || 0) === sel0;
    inc.wsp.badT = 0;
    wspManage(inc, 6, 'off');
    const offOk = (inc.wsp.sel || 0) !== sel0 && inc.wsp.ivN >= 1 && !inc.hooked;
    // 玩家手動改接後 auto 關閉，水源組長只建議
    const tgt = alts.find((s) => s !== wspSrc(inc) && s.flt !== 'dry' && wspNeedRelay(s) <= 2);
    const why = tgt ? wspSwitch(inc, tgt.id, 'player') : 'none';
    const manOk = why === '' && inc.wsp.auto === false && wspChain(inc).n === 1 + wspNeedRelay(tgt);
    // 交回自動
    wspClick(inc, 'a');
    const autoOk = inc.wsp.auto === true;
    // 加中繼：長管線時管線上限提高
    const far = alts.find((s) => /^hyd/.test(s.kind) && s.m >= 140 && s.flt !== 'dry');
    let relayOk = 'skip';
    if (far) {
      wspSwitch(inc, far.id, 'player');
      inc.hooked = 1;
      const before = wspSupply(inc), n0 = wspChain(inc).n, r = wspAddRelay(inc, 'player');
      relayOk = r === '' && wspChain(inc).n === n0 + 1 && wspSupply(inc) >= before;
    }
    // 供水線爆管：斷水並累計斷水秒數
    inc.wsp.burst = 5;
    const out0 = inc.wsp.out || 0;
    wspStep(inc, 1, pumps[0]);
    const burstOk = wspSupply(inc) === 0 && inc.wsp.out > out0;
    inc.wsp.burst = 0;
    // 確定性亂數：同一案件同一序號值相同
    const rndOk = wspRnd(inc, 7) === wspRnd(inc, 7) && wspRnd(inc, 7) !== wspRnd(inc, 8);
    // 卡片：顯示鏈與 L/min、kgf/cm²，有改接按鈕
    const html = wspCardHTML(inc, 3 * LPS, wspLineCap(inc));
    const cardOk = /佔水/.test(html) && /L\\/min/.test(html) && /kgf\\/cm²/.test(html) && /data-wsp="s\\d"/.test(html);
    const tacHtml = wspCardHTML(inc, 3 * LPS, 2, true);
    const tacOk = /data-twsp=/.test(tacHtml);
    const ok = altOk && dryOk && noneOk && offOk && manOk && autoOk && relayOk !== false && burstOk && rndOk && cardOk && tacOk;
    return { ok, n: alts.length, altOk, dryOk, noneOk, offOk, manOk, why, autoOk, relayOk, burstOk, rndOk, cardOk, tacOk };
  })()`);
})();
check(
  '41. 供水計畫（水源管理）：候選水源、水源故障斷水、水源組長自動改接（沒人管只建議）、手動改接與交回自動、加中繼、爆管斷水計時、供水鏈卡片',
  wspCheck41.ok,
  wspCheck41,
);

// 42) 供水計畫（進階）：大口徑供水帶、雙鏈、大轉小、自來水公司協作
const wspCheck42 = (() => {
  const s42 = createAppSandbox({ seed: 42 });
  return s42.run(`(() => {
    // 水力：LDH 摩擦小，長距離少中繼、管線上限高
    const ldhF = wspRelayNeed(500, 0, 'ldh') < wspRelayNeed(500) && wspChainCap(300, 1, 0, 'ldh') > wspChainCap(300, 1, 0) &&
      VEH_ITEMS.watertank_kit.tiers.fast.ldh === 1 && !VEH_ITEMS.watertank_kit.tiers.std.ldh;
    const wk = Object.keys(KIND).filter((k) => KIND[k].w && KIND[k].fire);
    let inc = null;
    for (let i = 0; i < 300 && !inc; i++) {
      spawn({ k: wk[i % wk.length] });
      const o = S.inc[S.inc.length - 1];
      if (o && o.wsp && /^hyd/.test(o.wsp.src[0].kind) && wspAlts(o).filter((s) => /^hyd/.test(s.kind)).length >= 3) inc = o;
      else S.inc.pop();
    }
    if (!inc) return { ok: false, why: 'noinc' };
    const pumps = S.units.filter((u) => CODE[u.code].cap && u.code !== '61').slice(0, 7);
    for (const u of pumps) { u.st = 'work'; u.inc = inc.id; u.vstats = null; }
    S.ix = S.ix || { m: new Map(), bySt: new Map(), idle: [] };
    S.ix.m.set(inc.id, pumps);
    inc.hooked = 1;
    inc.lines = 3;
    for (const s of inc.wsp.src) { s.chk = 1; delete s.flt; }
    // 帶 LDH 的車到場：約 45 秒後改鋪大口徑供水帶
    const sup0 = wspSupply(inc);
    pumps[pumps.length - 1].vstats = { ldh: 1 };
    for (let t = 0; t < 50; t++) wspStepP3(inc, 1, pumps[0]);
    const ldhOk = wspChain(inc).hose === 'ldh' && wspSupply(inc) >= sup0;
    // 雙鏈：另一支栓，自己的佔水時間，出水後兩鏈相加
    const supA = wspSupply(inc), why2 = wspClick(inc, 'd'), c2 = inc.wsp.chains[1];
    const openOk = why2 === '' && !!c2 && !c2.on && wspSupply(inc) === supA && c2.src !== (inc.wsp.sel || 0);
    for (let t = 0; t < 70 && c2 && !c2.on; t++) wspStepP3(inc, 1, pumps[0]);
    const s2 = c2 ? inc.wsp.src[c2.src] : null;
    const dualOk = !!c2 && c2.on === 1 && (s2.flt === 'dry' || wspSupply(inc) > supA) && wspRoles(inc, pumps).sup2.length >= 1;
    const html2 = wspCardHTML(inc, 3 * LPS, wspLineCap(inc));
    const card2 = /data-wsp="x"/.test(html2) && /送水|佔水中/.test(html2) && /大口徑供水帶/.test(html2);
    // 改接不能選第二條鏈的水源；收回第二條鏈
    const blk = wspSwitch(inc, c2.src, 'player') !== '';
    wspClick(inc, 'x');
    const closeOk = blk && inc.wsp.chains.length === 1 && wspSupply(inc) === supA;
    // 大轉小：用水 ×1.2，可帶線數不會變多（水量換算）
    const cap0 = wspLineCap(inc);
    wspClick(inc, 'w');
    const wyeOk = inc.wsp.wye === 1 && wspWyeW(inc) === 1.2 && wspLineCap(inc) <= cap0 && /改回 65 mm/.test(wspCardHTML(inc, 3 * LPS, 3));
    wspClick(inc, 'w');
    const wyeOff = !inc.wsp.wye && wspWyeW(inc) === 1;
    // 自來水公司：壓力不足的栓恢復、水量提高、協作默契累積
    const s0 = wspSrc(inc);
    s0.flt = 'low';
    const lowSup = wspSupply(inc), sv0 = syncVal('wat'), r = wspClick(inc, 'u');
    const reqOk = r === '' && inc.wsp.wat === 1 && inc.wsp.watT > 60;
    for (let t = 0; t < 600 && inc.wsp.wat === 1; t++) wspStepP3(inc, 1, pumps[0]);
    const watOk = inc.wsp.wat === 2 && !s0.flt && wspSupply(inc) > lowSup && syncVal('wat') > sv0 && /自來水公司已加壓/.test(wspCardHTML(inc, 3 * LPS, 3));
    // 水源組長：主鏈斷水、進水不夠時自動加開第二條鏈
    inc.wsp.auto = true;
    inc.wsp.burst = 99;
    inc.wsp.p3T = 0;
    inc.lines = 4;
    wspOffP3(inc, inc.wsp);
    const offOk = !!inc.wsp.chains[1] && inc.wsp.ivN >= 1;
    inc.wsp.burst = 0;
    const ok = ldhF && ldhOk && openOk && dualOk && card2 && closeOk && wyeOk && wyeOff && reqOk && watOk && offOk;
    return { ok, ldhF, ldhOk, hose: wspChain(inc).hose, openOk, why2, dualOk, card2, closeOk, wyeOk, wyeOff, reqOk, watOk, offOk };
  })()`);
})();
check(
  '42. 供水計畫（進階）：LDH 改鋪提高管線上限、加開與收回第二條供水鏈、大轉小用水倍率、自來水公司加壓修復與協作默契、水源組長自動開第二條鏈',
  wspCheck42.ok,
  wspCheck42,
);

// 43) 車禍救助（道路場面）：道路帶狀場面（屏障車、預警距離、警方交管、救護車下游、範本、拖曳與斜停）
const roadCheck43 = (() => {
  const s43 = createAppSandbox({ seed: 43 });
  return s43.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 1200; t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord', k: inc.k, var: B && B.L.var };
    const kindOk = /^(fwy|viaduct)$/.test(rd.k) && rd.shd === 1 && rd.Z > 0;
    // 自動配置：屏障車在作業區上游、斜停；救護車在下游
    const us = tacRdUnits(inc);
    const R0 = tacRoadRisk(inc, B);
    const blkP = R0.blkU && rd.pos[R0.blkU.id];
    const autoOk = !!blkP && blkP.x > rd.Z && Math.abs(blkP.a) >= 10 && TAC_RD_BIG.includes(R0.blkU.code);
    const amb = us.filter((u) => isAmb(u));
    const ambDown = amb.every((u) => rd.pos[u.id] && rd.pos[u.id].x < -rd.Z);
    // 範本：單車道只封作業車道、全線封閉封全部本向車道、封閉車道相鄰
    tacRoadTpl(B, 'one', 1);
    const one = rd.cl.filter((l) => l >= 0).length;
    tacRoadTpl(B, 'full', 1);
    const full = rd.cl.filter((l) => l >= 0).length;
    const contig = (() => { const c = rd.cl.filter((l) => l >= 0).sort((a, b) => a - b); return c.every((l, i) => !i || l === c[i - 1] + 1); })();
    tacRoadTpl(B, 'two', 1);
    const tplOk = one >= 1 && full === rd.ln && one <= full && contig && rd.tpl === 'two';
    // 拿掉屏障車：防護係數下降、每人風險升高
    const P0 = R0.P, p10 = R0.p1;
    rd.noBlk = 1;
    for (const u of us) if (rd.pos[u.id] && !isAmb(u)) tacRoadPlace(inc, B, u, -rd.Z - 20, rd.wk[0]);
    const R1 = tacRoadRisk(inc, B);
    const riskOk = !R1.blkU && R1.P < P0 && R1.p1 > p10 * 2;
    // 斜停切換、拖回上游當屏障
    const bu = R0.blkU;
    tacRoadPlace(inc, B, bu, rd.Z + 20, rd.wk[0]);
    const a0 = rd.pos[bu.id].a;
    tacRoadAngle(B, bu);
    const angOk = rd.pos[bu.id].a !== a0 && rd.pos[bu.id].man === 1;
    const R2 = tacRoadRisk(inc, B);
    const backOk = !!R2.blkU && R2.P > R1.P;
    // 救護車停上游：裝載較慢
    const am = amb[0];
    let loadOk = true;
    if (am) {
      const m0 = tacRoadLoadM(B, am);
      tacRoadPlace(inc, B, am, rd.Z + 40, rd.wk[0]);
      loadOk = m0 === 1 && tacRoadLoadM(B, am) === 1.6;
    }
    // 交回自動：屏障車回到上游
    tacRoadReset(B);
    tacRoadStep(inc, B);
    const resetOk = !rd.noBlk && rd.risk && rd.risk.blk !== null && typeof rd.risk.P === 'number';
    // 存檔只留數值
    const saveOk = JSON.stringify(rd).length > 0 && Object.values(rd.risk).every((v) => v === null || typeof v !== 'object');
    const ok = kindOk && autoOk && ambDown && tplOk && riskOk && angOk && backOk && loadOk && resetOk && saveOk;
    return { ok, k: rd.k, kindOk, autoOk, ambN: amb.length, ambDown, tplOk, one, full, riskOk, P0, P1: R1.P, angOk, backOk, loadOk, resetOk, saveOk };
  })()`);
})();
check(
  '43. 車禍救助（道路場面）：國道道路帶狀場面自動配置屏障車與下游救護車、封閉範本、拿掉屏障車風險升高、斜停與拖曳、救護車停上游裝載變慢',
  roadCheck43.ok,
  roadCheck43,
);

// 44) 車禍救助（工具與交通）：油壓／電池器材取捨、塞車與後到車輛、逐步開放與拖吊、高公局防撞緩衝車、國道警察與高公局默契
const roadCheck44 = (() => {
  const s44 = createAppSandbox({ seed: 44 });
  return s44.run(`(() => {
    // 車輛數值：電動破壞剪對重型車輛只有油壓的 0.8 倍
    const cfg = vehFactoryCfg('71'), it = cfg.items.find((x) => x.slot === 'cutter');
    const st0 = vehEval('71', cfg).stats;
    if (it) it.tier = 'elec';
    const st1 = vehEval('71', cfg).stats;
    const statOk = !!it && st0.elecTool === 0 && st0.extrHeavy === st0.extrMult && st1.elecTool >= 1 &&
      Math.abs(st1.extrHeavy - st1.extrHyd * 0.8) < 0.01 && st1.extrMult > st1.extrHeavy && /0\\.8 倍/.test(VEH_ITEMS.cutter.tiers.elec.desc);
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 600; t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord' };
    const fwbOk = rd.tma >= 1 && (rd.tma === 2 || rd.tmaT > 0);
    // 工具：單車道範本下，油壓多封一個車道；全電池不用
    rd.ln = 3; rd.wk = [0]; rd.clMan = 0;
    tacRoadTpl(B, 'one', 1);
    rd.tool = 'hyd'; rd.hyd = 0; tacRdHydSync(inc, B);
    const hydN = rd.cl.filter((l) => l >= 0).length;
    for (const q of B.sq) if (q.vcfg) { q.vcfg.elecTool = 2; q.vcfg.extrHyd = 1; q.vcfg.extrHeavy = 0.8; q.vcfg.extrMult = 1.96; }
    tacRoadTool(inc, B, 'elec');
    const elecN = rd.cl.filter((l) => l >= 0).length;
    const laneOk = hydN === 2 && elecN === 1 && !rd.hyd;
    // 破壞速度：電池對重型車輛 0.8／1.96，小客車照原本；連續作業要換電池；油壓救助車停太遠變慢
    const q = { cs: '測試組', ty: 'resc', u: -1, vcfg: { elecTool: 2, extrHyd: 1, extrHeavy: 0.8, extrMult: 1.96 } };
    const heavyC = { rub: 1 }, carN = B.L.N.findIndex((x) => x.kind === 'car'), carC = { f: 0, c: carN };
    const mH = tacRdExtrM(inc, B, q, heavyC, 0), mC = carN >= 0 ? tacRdExtrM(inc, B, q, carC, 0) : 1;
    let zero = 0;
    for (let t = 0; t < 280; t++) if (tacRdExtrM(inc, B, q, carC, 1) === 0) zero++;
    rd.tool = 'hyd';
    rd.pos[-1] = { x: rd.Z + 200, ln: 0, a: 0 };
    const mFar = tacRdExtrM(inc, B, q, carC, 0);
    rd.pos[-1] = { x: 0, ln: 0, a: 0 };
    const mNear = tacRdExtrM(inc, B, q, carC, 0);
    delete rd.pos[-1];
    const extrOk = Math.abs(mH - 0.8 / 1.96) < 0.01 && Math.abs(mC - 1) < 0.01 && zero >= 15 && mNear > mFar && Math.abs(mFar - mNear * 0.6) < 0.01;
    // 塞車：全線封閉回堵比單車道長；後到車輛接近現場變慢
    const pol0 = inc.pol;
    inc.pol = 1;
    rd.clMan = 0; tacRoadTpl(B, 'full', 1); rd.qv = 0;
    for (let t = 0; t < 120; t++) tacRdQueue(inc, B);
    const qFull = rd.qL;
    const fake = { st: 'go', path: [[0, 0]], inc: inc.id };
    const mFull = tacRdApproachM(fake);
    tacRoadTpl(B, 'one', 1); rd.qv = 0;
    for (let t = 0; t < 120; t++) tacRdQueue(inc, B);
    const qOne = rd.qL, mOne = tacRdApproachM(fake);
    const jamOk = qFull > qOne && mFull < mOne && mFull < 1 && inc.rdq > 0 && inc.rdq <= 1;
    inc.pol = pol0;
    // 逐步開放：先開非作業車道；作業車道要等拖吊
    tacRoadTpl(B, 'full', 1);
    const o1 = tacRoadOpen1(inc, B), o2 = tacRoadOpen1(inc, B), o3 = tacRoadOpen1(inc, B);
    const openOk = /開放第/.test(o1) && /開放第/.test(o2) && /拖吊/.test(o3) && rd.cl.filter((l) => l >= 0).join() === '0';
    // 拖吊
    rd.tow = 0;
    tacRoadTow(inc, B);
    const towT0 = rd.towT;
    for (let t = 0; t < 2000 && rd.tow !== 3; t++) tacRdTowStep(inc, B);
    const o4 = tacRoadOpen1(inc, B);
    const towOk = towT0 > 0 && rd.tow === 3 && /開放第/.test(o4) && !rd.cl.some((l) => l >= 0);
    // 高公局防撞緩衝車：到場後換下屏障車，防護不降
    tacRoadTpl(B, 'two', 1); rd.clMan = 0;
    tacRoadReset(B); rd.tma = 1; rd.tmaT = 9999; tacRoadAuto(inc, B);
    const R0 = tacRoadRisk(inc, B); rd.risk = { blk: R0.blkU ? R0.blkU.id : null };
    rd.tmaT = 1; tacRdFwbStep(inc, B); tacRoadAuto(inc, B);
    const R1 = tacRoadRisk(inc, B);
    const tmaOk = !!R0.blkU && rd.tma === 2 && R1.tma && !R1.blkU && R1.P >= R0.P - 1e-9;
    // 默契：高公局默契高，防撞車與標誌較快；國道案件的警方改讀國道警察默契
    syncEnsure();
    const T = (v) => { S.sync.fwb.v = v; const b = { traf: { rd: { sd: 7 } } }; tacRdFwbInit(inc, b); return b.traf.rd.tmaT; };
    const tLow = T(10), tHigh = T(90);
    const sm = syncMult;
    syncMult = (k) => (k === 'hwp' ? 2 : 1);
    inc.pol = 0; callPol(inc);
    const pHwy = inc.polT;
    const city = spawnK({ k: 'rtc' });
    city.pol = 0; callPol(city);
    const pCity = city.polT;
    syncMult = sm;
    const syncOk = tLow > tHigh && pHwy >= 50 && pCity <= 45 && SYNC_AG.hwp && SYNC_AG.fwb && /國道警察/.test(syncHTML()) && /高公局/.test(syncHTML());
    const ok = statOk && fwbOk && laneOk && extrOk && jamOk && openOk && towOk && tmaOk && syncOk;
    return { ok, statOk, fwbOk, laneOk, hydN, elecN, extrOk, mH, mC, zero, mFar, mNear, jamOk, qFull, qOne, mFull, mOne, openOk, o1, o2, o3, towOk, tmaOk, syncOk, tLow, tHigh, pHwy, pCity };
  })()`);
})();
check(
  '44. 車禍救助（工具與交通）：電動破壞剪重型車 0.8 倍與換電池、油壓多封一個車道與動力管距離、全線封閉回堵與後到車輛變慢、逐步開放與拖吊、高公局防撞緩衝車換下屏障車、國道警察與高公局默契',
  roadCheck44.ok,
  roadCheck44,
);

// 45) 車禍救助（車輛危害）：車輛危害（翻覆、未爆氣囊、電動車高壓、電池熱失控）、戒護水線、受困者惡化時的脫困方式決策
const roadCheck45 = (() => {
  const s45 = createAppSandbox({ seed: 45 });
  return s45.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 400; t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord' };
    const initOk = rd.hzI === 1;
    // 危害亂數不動道路模型原本的序列
    const sd0 = rd.sd; tacRdHzRng(rd); const rngOk = rd.sd === sd0;
    // 測試用一輛事故車（清掉 AI 的組，避免干擾）
    for (const q of B.sq) if (/stab|extr|cvl|care/.test(q.task)) q.task = 'idle';
    const xi = B.cells.findIndex((c) => c && tacRdIsWreck(B, c));
    if (xi < 0) return { ok: false, why: 'nowreck' };
    const x = B.cells[xi];
    for (const c of B.cells) if (c && c !== x) { c.pin = 0; c.vhz = undefined; c.decQ = 0; }
    if (B.leak) B.leak.on = 0;
    Object.assign(x, { pin: 1, vic: 1, vh: 0.6, stab: 0, ab: 0, exP: 0, dec: '', decQ: 0, h: 0 });
    // 翻覆：穩固 14 秒；一般 6 秒
    x.vhz = { roll: 1 }; const tRoll = tacRdStabT(x); x.vhz = {}; const tN = tacRdStabT(x);
    const q = { cs: '測試組', ty: 'resc', u: -1, hp: 1, f: x.f, c: x.c };
    // 未爆氣囊：破壞 0.75 倍
    x.stab = 1; x.vhz = { ab: 1 }; const mAb = tacRdHzM(inc, B, q, x);
    // 電動車：穩固完成後斷高壓、等電容放電，期間不能破壞
    x.vhz = { ev: 1 }; const sTxt = tacRdStabDone(inc, B, q, x);
    const mHv = tacRdHzM(inc, B, q, x);
    for (let t = 0; t < TAC_RD_HVW; t++) tacRoadStep3(inc, B);
    const mHv2 = tacRdHzM(inc, B, q, x);
    // 沒先穩固就破壞電動車：可能觸電
    x.stab = 0; let shock = 0;
    for (let i = 0; i < 30; i++) { const y = { cs: 'y', ty: 'resc', hp: 1, f: x.f, c: x.c }; tacRdHzM(inc, B, y, x); if (y.hp < 1) shock++; }
    x.stab = 1;
    const evOk = /電容放電/.test(sTxt) && mHv === 0 && mHv2 === 1 && shock > 0 && shock < 30;
    // 電池熱失控：破壞暫停、受困者惡化；沒人冷卻 40 秒起火
    x.vhz = { bat: 1, trT: 1 }; x.vh = 0.9;
    tacRoadStep3(inc, B);
    const trOn = x.vhz.tr === 1, mTr = tacRdHzM(inc, B, q, x);
    for (let t = 0; t < TAC_RD_TRIGN; t++) tacRoadStep3(inc, B);
    const ign = x.h >= 0.35, vhDrop = x.vh < 0.9;
    // 一直沒冷卻：起火後約 2 分鐘電池燒完，恢復破壞（不會卡死）
    const vz0 = x.vhz;
    x.vhz = { bat: 1, tr: 1, trC: 0, trU: TAC_RD_TRIGN };
    for (let t = 0; t < TAC_RD_TRBURN; t++) tacRoadStep3(inc, B);
    const burnOut = !x.vhz.tr && x.vhz.done === 1;
    x.vhz = vz0;
    // 戒護水線：幫浦組才能佈、要點事故車；停太遠拉不到；佈好 15 秒後充水
    const pump = B.sq.find((s) => s.ty === 'pump' && !s.down);
    const lad = { ty: 'ladder' };
    const canOk = tacRdCvlCan(B, pump, x.f, x.c) === '' && tacRdCvlCan(B, lad, x.f, x.c) !== '' && tacRdCvlOk(B, x.f, x.c);
    const pp = rd.pos[pump.u];
    rd.pos[pump.u] = { x: rd.Z + 200, ln: -1, a: 0, man: 1 };
    pump.task = 'cvl'; pump.wk = 0; pump.cvlOn = 0; pump.cvlW = 0;
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const farNo = !pump.cvlOn && pump.cvlW === 1;
    // 自動配置的車停太遠：自己移到作業區旁再佈
    rd.pos[pump.u] = { x: rd.Z + 200, ln: -1, a: 0 };
    pump.cvlW = 0;
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const autoMove = pump.cvlOn === 1 && !pump.cvlW && tacRdCvlReach(rd, rd.pos[pump.u]);
    pump.cvlOn = 0; pump.wk = 0;
    rd.pos[pump.u] = { x: 0, ln: -1, a: 0 };
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const cvlOn = pump.cvlOn === 1 && tacRdCvl(B) === pump;
    // 有水線：火勢立即壓制、熱失控冷卻 60 秒後停止
    for (let t = 0; t < 10; t++) tacRoadStep3(inc, B);
    const knock = x.h === 0;
    for (let t = 0; t < TAC_RD_TRCOOL; t++) tacRoadStep3(inc, B);
    const cooled = !x.vhz.tr && (x.vhz.done === 1 || x.vhz.re === 1);
    const trOk = trOn && mTr === 0 && ign && vhDrop && knock && cooled;
    // 離開任務就不算充水
    pump.task = 'idle'; const offOk = !tacRdCvl(B) && !pump.cvlOn;
    if (pp) rd.pos[pump.u] = pp; else delete rd.pos[pump.u];
    // AI：有受損電池、有閒置幫浦組就佈戒護水線
    x.vhz = { bat: 1, trT: 999 };
    const free = B.sq.filter((s) => s.ty === 'pump' && !s.line && !s.vol && !s.down);
    tacRdCvlAI(inc, B, free, () => {});
    const aiOk = B.sq.some((s) => s.task === 'cvl' || s.tk === 'cvl' || (s.ord && s.ord.k === 'cvl'));
    for (const s of B.sq) if (s.task === 'cvl') s.task = 'idle';
    x.vhz = {};
    // 脫困方式決策：事故車受困者轉危急，指揮官親自指揮時跳決策點（取代一般的受困者轉危急）
    B.dec = null; B.decd = {};
    const pl0 = B.played, op0 = TAC.open, id0 = TAC.id;
    B.played = 1; TAC.open = true; TAC.id = inc.id;
    Object.assign(x, { pin: 1, vic: 1, exP: 0.3, vh: 0.4, dec: '', decA: 0, redD: 0 });
    tacRescStep(inc, B, 0.05);
    const asked = !!(B.dec && /脫困方式/.test(B.dec.title) && B.dec.opts.length === 3 && /快速脫困/.test(B.dec.opts[0][0]));
    tacDecPick(inc, B, 0);
    const pickFast = x.dec === 'fast' && !x.decA;
    const mFast = tacRdHzM(inc, B, q, x);
    let hurt = 0;
    for (let i = 0; i < 40; i++) { x.vh = 0.5; tacRdRelease(inc, B, q, x); if (x.vh < 0.5) hurt++; }
    const keep = x.dec === 'fast';
    x.dec = 'full'; const mFull = tacRdHzM(inc, B, q, x);
    x.vh = 0.5; tacRdRelease(inc, B, q, x); const fullSafe = x.vh === 0.5;
    // 沒有親自指揮：依 SOP 完整拆頂，危急時改快速脫困
    TAC.open = false;
    B.dec = null; B.decd = {};
    Object.assign(x, { vh: 0.4, dec: '', decA: 0, redD: 0 });
    tacRescStep(inc, B, 0.05);
    const sopFull = !B.dec && x.dec === 'full' && x.decA === 1;
    x.vh = 0.15; tacRoadStep3(inc, B);
    const sopFast = x.dec === 'fast';
    B.played = pl0; TAC.open = op0; TAC.id = id0;
    const decOk = asked && pickFast && Math.abs(mFast - 1.6) < 1e-9 && hurt > 0 && hurt < 40 && keep && Math.abs(mFull - 0.8) < 1e-9 && fullSafe && sopFull && sopFast && /完整拆頂/.test(tacRdHzTag(B, Object.assign({}, x, { dec: 'full' })));
    // 指令表登錄
    const regOk = TAC_TASK.cvl === '戒護水線' && !!TAC_EMO.cvl && tacCmdRel(B, 'cvl');
    const ok = initOk && rngOk && tRoll === 14 && tN === 6 && Math.abs(mAb - 0.75) < 1e-9 && evOk && trOk && canOk && farNo && autoMove && burnOut && cvlOn && offOk && aiOk && decOk && regOk;
    return { ok, initOk, rngOk, tRoll, tN, mAb, evOk, mHv, mHv2, shock, trOk, trOn, mTr, ign, vhDrop, burnOut, knock, cooled, canOk, farNo, autoMove, cvlOn, offOk, aiOk, decOk, asked, pickFast, mFast, hurt, keep, mFull, fullSafe, sopFull, sopFast, regOk };
  })()`);
})();
check(
  '45. 車禍救助（車輛危害）：翻覆穩固較久、未爆氣囊破壞較慢、電動車斷高壓等放電與觸電風險、電池熱失控暫停破壞與起火（沒冷卻約 2 分鐘燒完）、戒護水線（幫浦組、停車位置與自動移車、壓制與冷卻、AI 佈設）、事故車受困者轉危急時的快速脫困／完整拆頂決策點與 SOP',
  roadCheck45.ok,
  roadCheck45,
);

// 46. 有馬路的場景（汽機車火警、國道火燒車、槽車、電線、路樹、酒醉路倒等）都掛道路模型；自動配置的車與事故車、防撞車、拖吊車不重疊
const roadCheck46 = (() => {
  const out = { ok: true, runs: [] };
  for (const k of ['carfire', 'truckfire', 'tanker', 'powerline', 'drunk', 'hiway', 'pileup']) {
    const sb = createAppSandbox({ seed: 46 });
    const r = sb.run(`(() => {
      S.spawn = 999;
      spawn({ k: '${k}' });
      const inc = S.inc[S.inc.length - 1];
      if (!inc) return { k: '${k}', ok: false, why: 'noinc' };
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) { step(0.05); n++; }
      tacOpen(inc);
      const B = inc.tac;
      const lot = B.L.var === 'lot';
      let bad = '', ticks = 0;
      for (let t = 0; t < 2400 && !B.done && !bad; t++) {
        step(0.05);
        const rd = B.traf && B.traf.rd;
        if (!rd || t % 40) continue;
        // 讓防撞車與拖吊車都出現在路上，檢查避讓
        if (t === 400) { rd.tma = 2; rd.tmaP = { x: rd.Z + 20, ln: rd.wk[0], a: 0 }; rd.tow = 2; tacRoadAuto(inc, B); }
        ticks++;
        const us = tacRdUnits(inc), box = tacRdObst(B).map((o) => ({ n: 'obs', l: o.ln, a: o.x - o.h, b: o.x + o.h }));
        if (inc.pol === 2) { const pp = tacRdPolPos(inc, B, tacRoadRisk(inc, B).warnX); box.push({ n: '警方', l: pp.ln, a: pp.x - pp.h, b: pp.x + pp.h }); }
        for (const id in rd.pos) {
          const u = us.find((v) => String(v.id) === id);
          if (u) box.push({ n: u.name, l: rd.pos[id].ln, a: rd.pos[id].x - tacRdLen(u) / 2, b: rd.pos[id].x + tacRdLen(u) / 2 });
        }
        for (let i = 0; i < box.length && !bad; i++)
          for (let j = i + 1; j < box.length; j++) {
            const A = box[i], C = box[j];
            if (A.n === 'obs' && C.n === 'obs') continue;
            if (A.l === C.l && A.a < C.b && C.a < A.b) { bad = A.n + '/' + C.n; break; }
          }
      }
      const rd = B.traf && B.traf.rd;
      return { k: '${k}', v: B.L.var, road: !!rd || lot, lot, ticks, bad, shd: rd && rd.shdN, ok: (!!rd || lot) && !bad && (lot || ticks > 0) };
    })()`);
    out.runs.push(r);
    if (!r.ok) out.ok = false;
  }
  // 停車場的汽機車火警不算馬路；城市道路的路邊叫「路邊停車格」
  out.ok = out.ok && out.runs.some((r) => r.shd === '路邊停車格') && out.runs.some((r) => r.shd === '路肩');
  return out;
})();
check(
  '46. 有馬路的場景都有道路模式（汽機車火警、國道火燒車、槽車、電線掉落、酒醉路倒、國道車禍），自動配置的車與事故車、防撞車、拖吊車、警車不重疊',
  roadCheck46.ok,
  roadCheck46,
);

// 47. 車禍現場分布構造（散落／追撞／纏撞／兩處）都會出現、事故車不重疊；民車車流不壓到事故車、我方車輛、警車，民車彼此不重疊
const crashCheck47 = (() => {
  const out = { ok: true, crash: {}, runs: [] };
  const sb = createAppSandbox({ seed: 47 });
  const r = sb.run(`(() => {
    S.spawn = 999;
    const res = [], crash = {};
    const g = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
    for (let i = 0; i < 60 && (res.length < 16 || Object.keys(crash).length < 4); i++) {
      const k = i % 3 === 2 ? 'hiway' : 'pileup';
      spawn({ k });
      const inc = S.inc[S.inc.length - 1];
      if (!inc || inc.k !== k || inc.tac) continue;
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) { step(0.05); n++; }
      tacInit(inc);
      const B = inc.tac, rd = B.traf && B.traf.rd;
      if (!rd) { res.push({ k, bad: 'noroad' }); continue; }
      crash[B.L.crash] = (crash[B.L.crash] || 0) + 1;
      let bad = '';
      // 事故車（聯結車的車頭與貨櫃算同一台）在同一車道不重疊
      const ws = tacRdWv(B).map((w) => Object.assign({ c: w.c }, tacRdWreckM(B, w)));
      for (let a = 0; a < ws.length && !bad; a++)
        for (let b = a + 1; b < ws.length; b++)
          if (ws[a].ln === ws[b].ln && ws[a].x - ws[a].h < ws[b].x + ws[b].h - 0.01 && ws[b].x - ws[b].h < ws[a].x + ws[a].h - 0.01) { bad = 'wreck'; break; }
      // 民車：不同範本、回堵、時段都畫一次
      inc.pol = 2;
      for (const [tpl, q, T] of [['two', 0, 3.1], ['one', 0, 17.4], ['full', 0, 40], ['two', 60, 8.8], ['one', 120, 55.5]]) {
        if (bad) break;
        tacRoadTpl(B, tpl, 1);
        tacRoadAuto(inc, B);
        rd.qv = q; rd.qL = Math.round((q * 7.5) / rd.ln);
        TAC.rv = null;
        const W = 1100, G = tacRoadGeo(rd, B.traf.up, W, 560), R = tacRoadRisk(inc, B);
        const o = tacRdCivLayer(g, G, inc, B, R, T, W, Math.min(G.mx(0), G.mx(W)), Math.max(G.mx(0), G.mx(W)));
        for (const l in o.drawn) {
          const d = o.drawn[l], ob = o.obs[l] || [];
          if (d.some(([a, b]) => ob.some(([c, e]) => a < e && b > c))) bad = tpl + ':壓到障礙 ' + l;
          for (let x = 0; x < d.length && !bad; x++)
            for (let y = x + 1; y < d.length; y++) if (d[x][0] < d[y][1] && d[y][0] < d[x][1]) { bad = tpl + ':民車重疊 ' + l; break; }
        }
      }
      res.push({ k, crash: B.L.crash, v: B.L.var, nw: ws.length, bad });
    }
    return { res, crash };
  })()`);
  out.runs = r.res;
  out.crash = r.crash;
  out.ok =
    r.res.length >= 12 && r.res.every((x) => !x.bad) && ['scatter', 'chain', 'cluster', 'two'].every((k) => r.crash[k]);
  return out;
})();

// 48. 這輪的四個調整：TIM 停車同步封閉車道、大樓臨外牆走廊有對外窗、新手引導等結案自動加速、第三關人力
const tweak48 = (() => {
  const sb = createAppSandbox({ seed: 48 });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    // 封閉車道：作業車道 0，停到第 2 車道 → 封閉 1、2 線；再停到最外側 → 本向全線
    const rd = { ln: 3, opp: 0, shd: 1, wk: [0], cl: [0, -1], tpl: 'one', clMan: 0 }, B = { traf: { rd } };
    o.m2 = tacRdCloseTo(B, 1);
    o.cl2 = rd.cl.join(',');
    o.again = tacRdCloseTo(B, 1);
    o.m3 = tacRdCloseTo(B, 2);
    o.cl3 = rd.cl.join(',');
    o.full = rd.tpl;
    const rd2 = { ln: 2, opp: 1, shd: 1, wk: [0], cl: [0], tpl: 'contra' };
    o.contra = tacRdCloseTo({ traf: { rd: rd2 } }, 1);
    // 走廊窗：高樓火警的走廊只要臨外牆就有窗
    let hw = 0, hn = 0;
    for (let s = 0; s < 6; s++) {
      const inc = spawnK({ k: 'hifire' });
      if (!inc || inc.k !== 'hifire') continue;
      tacInit(inc);
      for (const n of inc.tac.L.N) if (n.ty === 'hall' && n.edge && n.edge.length) { hn++; if (n.wins && n.wins.length) hw++; }
    }
    o.hn = hn; o.hw = hw;
    // 室外與地下場景（人孔、管道）的通道沒有窗
    let yw = 0;
    for (let s = 0; s < 3; s++) {
      const inc = spawnK({ k: 'sewer' });
      tacInit(inc);
      for (const n of inc.tac.L.N) if (n.ty === 'hall' && n.wins && n.wins.length) yw++;
    }
    o.yardHallWins = yw;
    // 引導加速：等結案步驟 4 倍、可關閉、關掉引導或訓練中不加速
    const old = JSON.stringify(GUIDE);
    const ffI = GUIDE_STEPS.findIndex((x) => x.ff);
    GUIDE.off = false; GUIDE.noFF = false; GUIDE.i = ffI;
    o.ff = guideFF();
    guideAct('ff'); o.ffOff = guideFF(); guideAct('ff');
    GUIDE.off = true; o.ffGuideOff = guideFF();
    GUIDE = JSON.parse(old);
    // 第三關：幫浦 3 組、救助 2 組
    const L3 = TRAIN_LV[2].units;
    o.p3 = L3.filter((c) => c === '11').length; o.r3 = L3.filter((c) => c === '71').length;
    o.ok = o.cl2 === '-1,0,1' && /第 2 車道/.test(o.m2) && o.again === '' && o.cl3 === '-1,0,1,2' && o.full === 'full' && /全線/.test(o.m3) &&
      o.contra === '' && hn > 0 && hw === hn && yw === 0 && o.ff === 4 && o.ffOff === 1 && o.ffGuideOff === 1 && o.p3 >= 3 && o.r3 >= 2;
    return o;
  })()`);
})();
// 49) 戰略速度：檔位切換、需要玩家決定的事件自動回到 1×、自動派遣時新進線不降速、重新開局回到 1×
const speed49 = (() => {
  const sb = createAppSandbox({ seed: 49 });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    o.lv = [setSimSpeed(3), setSimSpeed(4), setSimSpeed(9), setSimSpeed(0)];
    setSimSpeed(1);
    o.up = [stepSimSpeed(1), stepSimSpeed(1), stepSimSpeed(1), stepSimSpeed(1, true)];
    o.down = stepSimSpeed(-1);
    const st = (auto) => ({ inc: S.inc, sday: S.sday, autoDispatch: !!auto });
    speedWatchReset();
    o.base = speedWatch(st());
    o.same = speedWatch(st());
    const inc = spawnK({ k: 'mfire' });
    o.newCall = speedWatch(st());
    spawnK({ k: 'ems' });
    o.autoCall = speedWatch(st(true));
    spawnK({ k: 'hifire' });
    o.autoMajor = speedWatch({ ...st(true), major: spdMajor });
    inc.req = { t: 'need', s: '請求增援', c: [], als: 0, cs: '測試' };
    o.req = speedWatch(st());
    o.reqSame = speedWatch(st());
    inc.tac = { mayday: 1 };
    o.mayday = speedWatch(st());
    inc.tac.mayday = 0;
    speedWatch(st());
    const sd = sdayS();
    sd.sched = { k: 'quake', hide: true };
    o.quakeHidden = speedWatch(st());
    sd.sched = { k: 'typhoon', hide: false };
    o.warn = speedWatch(st());
    sd.cur = { k: 'typhoon' };
    o.cur = speedWatch(st());
    S.inc.push({ id: 99999, k: 'mfire', train: 1 });
    o.train = speedWatch(st());
    setSimSpeed(1);
    const gi = GUIDE_STEPS.findIndex((x) => x.ff);
    GUIDE = { i: gi, off: false, base: { score: 1e9, ems: 0, cert: 0 } };
    o.guideEff = spdEff();
    o.guideOn = spdGuideOn();
    spdGuideOff();
    o.guideOffEff = spdEff();
    GUIDE.off = true;
    setSimSpeed(4);
    reset(S.seed);
    o.afterReset = getSimSpeed();
    o.ok = o.lv.join() === '2,4,4,1' && o.up.join() === '2,4,4,1' && o.down === 1 &&
      o.base === '' && o.same === '' && o.newCall === '新的 119 進線' && o.autoCall === '' && o.autoMajor === '重大案件進線' &&
      o.req === '現場請求' && o.reqSame === '' && o.mayday === 'MAYDAY' && o.quakeHidden === '' &&
      o.warn === '特殊日預警' && o.cur === '災害開始' && o.train === '' && o.afterReset === 1 &&
      o.guideEff === 4 && o.guideOn === true && o.guideOffEff === 1;
    return o;
  })()`);
})();
const kit50 = (() => {
  const sb = createAppSandbox({ seed: 50 });
  return sb.run(`(() => {
    const o = {};
    const u = S.units.find((x) => x.code === '11');
    const fire = { st: {}, T: {}, k: 'mfire' }, crash = { st: {}, T: { nofire: 1 }, k: 'hiway' }, stage = { st: { stage: 1 }, T: {}, k: 'mfire' };
    const q = { u: u.id, ty: 'pump', task: 'attack', f: -1 };
    const ls = (B, qq) => tacDressSteps(B, qq).filter(Boolean).map((x) => x[1]).join('/');
    o.pumpFire = ls(fire, q);
    o.pumpCrash = ls(crash, q);
    o.stage = ls(stage, q);
    o.resc = ls(fire, { u: u.id, ty: 'resc', f: -1 });
    o.ladder = ls(fire, { u: u.id, ty: 'ladder', f: -1 });
    o.ems = ls(crash, { u: u.id, ty: 'ems', f: -1 });
    // 步驟依進度切換，總時間不變
    const d = tacDressN(fire, q);
    o.first = tacDressStep(fire, q, 0, d).s;
    o.last = tacDressStep(fire, q, d - 0.01, d).s;
    // 佈線準備：器材名稱來自車輛裝備表
    const ks = tacKitSteps(fire, q).map((x) => x[0]);
    o.kit = ks.join('/');
    o.kitHi = tacKitSteps({ st: {}, T: {}, k: 'hifire' }, q)[0][0];
    o.need = tacKitNeed(Object.assign({}, q, { hf: { k: 'veh' } }));
    o.noNeedSearch = tacKitNeed(q);
    o.noNeedDone = tacKitNeed(Object.assign({}, q, { hf: { k: 'veh' }, hl: 1 }));
    o.ok = o.pumpFire === '下車清點/開側門/背氣瓶/戴面罩手套/交 passkey' && /戴頭盔手套/.test(o.pumpCrash) && !/passkey/.test(o.pumpCrash) &&
      /集結區報到/.test(o.stage) && /取破壞器材/.test(o.resc) && /架支撐腳/.test(o.ladder) && o.ems === '下車開艙門/取急救包/取氧氣包/取AED監視器/取創傷裝備' &&
      tacDressN(fire, { ty: 'ems' }) === 4 &&
      o.first === '下車清點' && o.last === '交 passkey' && /1[.]5 吋瞄子/.test(o.kit) && /熱顯像儀/.test(o.kit) && /接上/.test(o.kit) &&
      /2[.]5 吋瞄子/.test(o.kitHi) && o.need && !o.noNeedSearch && !o.noNeedDone;
    return o;
  })()`);
})();
const hose51 = (() => {
  const sb = createAppSandbox({ seed: 51 });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    const inc = spawnK({ k: 'mfire' });
    sendLv(inc, 2); reindex(); auto(inc);
    for (let n = 0; n < 20000 && !inc.rev && S.inc.includes(inc); n++) step(0.05);
    tacInit(inc);
    const B = inc.tac;
    // 等到有小組手持水線、已充水在室內
    let q = null;
    for (let t = 0; t < 6000 && !q && S.inc.includes(inc); t++) {
      step(0.05);
      q = B.sq.find((x) => x.hl && x.line && x.f >= 0 && x.task === 'attack');
    }
    o.got = !!q;
    if (!q) return o;
    B.ai = 0; TAC.ai = 0;
    for (const x of B.sq) x.sop = 0;
    // 換成搜索：3 秒內不放下，之後水線留在原地
    const f = q.f, c = q.c;
    q.task = 'search'; q.tf = q.f; q.tc = q.c;
    for (let t = 0; t < 20; t++) step(0.05);
    o.keepShort = q.hl === 1;
    for (let t = 0; t < 60; t++) step(0.05);
    const d = (B.dl || []).find((x) => x.live && x.cs === q.cs);
    o.dropped = !!d && q.hl === 0 && d.f >= 0;
    o.noFlow = !q.line;
    // 改回射水：不會憑空冒出水線，要走去接手
    q.task = 'attack'; q.tf = f; q.tc = c;
    step(0.05);
    o.plan = q.hf ? q.hf.k : '';
    o.noInstant = !q.line;
    for (let t = 0; t < 400 && !q.hl; t++) step(0.05);
    o.picked = q.hl === 1 && !(B.dl || []).some((x) => x.id === d.id && x.live);
    // 地上的水線佔出水口
    const L = tacCapAll(inc, B);
    o.cap = L;
    o.ok = o.got && o.keepShort && o.dropped && o.noFlow && o.plan === 'dl' && o.noInstant && o.picked;
    return o;
  })()`);
})();
const hose52 = (() => {
  const sb = createAppSandbox({ seed: 52 });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    const inc = spawnK({ k: 'mfire' });
    sendLv(inc, 2); reindex(); auto(inc);
    for (let n = 0; n < 20000 && !inc.rev && S.inc.includes(inc); n++) step(0.05);
    tacInit(inc);
    const B = inc.tac;
    let q = null;
    for (let t = 0; t < 6000 && !q && S.inc.includes(inc); t++) {
      step(0.05);
      q = B.sq.find((x) => x.hl && x.line && x.f >= 0 && x.task === 'attack');
    }
    o.got = !!q;
    if (!q) return o;
    B.ai = 0; TAC.ai = 0;
    for (const x of B.sq) x.sop = 0;
    // 帶線搜索：手上的水線不放下、仍充水，任務名稱顯示帶線搜索
    o.hsOk = tacOrder(inc, q, 'hsearch', q.f, q.c, 1);
    o.hsr = q.hsr === 1 && q.task === 'search' && tacQN(B, q) === '帶線搜索';
    for (let t = 0; t < 100; t++) step(0.05);
    o.hsKeep = q.hl === 1 && (q.task !== 'search' || !!q.line);
    // 改派一般搜索：取消帶線，3 秒後放下水線
    q.task = 'idle';
    o.sOk = tacOrder(inc, q, 'search', q.f, q.c, 1);
    o.noHsr = q.hsr === 0;
    for (let t = 0; t < 100; t++) step(0.05);
    const d = (B.dl || []).find((x) => x.live && x.cs === q.cs);
    o.dropped = !!d && !q.hl;
    if (!d) return o;
    // 收回水線：前往接手點、關瞄子、沿水帶拖出、屋外捲收；出水口空出
    o.why = tacOrdWhy(B, q, 'reel');
    o.rlOk = tacOrder(inc, q, 'reel', -1, 0, 1);
    o.rlTask = q.task === 'reel' && !!q.rl;
    const ph = new Set();
    for (let t = 0; t < 6000 && q.task === 'reel'; t++) {
      step(0.05);
      if (q.rl) ph.add(q.rl.ph);
    }
    o.ph = [...ph].sort().join('');
    o.gone = !(B.dl || []).some((x) => x.id === d.id);
    o.done = q.task === 'idle' || q.task === 'decon';
    // 沒有水線可收時不能下令
    B.dl = [];
    o.none = tacReelCan(B, q) === '現場沒有放下的水線';
    o.ok =
      o.got && o.hsOk && o.hsr && o.hsKeep && o.sOk && o.noHsr && o.dropped && o.why === '' && o.rlOk && o.rlTask &&
      o.gone && o.done && o.none && /2/.test(o.ph) && /3/.test(o.ph);
    return o;
  })()`);
})();
check(
  '47. 車禍現場分布構造（散落、連環追撞、多車纏撞、前後兩處）都會出現且事故車不重疊；民車車流（各範本、回堵）不壓到事故車、我方車輛與警車，民車彼此不重疊',
  crashCheck47.ok,
  crashCheck47,
);
check(
  '48. TIM 我方車停到第 N 車道時自動封閉到第 N 線（逐線、最外側為本向全線，逆向通行不動）；高樓臨外牆走廊有對外窗供雲梯車（人孔、管道等室外／地下通道沒有窗）；新手引導等結案自動 4 倍速且可關閉；第三關幫浦 3 組、救助 2 組',
  tweak48.ok,
  tweak48,
);
check(
  '49. 戰略速度：1×／2×／4× 檔位與循環、新進線／現場請求／MAYDAY／特殊日預警／災害開始自動回到 1×（地震不預警、訓練案件不算、自動派遣時一般進線不降速但嚴重案件會）、新手引導自動加速時實際速度同步顯示且可由速度鈕關掉、重新開局回到 1×',
  speed49.ok,
  speed49,
);
check(
  '50. 戰術停車整裝顯示具體作為（依組別與案件類型：下車清點、開側門、背氣瓶、交 passkey、戴頭盔手套、集結區報到…；救護組不穿背心、取急救包／氧氣／AED／創傷裝備約 40 秒）；幫浦組拉水線前拿取水帶及瞄子、TIC、接上水線，器材名稱來自車輛裝備表',
  kit50.ok,
  kit50,
);
check(
  '51. 水線是實體：換成非射水任務 3 秒後放下，水線留在原地、不再出水；改派射水不會憑空冒出水線，要去接手地上的水線',
  hose51.ok,
  hose51,
);
check(
  '52. 帶線搜索：手上水線不放下、充水掩護，改派一般搜索才放下；收回水線：關瞄子、沿水帶拖出、屋外捲收，地上的水線移除、出水口空出',
  hose52.ok,
  hose52,
);

const histPhase53 = (() => {
  const sb = createAppSandbox({ seed: 53 });
  return sb.run(`(() => {
    const o = {};
    o.err = tacHistLaunchScenario('gasblast');
    const inc = S.inc.find((x) => x.id === sel);
    if (!inc) return o;
    inc.rev = 1;
    sendLv(inc, 2); reindex(); auto(inc); reindex();
    tacOpen(inc);
    const H = inc.hist;
    if (!H) return o;
    tacHistMapEnsure(inc);
    o.lv0 = H.lv === 0;
    const sps = H.map.spaces;
    o.unknown = sps.filter((s) => s.sv === 0).length;
    const mediaSp = sps.find((s) => s.accepts.includes('media'));
    o.mediaLocked = !!mediaSp && !tacHistCanPlace(inc, 'media', mediaSp).ok;
    o.baoLocked = !tacHistReqPolSup(inc, 'bao', true);
    const sp0 = sps.find((s) => s.sv === 0 && s.accepts.includes('icp') && !tacHistSvFail(inc, s));
    const run = (sec) => { for (let i = 0; i < sec * 10; i++) tacHistStep(inc, 0.1); };
    o.pend = !!tacHistPlaceStation(inc, 'icp', sp0.id, true) && !!H.want.icp && sp0.sv === 1 && !tacHistSpaceOf(inc, 'icp');
    run(sp0.svD + 0.5);
    o.surveyed = sp0.sv === 2 && tacHistSpaceOf(inc, 'icp') === sp0 && !H.want.icp;
    o.building = tacHistRdy(sp0, 'icp') < 1 && !tacHistLiveOf(inc, 'icp') && !tacHistBoards(inc).some((B) => B.st && B.st.icp && B.st.icp.histOv);
    run(TAC_HIST_SETUP_T.icp + 1);
    o.live = !!tacHistLiveOf(inc, 'icp') && tacHistBoards(inc).every((B) => B.st && B.st.icp && B.st.icp.histOv);
    // 同時最多兩組勘查，其餘排隊
    const rest = sps.filter((s) => s.sv === 0);
    for (const s of rest.slice(0, 3)) tacHistSurvey(inc, s.id, true);
    o.conc = sps.filter((s) => s.sv === 1).length === 2 && H.svQ.length === 1;
    // 婉拒借用：洽借失敗的空間不能設站
    const bad = sps.find((s) => s.sv !== 2 && tacHistSvFail(inc, s));
    if (bad) {
      tacHistSurvey(inc, bad.id, true);
      run(120);
      o.refused = bad.sv === 3 && !tacHistCanPlace(inc, bad.accepts[0], bad).ok;
    } else o.refused = 'none';
    // 宣告後解鎖
    o.decl = tacHistDeclare(inc, true) && H.lv === 1 && tacHistCanPlace(inc, 'media', sps.find((s) => s.sv === 2 && s.accepts.includes('media')) || mediaSp).why.indexOf('宣告') < 0;
    // 智慧配置：已勘查空間直接搭設、未勘查的先派員，完成後自動進駐；留在原地的站保留進度
    tacHistAutoPlanMap(inc, true);
    const icpSp = tacHistSpaceOf(inc, 'icp');
    o.keep = icpSp !== sp0 || tacHistRdy(sp0, 'icp') >= 1;
    run(240);
    const want = Object.keys(H.want || {});
    o.autoDone = !!tacHistSpaceOf(inc, 'treat') && want.length === 0 && !!tacHistLiveOf(inc, 'treat');
    const bot = tacHistBotHTML(inc);
    o.mobDock = bot.includes('th-mdock') && bot.includes('data-tmpane="side"') && bot.includes('th-mnext');
    o.ok = !o.err && o.mobDock && o.lv0 && o.unknown >= 6 && o.mediaLocked && o.baoLocked && o.pend && o.surveyed && o.building &&
      o.live && o.conc && o.refused && o.decl && o.keep && o.autoDone;
    return o;
  })()`);
})();
check(
  '53. 歷史性案件分階段開設：一開始是多分區事故（媒體區、保安大隊鎖住），宣告後解鎖；周邊空間要先派員勘查／洽借（同時兩組、其餘排隊，部分空間會被婉拒），站點進駐後要搭設時間，搭好才生效；智慧配置會先派員勘查再自動進駐',
  histPhase53.ok,
  histPhase53,
);

const zoom54 = (() => {
  const sb = createAppSandbox({ seed: 54 });
  return sb.run(`(() => {
    const o = {};
    const v = viewZoomNew('t');
    viewZoomAt(v, 2, 100, 50, 400, 300);
    const p = viewToWorld(v, 100, 50);
    o.anchor = Math.abs(p.x - 100) < 1e-6 && Math.abs(p.y - 50) < 1e-6 && v.z === 2;
    viewZoomAt(v, 10, 0, 0, 400, 300);
    o.max = v.z === VIEW_ZOOM_MAX;
    viewZoomAt(v, 1, 0, 0, 400, 300, -5000, -5000);
    o.clamp = v.x <= 400 - 400 / v.z + 1e-6 && v.y <= 300 - 300 / v.z + 1e-6 && v.x >= 0 && v.y >= 0;
    viewZoomAt(v, 0.01, 0, 0, 400, 300);
    o.reset = v.z === 1 && v.x === 0 && v.y === 0 && !viewZoomed(v);
    o.phone = typeof isPhone() === 'boolean' && PHONE_MQ.includes('pointer:coarse');
    o.ok = o.anchor && o.max && o.clamp && o.reset && o.phone;
    return o;
  })()`);
})();
check(
  '54. 雙指縮放檢視：以手指中點為中心縮放、最多 3 倍、平移不超出畫布、縮回 1 倍完全還原；手機版面判斷含手機橫放與平板',
  zoom54.ok,
  zoom54,
);

const lore55 = (() => {
  const sb = createAppSandbox({ seed: 55 });
  return sb.run(`(() => {
    const o = {};
    const all = (f) => { const a = []; for (let s = 0; s < 60; s++) { const x = f(s); if (x) a.push(x.text); } return a.join('|'); };
    S.day = 3;
    const n3 = all((s) => opLoreNews(s)), c3 = all((s) => opLoreComment(s));
    o.early = /新任局長|前消防局長|前局長/.test(n3) && /老局長|新局長/.test(c3);
    o.n3 = n3.length; o.c3 = c3.length;
    S.day = 22;
    S.cc = Object.assign({}, S.cc, { disp: 1 });
    const n22 = all((s) => opLoreNews(s)) + all((s) => opLoreComment(s));
    o.short = n22.includes('一席') && n22.includes('EMT-P') && n22.includes('入室');
    S.cc.disp = 3;
    S.cert = Object.assign({}, S.cert, { lastOpen: { id: 'x', n: 'x', day: 20 } });
    const after = all((s) => opLoreNews(s)) + all((s) => opLoreComment(s));
    o.fixed = after.includes('增聘派遣員') && after.includes('重啟證照') && !after.includes('只開一席派遣台');
    S.day = 4;
    o.secLore = secChiefSay().lore === true && secChiefSay().h.includes('空桌');
    o.ok = o.early && o.short && o.fixed && o.secLore;
    return o;
  })()`);
})();
check(
  '55. 背景故事連動：上任初期新聞與貼文談老局長與新局長；勤指中心一席、證照停滯、義消不能入室會被討論，增聘派遣員與證照開班後說法改變；主秘依天數說交接閒談',
  lore55.ok,
  lore55,
);

const legacy56 = (() => {
  const sb = createAppSandbox({ seed: 56 });
  return sb.run(`(() => {
    const o = {};
    S.day = 2;
    S.cc = Object.assign({}, S.cc, { disp: 1, nurse: 0 });
    const s0 = legacyShift();
    o.start = s0 < 0.1;
    const m0 = mailLetters();
    o.mail0 = m0.length >= 2 && m0.some((m) => m.k === 'disp' && m.body.includes('老局長')) && mailHeader().includes('老局長');
    // 50 天後、做過幾件事：世界改談現任局長
    S.day = 60;
    S.cc.disp = 4;
    S.cert = Object.assign({}, S.cert, { lastOpen: { id: 'x', n: 'x', day: 30 } });
    statsEnsure().tot.tac = 6;
    const s1 = legacyShift();
    o.late = s1 >= 0.85;
    o.mail1 = !mailHeader().includes('老局長') && mailLetters().some((m) => m.k === 'tac5' || m.k === 'disp2' || m.k === 'certok');
    let oldN = 0, newN = 0;
    for (let s = 0; s < 400; s++) { const c = opLoreComment(s); if (c) { if (c.text.includes('老局長')) oldN++; if (/局長本人|現在這個局長|新的那位/.test(c.text)) newN++; } }
    o.posts = newN > oldN;
    o.oldN = oldN; o.newN = newN;
    o.chief = typeof secLegacySay === 'function' && (S.day = 60, secLegacySay().length > 0);
    o.ok = o.start && o.mail0 && o.late && o.mail1 && o.posts && o.chief;
    return o;
  })()`);
})();
check(
  '56. 交接漣漪：開局大家談老局長，局長信箱由老局長設立；隨天數與作為（增聘派遣員、證照、親自指揮）世界改談現任局長，信件、貼文與主秘台詞跟著變',
  legacy56.ok,
  legacy56,
);

const ending57 = (() => {
  const sb = createAppSandbox({ seed: 57 });
  return sb.run(`(() => {
    const o = {};
    S.day = 3;
    o.roeStd = roeLoreNote('std').includes('老局長') && roeLoreQuote('x').includes('老局長');
    o.roeMine = roeLoreNote('custom').includes('調整過');
    o.mailNoRoe = !mailLetters().some((m) => m.k === 'roe');
    const keep = ROE_GLOBAL.doorPass;
    ROE_GLOBAL.doorPass = 'open';
    S.day = 9;
    let seen = false;
    for (let d = 2; d < 20 && !seen; d++) { S.day = d; seen = mailLetters().some((m) => m.k === 'roe'); }
    o.mailRoe = seen;
    ROE_GLOBAL.doorPass = keep;
    // 結局：撤換時的送別，提到出缺牌與老局長的電話，最後是空白紙條
    S.day = 20;
    const L = secEpilogueLines();
    o.epi = L.length >= 3 && L.some((l) => l.includes('出缺牌')) && L.some((l) => l.includes('老局長打電話')) && L[L.length - 1].includes('紙條');
    S.over = true;
    o.panel = detailHTML().includes('epilogue');
    S.over = false;
    o.ok = o.roeStd && o.roeMine && o.mailNoRoe && o.mailRoe && o.epi && o.panel;
    return o;
  })()`);
})();
check(
  '57. 老局長的作戰規則與結局：ROE 面板標示沿用老局長的規則並附他的話，改過規則後信箱有分隊長來信；結局由主秘送別，提到出缺牌、老局長的電話與留給下一任的紙條',
  ending57.ok,
  ending57,
);

const stnMail58 = (() => {
  const sb = createAppSandbox({ seed: 58 });
  return sb.run(`(() => {
    const o = {};
    // 局長信箱：各種狀態組合下，所有請求或困擾的信都指向玩家能處理的地方
    const bad = [];
    const H = hrEnsure();
    const keepMor = H.morale;
    for (const disp of [1, 3, 6]) for (const mor of [40, 70, 90]) for (const day of [3, 12, 40]) {
      S.day = day; S.cc = Object.assign({}, S.cc, { disp }); H.morale = mor;
      for (const m of mailLetters()) if ((m.tone === 'ask' || m.tone === 'worry') && !m.go) bad.push(m.k);
    }
    H.morale = keepMor;
    o.mailBad = [...new Set(bad)];
    o.mailOk = o.mailBad.length === 0;
    // 分隊平面圖：點分隊座標選得到、右欄有平面圖與車輛
    const si = 3, sp = SPOT[si];
    o.hit = stnHit(sp.p[0] + 0.5, sp.p[1] + 0.5, 20) === si;
    sel = null; selU = null; selStn = si;
    const html = detailHTML();
    o.panel = html.includes('stnView') && html.includes(stnName(si)) && html.includes('配屬車輛');
    sel = S.inc.length ? S.inc[0].id : 12345;
    detailHTML();
    o.clear = selStn === null;
    o.ok = o.mailOk && o.hit && o.panel && o.clear;
    return o;
  })()`);
})();
check(
  '58. 局長信箱的請求都有處理方式（附前往處理的按鈕或提示）；地圖點分隊顯示分隊平面圖與人力車輛，選其他東西後自動關閉',
  stnMail58.ok,
  stnMail58,
);

const oldDir59 = (() => {
  const sb = createAppSandbox({ seed: 59 });
  return sb.run(`(() => {
    const o = {};
    const H = hrEnsure();
    const keep = { day: S.day, cc: S.cc, mor: H.morale };
    const first = () => mailLetters()[0] || {};
    // 老局長第 6 天起每 7 天來一封信，排在最前面；其他天沒有
    S.cc = Object.assign({}, S.cc, { disp: 2 }); H.morale = 70;
    S.day = 6; o.d6 = first().tone === 'old';
    S.day = 7; o.d7none = !mailLetters().some((m) => m.tone === 'old');
    // 派遣席還是 1 席：問勤指中心，附前往處理的按鈕
    S.cc = Object.assign({}, S.cc, { disp: 1 }); S.day = 13;
    const m13 = first();
    o.cc = m13.tone === 'old' && m13.go && m13.go.tab === 'cc' && /勤指中心/.test(m13.body);
    // 士氣低：提醒弟兄累了，指向會計人事
    S.cc = Object.assign({}, S.cc, { disp: 3 }); H.morale = 40; S.day = 20;
    const m20 = first();
    o.mor = m20.tone === 'old' && m20.go && m20.go.tab === 'acct:hr';
    H.morale = 70;
    // 署名一致、不是請求信
    o.sign = /退休的老傢伙/.test(m20.body);
    // 分隊擺設跟著士氣變
    const si = 3;
    H.morale = 85; o.poster = stnDecor(si, stnCrew(si)).poster === true;
    H.morale = 40; o.mess = stnDecor(si, stnCrew(si)).mess === true;
    S.day = keep.day; S.cc = keep.cc; H.morale = keep.mor;
    // 出勤準備：只讀，不改車輛狀態
    const u = S.units.find((v) => v.si === si && v.st === 'idle');
    const snap = JSON.stringify(u);
    const st0 = u.st, t0 = u.turn;
    u.st = 'go'; u.turn = 6;
    const snap2 = JSON.stringify(u);
    o.label = stnUnitState(u) === '整裝出勤中' && stnPrep(u);
    const p1 = stnProg(u); u.turn = 1; const p2 = stnProg(u);
    o.prog = p1 >= 0 && p2 > p1 && p2 <= 1;
    u.turn = 6; o.readonly = JSON.stringify(u) === snap2;
    u.st = st0; u.turn = t0;
    o.restored = JSON.stringify(u) === snap;
    o.ok = o.d6 && o.d7none && o.cc && o.mor && o.sign && o.poster && o.mess && o.label && o.prog && o.readonly && o.restored;
    return o;
  })()`);
})();
check(
  '59. 退休的老局長偶爾來信關心（第 6 天起每 7 天），內容看派遣席與士氣，問到能處理的事會附按鈕；分隊擺設隨士氣改變；出勤整裝進度只讀不改車輛',
  oldDir59.ok,
  oldDir59,
);

console.log(failCount ? `${failCount} 項失敗（通過 ${passCount} 項）` : `全部 ${passCount} 項互動回歸測試通過`);
process.exit(failCount ? 1 : 0);
