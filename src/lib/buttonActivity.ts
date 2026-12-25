export type ToastKind = 'success' | 'error' | 'info' | 'warning';
export type BellCategory = 'admin' | 'deposit' | 'settings' | 'verification' | 'purchase' | 'other';

export interface ToastItem {
  id: string;
  kind: ToastKind;
  title?: string;
  text: string;
  durationMs: number;
  createdAt: number;
}

export interface ClientNotificationItem {
  id: string;
  kind: ToastKind;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

type ToastListener = (toasts: ToastItem[]) => void;
type ClientNotificationListener = (items: ClientNotificationItem[]) => void;

const CLIENT_NOTIF_STORAGE_KEY = 'sv_client_notifications_v1';
const MAX_CLIENT_NOTIFS = 40;

const toastListeners = new Set<ToastListener>();
const notifListeners = new Set<ClientNotificationListener>();
let toastList: ToastItem[] = [];
let clientNotifications: ClientNotificationItem[] = loadStoredNotifications();
let toastSeq = 0;
let lastSuccessToastAt = 0;
let lastToastText = '';
let lastToastAt = 0;

function defaultTitle(kind: ToastKind): string {
  switch (kind) {
    case 'success':
      return 'Success';
    case 'error':
      return 'Notice';
    case 'warning':
      return 'Attention';
    default:
      return 'Update';
  }
}

function loadStoredNotifications(): ClientNotificationItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(CLIENT_NOTIF_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ClientNotificationItem =>
          item &&
          typeof item.id === 'string' &&
          typeof item.message === 'string' &&
          typeof item.title === 'string' &&
          typeof item.createdAt === 'string',
      )
      .slice(0, MAX_CLIENT_NOTIFS);
  } catch {
    return [];
  }
}

function persistNotifications() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      CLIENT_NOTIF_STORAGE_KEY,
      JSON.stringify(clientNotifications.slice(0, MAX_CLIENT_NOTIFS)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function emitNotifications() {
  const snapshot = [...clientNotifications];
  for (const listener of notifListeners) {
    listener(snapshot);
  }
}

function emitToasts() {
  const snapshot = [...toastList];
  for (const listener of toastListeners) {
    listener(snapshot);
  }
}

export function subscribeClientNotifications(listener: ClientNotificationListener): () => void {
  notifListeners.add(listener);
  listener([...clientNotifications]);
  return () => {
    notifListeners.delete(listener);
  };
}

export function markAllClientNotificationsRead() {
  let changed = false;
  clientNotifications = clientNotifications.map((n) => {
    if (!n.isRead) {
      changed = true;
      return { ...n, isRead: true };
    }
    return n;
  });
  if (changed) {
    persistNotifications();
    emitNotifications();
  }
}

export function clearClientNotifications() {
  clientNotifications = [];
  persistNotifications();
  emitNotifications();
}

export function subscribeToasts(listener: ToastListener): () => void {
  toastListeners.add(listener);
  listener([...toastList]);
  return () => {
    toastListeners.delete(listener);
  };
}

export function dismissToast(id: string) {
  const next = toastList.filter((t) => t.id !== id);
  if (next.length !== toastList.length) {
    toastList = next;
    emitToasts();
  }
}

// --- Focused Button & Inline Under-Button Notice Anchor ---
let lastInteractedButton: HTMLButtonElement | null = null;
let lastInteractedAt = 0;
let listenersInstalled = false;
let activeInlineNoticeEl: HTMLElement | null = null;
let activeInlineTimer: number | null = null;
const activeCounts = new WeakMap<HTMLButtonElement, number>();

function isValidTargetButton(el: EventTarget | null): HTMLButtonElement | null {
  if (typeof HTMLButtonElement === 'undefined' || !(el instanceof Element)) return null;
  const btn = el.closest('button');
  if (!btn || !(btn instanceof HTMLButtonElement)) return null;
  if (btn.dataset.noSpinner === 'true') return null;
  return btn;
}

function recordButton(btn: HTMLButtonElement | null) {
  if (!btn || !btn.isConnected) return;
  lastInteractedButton = btn;
  lastInteractedAt = Date.now();
}

export function installButtonActivityListeners(): () => void {
  if (typeof document === 'undefined' || listenersInstalled) {
    return () => {};
  }
  listenersInstalled = true;

  const onPointerOrClick = (ev: Event) => {
    const btn = isValidTargetButton(ev.target);
    if (btn) recordButton(btn);
  };

  const onSubmit = (ev: Event) => {
    const submitEv = ev as SubmitEvent;
    if (submitEv.submitter instanceof HTMLButtonElement) {
      recordButton(submitEv.submitter);
      return;
    }
    const form = ev.target;
    if (form instanceof HTMLFormElement) {
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"], button:not([type])');
      if (submitBtn) recordButton(submitBtn);
    }
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      const btn = isValidTargetButton(ev.target);
      if (btn) recordButton(btn);
    }
  };

  document.addEventListener('pointerdown', onPointerOrClick, true);
  document.addEventListener('click', onPointerOrClick, true);
  document.addEventListener('submit', onSubmit, true);
  document.addEventListener('keydown', onKeyDown, true);

  return () => {
    document.removeEventListener('pointerdown', onPointerOrClick, true);
    document.removeEventListener('click', onPointerOrClick, true);
    document.removeEventListener('submit', onSubmit, true);
    document.removeEventListener('keydown', onKeyDown, true);
    listenersInstalled = false;
  };
}

function pickFocusedButton(maxAgeMs = 1200): HTMLButtonElement | null {
  if (typeof document === 'undefined') return null;
  const now = Date.now();
  if (lastInteractedButton && lastInteractedButton.isConnected && now - lastInteractedAt <= maxAgeMs) {
    return lastInteractedButton;
  }
  if (
    document.activeElement instanceof HTMLButtonElement &&
    document.activeElement.dataset.noSpinner !== 'true' &&
    document.activeElement.isConnected &&
    now - lastInteractedAt <= maxAgeMs
  ) {
    return document.activeElement;
  }
  return null;
}

function clearActiveInlineNotice() {
  if (activeInlineTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeInlineTimer);
    activeInlineTimer = null;
  }
  if (activeInlineNoticeEl && activeInlineNoticeEl.parentNode) {
    activeInlineNoticeEl.parentNode.removeChild(activeInlineNoticeEl);
  }
  activeInlineNoticeEl = null;
}

function findInlineNoticeAnchor(btn: HTMLButtonElement): Element | null {
  // Respect explicit anchor target if provided via data-notice-anchor selector
  const customSelector = btn.dataset.noticeAnchor;
  if (customSelector) {
    const customTarget = document.querySelector(customSelector);
    if (customTarget) return customTarget;
  }

  // Never insert inside sticky/fixed top headers, nav bars, or sidebars — those go to the bell only
  if (btn.closest('header, nav, aside')) {
    return null;
  }

  const parent = btn.parentElement;
  if (!parent) return btn;

  // If the button sits inside a horizontal flex row with sibling buttons/controls,
  // place the notice right under the row so it renders cleanly across the full width.
  if (typeof window !== 'undefined') {
    const parentStyle = window.getComputedStyle(parent);
    const isHorizontalFlex =
      (parentStyle.display === 'flex' || parentStyle.display === 'inline-flex') &&
      parentStyle.flexDirection.startsWith('row');
    const isGrid = parentStyle.display === 'grid' && parent.children.length > 1;
    if ((isHorizontalFlex && parent.children.length > 1) || isGrid) {
      return parent;
    }
  }

  return btn;
}

function buildInlineIconSvg(kind: ToastKind): SVGSVGElement {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.classList.add('sv-inline-notice-icon');

  if (kind === 'success') {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '9');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'm9 12 2 2 4-4');
    svg.appendChild(circle);
    svg.appendChild(path);
  } else if (kind === 'warning') {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M12 9v4m0 4h.01M10.3 3.9 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z');
    svg.appendChild(path);
  } else if (kind === 'error') {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '9');
    const p1 = document.createElementNS(svgNS, 'path');
    p1.setAttribute('d', 'M12 8v4m0 4h.01');
    svg.appendChild(circle);
    svg.appendChild(p1);
  } else {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '9');
    const p1 = document.createElementNS(svgNS, 'path');
    p1.setAttribute('d', 'M12 16v-4m0-4h.01');
    svg.appendChild(circle);
    svg.appendChild(p1);
  }
  return svg;
}

function renderInlineNoticeUnderButton(item: ToastItem) {
  if (typeof document === 'undefined') return;
  // Allow longer window (60s) so slow API calls still attach under the clicked Pay/Submit button
  const btn = pickFocusedButton(60_000);
  if (!btn) return;

  // If the button declares a custom inline renderer (e.g. Pay button showing Token/PIN/Ref box), skip DOM injection
  if (btn.dataset.inlineNotice === 'custom') {
    clearActiveInlineNotice();
    return;
  }

  const anchor = findInlineNoticeAnchor(btn);
  if (!anchor || !anchor.parentNode) return;

  clearActiveInlineNotice();

  const wrap = document.createElement('div');
  wrap.className = `sv-inline-notice sv-inline-notice--${item.kind}`;
  wrap.setAttribute('role', item.kind === 'error' ? 'alert' : 'status');
  wrap.setAttribute('aria-live', 'polite');

  const icon = buildInlineIconSvg(item.kind);
  const body = document.createElement('div');
  body.className = 'sv-inline-notice-body';

  if (item.title) {
    const titleEl = document.createElement('p');
    titleEl.className = 'sv-inline-notice-title';
    titleEl.textContent = item.title;
    body.appendChild(titleEl);
  }

  const textEl = document.createElement('p');
  textEl.className = 'sv-inline-notice-text';
  textEl.textContent = item.text;
  body.appendChild(textEl);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'sv-inline-notice-close';
  closeBtn.dataset.noSpinner = 'true';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => {
    clearActiveInlineNotice();
  });

  wrap.appendChild(icon);
  wrap.appendChild(body);
  wrap.appendChild(closeBtn);

  anchor.insertAdjacentElement('afterend', wrap);
  activeInlineNoticeEl = wrap;

  // Keep error/warning visible longer so the user always has time to read it
  const hideAfterMs = item.kind === 'error' ? 9000 : item.kind === 'warning' ? 8000 : 6000;
  activeInlineTimer = window.setTimeout(() => {
    if (activeInlineNoticeEl === wrap) {
      clearActiveInlineNotice();
    }
  }, hideAfterMs);
}

export function showToast(input: {
  kind: ToastKind;
  title?: string;
  text: string;
  durationMs?: number;
  skipInline?: boolean;
  bellCategory?: BellCategory;
  saveToBell?: boolean;
}) {
  const text = input.text.trim();
  if (!text) return;

  const now = Date.now();
  if (text === lastToastText && now - lastToastAt < 800) {
    return;
  }
  lastToastText = text;
  lastToastAt = now;

  if (input.kind === 'success') {
    lastSuccessToastAt = now;
  }

  const title = input.title || defaultTitle(input.kind);
  const durationMs =
    input.durationMs ??
    (input.kind === 'error' ? 6500 : input.kind === 'warning' ? 5800 : 4800);

  const id = `sv-notif-${++toastSeq}-${now}`;
  const item: ToastItem = {
    id,
    kind: input.kind,
    title,
    text,
    durationMs,
    createdAt: now,
  };

  // Button/action clicks show inline under the clicked button only.
  // The Notification Bell is strictly for backend deposit notifications and admin messages.
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(CLIENT_NOTIF_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  if (clientNotifications.length > 0) {
    clientNotifications = [];
    emitNotifications();
  }

  // Place notification strictly under the clicked button (never floating at top of screen).
  if (!input.skipInline) {
    renderInlineNoticeUnderButton(item);
  }

  toastList = [item];
  emitToasts();

  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      dismissToast(id);
    }, durationMs);
  }
}

export function hadRecentSuccessToast(windowMs = 600): boolean {
  return Date.now() - lastSuccessToastAt < windowMs;
}

function isNonActionButton(btn: HTMLButtonElement): boolean {
  if (btn.dataset.noSpinner === 'true') return true;
  if (btn.closest('header, nav, aside, [role="tablist"], [role="menu"]')) return true;
  const role = btn.getAttribute('role');
  if (role === 'tab' || role === 'switch' || role === 'menuitem' || role === 'option') return true;
  if (btn.getAttribute('aria-haspopup') || btn.getAttribute('aria-expanded') !== null) return true;
  // Skip card-style buttons containing multi-block layouts
  if (btn.querySelector('p, h1, h2, h3, h4')) return true;
  const label = `${btn.textContent || ''} ${btn.getAttribute('aria-label') || ''}`.trim().toLowerCase();
  if (!label) return true;
  if (/^(close|cancel|back|dismiss|menu|open|hide|show|copy|clear|filter|next|previous|prev|return)\b/.test(label)) {
    return true;
  }
  return false;
}

function buttonAlreadyShowsLoading(btn: HTMLButtonElement): boolean {
  if (btn.disabled) return true;
  if (btn.querySelector('.animate-spin')) return true;
  const text = (btn.textContent || '').trim().toLowerCase();
  return /please wait|loading|verifying|saving|submitting|processing|sending|checking|updating|creating|deleting/.test(text);
}

function shouldShowButtonSpinner(btn: HTMLButtonElement, isMutation: boolean): boolean {
  if (!isMutation) return false;
  if (btn.dataset.spinner === 'true') return !buttonAlreadyShowsLoading(btn);
  if (isNonActionButton(btn)) return false;
  if (buttonAlreadyShowsLoading(btn)) return false;
  // Always allow real form submit buttons; allow other action buttons only right after a click
  if (btn.type === 'submit') return true;
  return Date.now() - lastInteractedAt <= 450;
}

export function beginButtonActivity(options: { isMutation: boolean; fallbackSuccessText?: string }) {
  const btn = pickFocusedButton(options.isMutation ? 900 : 450);
  const startedAt = Date.now();
  const applySpinner = Boolean(btn && shouldShowButtonSpinner(btn, options.isMutation));

  if (btn && options.isMutation) {
    // Clear any stale notice before starting a new action on this button
    clearActiveInlineNotice();
  }

  if (btn && applySpinner) {
    const prevCount = activeCounts.get(btn) ?? 0;
    activeCounts.set(btn, prevCount + 1);
    if (prevCount === 0) {
      btn.setAttribute('aria-busy', 'true');
      btn.dataset.svPrevDisabled = btn.disabled ? '1' : '0';
      btn.classList.add('sv-btn-loading');
      if (!btn.disabled) {
        btn.disabled = true;
      }
    }
  }

  return (ok: boolean) => {
    if (btn && applySpinner) {
      const nextCount = Math.max(0, (activeCounts.get(btn) ?? 1) - 1);
      activeCounts.set(btn, nextCount);
      if (nextCount === 0) {
        btn.classList.remove('sv-btn-loading', 'sv-btn-loading-soft');
        btn.removeAttribute('aria-busy');
        if (btn.dataset.svPrevDisabled === '0') {
          btn.disabled = false;
        }
        delete btn.dataset.svPrevDisabled;
      }
    }

    if (ok && options.fallbackSuccessText && Date.now() - startedAt >= 0) {
      window.setTimeout(() => {
        if (!hadRecentSuccessToast(750)) {
          showToast({ kind: 'success', text: options.fallbackSuccessText! });
        }
      }, 160);
    }
  };
}
