// 게임 페이지의 <title>·description 문구. 실제 검색어 패턴(네이버·구글 자동완성, 2026-12-21 확인)에 맞춘다.
// 많이 쓰는 표현: "{게임} 보드게임", "{게임} 룰/하는 법", "{게임} 점수판/점수표/점수계산(기)", "{게임} 종이"
import { playersText } from './recommend';
import { scoreTabName, type ScoringKind } from './sheet';
import { secondsText } from './timer';

export interface GameSeoInput {
  name: string;
  nameEn: string;
  aliases: string[];
  players: { min: number; max: number };
  summary: string;
  scoring: ScoringKind;
  /** "잘하는 법" 탭이 있는지 */
  hasTips?: boolean;
}

export interface PageMeta {
  title: string;
  description: string;
}

/** 검색에 쓰이는 한글 이름: 띄어 쓴 이름과 붙여 쓴 이름(같으면 하나) */
export const searchNames = (g: Pick<GameSeoInput, 'name'>) => [...new Set([g.name, g.name.replace(/\s+/g, '')])];

const namesText = (g: GameSeoInput) => `${searchNames(g).join('·')}(${g.nameEn})`;

/** 가이드(/games/{slug}/) 메타 */
export const guideMeta = (g: GameSeoInput): PageMeta => ({
  title: `${g.name} 보드게임 룰·하는 법·세팅${g.hasTips ? '·잘하는 법' : ' 정리'}`,
  description: `${namesText(g)} ${playersText(g.players)}인 보드게임 룰과 하는 법, 세팅 방법, 점수 계산을 한 화면에. ${g.summary}`,
});

/** 가이드 첫 문단에 덧붙이는 문장. 제목의 검색어(룰·하는 법·세팅)를 본문에도 담는다 */
export const guideIntro = (g: Pick<GameSeoInput, 'name' | 'scoring' | 'hasTips'>): string =>
  `${g.name} 룰과 하는 법, 세팅, ${scoreTabName(g.scoring)}${g.hasTips ? ', 잘하는 법' : ''}을 순서대로 정리했습니다.`;

/** 점수 없이 기록만 하는 전용 기록지의 문구. 게임마다 찾는 말이 달라 따로 적는다 */
const NOTE_META: Record<string, (names: string, name: string) => { sheet: PageMeta; print: PageMeta }> = {
  decrypto: (names, name) => ({
    sheet: {
      title: `${name} 노트 시트 · 종이 기록지 대신 휴대폰으로`,
      description: `${names} 종이 노트 시트를 휴대폰으로 쓰세요. 라운드별 단서와 키워드별 단서 모음, 토큰과 승패 판정까지 한 화면에.`,
    },
    print: {
      title: `${name} 노트 시트 종이 인쇄용 · PDF 저장`,
      description: `${names} 종이 노트 시트를 인쇄하거나 PDF로 저장하세요. 라운드별 단서와 키워드별 단서 모음 칸이 있는 팀용 시트입니다.`,
    },
  }),
  // 찾는 말: "클루 추리노트", "클루 시트지", "클루 메모지", "클루 추리 종이"
  clue: (names, name) => ({
    sheet: {
      title: `${name} 추리 노트 · 시트지 대신 휴대폰으로`,
      description: `${names} 추리 노트를 종이 시트지나 메모지 없이 휴대폰으로 쓰세요. 내 카드와 추리를 적으면 표시가 자동으로 채워지고 봉투 속 후보가 줄어듭니다. 신판·구판 카드 이름 지원.`,
    },
    print: {
      title: `${name} 추리 노트 시트지 인쇄용 · 종이 PDF`,
      description: `${names} 추리 노트 시트지를 A4 종이에 인쇄하거나 PDF로 저장하세요. 한 장에 두 부씩, 신판·구판 카드 이름을 골라 뽑습니다.`,
    },
  }),
};

const noteMeta = (g: GameSeoInput) =>
  g.scoring.type === 'notes' ? NOTE_META[g.scoring.template ?? '']?.(namesText(g), g.name) : undefined;

/** 인쇄용 빈 기록지(/games/{slug}/print/) 메타. "{게임} 종이", "{게임} 점수판 pdf" 검색 대응 */
export const printMeta = (g: GameSeoInput): PageMeta =>
  noteMeta(g)?.print ?? {
    title: `${g.name} 점수표 종이 인쇄용 · 점수판 PDF`,
    description: `${namesText(g)} 빈 점수판을 A4 종이에 인쇄하거나 PDF로 저장하세요. 휴대폰으로 바로 기록하는 점수 계산기도 있습니다.`,
  };

/** 전용 점수표에서 무엇을 적으면 되는지 */
const SCORE_HOW: Record<string, string> = {
  'skull-king': '예측(비딩)·획득 트릭·보너스만 입력하면 라운드 점수와 누계, 순위가 자동 계산됩니다.',
  'lost-cities': '낸 카드를 누르면 탐험 비용, 배수, 8장 보너스까지 계산해 라운드 점수와 합계가 나옵니다.',
  'flip-seven': '앞에 놓인 카드를 누르면 두 배, 더하기, 7장 보너스까지 계산해 라운드 점수와 누계가 나옵니다.',
  rummikub: '남은 타일을 누르면 승자 점수까지 계산합니다. 판마다 더한 합계와 순위가 나옵니다.',
  tichu: '1등, 티츄 선언, 카드 점수만 고르면 두 팀의 라운드 점수와 누계가 자동 계산됩니다.',
};

/** 기록지(/games/{slug}/score/) 메타 */
export const sheetMeta = (g: GameSeoInput): PageMeta =>
  noteMeta(g)?.sheet ?? {
    title: `${g.name} 점수표 · 점수판 · 점수 계산기`,
    description: `${namesText(g)} 점수판을 종이 없이 휴대폰으로. ${
      SCORE_HOW[g.scoring.template ?? g.scoring.helper ?? ''] ?? '항목별 점수만 입력하면 합계와 순위가 자동 계산됩니다.'
    }`,
  };

/** 차례 타이머(/games/{slug}/timer/) 메타 */
export const timerMeta = (g: GameSeoInput, seconds: number): PageMeta => ({
  title: `${g.name} 타이머 · ${secondsText(seconds)} 차례 시간 재기`,
  description: `${namesText(g)} 한 차례 제한 시간 ${secondsText(seconds)}을 재는 타이머입니다. 화면을 누르면 다음 사람으로 넘어가고, 시간이 끝나기 전에 소리로 알립니다. 설치 없이 휴대폰에서 바로 씁니다.`,
});
