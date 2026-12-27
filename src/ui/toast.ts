// 非侵入式操作回饋通知中心（右下角堆疊，最多同時顯示 3 則，自動消散）

export type ToastTone = 'info' | 'ok' | 'warn' | 'err';

const MAX_TOASTS = 3;

/**
 * 戰術畫面開著時，通知改疊在平面圖左下角，不蓋住小組看板、指令按鈕、側欄與正面道路上的車；
 * 並讓點擊穿透（is-tac），底下的房間與車輛照樣點得到。
 */
function placeToasts(host: HTMLElement): void {
  const tac = document.getElementById('tac');
  const on = !!tac && !tac.hidden;
  host.classList.toggle('is-tac', on);
  const bot = on ? document.getElementById('tacBot') : null;
  const map = on ? document.getElementById('tcv') : null;
  if (!bot || !map || !bot.getBoundingClientRect || !map.getBoundingClientRect) {
    host.style.bottom = '';
    host.style.right = '';
    host.style.left = '';
    return;
  }
  // 歷史性案件總覽的工具盤畫在畫布最下面，通知疊在它上方
  const tray = Number(map.dataset?.tray) || 0;
  host.style.bottom = `${Math.round(window.innerHeight - bot.getBoundingClientRect().top + 10 + tray)}px`;
  // 手機沿用樣式表的滿版寬度
  const wide = window.innerWidth > 820;
  host.style.right = wide ? 'auto' : '';
  host.style.left = wide ? `${Math.max(10, Math.round(map.getBoundingClientRect().left + 8))}px` : '';
}

let botWatched = false;
/** 看板或指令列展開、收合時，已經顯示的通知跟著移動 */
function watchTacBot(host: HTMLElement): void {
  const bot = document.getElementById('tacBot');
  if (botWatched || !bot || typeof ResizeObserver === 'undefined') return;
  botWatched = true;
  new ResizeObserver(() => {
    if (host.children.length) placeToasts(host);
  }).observe(bot);
}

/** iconHTML：文字左邊的圖示（只給程式自己的 SVG，例如成就圖示）；一次多個就排在文字上方 */
export function uiToast(
  title: string,
  detail?: string,
  tone: ToastTone = 'info',
  durationMs = 3000,
  iconHTML = '',
): void {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const host = document.getElementById('toastStack');
  if (!host || typeof document.createElement !== 'function') return;

  while (host.children.length >= MAX_TOASTS && host.firstElementChild) {
    host.removeChild(host.firstElementChild);
  }

  placeToasts(host);
  watchTacBot(host);

  const card = document.createElement('div');
  card.className = tone === 'info' ? 'toast' : `toast ${tone}`;
  card.setAttribute('role', 'status');

  if (iconHTML) {
    card.classList.add('has-ic');
    const ic = document.createElement('div');
    ic.className = iconHTML.split('<svg').length > 2 ? 'toast-ic many' : 'toast-ic';
    ic.innerHTML = iconHTML;
    card.appendChild(ic);
  }

  const head = document.createElement('div');
  head.className = 'toast-t';
  head.textContent = title;
  card.appendChild(head);

  if (detail) {
    const desc = document.createElement('div');
    desc.className = 'toast-d';
    desc.textContent = detail;
    card.appendChild(desc);
  }

  let closed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const dismiss = (): void => {
    if (closed) return;
    closed = true;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (card.parentNode === host) {
      host.removeChild(card);
    }
  };

  card.addEventListener('click', dismiss);
  host.appendChild(card);

  if (durationMs > 0) {
    timer = setTimeout(dismiss, durationMs);
  }
}
