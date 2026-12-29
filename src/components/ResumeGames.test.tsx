// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createSheet } from '../lib/score/engine';
import { saveNotes, saveSession } from '../lib/score/storage';
import ResumeGames from './ResumeGames';

const games = [
  { id: 'uno', name: '우노', href: '/games/uno/score/' },
  { id: 'decrypto', name: '디크립토', href: '/games/decrypto/score/' },
];

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('진행 중인 판이 없으면 아무것도 보이지 않는다', () => {
  const { container } = render(<ResumeGames games={games} />);
  expect(container.innerHTML).toBe('');
});

it('진행 중인 판을 누르면 그 점수표로 간다', () => {
  const now = new Date().toISOString();
  saveSession(localStorage, {
    current: createSheet('uno', { type: 'rounds', defaultRounds: 1 }, ['진', '곰'], now),
    previous: null,
  });
  saveNotes(localStorage, 'decrypto', { teamName: '우리 팀', startedAt: '2026-01-01T00:00:00.000Z' });
  render(<ResumeGames games={games} />);
  const links = screen.getAllByRole('link') as HTMLAnchorElement[];
  expect(links.map((a) => a.getAttribute('href'))).toEqual(['/games/uno/score/', '/games/decrypto/score/']);
  expect(links[0].textContent).toContain('우노');
  expect(links[0].textContent).toContain('진, 곰');
});

it('이름을 적지 않은 판은 인원수만 보여 준다', () => {
  const current = createSheet('uno', { type: 'rounds', defaultRounds: 1 }, ['', '', ''], new Date().toISOString());
  saveSession(localStorage, { current, previous: null });
  render(<ResumeGames games={games} />);
  expect(screen.getByRole('link').textContent).toContain('3명');
  expect(screen.getByRole('link').textContent).not.toContain('플레이어');
});
