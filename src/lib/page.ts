// 모든 페이지에서 도는 작은 스크립트(레이아웃 Base.astro가 부른다).

/** 열린 메뉴를 Esc로 닫는다. 바깥을 눌러 닫는 것은 CSS가 맡는다(global.css .game-menu[open] summary::before) */
export function closeMenuOnEscape(menu: HTMLDetailsElement) {
  menu.ownerDocument.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary')?.focus();
  });
}

/** 지금 페이지와 받은 파일 가운데 이 사이트 것만 고른다 */
export function sameOriginUrls(page: string, resources: string[]): string[] {
  const { origin, pathname, search } = new URL(page);
  return [...new Set([origin + pathname + search, ...resources.filter((u) => new URL(u).origin === origin)])];
}

/**
 * 서비스 워커 등록. 첫 방문에서는 페이지와 CSS·글꼴이 워커보다 먼저 받아져 저장되지 않는다.
 * 그대로 두면 인터넷이 끊긴 뒤 새로고침했을 때 열리지 않으므로, 받은 파일 목록을 워커에 알려 저장하게 한다.
 */
export async function setupOffline() {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const firstVisit = !sw.controller;
  await sw.register('/sw.js');
  if (!firstVisit) return;
  const { active } = await sw.ready;
  // buffered: 지금까지 받은 파일도 한꺼번에 알려 준다. 뒤늦게 받는 파일은 받을 때마다 알려 준다
  new PerformanceObserver((list) =>
    active?.postMessage({ type: 'cache', urls: sameOriginUrls(location.href, list.getEntries().map((e) => e.name)) }),
  ).observe({ type: 'resource', buffered: true });
}
