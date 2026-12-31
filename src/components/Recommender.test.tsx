// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import Recommender, { type RecGame } from './Recommender';

const games: RecGame[] = [
  { id: 'camel', name: '카멜 업', players: { min: 3, max: 8 }, playMinutes: 45, difficulty: 1, summary: '낙타 경주', sheetName: '점수표' },
  { id: 'decrypto', name: '디크립토', players: { min: 3, max: 8 }, playMinutes: 30, difficulty: 2, summary: '암호 게임', sheetName: '노트 시트' },
];

const names = (selector: string) =>
  [...document.querySelectorAll(`${selector} .box-name`)].map((e) => e.textContent);

afterEach(cleanup);

describe('Recommender', () => {
  it('처음에는 4명·조건 없음으로 할 수 있는 게임을 모두 추천한다', () => {
    render(<Recommender games={games} />);
    expect((screen.getByLabelText('인원') as HTMLOutputElement).textContent).toBe('4');
    expect(names('.rec-matches')).toEqual(['디크립토', '카멜 업']);
  });

  it('난이도·시간을 고르면 맞는 게임은 추천, 벗어난 게임은 대안으로 이유와 함께 보여 준다', () => {
    render(<Recommender games={games} />);
    fireEvent.click(screen.getByRole('button', { name: '보통' }));
    fireEvent.click(screen.getByText('30분 이내'));
    expect(names('.rec-matches')).toEqual(['디크립토']);
    expect(names('.rec-others')).toEqual(['카멜 업']);
    expect(document.querySelector('.rec-others')!.textContent).toContain('약 15분 더 걸려요');
  });

  it('인원을 바꿔 할 수 있는 게임이 없으면 범용 점수표를 안내한다', () => {
    render(<Recommender games={games} />);
    fireEvent.click(screen.getByLabelText('인원 줄이기'));
    fireEvent.click(screen.getByLabelText('인원 줄이기'));
    expect(screen.getByLabelText('인원').textContent).toBe('2');
    expect(screen.getByText(/범용 점수표/)).toBeTruthy();
  });

  it('추천 게임의 상자를 누르면 가이드로, 아래 링크를 누르면 기록지로 간다', () => {
    render(<Recommender games={games} />);
    expect(screen.getByText('디크립토').closest('a')!.getAttribute('href')).toBe('/games/decrypto/');
    expect(screen.getByText('디크립토 노트 시트 열기').getAttribute('href')).toBe('/games/decrypto/score/');
  });

  it('조건에 맞는 게임은 상자에 적힌 인원·시간을 다시 늘어놓지 않는다', () => {
    render(<Recommender games={games} />);
    expect(document.querySelector('.rec-matches .rec-why')).toBeNull();
  });
});
