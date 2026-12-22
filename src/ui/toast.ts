// 非侵入式操作回饋通知中心（右下角堆疊，最多同時顯示 3 則，自動消散）

export type ToastTone = 'info' | 'ok' | 'warn' | 'err';

const MAX_TOASTS = 3;

/**
 * 戰術畫面開著時，通知改疊在指令列上方、對齊平面圖右緣，不蓋住小組看板、指令按鈕與側欄；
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
    return;
  }
  host.style.bottom = `${Math.round(window.innerHeight - bot.getBoundingClientRect().top + 10)}px`;
  host.style.right = `${Math.max(10, Math.round(window.innerWidth - map.getBoundingClientRect().right + 10))}px`;
}

export function uiToast(title: string, detail?: string, tone: ToastTone = 'info', durationMs = 3000): void {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const host = document.getElementById('toastStack');
  if (!host || typeof document.createElement !== 'function') return;

  while (host.children.length >= MAX_TOASTS && host.firstElementChild) {
    host.removeChild(host.firstElementChild);
  }

  placeToasts(host);

  const card = document.createElement('div');
  card.className = tone === 'info' ? 'toast' : `toast ${tone}`;
  card.setAttribute('role', 'status');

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
