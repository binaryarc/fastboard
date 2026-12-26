// 쿠팡 파트너스 제휴 링크(ADR-013). 게임 가이드 페이지에서만 쓴다. 점수표·인쇄 페이지에는 넣지 않는다.

/**
 * 가이드 첫머리에 두는 광고 표시 문구.
 * 공정위 「추천·보증 등에 관한 표시·광고 심사지침」(2024-12-01 시행)에 따라 글의 첫 부분에 두고,
 * "받을 수 있음" 같은 조건부 표현은 쓰지 않는다.
 * "이 포스팅은 …" 문장은 쿠팡 파트너스가 지정한 문구라 글자를 바꾸지 않는다.
 */
export const AFFILIATE_NOTICE =
  '광고 · 이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';

export interface BuyLink {
  href: string;
  label: string;
  badge: string;
  rel: string;
}

/** 쿠팡 파트너스에서 만든 링크인지. 일반 상품 주소(www.coupang.com)는 수수료가 잡히지 않아 거른다 */
export function isPartnerUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'link.coupang.com';
  } catch {
    return false;
  }
}

/** 게임의 구매 링크. 링크가 없으면 null(화면에 아무것도 그리지 않는다). 주소는 약관에 따라 바꾸지 않는다 */
export function buyLinkOf(g: { name: string; buyUrl?: string }): BuyLink | null {
  if (!g.buyUrl) return null;
  return {
    href: g.buyUrl,
    label: `쿠팡에서 ${g.name} 보기`,
    // 카드 그림은 자체 제작 그림이라 실제 상품 사진이 아님을 함께 밝힌다
    badge: '광고 · 예시 그림',
    rel: 'sponsored nofollow noopener',
  };
}
