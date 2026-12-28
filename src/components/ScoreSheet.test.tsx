// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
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
    typeScore('플레이어 2 항목B', '0');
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

  describe('적은 점수를 잃지 않는다', () => {
    const cell = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
    const stored = () => JSON.parse(localStorage.getItem('fastboard:v1:session:test-game')!).current.values;
    /** 칸을 떠나지 않고 글자만 친다 */
    const typing = (label: string, value: string) => fireEvent.input(cell(label), { target: { value } });
    /** 브라우저는 "30-"처럼 숫자가 아닌 글자를 빈 문자열과 badInput으로 넘긴다 */
    const badInput = (label: string) => {
      const el = cell(label);
      Object.defineProperty(el, 'validity', { configurable: true, value: { badInput: true } });
      fireEvent.input(el, { target: { value: '' } });
      fireEvent.change(el, { target: { value: '' } });
      Object.defineProperty(el, 'validity', { configurable: true, value: { badInput: false } });
    };

    it('숫자로 읽을 수 없는 글자를 쳐도 적기 전 점수가 남고, 이유를 알려 준다', () => {
      render(<ScoreSheet {...props} />);
      fireEvent.click(screen.getByText('시작'));
      typeScore('플레이어 1 항목A', '30');
      badInput('플레이어 1 항목A');
      expect(stored().a).toEqual([30, null]);
      expect(cell('플레이어 1 항목A').value).toBe('30');
      expect(screen.getByRole('status').textContent).toContain('되돌렸습니다');
      // 다음 칸을 제대로 적으면 안내가 사라진다
      typeScore('플레이어 2 항목A', '4');
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('칸을 떠나지 않아도 저장하고, 되돌리기는 칸 단위로 한다', () => {
      render(<ScoreSheet {...props} />);
      fireEvent.click(screen.getByText('시작'));
      typeScore('플레이어 1 항목A', '7');
      typing('플레이어 2 항목A', '1');
      typing('플레이어 2 항목A', '12');
      expect(stored().a).toEqual([7, 12]);

      fireEvent.change(cell('플레이어 2 항목A'), { target: { value: '12' } });
      fireEvent.click(screen.getByText('되돌리기'));
      expect(stored().a).toEqual([7, null]);
    });

    it('같은 값을 다시 적으면 되돌리기 한 번을 쓰지 않는다', () => {
      render(<ScoreSheet {...props} />);
      fireEvent.click(screen.getByText('시작'));
      typeScore('플레이어 1 항목A', '7');
      typeScore('플레이어 1 항목A', '9');
      typing('플레이어 1 항목A', '');
      typing('플레이어 1 항목A', '9');
      fireEvent.change(cell('플레이어 1 항목A'), { target: { value: '9' } });
      fireEvent.click(screen.getByText('되돌리기'));
      expect(stored().a).toEqual([7, null]);
    });

    it('다른 탭에서 적은 점수를 받아 와 덮어쓰지 않는다', () => {
      render(<ScoreSheet {...props} />);
      fireEvent.click(screen.getByText('시작'));
      const key = 'fastboard:v1:session:test-game';
      const other = JSON.parse(localStorage.getItem(key)!);
      other.current.values.a = [12, null];
      localStorage.setItem(key, JSON.stringify(other));
      act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(other) })));
      expect(cell('플레이어 1 항목A').value).toBe('12');
      typeScore('플레이어 2 항목A', '-8');
      expect(stored().a).toEqual([12, -8]);

      // 다른 탭에서 끝낸 판은 이 탭에서도 끝난다
      localStorage.removeItem(key);
      act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue: null })));
      expect(screen.getByText('시작')).toBeTruthy();
    });

    it('결과를 최근 기록에 저장하지 못하면 점수표를 지우지 않고 알린다', () => {
      const m = new Map<string, string>();
      vi.stubGlobal('localStorage', {
        getItem: (k: string) => m.get(k) ?? null,
        removeItem: (k: string) => void m.delete(k),
        setItem: (k: string, v: string) => {
          if (k.endsWith(':history')) throw new Error('quota');
          m.set(k, v);
        },
      });
      render(<ScoreSheet {...props} />);
      fireEvent.click(screen.getByText('시작'));
      typeScore('플레이어 1 항목A', '12');
      fireEvent.click(screen.getByText('게임 종료'));
      expect(m.has('fastboard:v1:session:test-game')).toBe(true);
      expect(screen.getByRole('alert').textContent).toContain('저장하지 못했습니다');
      fireEvent.click(screen.getByText('점수표로 돌아가기'));
      expect(cell('플레이어 1 항목A').value).toBe('12');
    });
  });

  it('새 게임은 이름을 비우고, 같은 멤버로 다시는 이름을 남긴다', () => {
    render(<ScoreSheet {...props} />);
    const name = () => (screen.getByLabelText('플레이어 1 이름') as HTMLInputElement).value;
    fireEvent.input(screen.getByLabelText('플레이어 1 이름'), { target: { value: '진' } });
    fireEvent.click(screen.getByText('시작'));
    fireEvent.click(screen.getByText('게임 종료'));
    fireEvent.click(screen.getByText('같은 멤버로 다시'));
    expect(name()).toBe('진');
    fireEvent.click(screen.getByText('시작'));
    fireEvent.click(screen.getByText('게임 종료'));
    fireEvent.click(screen.getByText('새 게임'));
    expect(name()).toBe('');
  });

  describe('동점 규칙이 있는 게임', () => {
    const tie = {
      ...props,
      scoring: { ...props.scoring, tieBreaks: [{ id: 'count', label: '산 카드 수', lowerIsBetter: true }, { id: 'b', label: '항목B' }] },
    };
    const names = () => [...document.querySelectorAll('.result li')].map((li) => li.textContent);
    const playTo = (a: string, b: string) => {
      render(<ScoreSheet {...tie} />);
      fireEvent.click(screen.getByText('시작'));
      typeScore('플레이어 1 항목A', a);
      typeScore('플레이어 2 항목A', b);
      fireEvent.click(screen.getByText('게임 종료'));
    };

    it('1위가 여럿이면 비교할 값을 물어 순위를 가린다', () => {
      playTo('5', '5');
      expect(document.querySelector('.result')).toBeNull();
      // 점수표에 이미 있는 항목(항목B)은 다시 묻지 않는다
      expect(screen.queryByLabelText('플레이어 1 항목B')).toBeNull();
      typeScore('플레이어 1 산 카드 수', '13');
      typeScore('플레이어 2 산 카드 수', '11');
      fireEvent.click(screen.getByText('결과 보기'));
      expect(names()).toEqual(['1위플레이어 25점', '2위플레이어 15점']);
      expect(JSON.parse(localStorage.getItem('fastboard:v1:history')!)[0].ranks).toEqual([2, 1]);
    });

    it('비워 두면 공동 1위로 기록하고, 점수표로 돌아갈 수도 있다', () => {
      playTo('5', '5');
      fireEvent.click(screen.getByText('점수표로 돌아가기'));
      fireEvent.click(screen.getByText('게임 종료'));
      fireEvent.click(screen.getByText('결과 보기'));
      expect(names()).toEqual(['1위플레이어 15점', '1위플레이어 25점']);
    });

    it('1위가 한 명이면 바로 결과를 보여 준다', () => {
      playTo('6', '5');
      expect(names()).toEqual(['1위플레이어 16점', '2위플레이어 25점']);
    });
  });

  it('모두 같은 수만큼 적기 전에는 순위와 1위 표시를 숨긴다', () => {
    render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    const foot = () => document.querySelector('tfoot')!;
    expect(foot().textContent).not.toContain('위');
    typeScore('플레이어 1 항목A', '5');
    expect(foot().textContent).not.toContain('위');
    expect(foot().querySelector('.winner')).toBeNull();
    typeScore('플레이어 2 항목A', '3');
    expect(foot().textContent).toContain('1위');
    expect(foot().querySelector('.winner')?.textContent).toContain('5');
  });

  it('점수가 있는 라운드는 묻고 지우고, 빈 라운드는 바로 지운다', () => {
    const ask = vi.fn(() => false);
    vi.stubGlobal('confirm', ask);
    render(<ScoreSheet {...props} scoring={{ type: 'rounds', defaultRounds: 3 }} />);
    fireEvent.click(screen.getByText('시작'));
    fireEvent.click(screen.getByText('− 라운드'));
    expect(ask).not.toHaveBeenCalled();
    expect(screen.queryByText('3라운드')).toBeNull();

    typeScore('플레이어 1 2라운드', '0');
    fireEvent.click(screen.getByText('− 라운드'));
    expect(ask).toHaveBeenCalledWith('2라운드에 적은 점수를 지울까요?');
    expect(screen.getByText('2라운드')).toBeTruthy();
    ask.mockReturnValue(true);
    fireEvent.click(screen.getByText('− 라운드'));
    expect(screen.queryByText('2라운드')).toBeNull();
  });

  it('라운드형은 라운드를 추가할 수 있다', () => {
    render(<ScoreSheet {...props} scoring={{ type: 'rounds', defaultRounds: 1 }} />);
    fireEvent.click(screen.getByText('시작'));
    fireEvent.click(screen.getByText('+ 라운드'));
    expect(screen.getByText('2라운드')).toBeTruthy();
  });
});
