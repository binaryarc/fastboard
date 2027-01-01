// 게임 글이 한국어판 용어를 쓰는지 확인한다. 근거 자료: docs/CONTENT_GUIDE.md "룰 검수 기준"
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const text = (id: string) =>
  ['games', 'demos'].map((d) => readFileSync(`src/data/${d}/${id}.json`, 'utf-8')).join('\n');
const guide = (id: string) => readFileSync(`src/data/games/${id}.json`, 'utf-8');

// 게임별로 [한국어판에 있는 말, 쓰지 않는 말]
const TERMS: Record<string, [string[], RegExp]> = {
  'camel-up': [
    ['구간 예측 티켓', '관중 타일', '경주 예측 카드', '정신 나간 낙타', '피라미드 티켓'],
    /레그|응원 타일|최종 베팅|최종 (1등|꼴찌) 베팅|미친 낙타/,
  ],
  'seven-wonders': [['주화', '공공', '조합'], /금화|시민/],
  'ticket-to-ride': [['목적지 카드', '가장 긴 노선'], /티켓(?! ?투)|최장/],
  'six-nimmt': [['황소 머리'], /(?<!황)소머리/],
  rummikub: [['타일 더미', '등록', '받침대'], /풀(에|이|을|은|\()/],
  wingspan: [['새 받침대', '라운드 종료 목표', '활성화할 때'], /트레이|라운드 목표/],
  'skull-king': [['약탈 카드', '해적 깃발', '비딩'], /전리품|해골 깃발|비드/],
  uno: [['특수 카드', '드로우 2', '와일드 드로우 4'], /기능 카드|드로우 (투|포)/],
  'seven-wonders-duel': [['공공 건물', '조합', '진보 토큰', '과학 상징', '군사 경쟁 말'], /금화|길드|과학 기호|갈등/],
  'lost-cities': [['연구 카드', '탐험'], /내기 카드|베팅|배팅/],
  splendor: [['카드 손에 들기', '보너스', '귀족 타일'], /찜하기/],
};

describe('한국어판 용어', () => {
  for (const [id, [use, avoid]] of Object.entries(TERMS)) {
    it(`${id}: 한국어판에 있는 말로 적는다`, () => {
      const t = text(id);
      for (const word of use) expect(t).toContain(word);
      expect(t.match(avoid)?.[0]).toBeUndefined();
    });
  }

  it('바꾼 말 뒤의 조사가 맞는다', () => {
    const wrong = /(카드|머리|더미|받침대|주화|타일 더미|목표|스왑 카드)(은|을)(?=[ .,])|(구간|조합|타일|노선)(는|를)(?=[ .,])/;
    for (const id of Object.keys(TERMS)) expect(text(id).match(wrong)?.[0], id).toBeUndefined();
  });
});

describe('한국어판과 다른 판의 차이', () => {
  it('우노: 와일드 스왑·커스텀 카드가 든 판의 점수를 알려 준다', () => {
    const { scoringNotes } = JSON.parse(guide('uno'));
    const row = scoringNotes[0].scores.find((s: { label: string }) => s.label.includes('스왑'));
    expect(row.value).toBe('40');
  });

  it('스컬킹: 예전 한글판의 인어 보너스가 다르다고 알려 준다', () => {
    expect(guide('skull-king')).toMatch(/예전 한글판.*\+50/);
  });

  it('루미큐브: 등록한 차례에는 테이블 타일을 쓰지 못한다고 알려 준다', () => {
    const { flow } = JSON.parse(guide('rummikub'));
    const block = flow.find((b: { title: string }) => b.title.startsWith('첫 등록'));
    expect(block.notes.join(' ')).toContain('다음 차례부터');
  });

  it('루미큐브: 타일 개수를 합이 맞게 알려 준다', () => {
    const { setupNotes, timer } = JSON.parse(guide('rummikub'));
    const t = JSON.stringify(setupNotes);
    for (const n of ['106', '104', '26', '8개', '78개', '64개', '50개', '160']) expect(t).toContain(n);
    expect(timer.seconds).toBe(60);
  });

  it('티츄: 라운드가 끝날 때 남은 트릭을 누가 갖는지 알려 준다', () => {
    expect(guide('tichu')).toContain('3등');
  });
});
