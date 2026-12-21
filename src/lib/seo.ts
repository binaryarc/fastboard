// 게임 페이지의 <title>·description 문구. 실제 검색어 패턴(네이버·구글 자동완성, 2026-12-21 확인)에 맞춘다.
// 많이 쓰는 표현: "{게임} 보드게임", "{게임} 룰/하는 법", "{게임} 점수판/점수표/점수계산(기)", "{게임} 종이"
import { sheetNameOf, type ScoringKind } from './sheet';

export interface GameSeoInput {
  name: string;
  nameEn: string;
  aliases: string[];
  players: { min: number; max: number };
  summary: string;
  scoring: ScoringKind;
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
  title: `${g.name} 보드게임 룰·하는 법·세팅 정리`,
  description: `${namesText(g)} ${g.players.min}~${g.players.max}인 보드게임 룰과 하는 법, 세팅 방법, 점수 계산을 한 화면에. ${g.summary}`,
});

/** 인쇄용 빈 기록지(/games/{slug}/print/) 메타. "{게임} 종이", "{게임} 점수판 pdf" 검색 대응 */
export const printMeta = (g: GameSeoInput): PageMeta => {
  if (sheetNameOf(g.scoring) === '노트 시트') {
    return {
      title: `${g.name} 노트 시트 종이 인쇄용 · PDF 저장`,
      description: `${namesText(g)} 종이 노트 시트를 인쇄하거나 PDF로 저장하세요. 라운드별 단서와 키워드별 단서 모음 칸이 있는 팀용 시트입니다.`,
    };
  }
  return {
    title: `${g.name} 점수표 종이 인쇄용 · 점수판 PDF`,
    description: `${namesText(g)} 빈 점수판을 A4 종이에 인쇄하거나 PDF로 저장하세요. 휴대폰으로 바로 기록하는 점수 계산기도 있습니다.`,
  };
};

/** 기록지(/games/{slug}/score/) 메타 */
export const sheetMeta = (g: GameSeoInput): PageMeta => {
  if (sheetNameOf(g.scoring) === '노트 시트') {
    return {
      title: `${g.name} 노트 시트 · 종이 기록지 대신 휴대폰으로`,
      description: `${namesText(g)} 종이 노트 시트를 휴대폰으로 쓰세요. 라운드별 단서와 키워드별 단서 모음, 토큰과 승패 판정까지 한 화면에.`,
    };
  }
  const how =
    g.scoring.template === 'skull-king'
      ? '예측(비드)·획득 트릭·보너스만 입력하면 라운드 점수와 누계, 순위가 자동 계산됩니다.'
      : '항목별 점수만 입력하면 합계와 순위가 자동 계산됩니다.';
  return {
    title: `${g.name} 점수표 · 점수판 · 점수 계산기`,
    description: `${namesText(g)} 점수판을 종이 없이 휴대폰으로. ${how}`,
  };
};
