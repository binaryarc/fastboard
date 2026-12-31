// 게임 기록 화면의 이름. 점수를 내는 기록지는 "점수표", 점수 없이 기록만 하는 기록지는 게임에서 부르는 이름을 쓴다
export interface ScoringKind {
  type: string;
  template?: string;
  /** 점수를 대신 계산해 주는 화면(라운드형) */
  helper?: string;
}

/** 점수 없이 기록만 하는 전용 기록지 template → [이름, 메뉴용 짧은 이름] */
const NOTE_NAMES: Record<string, [string, string]> = {
  decrypto: ['노트 시트', '노트'],
  clue: ['추리 노트', '추리 노트'],
};

const noteName = (s: ScoringKind) => (s.type === 'notes' ? NOTE_NAMES[s.template ?? ''] : undefined);

export const sheetNameOf = (s: ScoringKind) => noteName(s)?.[0] ?? '점수표';

export const shortSheetNameOf = (s: ScoringKind) => noteName(s)?.[1] ?? '점수표';

/** 가이드의 세 번째 탭 이름. 디크립토·클루는 점수를 세지 않고 승패만 가린다 */
export const scoreTabName = (s: ScoringKind) => (sheetNameOf(s) === '점수표' ? '점수 계산' : '승패 확인');
