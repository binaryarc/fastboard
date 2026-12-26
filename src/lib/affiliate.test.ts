import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AFFILIATE_NOTICE, isWidgetUrl } from './affiliate';

describe('isWidgetUrl', () => {
  it('쿠팡 파트너스가 발급한 상품 상자 주소만 받는다', () => {
    expect(isWidgetUrl('https://coupa.ng/abc123')).toBe(true);
  });

  it('다른 주소·http·비슷한 도메인·빈 경로는 거부한다', () => {
    expect(isWidgetUrl('https://www.coupang.com/vp/products/1')).toBe(false);
    expect(isWidgetUrl('https://link.coupang.com/a/abc123')).toBe(false);
    expect(isWidgetUrl('http://coupa.ng/abc123')).toBe(false);
    expect(isWidgetUrl('https://coupa.ng.evil.example/abc123')).toBe(false);
    expect(isWidgetUrl('https://coupa.ng/')).toBe(false);
    expect(isWidgetUrl('javascript:alert(1)')).toBe(false);
    expect(isWidgetUrl('')).toBe(false);
  });
});

describe('Nginx CSP 템플릿', () => {
  it('상품 상자 프레임만 허용하고 외부 스크립트는 열지 않는다', () => {
    const conf = readFileSync('deploy/nginx/fastboard.conf.template', 'utf-8');
    const csp = conf.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? '';
    const directive = (name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `));
    expect(directive('frame-src')).toBe('frame-src https://coupa.ng https://partners.coupangcdn.com https://ads-partners.coupang.com');
    expect(directive('script-src')).toBe("script-src 'self' 'unsafe-inline'");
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
