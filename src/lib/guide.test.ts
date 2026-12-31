import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { displayChars, emphasize, isWide, keepHyphens, type GuideBlock } from './guide';

const dir = 'src/data/games/';
const games = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ id: f.replace('.json', ''), ...JSON.parse(readFileSync(dir + f, 'utf-8')) }));

describe('emphasize', () => {
  const bold = (s: string) => emphasize(s).filter((p) => p.strong).map((p) => p.text);

  it('수량과 단위를 강조하고 원문은 그대로 이어진다', () => {
    const s = '각자 타일 14개를 가져와 3~4개씩 놓고 금화 3개를 받습니다.';
    expect(bold(s)).toEqual(['14개', '3~4개', '3개']);
    expect(emphasize(s).map((p) => p.text).join('')).toBe(s);
  });

  it('부호가 붙은 점수와 "이상"도 강조한다', () => {
    expect(bold('합이 30 이상이면 +1칸, 틀리면 −1칸')).toEqual(['30 이상', '+1칸', '−1칸']);
  });

  it('가운뎃점으로 묶은 숫자는 통째로 강조한다', () => {
    expect(bold('초록 면은 1·2·3등 점수를 받습니다.')).toEqual(['1·2·3등']);
  });

  it('단위가 없는 숫자는 강조하지 않는다', () => {
    expect(bold('13 다음에 1을 붙일 수 없습니다.')).toEqual([]);
  });
});

describe('keepHyphens', () => {
  it('숫자나 글자 사이의 하이픈만 줄바꿈되지 않는 하이픈으로 바꾼다', () => {
    expect(keepHyphens('3-4-5, 요-호-호')).toBe('3\u20114\u20115, 요\u2011호\u2011호');
    expect(keepHyphens('- 목록 -')).toBe('- 목록 -');
  });
});

describe('displayChars', () => {
  it('판 위의 말에 적힌 글자도 모은다', () => {
    const block: GuideBlock = {
      title: '가',
      examples: [{ rows: [[{ kind: 'card', label: '나' }]], caption: '안씀' }],
      choices: [{ name: '다', text: '안씀', piece: { kind: 'token', label: '라' } }],
      scores: [{ label: '안씀', value: '1', pieces: [{ kind: 'card', label: '마' }] }],
    };
    const chars = displayChars([{ name: '바', flow: [block], scoringNotes: [] }]);
    for (const c of '가나다라마바') expect(chars.has(c), c).toBe(true);
    expect(chars.has('씀')).toBe(false);
  });
});

describe('제목 글꼴로 그리는 화면 문구', () => {
  it('화면의 h1에 고정으로 적힌 글자가 모두 글자 모음에 있다', () => {
    const have = displayChars([]);
    const pages = readdirSync('src/pages', { recursive: true, encoding: 'utf-8' }).filter((f) => f.endsWith('.astro'));
    const titles = pages.flatMap((f) =>
      [...readFileSync(`src/pages/${f}`, 'utf-8').matchAll(/<h1>(.*?)<\/h1>/gs)].map((m) => m[1].replace(/<[^>]+>|\{[^}]*\}/g, '')),
    );
    expect(titles.length).toBeGreaterThanOrEqual(8);
    expect([...new Set(titles.join('').replace(/\s/g, ''))].filter((c) => !have.has(c))).toEqual([]);
  });
});

describe('isWide', () => {
  const tiles = (n: number) => Array.from({ length: n }, () => ({ kind: 'tile' as const }));

  it('한 줄에 말이 5개 이상이거나 긴 이름 카드가 많으면 넓게 그린다', () => {
    expect(isWide({ rows: [tiles(3)], caption: '' })).toBe(false);
    expect(isWide({ rows: [tiles(5)], caption: '' })).toBe(true);
  });
});

describe('가이드 콘텐츠', () => {
  it.each(games.map((g) => [g.id, g] as const))('%s: 빈 묶음이 없고 말 그림이 들어 있다', (_id, g) => {
    const blocks: GuideBlock[] = [...g.flow, ...g.scoringNotes];
    for (const b of blocks) {
      const size =
        (b.text ? 1 : 0) + [b.examples, b.steps, b.choices, b.notes, b.scores].reduce((n, x) => n + (x?.length ?? 0), 0);
      expect(size, b.title).toBeGreaterThan(0);
    }
    expect(blocks.some((b) => b.examples?.length || b.choices?.length || b.scores?.some((s) => s.pieces?.length))).toBe(true);
    // 첫 묶음은 접어 두지 않는다(열자마자 할 일이 보여야 한다)
    expect(g.flow[0].fold).toBeFalsy();
    expect(g.scoringNotes[0].fold).toBeFalsy();
  });

  it('제목 글꼴 파일에 화면에 쓰는 글자가 모두 들어 있다', () => {
    const file = 'src/assets/fonts/dohyeon-guide.chars.txt';
    expect(existsSync(file), 'node scripts/gen-font.mjs 를 실행하세요').toBe(true);
    const have = new Set(readFileSync(file, 'utf-8'));
    const missing = [...displayChars(games)].filter((c) => !have.has(c));
    expect(missing, 'node scripts/gen-font.mjs 를 다시 실행하세요').toEqual([]);
  });
});
