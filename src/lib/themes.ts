// 게임 상자 색(ADR-015). 첫 화면의 상자, 게임 화면의 뚜껑·버튼, 주소창 색, 직접 그린 그림(scripts/gen-art.mjs)이 모두 이 값을 쓴다.
// 색을 바꾸면 `node scripts/gen-art.mjs && node scripts/gen-og.mjs`를 다시 실행한다. 대비 기준은 themes.test.ts
export interface Theme {
  /** 상자 겉면 */
  box: string;
  /** 상자 위 글자 */
  ink: string;
  /** 버튼·링크·점수. 흰 글자를 올리거나 흰 바탕에 글자로 쓴다 */
  action: string;
  /** 게임 말을 올려놓는 판. 흰 카드와 크림색 타일이 또렷한 어두운 색 */
  mat: string;
}

const one = (box: string): Theme => ({ box, ink: '#ffffff', action: box, mat: box });

/** 게임이 아닌 화면과 범용 점수표: 인쇄하지 않은 흰 상자 */
export const SITE_THEME: Theme = { box: '#ffffff', ink: '#1d2422', action: '#1f5a4c', mat: '#1f5a4c' };

export const THEMES: Record<string, Theme> = {
  'camel-up': { box: '#f08c2e', ink: '#2a1500', action: '#a34a00', mat: '#8a4413' },
  clue: one('#17463a'),
  decrypto: { box: '#26282c', ink: '#ffffff', action: '#b3322f', mat: '#26282c' },
  'flip-seven': { box: '#f2a5a5', ink: '#3a0d12', action: '#a5303a', mat: '#7a2630' },
  'lost-cities': { box: '#8fc9e3', ink: '#0d2b3b', action: '#1c6284', mat: '#6a4a26' },
  rummikub: one('#0d6f64'),
  'seven-wonders': { box: '#dba63a', ink: '#2b1c00', action: '#7d5200', mat: '#5f4314' },
  'seven-wonders-duel': one('#8f4a22'),
  'six-nimmt': one('#b8185a'),
  'skull-king': one('#1b2f5b'),
  splendor: one('#5a35a0'),
  tichu: one('#ab1f2a'),
  'ticket-to-ride': { box: '#e5d1a0', ink: '#4a1420', action: '#8a2332', mat: '#5a2a30' },
  uno: { box: '#f4cc2f', ink: '#241c00', action: '#23262d', mat: '#23262d' },
  wingspan: { box: '#a8cba6', ink: '#14301b', action: '#2f6b3c', mat: '#2b5a36' },
  'yacht-dice': one('#0f69ac'),
};

export const themeOf = (id?: string): Theme => THEMES[id ?? ''] ?? SITE_THEME;

/** 색을 CSS 변수로 넘기는 인라인 style */
export const themeStyle = (id?: string): string => {
  const t = themeOf(id);
  return `--box:${t.box};--box-ink:${t.ink};--action:${t.action};--mat:${t.mat}`;
};

/** 상자 두께(px). 오래 걸리는 게임일수록 두껍다 */
export const boxHeight = (minutes: number): number => Math.round(46 + Math.min(90, Math.max(15, minutes)) * 0.5);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** a를 share만큼 b에 섞은 색(CSS color-mix와 같은 계산) */
export const mix = (a: string, b: string, share: number): string => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v * share + y[i] * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
};

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** 두 색의 명암 대비(WCAG). 1~21 */
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
