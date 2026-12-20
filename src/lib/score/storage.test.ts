import { describe, expect, it } from 'vitest';
import { createSheet, setValue } from './engine';
import {
  HISTORY_LIMIT,
  archiveGame,
  clearSession,
  loadHistory,
  loadSession,
  saveSession,
  type KV,
} from './storage';

function memoryKV(): KV & { raw: Map<string, string> } {
  const raw = new Map<string, string>();
  return {
    raw,
    getItem: (k) => raw.get(k) ?? null,
    setItem: (k, v) => void raw.set(k, v),
    removeItem: (k) => void raw.delete(k),
  };
}

const NOW = '2026-12-20T00:00:00.000Z';
const sheet = () =>
  createSheet('7w', { type: 'rounds', defaultRounds: 1 }, ['A', 'B'], NOW);

describe('session', () => {
  it('현재·직전 시트를 저장하고 그대로 불러온다', () => {
    const kv = memoryKV();
    const prev = sheet();
    const cur = setValue(prev, 'r1', 0, 3);
    saveSession(kv, { current: cur, previous: prev });
    expect(loadSession(kv, '7w')).toEqual({ current: cur, previous: prev });
  });

  it('게임별로 분리 저장한다', () => {
    const kv = memoryKV();
    saveSession(kv, { current: sheet(), previous: null });
    expect(loadSession(kv, 'other')).toBeNull();
  });

  it('깨진 JSON이나 버전이 다른 데이터는 null로 무시한다', () => {
    const kv = memoryKV();
    kv.setItem('fastboard:v1:session:7w', '{broken');
    expect(loadSession(kv, '7w')).toBeNull();
    kv.setItem('fastboard:v1:session:7w', JSON.stringify({ current: { version: 99 } }));
    expect(loadSession(kv, '7w')).toBeNull();
  });

  it('clearSession은 해당 게임만 지운다', () => {
    const kv = memoryKV();
    saveSession(kv, { current: sheet(), previous: null });
    clearSession(kv, '7w');
    expect(loadSession(kv, '7w')).toBeNull();
  });

  it('저장소가 예외를 던져도(용량 초과·사생활 모드) 앱은 멈추지 않는다', () => {
    const kv: KV = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(saveSession(kv, { current: sheet(), previous: null })).toBe(false);
    expect(loadSession(kv, '7w')).toBeNull();
    expect(loadHistory(kv)).toEqual([]);
  });
});

describe('history', () => {
  it('최신 기록이 앞에 오고 최대 개수를 넘기면 오래된 것부터 버린다', () => {
    const kv = memoryKV();
    for (let i = 0; i < HISTORY_LIMIT + 2; i++) {
      archiveGame(kv, { gameId: `g${i}`, gameName: `게임${i}`, players: ['A'], totals: [i], ranks: [1], endedAt: NOW });
    }
    const h = loadHistory(kv);
    expect(h).toHaveLength(HISTORY_LIMIT);
    expect(h[0].gameId).toBe(`g${HISTORY_LIMIT + 1}`);
  });
});

describe('notes (전용 기록지)', () => {
  const isNote = (x: unknown): x is { v: number } =>
    typeof x === 'object' && x !== null && typeof (x as { v: unknown }).v === 'number';

  it('게임별로 저장·복원하고, 형식이 맞지 않으면 null', async () => {
    const { saveNotes, loadNotes, clearNotes } = await import('./storage');
    const kv = memoryKV();
    expect(saveNotes(kv, 'decrypto', { v: 1 })).toBe(true);
    expect(loadNotes(kv, 'decrypto', isNote)).toEqual({ v: 1 });
    expect(loadNotes(kv, 'other', isNote)).toBeNull();

    kv.setItem('fastboard:v1:notes:decrypto', '{"v":"x"}');
    expect(loadNotes(kv, 'decrypto', isNote)).toBeNull();

    clearNotes(kv, 'decrypto');
    expect(kv.raw.has('fastboard:v1:notes:decrypto')).toBe(false);
  });
});
