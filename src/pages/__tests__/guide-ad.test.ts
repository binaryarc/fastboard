import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync('src/pages/games/[slug]/index.astro', 'utf-8');

describe('가이드 페이지의 쿠팡 상품 상자 위치(ADR-013)', () => {
  it('예시 진행 보기 다음, 세팅 앞에 하나만 둔다', () => {
    expect(guide.split('<BuyWidget').length - 1).toBe(1);
    expect(guide.indexOf('<BuyWidget')).toBeGreaterThan(guide.indexOf('<DemoPlayer'));
    expect(guide.indexOf('<BuyWidget')).toBeLessThan(guide.indexOf('<h2>세팅</h2>'));
  });

  it('광고 표시 문구가 상품 상자보다 먼저 나온다', () => {
    expect(guide.indexOf('{AFFILIATE_NOTICE}')).toBeGreaterThan(-1);
    expect(guide.indexOf('{AFFILIATE_NOTICE}')).toBeLessThan(guide.indexOf('<BuyWidget'));
  });
});
