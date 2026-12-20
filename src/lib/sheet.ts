// 게임 기록 화면의 이름. 점수를 내는 기록지는 "점수표", 점수 없이 기록만 하는 기록지는 "노트 시트"로 부른다
export interface ScoringKind {
  type: string;
  template?: string;
}

/** 점수 없이 기록만 하는 전용 기록지 template */
const NOTE_ONLY = new Set(['decrypto']);

const isNoteOnly = (s: ScoringKind) => s.type === 'notes' && NOTE_ONLY.has(s.template ?? '');

export const sheetNameOf = (s: ScoringKind) => (isNoteOnly(s) ? '노트 시트' : '점수표');

export const shortSheetNameOf = (s: ScoringKind) => (isNoteOnly(s) ? '노트' : '점수표');
