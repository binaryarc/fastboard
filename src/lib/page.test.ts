// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { closeMenuOnEscape, sameOriginUrls } from './page';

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
      add: vi.fn(async (url: string) => {
        if (broken.includes(url)) throw new Error('404');
        store.add(url);
      }),
    };
    const on: Record<string, (e: unknown) => void> = {};
    const self = { location: { origin: 'https://a.com' }, addEventListener: (type: string, f: (e: unknown) => void) => (on[type] = f) };
    new Function('self', 'caches', readFileSync('public/sw.js', 'utf8'))(self, { open: async () => cache });
    const send = async (data: unknown) => {
      let job: unknown;
      on.message({ data, waitUntil: (p: unknown) => (job = p) });
      await job;
    };
    return { store, cache, send };
  };

  it('페이지가 알려 준 파일을 저장하고, 이미 있는 것과 다른 사이트 것은 건너뛴다', async () => {
    const w = runWorker(['https://a.com/old.js']);
    await w.send({ type: 'cache', urls: ['https://a.com/', 'https://a.com/old.js', 'https://other.com/x.js'] });
    expect(w.cache.add.mock.calls).toEqual([['https://a.com/']]);
  });

  it('하나를 받지 못해도 나머지는 저장하고, 모르는 메시지는 무시한다', async () => {
    const w = runWorker([], ['https://a.com/gone.png']);
    await w.send({ type: 'cache', urls: ['https://a.com/gone.png', 'https://a.com/a.css'] });
    expect([...w.store]).toEqual(['https://a.com/a.css']);
    await w.send({ type: 'other' });
    await w.send(null);
    expect(w.store.size).toBe(1);
  });
});
