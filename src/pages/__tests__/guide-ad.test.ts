import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync('src/pages/games/[slug]/index.astro', 'utf-8');
const button = guide.match(/<a class="button block buy-button[^>]*>[\s\S]*?<\/a>/)?.[0] ?? '';

describe('가이드 페이지의 쿠팡 구매 버튼(ADR-013)', () => {
  it('예시 진행 보기 다음, 세팅 앞에 하나만 둔다', () => {
    expect(guide.split('buy-button').length - 1).toBe(1);
    expect(guide.indexOf('buy-button')).toBeGreaterThan(guide.indexOf('<DemoPlayer'));
    expect(guide.indexOf('buy-button')).toBeLessThan(guide.indexOf('<h2>세팅</h2>'));
  });

  it('광고 표시 문구가 버튼보다 먼저 나온다', () => {
    expect(guide.indexOf('{AFFILIATE_NOTICE}')).toBeGreaterThan(-1);
    expect(guide.indexOf('{AFFILIATE_NOTICE}')).toBeLessThan(guide.indexOf('buy-button'));
  });

  it('버튼에 광고 표시를 붙이고 검색엔진에도 광고 링크임을 알린다', () => {
    expect(button).toContain('쿠팡에서 구매하기');
    expect(button).toMatch(/ad-badge">광고</);
    expect(button).toContain('rel="sponsored nofollow noopener"');
  });
});
