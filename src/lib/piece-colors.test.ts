// 게임 말의 색 대비(WCAG AA, 작은 글자 4.5:1). 색은 global.css의 .c-<색>에서 정한다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIECE_COLORS } from './demo';

const css = readFileSync('src/styles/global.css', 'utf-8');
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const TILE = css.match(/\.piece\.tile \{[^}]*background: (#[0-9a-f]{6})/)![1];

describe('게임 말 색 대비', () => {
  it.each(PIECE_COLORS)('%s: 색 바탕의 글자와 타일 글자가 모두 4.5:1 이상', (color) => {
    const rule = css.match(new RegExp(`^\\.c-${color} \\{([^}]*)\\}`, 'm'))![1];
    const get = (name: string) => rule.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))?.[1];
    const pc = get('pc')!;
    expect(contrast(get('on') ?? '#ffffff', pc)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('pi') ?? pc, TILE)).toBeGreaterThanOrEqual(4.5);
  });
});

it(':root에는 바탕색을 두지 않는다(두면 body 바탕이 배경 그림을 덮는다)', () => {
  expect(css).toContain('body[data-theme] { background: var(--theme-base); }');
  expect(css.match(/:root \{[^}]*\}/)![0]).not.toMatch(/^\s*background:/m);
});
