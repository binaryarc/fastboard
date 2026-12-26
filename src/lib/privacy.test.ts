import { describe, expect, it } from 'vitest';
import { CONTACT_EMAIL, PRIVACY_POLICY } from './privacy';

// 방침 전체 문장을 한 문자열로 합친다(문구 위치가 바뀌어도 검사가 깨지지 않게)
const allText = PRIVACY_POLICY.sections.map((s) => [s.heading, ...s.paragraphs].join('\n')).join('\n');

describe('개인정보처리방침', () => {
  it('문의 이메일은 사이트 도메인 주소다', () => {
    expect(CONTACT_EMAIL).toBe('contact@fastboardapp.com');
    expect(allText).toContain(CONTACT_EMAIL);
  });

  it('점수 기록은 기기에만 저장된다고 밝힌다', () => {
    expect(allText).toContain('localStorage');
  });

  it('Google 등 제3자 광고 쿠키 사용을 밝힌다(애드센스 필수 공개 항목)', () => {
    expect(allText).toContain('Google');
    expect(allText).toMatch(/제3자/);
    expect(allText).toMatch(/쿠키/);
    expect(allText).toMatch(/이전 방문/);
  });

  it('맞춤 광고를 끄는 방법(광고 설정, aboutads.info)을 안내한다', () => {
    expect(allText).toContain('https://www.google.com/settings/ads');
    expect(allText).toContain('https://www.aboutads.info');
  });

  it('점수 입력 화면에는 광고를 넣지 않는다고 밝힌다(ADR-007)', () => {
    expect(allText).toMatch(/점수 입력 화면에는 광고를 넣지 않/);
  });

  it('시행일은 YYYY-MM-DD 형식이다', () => {
    expect(PRIVACY_POLICY.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('쿠팡 제휴 광고의 위치와 수수료를 밝힌다', () => {
    const text = PRIVACY_POLICY.sections.find((x) => x.heading === '제휴 광고')?.paragraphs.join(' ') ?? '';
    for (const kw of ['쿠팡 파트너스', '게임 가이드', '수수료를 받습니다', '쿠팡의 개인정보 처리방침']) expect(text).toContain(kw);
    expect(text).toMatch(/점수 입력 화면에는 .*넣지 않습니다/);
  });

  it('버튼을 눌러야 쿠팡으로 이동하고, 점수 기록은 전달되지 않는다고 밝힌다', () => {
    const text = PRIVACY_POLICY.sections.find((x) => x.heading === '제휴 광고')?.paragraphs.join(' ') ?? '';
    for (const kw of ['버튼을 누르면', '점수 기록은 쿠팡에 전달되지 않습니다']) expect(text).toContain(kw);
  });
});
