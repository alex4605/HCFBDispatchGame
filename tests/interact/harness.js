// 互動回歸測試共用測試殼：check() 計數與 createAppSandbox()（Node VM + 輕量 DOM/Canvas，執行真實 dist/app.bundle.js）
// 各主題測試在 tests/interact/*.js，由 tests/interact.js 依序載入
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const BUNDLE_PATH = path.resolve(__dirname, '..', '..', 'dist', 'app.bundle.js');
if (!fs.existsSync(BUNDLE_PATH)) {
  console.error('找不到 dist/app.bundle.js，請先執行 npm run bundle');
  process.exit(1);
}
const BUNDLE_CODE = fs.readFileSync(BUNDLE_PATH, 'utf8');
const TAC_HIST_FINISH_ALL = `function tacHistFinishAll(inc) {
  if (inc && !inc.hist) tacHistDeclare(inc, true);
  const H = inc && inc.hist;
  if (!H || !H.map) return;
  for (let i = 0; i < 6; i++) {
    if (H.svQ) {
      for (const id of H.svQ.splice(0)) {
        const sp = H.map.spaces.find((s) => s.id === id);
        if (sp && tacHistSvOf(sp) === 0) histSvBegin(sp);
      }
    }
    const act = H.map.spaces.filter((s) => s.sv === 1);
    if (!act.length) break;
    for (const sp of act) {
      const fail = histSvFail(inc.id, sp);
      sp.sv = fail ? 3 : 2;
      sp.svT = sp.svD;
      tacHistSvDone(inc, sp, fail, false);
    }
  }
  for (const sp of H.map.spaces) {
    if (!sp.rdy) continue;
    for (const k of Object.keys(sp.rdy)) sp.rdy[k] = 1;
  }
  tacHistSyncStations(inc);
}`;

function check(name, cond, detail) {
  if (cond) {
    console.log('PASS ' + name + (detail ? '  ' + JSON.stringify(detail) : ''));
  } else {
    process.exitCode = 1;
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
        createImageData(w, h) {
          return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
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
    'btnMenu',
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
  // 固定亂數來源：測試裡「開新局」會用 Math.random 另取城市種子，不固定的話偶爾抽到特別的城市而失敗
  vm.runInContext('{ let r = 20011; Math.random = () => (r = (r * 48271) % 2147483647) / 2147483647; }', ctx);
  vm.runInContext(BUNDLE_CODE, ctx, { filename: 'dist/app.bundle.js' });
  // 測試用：spawn 抽到不可達的位置會回傳 undefined；指定案類時重抽到成功為止，避免亂數順序一變就拿到前一件案件
  vm.runInContext(
    "globalThis.spawnK = (o, n = 40) => { for (let i = 0; i < n; i++) { const x = spawn(o); if (x) return x; } throw new Error('spawnK：' + JSON.stringify(o) + ' 連續 ' + n + ' 次產生失敗'); };",
    ctx,
  );

  // 測試用：立即完成歷史性案件的所有勘查與搭設
  vm.runInContext(TAC_HIST_FINISH_ALL, ctx);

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

/** 印出總結並以失敗數決定結束碼 */
module.exports = { check, createAppSandbox };
