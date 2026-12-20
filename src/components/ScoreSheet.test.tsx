// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ScoreSheet from './ScoreSheet';

const props = {
  gameId: 'test-game',
  gameName: '테스트 게임',
  minPlayers: 2,
  maxPlayers: 4,
  scoring: {
    type: 'categories' as const,
    categories: [
      { id: 'a', label: '항목A' },
      { id: 'b', label: '항목B' },
    ],
  },
};

const typeScore = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('confirm', vi.fn(() => true));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ScoreSheet', () => {
  it('최소 인원만큼 이름 칸을 보여 주고 최대 인원까지만 늘린다', () => {
    render(<ScoreSheet {...props} />);
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    fireEvent.click(screen.getByText('+ 인원'));
    fireEvent.click(screen.getByText('+ 인원'));
    expect(screen.getAllByRole('textbox')).toHaveLength(4);
    expect(screen.getByText('+ 인원').hasAttribute('disabled')).toBe(true);
  });

  it('점수를 입력하면 합계와 순위가 갱신되고 1단계 되돌리기가 된다', async () => {
    render(<ScoreSheet {...props} />);
    fireEvent.input(screen.getByLabelText('플레이어 1 이름'), { target: { value: '진' } });
    fireEvent.click(screen.getByText('시작'));

    typeScore('진 항목A', '5');
    typeScore('진 항목B', '-2');
    typeScore('플레이어 2 항목A', '4');

    const foot = document.querySelector('tfoot')!;
    expect(foot.textContent).toContain('3'); // 진: 5 + -2
    expect(foot.textContent).toContain('4');
    expect(foot.querySelector('.winner')?.textContent).toContain('4');

    fireEvent.click(screen.getByText('되돌리기'));
    expect((screen.getByLabelText('플레이어 2 항목A') as HTMLInputElement).value).toBe('');
    expect(screen.getByText('되돌리기').hasAttribute('disabled')).toBe(true);
  });

  it('잘못된 입력은 무시한다', () => {
    render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 1 항목A', '7');
    typeScore('플레이어 1 항목A', '1.5');
    expect((screen.getByLabelText('플레이어 1 항목A') as HTMLInputElement).value).toBe('7');
  });

  it('새로고침해도 진행 중인 판을 복원한다', async () => {
    const first = render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 1 항목A', '9');
    first.unmount();

    render(<ScoreSheet {...props} />);
    const input = (await screen.findByLabelText('플레이어 1 항목A')) as HTMLInputElement;
    expect(input.value).toBe('9');
  });

  it('게임 종료 시 결과를 보여 주고 최근 기록에 남긴다', () => {
    render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 2 항목B', '10');
    fireEvent.click(screen.getByText('게임 종료'));

    const winner = document.querySelector('.result .winner')!;
    expect(winner.textContent).toContain('플레이어 2');
    expect(winner.textContent).toContain('10점');

    fireEvent.click(screen.getByText('새 게임'));
    expect(screen.getByText('최근 기록 1판')).toBeTruthy();
  });

  it('항목 색이 있으면 기록지 행에 색 띠로 표시하고, 기록지 머리에 게임 이름을 쓴다', () => {
    const colored = {
      ...props,
      scoring: {
        type: 'categories' as const,
        categories: [
          { id: 'a', label: '항목A', color: '#c0392b' },
          { id: 'b', label: '항목B' },
        ],
      },
    };
    render(<ScoreSheet {...colored} />);
    fireEvent.click(screen.getByText('시작'));

    const rowA = screen.getByText('항목A').closest('tr')!;
    const rowB = screen.getByText('항목B').closest('tr')!;
    expect(rowA.getAttribute('style')).toContain('--row-color: #c0392b');
    expect(rowB.getAttribute('style') ?? '').not.toContain('--row-color');
    expect(document.querySelector('.pad-title')?.textContent).toContain('테스트 게임');
  });

  it('라운드형은 라운드를 추가할 수 있다', () => {
    render(<ScoreSheet {...props} scoring={{ type: 'rounds', defaultRounds: 1 }} />);
    fireEvent.click(screen.getByText('시작'));
    fireEvent.click(screen.getByText('+ 라운드'));
    expect(screen.getByText('2라운드')).toBeTruthy();
  });
});
