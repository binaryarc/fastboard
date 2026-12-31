// 게임 말의 색 대비(WCAG AA, 작은 글자 4.5:1). 색은 global.css의 .c-<색>에서 정한다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIECE_COLORS } from './demo';
import { contrast } from './themes';

const css = readFileSync('src/styles/global.css', 'utf-8');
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
