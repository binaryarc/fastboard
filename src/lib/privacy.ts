// 개인정보처리방침 문구. 페이지(src/pages/privacy.astro)는 이 데이터를 그리기만 한다.
// 광고·분석 도구를 바꾸면 이 파일과 시행일을 함께 고친다(docs/MONETIZATION.md).

/** 사이트 문의 주소. Cloudflare 이메일 라우팅으로 운영자 메일함에 전달된다 */
export const CONTACT_EMAIL = 'contact@fastboardapp.com';

export interface PolicySection {
  heading: string;
  paragraphs: string[];
}

export const PRIVACY_POLICY: { effectiveDate: string; sections: PolicySection[] } = {
  effectiveDate: '2026-12-26',
  sections: [
    {
      heading: '수집하는 정보',
      paragraphs: [
        'fastboard는 회원가입이 없고, 이용자의 개인정보를 서버로 수집하지 않습니다. 플레이어 이름과 점수 기록은 이용자 기기의 브라우저 저장소(localStorage)에만 저장됩니다.',
      ],
    },
    {
      heading: '서버 로그',
      paragraphs: [
        '웹 서버는 서비스 운영과 보안을 위해 접속 IP, 요청 주소, 시각, 브라우저 정보를 담은 접속 기록을 남기며, 이 기록은 약 2주 보관 후 자동 삭제됩니다.',
      ],
    },
    {
      heading: '광고와 쿠키',
      paragraphs: [
        'fastboard는 게임 가이드 페이지에 Google 애드센스 광고를 게재할 수 있습니다. 점수 입력 화면에는 광고를 넣지 않습니다.',
        'Google을 포함한 제3자 광고 업체는 쿠키를 사용해 이용자의 이전 방문 기록을 바탕으로 광고를 게재합니다. Google은 광고 쿠키를 사용해 이 사이트와 다른 사이트 방문 기록을 바탕으로 Google과 파트너가 이용자에게 광고를 게재할 수 있게 합니다.',
        '맞춤 광고를 원하지 않으면 Google 광고 설정(https://www.google.com/settings/ads)에서 끌 수 있고, 다른 제3자 업체의 맞춤 광고 쿠키는 https://www.aboutads.info 에서 거부할 수 있습니다.',
        '광고 쿠키와 관련해 Google이 정보를 사용하는 방식은 https://policies.google.com/technologies/partner-sites 에서 확인할 수 있습니다.',
      ],
    },
    {
      heading: '제휴 광고',
      paragraphs: [
        '일부 게임 가이드 페이지에 쿠팡 파트너스 광고를 두며, 이 광고를 거쳐 구매하면 fastboard가 쿠팡에서 수수료를 받습니다. 광고가 있는 페이지에는 광고라고 표시하고, 점수 입력 화면에는 제휴 광고를 넣지 않습니다.',
        '이 광고는 쿠팡 서버에서 바로 불러옵니다. 그래서 광고를 누르지 않아도 광고가 있는 페이지를 열면 접속 IP, 브라우저 정보, 보고 있는 페이지 주소가 쿠팡에 전달되며, 쿠팡이 쿠키를 사용할 수 있습니다.',
        '쿠팡이 받은 정보에는 쿠팡의 개인정보 처리방침(https://privacy.coupang.com/ko/center/coupang/)이 적용됩니다. 이용자의 점수 기록은 쿠팡에 전달되지 않습니다.',
      ],
    },
    {
      heading: '기록 삭제',
      paragraphs: ['브라우저의 사이트 데이터를 삭제하면 기기에 저장된 모든 점수 기록과 쿠키가 지워집니다.'],
    },
    {
      heading: '문의',
      paragraphs: [`개인정보와 관련한 문의는 ${CONTACT_EMAIL} 로 보내 주세요.`],
    },
    {
      heading: '변경',
      paragraphs: ['이 방침이 바뀌면 시행일과 함께 이 페이지에 공지합니다.'],
    },
  ],
};
