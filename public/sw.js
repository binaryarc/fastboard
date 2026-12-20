// fastboard 서비스 워커 — 카페 Wi-Fi가 끊겨도 한 번 연 페이지와 점수표가 동작하게 한다.
// HTML: 네트워크 우선(최신 콘텐츠) → 실패 시 캐시. /_astro/ 해시 자산: 캐시 우선(파일명이 바뀌면 새 파일).
// ponytail: 수동 캐시 전략. 사전 캐시 목록이 필요해지면 Workbox(@vite-pwa/astro)로 교체.
const CACHE = 'fastboard-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    return (await cache.match(request)) || (await cache.match('/')) || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) (await caches.open(CACHE)).put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(url.pathname.startsWith('/_astro/') ? cacheFirst(request) : networkFirst(request));
});
