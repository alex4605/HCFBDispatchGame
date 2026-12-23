// 共用 DOM 查詢與就地差量更新（morph）：避免整塊 innerHTML 重建造成重排與點擊落空

let cachedTpl: HTMLTemplateElement | null = null;

function getTemplate(): HTMLTemplateElement {
  if (!cachedTpl) cachedTpl = document.createElement('template');
  return cachedTpl;
}

/** 依 ID 取元素 */
export function $<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

/** 比較兩個 DOM 元素的 data-* 鍵值是否一致；不同則視為不同元件整顆替換 */
export function sameKey(a: HTMLElement, b: HTMLElement): boolean {
  const x = a.dataset;
  const y = b.dataset;
  for (const k in y) if (x[k] !== y[k]) return false;
  for (const k in x) if (!(k in y)) return false;
  return true;
}

/** 同步單一元素節點的屬性、表單值與子樹 */
export function patchEl(a: Element, b: Element): void {
  const an = a.attributes;
  const bn = b.attributes;
  for (let i = an.length - 1; i >= 0; i--) if (!b.hasAttribute(an[i].name)) a.removeAttribute(an[i].name);
  for (let i = 0; i < bn.length; i++) {
    const t = bn[i];
    if (a.getAttribute(t.name) !== t.value) a.setAttribute(t.name, t.value);
  }
  if (a.tagName === 'INPUT') {
    const inp = a as HTMLInputElement;
    const v = b.getAttribute('value') || '';
    if (inp.value !== v) inp.value = v;
  }
  patchKids(a, b);
  if (a.tagName === 'SELECT') {
    const selEl = a as HTMLSelectElement;
    const opt = b.querySelector('option[selected]') as HTMLOptionElement | null;
    if (opt && selEl.value !== opt.value) selEl.value = opt.value;
  }
}

/** 逐一比對並就地更新子節點列表 */
export function patchKids(a: Node, b: Node): void {
  let x = a.firstChild;
  let y = b.firstChild;
  while (y) {
    const ny = y.nextSibling;
    if (!x) a.appendChild(y);
    else {
      const nx = x.nextSibling;
      if (
        x.nodeType !== y.nodeType ||
        x.nodeName !== y.nodeName ||
        (x.nodeType === 1 && !sameKey(x as HTMLElement, y as HTMLElement))
      ) {
        a.replaceChild(y, x);
      } else if (x.nodeType === 1) {
        patchEl(x as Element, y as Element);
      } else if (x.nodeValue !== y.nodeValue) {
        x.nodeValue = y.nodeValue;
      }
      x = nx;
    }
    y = ny;
  }
  while (x) {
    const nx = x.nextSibling;
    a.removeChild(x);
    x = nx;
  }
}

/** 以最小 DOM 變動將 HTML 字串套用至容器節點 */
export function morph(el: Element | null, html: string): void {
  if (!el) return;
  const tpl = getTemplate();
  tpl.innerHTML = html;
  patchKids(el, tpl.content);
}

/** 文字放進 HTML 前跳脫 */
export function escHtml(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 事件目標元素（點到文字節點時取它的父元素） */
export function evTargetEl(e: Event): Element | null {
  const t = e.target;
  if (!t) return null;
  if (typeof Element !== 'undefined' && t instanceof Element) return t;
  const maybeNode = t as { parentElement?: Element | null };
  return maybeNode.parentElement ?? null;
}
