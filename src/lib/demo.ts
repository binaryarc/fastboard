// 예시 진행 보기(팝업) 데이터 형식과 도우미. 콘텐츠: src/data/demos/<게임 id>.json, 스키마: src/content.config.ts
// 각 단계는 그 시점의 테이블 전체 모습(스냅숏)이다. 앞 단계와의 차이로 계산하지 않아 작성·검수가 쉽다.

/** 자리 키: 테이블 위·오른쪽·아래·왼쪽(시계 방향). 화면에는 방향 대신 동물 플레이어로 보인다 */
export type Seat = 'N' | 'E' | 'S' | 'W';
export const SEATS: Seat[] = ['N', 'E', 'S', 'W'];
/** 자리별 플레이어. 아래 자리(S)는 화면을 보는 사용자 자신이다. 시나리오 문장도 이 이름으로 쓴다 */
const PLAYER: Record<Seat, { icon: string; name: string }> = {
  N: { icon: '/images/players/bear.webp', name: '곰' },
  E: { icon: '/images/players/fox.webp', name: '여우' },
  S: { icon: '/images/players/rabbit.webp', name: '나' },
  W: { icon: '/images/players/cat.webp', name: '고양이' },
};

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
  return names?.[seat] ?? PLAYER[seat].name;
}

/** 자리 플레이어 아바타 그림 경로(기기마다 다른 이모지 대신 직접 만든 그림을 쓴다) */
export function seatIcon(seat: Seat): string {
  return PLAYER[seat].icon;
}

export function clampStep(i: number, count: number): number {
  return Math.min(Math.max(0, i), Math.max(0, count - 1));
}
