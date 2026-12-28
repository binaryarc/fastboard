// 기기 로컬 저장 계층 — 저장·복원 코드를 이 파일 한곳에 모은다(docs/DECISIONS.md ADR-005).
// 웹은 localStorage, Capacitor 앱은 같은 KV 인터페이스로 다른 구현을 주입할 수 있다.
// ponytail: localStorage(동기, ~5MB) 사용. 기록이 많아지거나 동기화가 필요하면 IndexedDB로 교체.

import type { Sheet } from './engine';

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Session {
  current: Sheet;
  /** 1단계 되돌리기용 직전 시트 */
  previous: Sheet | null;
}

export interface HistoryEntry {
  gameId: string;
  gameName: string;
  players: string[];
  totals: number[];
  ranks: number[];
  endedAt: string;
}

export const HISTORY_LIMIT = 10;
const PREFIX = 'fastboard:v1';
const sessionKey = (gameId: string) => `${PREFIX}:session:${gameId}`;
const HISTORY_KEY = `${PREFIX}:history`;

function read<T>(kv: KV, key: string): T | null {
  try {
    const raw = kv.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(kv: KV, key: string, value: unknown): boolean {
  try {
    kv.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const isSheet = (s: unknown): s is Sheet =>
  typeof s === 'object' && s !== null && (s as Sheet).version === 1 && Array.isArray((s as Sheet).players);

export function saveSession(kv: KV, session: Session): boolean {
  return write(kv, sessionKey(session.current.gameId), session);
}

export function loadSession(kv: KV, gameId: string): Session | null {
  const s = read<Session>(kv, sessionKey(gameId));
  if (!s || !isSheet(s.current) || s.current.gameId !== gameId) return null;
  return { current: s.current, previous: isSheet(s.previous) ? s.previous : null };
}

export function clearSession(kv: KV, gameId: string): void {
  try {
    kv.removeItem(sessionKey(gameId));
  } catch {
    // 저장소 접근 불가 시 지울 것도 없다
  }
}

export function loadHistory(kv: KV): HistoryEntry[] {
  const h = read<HistoryEntry[]>(kv, HISTORY_KEY);
  return Array.isArray(h) ? h : [];
}

export function archiveGame(kv: KV, entry: HistoryEntry): boolean {
  return write(kv, HISTORY_KEY, [entry, ...loadHistory(kv)].slice(0, HISTORY_LIMIT));
}

// 게임 전용 기록지(예: 디크립토 노트 시트). 형식 검사는 호출하는 쪽의 타입 가드로 한다
const notesKey = (gameId: string) => `${PREFIX}:notes:${gameId}`;

export function saveNotes(kv: KV, gameId: string, notes: unknown): boolean {
  return write(kv, notesKey(gameId), notes);
}

export function loadNotes<T>(kv: KV, gameId: string, guard: (x: unknown) => x is T): T | null {
  const n = read<unknown>(kv, notesKey(gameId));
  return guard(n) ? n : null;
}

export function clearNotes(kv: KV, gameId: string): void {
  try {
    kv.removeItem(notesKey(gameId));
  } catch {
    // 저장소 접근 불가 시 지울 것도 없다
  }
}

/**
 * 다른 탭이 같은 게임의 기록을 바꾸거나 지웠는지 지켜본다(탭끼리 서로 덮어쓰지 않게). 해제 함수를 돌려준다.
 * 멈춰 있던 탭은 알림을 놓칠 수 있어, 화면에 다시 보일 때도 onChange를 부른다.
 */
export function watchStored(gameId: string, onChange: () => void, onClear: () => void): () => void {
  const keys = [sessionKey(gameId), notesKey(gameId)];
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && !keys.includes(e.key)) return;
    if (e.newValue === null) onClear();
    else onChange();
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', onVisible);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', onVisible);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

/** 브라우저 저장소. SSR·사생활 모드 등에서 접근 불가하면 null */
export function browserKV(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
