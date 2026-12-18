// 非侵入式操作回饋通知中心（右下角堆疊，最多同時顯示 3 則，自動消散）

export type ToastTone = 'info' | 'ok' | 'warn' | 'err';

const MAX_TOASTS = 3;

export function uiToast(title: string, detail?: string, tone: ToastTone = 'info', durationMs = 3000): void {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const host = document.getElementById('toastStack');
  if (!host || typeof document.createElement !== 'function') return;

  while (host.children.length >= MAX_TOASTS && host.firstElementChild) {
    host.removeChild(host.firstElementChild);
  }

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
