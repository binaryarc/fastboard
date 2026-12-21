import { describe, expect, it } from 'vitest';
import { printSheetOf } from './print';

const base = { name: '테스트', players: { min: 2, max: 5 } };

describe('printSheetOf — 항목형', () => {
  const sheet = printSheetOf({
    ...base,
    scoring: {
      type: 'categories',
      categories: [
        { id: 'a', label: '군사', hint: '+1/+3/+5' },
        { id: 'b', label: '금화' },
      ],
    },
  });

  it('항목마다 한 줄, 맨 아래 합계 줄', () => {
    if (sheet.kind !== 'table') throw new Error('표가 아님');
    expect(sheet.rows.map((r) => r.label)).toEqual(['군사', '금화', '합계']);
    expect(sheet.rows[0].hint).toBe('+1/+3/+5');
    expect(sheet.rows[2].total).toBe(true);
  });

  it('플레이어 칸 수는 최대 인원과 같다', () => {
    expect(sheet.playerColumns).toBe(5);
    expect(sheet.orientation).toBe('portrait');
  });
});

describe('printSheetOf — 플레이어 칸 수 범위', () => {
  const cat = { type: 'categories' as const, categories: [{ id: 'a', label: 'A' }] };
  it('최대 인원이 적어도 4칸은 준다(1~2인 게임에서 손님이 늘어도 쓰게)', () => {
    expect(printSheetOf({ ...base, players: { min: 1, max: 2 }, scoring: cat }).playerColumns).toBe(4);
  });
  it('10칸을 넘지 않는다', () => {
    expect(printSheetOf({ ...base, players: { min: 2, max: 12 }, scoring: cat }).playerColumns).toBe(10);
  });
});

describe('printSheetOf — 라운드형', () => {
  it('종이에 넉넉하게 최소 10라운드 줄과 합계 줄을 준다', () => {
    const sheet = printSheetOf({ ...base, scoring: { type: 'rounds', defaultRounds: 4 } });
    if (sheet.kind !== 'table') throw new Error('표가 아님');
    expect(sheet.rows).toHaveLength(11);
    expect(sheet.rows[0].label).toBe('1라운드');
    expect(sheet.rows[10]).toMatchObject({ label: '합계', total: true });
  });

  it('낮은 점수가 이기는 게임은 안내문을 단다', () => {
    const sheet = printSheetOf({ ...base, scoring: { type: 'rounds', defaultRounds: 3, lowerIsBetter: true } });
    expect(sheet.notes.join(' ')).toMatch(/낮은/);
  });
});

describe('printSheetOf — 스컬킹', () => {
  const sheet = printSheetOf({ ...base, players: { min: 2, max: 8 }, scoring: { type: 'notes', template: 'skull-king' } });

  it('10라운드, 라운드마다 받는 카드 수, 플레이어마다 예측·획득·점수 칸', () => {
    if (sheet.kind !== 'table') throw new Error('표가 아님');
    expect(sheet.rows.filter((r) => !r.total)).toHaveLength(10);
    expect(sheet.rows[2].hint).toBe('카드 3장');
    expect(sheet.subColumns).toEqual(['예측', '획득', '점수']);
    expect(sheet.playerColumns).toBe(8);
  });

  it('칸이 많아 가로 방향으로 인쇄한다', () => {
    expect(sheet.orientation).toBe('landscape');
  });
});

describe('printSheetOf — 디크립토', () => {
  const sheet = printSheetOf({ ...base, players: { min: 3, max: 8 }, scoring: { type: 'notes', template: 'decrypto' } });

  it('팀 노트 시트: 우리 팀·상대 팀 단서 기록(8라운드×단서 3개)과 키워드 4칸 정리', () => {
    if (sheet.kind !== 'decrypto') throw new Error('디크립토 시트가 아님');
    expect(sheet.rounds).toBe(8);
    expect(sheet.cluesPerRound).toBe(3);
    expect(sheet.sides).toEqual(['우리 팀', '상대 팀']);
    expect(sheet.keywords).toBe(4);
  });
});
