// 게임 가이드(세팅·진행 순서·점수 계산) 콘텐츠 형식과 도우미(ADR-014). 스키마: src/content.config.ts
import type { Piece } from './demo';

/** 말을 판 위에 놓아 보여 주는 예시 */
export interface GuideExample {
  /** 줄 단위 배열. stack이면 줄 하나가 아래에서 위로 쌓는 기둥 하나다 */
  rows: Piece[][];
  /** 그림을 못 보는 사람도 이해할 수 있게 문장만으로 뜻이 통해야 한다 */
  caption: string;
  /** true=되는 예(O), false=안 되는 예(X), 없으면 표시하지 않는다 */
  ok?: boolean;
  stack?: boolean;
}

/** 룰 한 묶음. 제목 하나에 주제 하나만 담는다 */
export interface GuideBlock {
  title: string;
  text?: string;
  examples?: GuideExample[];
  /** 순서대로 하는 일(번호를 붙인다) */
  steps?: string[];
  /** 이 중 하나를 고르는 행동 */
  choices?: { name: string; text: string; piece: Piece }[];
  /** 순서가 없는 규칙 */
  notes?: string[];
  /** 점수·보상 표 */
  scores?: { label: string; value: string; note?: string; pieces?: Piece[] }[];
  /** 예외·인원별 규칙처럼 필요할 때만 보는 묶음은 접어 둔다 */
  fold?: boolean;
}

const QUANTITY =
  /[+−-]?\d+(?:[~.·]\d+)*(?:\s(?:이상|이하)|(?:장|개|칸|점|명|번|분|초|세트|트릭|등|열)|\s?(?:라운드|EP))/g;

/** 수량("14개", "30 이상", "+1칸")만 굵게 보이도록 문장을 나눈다. 이어 붙이면 원문과 같다 */
export function emphasize(text: string): { text: string; strong: boolean }[] {
  const out: { text: string; strong: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(QUANTITY)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), strong: false });
    out.push({ text: m[0], strong: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), strong: false });
  return out;
}

/** "3-4-5", "요-호-호"가 줄 끝에서 끊기지 않게 한다 */
export const keepHyphens = (text: string) => text.replace(/(?<=[\p{L}\d])-(?=[\p{L}\d])/gu, '\u2011');

/** 말 하나가 차지하는 폭(타일 1개 = 1) */
const weight = (p: Piece) => {
  if ((p.label?.length ?? 0) > 2) return 1.8;
  return p.kind === 'card' || p.kind === 'token' || p.kind === 'label' ? 1.25 : 1;
};

/** 휴대폰에서 반 폭 판에 들어가지 않는 예시인지 */
export function isWide(ex: GuideExample): boolean {
  if (ex.stack) return ex.rows.length > 3;
  return ex.rows.some((row) => row.reduce((n, p) => n + weight(p), 0) >= 5);
}

interface GuideGame {
  name: string;
  flow: GuideBlock[];
  scoringNotes: GuideBlock[];
  setupNotes?: GuideBlock[];
  tips?: GuideBlock[];
}

/** 게임 데이터 밖에서 제목 글꼴로 그리는 문구. 화면의 h1·상자 글자를 바꾸면 여기도 고친다(guide.test.ts가 확인) */
const DISPLAY_TEXTS = [
  'fastboard', '보드게임 점수표, 휴대폰에 바로 적으세요', '게임별 점수표와 룰', '이어하기', '게임 목록', '범용 점수표',
  '오늘 뭐 하지? 게임 추천', '추천 게임', '조건을 조금 벗어나는 게임', '할 수 있는 게임', '개인정보처리방침', '페이지를 찾을 수 없어요',
  '인쇄용 점수표 노트 시트 추리 노트', '차례 타이머', '잘하는 법',
];

/** 제목 글꼴로 그리는 글자 모음. 글꼴 파일에는 이 글자만 넣는다(scripts/gen-font.mjs) */
export function displayChars(games: GuideGame[]): Set<string> {
  const texts = ['0123456789~+−-×·.,?!()% 명분세부터약', '세팅진행 순서점수 계산승패 확인하나씩 확인하며 놓기', '난이도 쉬움보통어려움', 'OX', ...DISPLAY_TEXTS];
  for (const g of games) {
    texts.push(g.name);
    for (const b of [...g.flow, ...g.scoringNotes, ...(g.setupNotes ?? []), ...(g.tips ?? [])]) {
      const pieces = [
        ...(b.examples ?? []).flatMap((e) => e.rows.flat()),
        ...(b.choices ?? []).map((c) => c.piece),
        ...(b.scores ?? []).flatMap((s) => s.pieces ?? []),
      ];
      texts.push(
        b.title,
        ...(b.choices ?? []).map((c) => c.name),
        ...(b.scores ?? []).map((s) => s.value),
        ...pieces.map((p) => p.label ?? ''),
      );
    }
  }
  return new Set(texts.join('').replace(/\s/g, ''));
}
