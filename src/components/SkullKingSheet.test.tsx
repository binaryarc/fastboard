// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkullKingSheet from './SkullKingSheet';

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const start = (names: string[]) => {
  // 기본 4칸에서 필요한 인원으로 맞춘다
  while (document.querySelectorAll('ol.players input').length > names.length) {
    fireEvent.click(screen.getByText('− 인원'));
  }
  names.forEach((n, i) =>
    fireEvent.input(screen.getByLabelText(`플레이어 ${i + 1} 이름`), { target: { value: n } }),
  );
  fireEvent.click(screen.getByText('시작'));
};

const roundScoreOf = (name: string) =>
  document.querySelector(`[data-player="${name}"] .sk-round`)?.textContent;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('confirm', vi.fn(() => true));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('SkullKingSheet', () => {
  it('예측·획득·보너스를 적으면 라운드 점수와 누계가 바로 계산된다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['선장', '항해사']);
    expect(document.querySelector('.pad-title')?.textContent).toContain('스컬킹');
    expect(screen.getByText(/1라운드/)).toBeTruthy();

    type('선장 예측', '1');
    type('선장 획득', '1');
    expect(roundScoreOf('선장')).toBe('+20');

    type('항해사 예측', '0');
    type('항해사 획득', '1');
    expect(roundScoreOf('항해사')).toBe('-10');

    fireEvent.click(screen.getByText('다음 라운드'));
    expect(screen.getByText(/2라운드/)).toBeTruthy();
    type('선장 예측', '2');
    type('선장 획득', '2');
    type('선장 보너스', '30');
    expect(roundScoreOf('선장')).toBe('+70');
    expect(document.querySelector('[data-player="선장"] .sk-total')?.textContent).toBe('90');
  });

  it('예측은 받은 카드 수보다 크게 적을 수 없다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    type('A 예측', '5');
    expect((screen.getByLabelText('A 예측') as HTMLInputElement).value).toBe('1');
  });

  it('새로고침해도 진행 중인 점수표를 이어서 쓴다', () => {
    const { unmount } = render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    type('A 예측', '1');
    unmount();
    render(<SkullKingSheet gameName="스컬킹" />);
    expect((screen.getByLabelText('A 예측') as HTMLInputElement).value).toBe('1');
  });

  it('10라운드에서 게임을 끝내면 순위가 나온다', () => {
    render(<SkullKingSheet gameName="스컬킹" />);
    start(['A', 'B']);
    type('A 예측', '1');
    type('A 획득', '1');
    for (let r = 1; r < 10; r++) fireEvent.click(screen.getByText('다음 라운드'));
    fireEvent.click(screen.getByText('게임 종료'));
    const result = document.querySelector('ol.result')!;
    expect(result.querySelector('li.winner')?.textContent).toContain('A');
    expect(result.textContent).toContain('20점');
  });
});
