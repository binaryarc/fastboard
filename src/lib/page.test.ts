// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { closeMenuOnEscape, matchesGame, sameOriginUrls, setupGameSearch } from './page';

describe('게임 목록 메뉴', () => {
  let menu: HTMLDetailsElement;
  const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key }));
  beforeEach(() => {
    document.body.innerHTML = '<details class="game-menu"><summary>게임 목록</summary><ul></ul></details>';
    menu = document.querySelector('details')!;
    closeMenuOnEscape(menu);
  });

  it('열려 있을 때 Esc를 누르면 닫고 메뉴 버튼으로 초점을 돌린다', () => {
    menu.open = true;
    press('a');
    expect(menu.open).toBe(true);
    press('Escape');
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(menu.querySelector('summary'));
  });
});

describe('첫 방문 오프라인', () => {
  it('이 사이트에서 받은 파일만 겹치지 않게 고르고, 주소의 # 뒤는 뺀다', () => {
    expect(
      sameOriginUrls('https://a.com/games/uno/#score', [
        'https://a.com/_astro/Base.css',
        'https://a.com/_astro/Base.css',
        'https://other.com/x.js',
      ]),
    ).toEqual(['https://a.com/games/uno/', 'https://a.com/_astro/Base.css']);
  });

  /** public/sw.js를 가짜 캐시로 돌려 본다 */
  const runWorker = (cached: string[], broken: string[] = []) => {
    const store = new Set(cached);
    const cache = {
      match: async (url: string) => (store.has(url) ? {} : undefined),
      put: async (url: string) => void store.add(url),
    };
    const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
      if (broken.includes(url)) throw new Error('끊김');
      return { ok: !url.includes('404') };
    });
    const on: Record<string, (e: unknown) => void> = {};
    const self = { location: { origin: 'https://a.com' }, addEventListener: (type: string, f: (e: unknown) => void) => (on[type] = f) };
    new Function('self', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(self, { open: async () => cache }, fetch);
    const send = async (data: unknown) => {
      let job: unknown;
      on.message({ data, waitUntil: (p: unknown) => (job = p) });
      await job;
    };
    return { store, fetch, send };
  };

  it('페이지가 알려 준 파일을 저장하고, 이미 있는 것과 다른 사이트 것은 건너뛴다', async () => {
    const w = runWorker(['https://a.com/old.js']);
    await w.send({ type: 'cache', urls: ['https://a.com/', 'https://a.com/old.js', 'https://other.com/x.js'] });
    expect(w.fetch.mock.calls.map(([url]) => url)).toEqual(['https://a.com/']);
    expect(w.store.has('https://a.com/')).toBe(true);
  });

  it('방금 받은 파일을 서버에 다시 묻지 않는다(요청이 두 배가 되면 서버의 요청 제한에 걸린다)', async () => {
    const w = runWorker([]);
    await w.send({ type: 'cache', urls: ['https://a.com/a.webp'] });
    expect(w.fetch.mock.calls[0][1]).toEqual({ cache: 'force-cache' });
  });

  it('하나를 받지 못해도 나머지는 저장하고, 모르는 메시지는 무시한다', async () => {
    const w = runWorker([], ['https://a.com/gone.png']);
    await w.send({ type: 'cache', urls: ['https://a.com/gone.png', 'https://a.com/404.png', 'https://a.com/a.css'] });
    expect([...w.store]).toEqual(['https://a.com/a.css']);
    await w.send({ type: 'other' });
    await w.send(null);
    expect(w.store.size).toBe(1);
  });
});

describe('게임 이름 찾기', () => {
  it('띄어쓰기와 대소문자를 가리지 않고, 다른 이름과 영문 이름으로도 찾는다', () => {
    const names = '세븐 원더스 7 Wonders 7원더스';
    for (const q of ['세븐원', ' 7 원더스', 'WONDERS', '']) expect(matchesGame(names, q)).toBe(true);
    expect(matchesGame(names, '루미')).toBe(false);
  });

  it('맞는 게임만 남기고, 없으면 안내를 보인다', () => {
    document.body.innerHTML = `
      <div class="game-search"><input type="search" /><p hidden>없음</p></div>
      <ul class="shelf"><li data-names="루미큐브 Rummikub"></li><li data-names="우노 UNO"></li></ul>`;
    setupGameSearch(document);
    const input = document.querySelector('input')!;
    const find = (q: string) => {
      input.value = q;
      input.dispatchEvent(new Event('input'));
      return [...document.querySelectorAll('li')].map((li) => li.hidden);
    };
    const none = document.querySelector('p')!;
    expect(find('uno')).toEqual([true, false]);
    expect(none.hidden).toBe(true);
    expect(find('체스')).toEqual([true, true]);
    expect(none.hidden).toBe(false);
    expect(find('')).toEqual([false, false]);
  });
});
