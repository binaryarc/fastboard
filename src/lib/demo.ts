// 예시 진행 보기(팝업) 데이터 형식과 도우미. 콘텐츠: src/data/demos/<게임 id>.json, 스키마: src/content.config.ts
// 각 단계는 그 시점의 테이블 전체 모습(스냅숏)이다. 앞 단계와의 차이로 계산하지 않아 작성·검수가 쉽다.

/** 자리: 북·동·남·서. 시계 방향 순서 */
export type Seat = 'N' | 'E' | 'S' | 'W';
export const SEATS: Seat[] = ['N', 'E', 'S', 'W'];
const SEAT_NAME: Record<Seat, string> = { N: '북', E: '동', S: '남', W: '서' };

export const PIECE_KINDS = ['card', 'tile', 'die', 'token', 'cube', 'pawn', 'label'] as const;
export const PIECE_COLORS = [
  'red', 'blue', 'green', 'yellow', 'purple', 'orange', 'black', 'white', 'gray', 'pink', 'teal', 'brown',
] as const;

export interface Piece {
  kind: (typeof PIECE_KINDS)[number];
  /** 말 위에 적는 짧은 글자(숫자·이름). 8자 이하 */
  label?: string;
  color?: (typeof PIECE_COLORS)[number];
  /** 뒷면(카드·타일) */
  back?: boolean;
  /** 이번 단계에 새로 놓이거나 바뀐 말 */
  hl?: boolean;
}

export interface Zone {
  pieces: Piece[];
  /** 자리 아래 짧은 설명(예: "손패 9장") */
  note?: string;
}

export interface Step {
  title: string;
  text: string;
  /** 이번 단계의 차례인 자리 */
  turn?: Seat;
  /** 테이블 가운데. 줄 단위 배열 */
  center: Piece[][];
  seats: Partial<Record<Seat, Zone>>;
  /** 자리별 현재 점수(선택) */
  score?: Partial<Record<Seat, number | string>>;
}

export interface Demo {
  /** 이 예시에서 쓰는 자리(2인이면 북·남) */
  seats: Seat[];
  names?: Partial<Record<Seat, string>>;
  steps: Step[];
}

export function seatTitle(seat: Seat, names?: Partial<Record<Seat, string>>): string {
  const n = names?.[seat];
  return n ? `${SEAT_NAME[seat]} · ${n}` : SEAT_NAME[seat];
}

export function clampStep(i: number, count: number): number {
  return Math.min(Math.max(0, i), Math.max(0, count - 1));
}
