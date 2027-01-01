import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { guideIntro, guideMeta, printMeta, searchNames, sheetMeta, timerMeta } from './seo';

const yacht = {
  name: '요트 다이스',
  nameEn: 'Yacht Dice',
  aliases: ['요트다이스', '요트'],
  players: { min: 1, max: 8 },
  summary: '주사위 게임입니다.',
  scoring: { type: 'categories' },
};
const skull = { ...yacht, name: '스컬킹', nameEn: 'Skull King', aliases: [], scoring: { type: 'notes', template: 'skull-king' } };
const clue = { ...yacht, name: '클루', nameEn: 'Clue', aliases: [], scoring: { type: 'notes', template: 'clue' } };
const tichu = { ...yacht, name: '티츄', nameEn: 'Tichu', aliases: [], scoring: { type: 'notes', template: 'tichu' } };
const decrypto = { ...yacht, name: '디크립토', nameEn: 'Decrypto', aliases: [], scoring: { type: 'notes', template: 'decrypto' } };

describe('searchNames', () => {
  it('띄어 쓴 이름과 붙여 쓴 이름을 모두 담고 중복은 뺀다', () => {
    expect(searchNames(yacht)).toEqual(['요트 다이스', '요트다이스']);
    expect(searchNames(skull)).toEqual(['스컬킹']);
  });
});

describe('guideMeta', () => {
  it('제목에 게임명, 보드게임, 룰, 하는 법을 넣는다', () => {
    const { title } = guideMeta(yacht);
    expect(title.startsWith('요트 다이스')).toBe(true);
    for (const kw of ['보드게임', '룰', '하는 법', '세팅']) expect(title).toContain(kw);
  });

  it('설명에 붙여 쓴 이름, 영문명, 인원, 요약을 넣는다', () => {
    const { description } = guideMeta(yacht);
    for (const kw of ['요트다이스', 'Yacht Dice', '1~8인', '주사위 게임입니다.']) expect(description).toContain(kw);
  });
});

describe('sheetMeta', () => {
  it('점수를 내는 게임은 제목에 점수표·점수판·점수 계산기를 넣는다', () => {
    const { title } = sheetMeta(yacht);
    expect(title.startsWith('요트 다이스')).toBe(true);
    for (const kw of ['점수표', '점수판', '점수 계산기']) expect(title).toContain(kw);
  });

  it('점수표 설명에 종이 대신 쓴다는 표현과 붙여 쓴 이름을 넣는다', () => {
    const { description } = sheetMeta(yacht);
    expect(description).toContain('요트다이스');
    expect(description).toMatch(/종이/);
  });

  it('스컬킹 설명은 예측(비딩)과 트릭을 언급한다', () => {
    expect(sheetMeta(skull).description).toMatch(/비딩/);
    expect(sheetMeta(skull).title).toContain('점수판');
  });

  it('디크립토는 노트 시트이며 제목에 종이를 넣는다', () => {
    const { title } = sheetMeta(decrypto);
    expect(title).toContain('노트 시트');
    expect(title).toContain('종이');
    expect(title).not.toContain('점수판');
  });
});

describe('printMeta', () => {
  it('인쇄용 점수표 제목에 종이·인쇄·PDF·점수판을 넣는다', () => {
    const { title, description } = printMeta(yacht);
    expect(title.startsWith('요트 다이스')).toBe(true);
    for (const kw of ['종이', '인쇄', 'PDF', '점수판']) expect(title).toContain(kw);
    expect(description).toContain('요트다이스');
  });

  it('디크립토는 노트 시트 인쇄용으로 부른다', () => {
    const { title } = printMeta(decrypto);
    expect(title).toContain('노트 시트');
    expect(title).toContain('종이');
    expect(title).not.toContain('점수판');
  });
});

describe('클루·티츄 검색 문구', () => {
  it('클루는 추리 노트·시트지·메모지로 찾는 사람을 위해 그 말을 모두 넣는다', () => {
    const sheet = sheetMeta(clue);
    expect(sheet.title).toContain('추리 노트');
    expect(sheet.title).toContain('시트지');
    for (const kw of ['종이', '메모지', '신판', '구판']) expect(sheet.description).toContain(kw);
    expect(sheet.description).not.toMatch(/키워드별/);
    const print = printMeta(clue);
    for (const kw of ['추리 노트', '시트지', '인쇄', 'PDF']) expect(print.title).toContain(kw);
  });

  it('티츄는 점수표이며 티츄 선언을 언급한다', () => {
    expect(sheetMeta(tichu).title).toContain('점수 계산기');
    expect(sheetMeta(tichu).description).toMatch(/티츄 선언/);
  });
});

describe('본문 문구', () => {
  it('가이드 첫 문단에 룰, 하는 법, 세팅을 넣고, 점수를 내지 않는 게임은 점수 계산이라 하지 않는다', () => {
    expect(guideIntro(yacht)).toBe('요트 다이스 룰과 하는 법, 세팅, 점수 계산을 순서대로 정리했습니다.');
    expect(guideIntro(clue)).toContain('승패 확인');
  });
});

describe('다른 이름(aliases)', () => {
  const games = readdirSync('src/data/games').map((f) => JSON.parse(readFileSync(`src/data/games/${f}`, 'utf-8')));

  it('가이드에 그대로 보이므로 이름만 담는다. "보드게임" 같은 설명을 붙인 말은 keywords에 둔다', () => {
    for (const g of games) {
      for (const a of g.aliases ?? []) expect(a, g.name).not.toMatch(/보드게임|카드게임|추리게임|계산기|엔진빌딩|트릭테이킹/);
    }
  });

  it('이름과 겹치는 말을 다시 적지 않는다', () => {
    for (const g of games) {
      const all = [g.name, g.nameEn, ...(g.aliases ?? []), ...(g.keywords ?? [])];
      expect(new Set(all.map((s: string) => s.toLowerCase())).size, g.name).toBe(all.length);
    }
  });
});

describe('카드로 계산하는 점수표 문구', () => {
  it('로스트 시티와 플립7은 카드를 누르면 계산된다고 알린다', () => {
    const meta = (id: string) => sheetMeta(JSON.parse(readFileSync(`src/data/games/${id}.json`, 'utf-8')));
    expect(meta('lost-cities').description).toMatch(/카드를 누르면/);
    expect(meta('flip-seven').description).toMatch(/카드를 누르면/);
    expect(meta('uno').description).toMatch(/항목별 점수만/);
  });
});

describe('루미큐브 검색 문구', () => {
  const rummikub = { ...yacht, name: '루미큐브', nameEn: 'Rummikub', aliases: [], scoring: { type: 'rounds', helper: 'rummikub' } };
  const withTips = { ...rummikub, hasTips: true };

  it('잘하는 법이 있는 게임은 제목과 첫 문단에 그 말을 넣는다', () => {
    expect(guideMeta(withTips).title).toContain('잘하는 법');
    expect(guideIntro(withTips)).toContain('잘하는 법');
    expect(guideMeta(rummikub).title).not.toContain('잘하는 법');
  });

  it('타이머 제목은 게임 이름과 타이머로 시작하고, 설명에 제한 시간과 쓰는 법을 넣는다', () => {
    const { title, description } = timerMeta(rummikub, 60);
    expect(title.startsWith('루미큐브 타이머')).toBe(true);
    for (const kw of ['1분', '설치 없이', 'Rummikub']) expect(description).toContain(kw);
  });

  it('점수표 설명은 남은 타일로 계산한다고 알려 준다', () => {
    expect(sheetMeta(rummikub).description).toContain('남은 타일');
  });
});
