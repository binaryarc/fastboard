// 게임 상자 색과 직접 그린 그림(ADR-015). 색은 themes.ts 한 곳에서만 정한다
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SITE_THEME, THEMES, boxHeight, contrast, mix, themeOf, themeStyle } from './themes';

const ids = readdirSync('src/data/games').filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''));
const css = readFileSync('src/styles/global.css', 'utf-8') + readFileSync('src/styles/guide.css', 'utf-8');
const muted = css.match(/--muted: (#[0-9a-f]{6})/)![1];

describe('게임 상자 색', () => {
  it('모든 게임에 상자 색이 있고, 모르는 게임은 사이트 기본색을 쓴다', () => {
    expect(Object.keys(THEMES).sort()).toEqual(ids.sort());
    expect(themeOf('uno')).toBe(THEMES.uno);
    expect(themeOf('free')).toBe(SITE_THEME);
    expect(themeOf()).toBe(SITE_THEME);
  });

  it('서로 다른 게임은 상자 색이 다르다', () => {
    expect(new Set(Object.values(THEMES).map((t) => t.box)).size).toBe(ids.length);
  });

  it.each([['site', SITE_THEME] as const, ...Object.entries(THEMES)])('%s: 글자 대비가 4.5:1 이상', (_, t) => {
    const table = mix(t.box, '#ffffff', 0.08);
    expect(contrast(t.ink, t.box), '상자 위 글자').toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', t.action), '버튼 글자').toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.action, table), '바탕 위 링크').toBeGreaterThanOrEqual(4.5);
    expect(contrast(muted, table), '바탕 위 흐린 글자').toBeGreaterThanOrEqual(4.5);
  });

  it('인라인 style로 색을 넘긴다', () => {
    const { box, ink, action, mat } = THEMES.uno;
    expect(themeStyle('uno')).toBe(`--box:${box};--box-ink:${ink};--action:${action};--mat:${mat}`);
  });

  it('오래 걸리는 게임일수록 상자가 두껍고, 누르기 쉬운 높이를 지킨다', () => {
    expect(boxHeight(20)).toBeGreaterThanOrEqual(48);
    expect(boxHeight(60)).toBeGreaterThan(boxHeight(30));
    expect(boxHeight(600)).toBe(boxHeight(90));
  });
});

describe('직접 그린 그림', () => {
  const svg = (path: string) => readFileSync(`public/images/${path}`, 'utf-8');

  it.each(ids)('%s: 아이콘 바탕이 상자 색과 같고, 세팅 그림이 있다', (id) => {
    expect(svg(`games/${id}/icon.svg`)).toContain(`fill="${THEMES[id].box}"`);
    const game = JSON.parse(readFileSync(`src/data/games/${id}.json`, 'utf-8'));
    expect(game.icon).toBe(`/images/games/${id}/icon.svg`);
    expect(game.images[0].src).toBe(`/images/games/${id}/setup.svg`);
    expect(svg(`games/${id}/setup.svg`)).toContain('viewBox="0 0 1200 800"');
  });

  it('그라데이션·그림자·흐림 없이 평평하게 그린다', () => {
    for (const id of ids)
      for (const f of ['icon', 'setup']) expect(svg(`games/${id}/${f}.svg`)).not.toMatch(/Gradient|filter|blur/);
  });

  it('분위기용 배경 그림을 두지 않는다. 사진 파일은 출처가 있는 실제 사진뿐이다', () => {
    expect(css).not.toMatch(/url\([^)]*\/images\//);
    expect(readdirSync('public/images').sort()).toEqual(['games', 'players']);
    for (const id of ids) {
      const game = JSON.parse(readFileSync(`src/data/games/${id}.json`, 'utf-8'));
      const photos = game.images.filter((i: { sourceUrl?: string }) => i.sourceUrl).map((i: { src: string }) => i.src);
      const raster = readdirSync(`public/images/games/${id}`).filter((f) => /\.(webp|png|jpe?g)$/.test(f) && f !== 'og.jpg');
      expect(raster.map((f) => `/images/games/${id}/${f}`)).toEqual(photos);
      expect(existsSync(`public/images/games/${id}/og.jpg`)).toBe(true);
    }
  });
});
