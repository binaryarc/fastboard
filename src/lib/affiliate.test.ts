import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AFFILIATE_NOTICE, isPartnerUrl } from './affiliate';

describe('isPartnerUrl', () => {
  it('쿠팡 파트너스에서 만든 짧은 주소만 받는다', () => {
    expect(isPartnerUrl('https://link.coupang.com/a/abc123')).toBe(true);
  });

  it('일반 상품 주소·http·비슷한 도메인·빈 경로는 거부한다', () => {
    expect(isPartnerUrl('https://www.coupang.com/vp/products/1')).toBe(false);
    expect(isPartnerUrl('https://coupa.ng/abc123')).toBe(false);
    expect(isPartnerUrl('http://link.coupang.com/a/abc123')).toBe(false);
    expect(isPartnerUrl('https://link.coupang.com.evil.example/a/abc123')).toBe(false);
    expect(isPartnerUrl('https://link.coupang.com/')).toBe(false);
    expect(isPartnerUrl('javascript:alert(1)')).toBe(false);
    expect(isPartnerUrl('')).toBe(false);
  });
});

describe('Nginx CSP 템플릿', () => {
  it('구매 버튼은 일반 링크라 외부 프레임·스크립트를 열지 않는다', () => {
    const conf = readFileSync('deploy/nginx/fastboard.conf.template', 'utf-8');
    const csp = conf.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).not.toMatch(/coupa/);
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
