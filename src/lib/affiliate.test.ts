import { describe, expect, it } from 'vitest';
import { AFFILIATE_NOTICE, buyLinkOf, isPartnerUrl } from './affiliate';

const PARTNER = 'https://link.coupang.com/a/abc123';

describe('isPartnerUrl', () => {
  it('쿠팡 파트너스 링크만 통과시킨다', () => {
    expect(isPartnerUrl(PARTNER)).toBe(true);
    expect(isPartnerUrl('https://link.coupang.com/re/AFFSDP?lptag=AF1')).toBe(true);
  });

  it('수수료가 잡히지 않는 일반 상품 주소와 다른 사이트는 거른다', () => {
    expect(isPartnerUrl('https://www.coupang.com/vp/products/1')).toBe(false);
    expect(isPartnerUrl('http://link.coupang.com/a/abc123')).toBe(false);
    expect(isPartnerUrl('https://link.coupang.com.evil.example/a/abc123')).toBe(false);
    expect(isPartnerUrl('javascript:alert(1)')).toBe(false);
    expect(isPartnerUrl('')).toBe(false);
  });
});

describe('buyLinkOf', () => {
  it('링크가 없는 게임은 아무것도 보여 주지 않는다', () => {
    expect(buyLinkOf({ name: '루미큐브' })).toBeNull();
  });

  it('링크가 있으면 주소를 바꾸지 않고 게임 이름과 광고 표시를 붙인다', () => {
    const link = buyLinkOf({ name: '루미큐브', buyUrl: PARTNER });
    expect(link?.href).toBe(PARTNER);
    expect(link?.label).toContain('루미큐브');
    expect(link?.label).toContain('쿠팡');
    // 카드 그림은 실제 상품 사진이 아니므로 광고 표시와 함께 밝힌다
    expect(link?.badge).toBe('광고 · 예시 그림');
  });

  it('검색엔진에 광고 링크임을 알린다', () => {
    expect(buyLinkOf({ name: '루미큐브', buyUrl: PARTNER })?.rel.split(' ')).toEqual(
      expect.arrayContaining(['sponsored', 'nofollow', 'noopener']),
    );
  });
});

describe('AFFILIATE_NOTICE', () => {
  it('쿠팡 파트너스가 지정한 문구를 글자 그대로 담는다', () => {
    expect(AFFILIATE_NOTICE).toContain(
      '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.',
    );
  });

  it('광고임을 맨 앞에서 밝힌다', () => {
    expect(AFFILIATE_NOTICE.startsWith('광고')).toBe(true);
  });

  it('공정위 지침이 금지한 조건부 표현을 쓰지 않는다', () => {
    expect(AFFILIATE_NOTICE).not.toMatch(/수 있|수도 있/);
  });
});
