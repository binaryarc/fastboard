import { describe, expect, it } from 'vitest';
import { scoreTabName, sheetNameOf, shortSheetNameOf } from './sheet';

describe('sheetNameOf', () => {
  it('합산형과 스컬킹처럼 점수를 내는 전용 기록지는 점수표, 디크립토는 노트 시트', () => {
    expect(sheetNameOf({ type: 'categories' })).toBe('점수표');
    expect(sheetNameOf({ type: 'rounds' })).toBe('점수표');
    expect(sheetNameOf({ type: 'notes', template: 'skull-king' })).toBe('점수표');
    expect(sheetNameOf({ type: 'notes', template: 'decrypto' })).toBe('노트 시트');
  });

  it('클루는 추리 노트, 티츄는 점수표', () => {
    expect(sheetNameOf({ type: 'notes', template: 'clue' })).toBe('추리 노트');
    expect(sheetNameOf({ type: 'notes', template: 'tichu' })).toBe('점수표');
    expect(shortSheetNameOf({ type: 'notes', template: 'clue' })).toBe('추리 노트');
  });

  it('메뉴용 짧은 이름', () => {
    expect(shortSheetNameOf({ type: 'notes', template: 'decrypto' })).toBe('노트');
    expect(shortSheetNameOf({ type: 'rounds' })).toBe('점수표');
  });
});

describe('scoreTabName', () => {
  it('점수를 세지 않는 디크립토·클루만 다른 이름을 쓴다', () => {
    expect(scoreTabName({ type: 'notes', template: 'decrypto' })).toBe('승패 확인');
    expect(scoreTabName({ type: 'notes', template: 'clue' })).toBe('승패 확인');
    expect(scoreTabName({ type: 'notes', template: 'tichu' })).toBe('점수 계산');
    expect(scoreTabName({ type: 'rounds' })).toBe('점수 계산');
  });
});
