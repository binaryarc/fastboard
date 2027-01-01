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

  it('공식 인원보다 적으면 알려 주되 시작은 막지 않는다', () => {
    render(<ScoreSheet {...props} />);
    expect(screen.queryByText(/공식 인원/)).toBeNull();
    fireEvent.click(screen.getByText('− 인원'));
    expect(screen.getByText(/공식 인원은 2~4명/)).toBeTruthy();
    fireEvent.click(screen.getByText('시작'));
    expect(screen.getByLabelText('플레이어 1 항목A')).toBeTruthy();
  });

  describe('진행 중에 사람 고치기', () => {
    const open = () => {
      render(<ScoreSheet {...props} />);
      fireEvent.input(screen.getByLabelText('플레이어 1 이름'), { target: { value: '진' } });
      fireEvent.click(screen.getByText('시작'));
      typeScore('진 항목A', '5');
      typeScore('플레이어 2 항목A', '8');
      fireEvent.click(screen.getByText('이름·인원'));
    };

    it('이름을 바꾸고 사람을 더해도 점수가 남고, 한 번에 되돌린다', () => {
      open();
      fireEvent.input(screen.getByLabelText('플레이어 2 이름'), { target: { value: '곰' } });
      fireEvent.click(screen.getByText('+ 인원'));
      fireEvent.input(screen.getByLabelText('새 사람 이름'), { target: { value: '여우' } });
      fireEvent.click(screen.getByText('저장'));
      expect((screen.getByLabelText('진 항목A') as HTMLInputElement).value).toBe('5');
      expect((screen.getByLabelText('곰 항목A') as HTMLInputElement).value).toBe('8');
      expect((screen.getByLabelText('여우 항목A') as HTMLInputElement).value).toBe('');
      fireEvent.click(screen.getByText('되돌리기'));
      expect(screen.queryByLabelText('여우 항목A')).toBeNull();
      expect((screen.getByLabelText('플레이어 2 항목A') as HTMLInputElement).value).toBe('8');
    });

    it('아래쪽 버튼으로 열어도 첫 이름부터 보이게 올린다', () => {
      const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
      open();
      expect((scroll.mock.contexts[0] as Element).textContent).toBe('이름·인원 고치기');
      scroll.mockRestore();
    });

    it('점수가 있는 사람을 뺄 때는 묻고, 취소를 누르면 아무것도 바뀌지 않는다', () => {
      const ask = vi.fn(() => false);
      open();
      vi.stubGlobal('confirm', ask);
      fireEvent.click(screen.getByLabelText('진 빼기'));
      expect(ask).toHaveBeenCalledWith('진에게 적은 점수도 함께 지워집니다. 뺄까요?');
      expect(screen.getByLabelText('진 이름')).toBeTruthy();
      ask.mockReturnValue(true);
      fireEvent.click(screen.getByLabelText('진 빼기'));
      expect(screen.queryByLabelText('진 이름')).toBeNull();
      expect(screen.getByLabelText('플레이어 2 빼기').hasAttribute('disabled')).toBe(true);
      fireEvent.click(screen.getByText('취소'));
      expect((screen.getByLabelText('진 항목A') as HTMLInputElement).value).toBe('5');
    });
  });

  it('다른 게임에서 쓴 이름을 한 번에 불러온다', () => {
    const first = render(<ScoreSheet {...props} />);
    expect(screen.queryByText(/지난번 이름/)).toBeNull();
    fireEvent.input(screen.getByLabelText('플레이어 1 이름'), { target: { value: '진' } });
    fireEvent.click(screen.getByText('+ 인원'));
    fireEvent.input(screen.getByLabelText('플레이어 3 이름'), { target: { value: '곰' } });
    fireEvent.click(screen.getByText('시작'));
    first.unmount();

    render(<ScoreSheet {...props} gameId="other" />);
    fireEvent.click(screen.getByText('지난번 이름 쓰기: 진, 곰'));
    const names = () => (screen.getAllByRole('textbox') as HTMLInputElement[]).map((e) => e.value);
    expect(names()).toEqual(['진', '', '곰']);
    // 한 글자라도 적혀 있으면 권하지 않는다
    expect(screen.queryByText(/지난번 이름/)).toBeNull();
  });

  it('지난 판을 펼치면 항목별 점수가 나온다', () => {
    render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 1 항목A', '5');
    typeScore('플레이어 2 항목A', '3');
    typeScore('플레이어 2 항목B', '4');
    fireEvent.click(screen.getByText('게임 종료'));
    fireEvent.click(screen.getByText('새 게임'));
    const past = document.querySelector('.history li')!;
    expect(past.querySelector('summary')!.textContent).toContain('1위 플레이어 2 7');
    expect([...past.querySelectorAll('tbody tr')].map((r) => r.textContent)).toEqual(['항목A53', '항목B4']);
    expect(past.querySelector('tfoot')!.textContent).toBe('합계57');
  });

  it('결과를 공유하고, 공유할 수 없는 브라우저에서는 복사한다', async () => {
    render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 1 항목A', '5');
    fireEvent.click(screen.getByText('게임 종료'));
    const share = vi.fn(async (_: ShareData) => {});
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    await act(async () => void fireEvent.click(screen.getByText('결과 공유')));
    expect(share.mock.calls[0][0].text).toContain('1위 플레이어 1 5점');
    expect(writeText).not.toHaveBeenCalled();

    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await act(async () => void fireEvent.click(screen.getByText('결과 공유')));
    expect(writeText.mock.calls[0][0]).toContain('테스트 게임 결과');
    expect(screen.getByRole('status').textContent).toContain('복사했습니다');

    writeText.mockRejectedValue(new Error('막힘'));
    await act(async () => void fireEvent.click(screen.getByText('결과 공유')));
    expect(screen.getByRole('status').textContent).toContain('공유할 수 없습니다');
  });

  it('적는 동안 누구의 무슨 점수인지 보여 준다', () => {
    render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    expect(document.querySelector('.typing')).toBeNull();
    const cell = screen.getByLabelText('플레이어 2 항목B');
    fireEvent.focusIn(cell);
    expect(document.querySelector('.typing')!.textContent).toBe('플레이어 2 항목B');
    expect([...document.querySelectorAll('th.on')].map((e) => e.textContent)).toEqual(['플레이어 2', '항목B']);
    fireEvent.focusOut(cell);
    expect(document.querySelector('.typing')).toBeNull();
  });

  it('요트 보너스는 저절로 채워지고, 몇 점 모았는지 보여 준다', () => {
    const scoring = {
      type: 'categories' as const,
      categories: [
        { id: 'fives', label: '5' },
        { id: 'sixes', label: '6' },
        { id: 'bonus', label: '보너스', bonus: { of: ['fives', 'sixes'], min: 40, score: 35 } },
      ],
    };
    render(<ScoreSheet {...props} scoring={scoring} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 1 5', '20');
    typeScore('플레이어 2 5', '10');
    const cells = () => [...document.querySelectorAll('.auto')].map((e) => e.textContent);
    expect(cells()).toEqual(['20/40', '10/40']);
    expect(screen.queryByLabelText('플레이어 1 보너스')).toBeNull();
    expect(document.querySelector('tfoot .winner')?.textContent).toContain('20'); // 자동 칸은 적은 칸으로 세지 않는다
    typeScore('플레이어 1 6', '24');
    expect(cells()).toEqual(['3544/40', '10/40']);
    expect(document.querySelector('tfoot')!.textContent).toContain('79');
    fireEvent.click(screen.getByText('되돌리기'));
    expect(cells()).toEqual(['20/40', '10/40']);
  });

  it('합이 0인 게임은 승자 점수를 계산해 넣어 준다', () => {
    render(<ScoreSheet {...props} minPlayers={3} scoring={{ type: 'rounds', defaultRounds: 2, zeroSum: true }} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 1 1라운드', '-11');
    expect(document.querySelector('.fixes')).toBeNull();
    typeScore('플레이어 3 1라운드', '-5');
    fireEvent.click(screen.getByText('1라운드 승자 플레이어 2에게 +16점 넣기'));
    const won = () => (screen.getByLabelText('플레이어 2 1라운드') as HTMLInputElement).value;
    expect(won()).toBe('16');
    expect(document.querySelector('.fixes')).toBeNull();
    typeScore('플레이어 3 1라운드', '-9');
    fireEvent.click(screen.getByText('1라운드 합이 0이 아님: 플레이어 2 점수를 +20점으로 고치기'));
    expect(won()).toBe('20');
  });
});

describe('과학 점수 계산(세븐 원더스)', () => {
  const science = {
    ...props,
    scoring: {
      type: 'categories' as const,
      categories: [
        { id: 'blue', label: '공공' },
        { id: 'science', label: '과학', helper: 'science' as const },
      ],
    },
  };
  const cell = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;
  const count = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });
  const open = () => {
    render(<ScoreSheet {...science} />);
    fireEvent.click(screen.getByText('시작'));
    typeScore('플레이어 2 과학', '5');
    fireEvent.click(screen.getByText('기호로 계산'));
  };
  const scoreOf = (i: number) => document.querySelectorAll('.science tbody tr')[i].querySelector('td:last-child')!.textContent;

  it('기호 개수를 적으면 점수를 보여 주고, 넣기를 누르면 적은 사람의 칸만 바꾼다', () => {
    open();
    count('플레이어 1 톱니바퀴', '1');
    count('플레이어 1 컴퍼스', '3');
    count('플레이어 1 석판', '2');
    expect(scoreOf(0)).toBe('21');
    expect(scoreOf(1)).toBe('5'); // 아무것도 적지 않으면 점수표의 점수를 그대로 둔다
    fireEvent.click(screen.getByText('점수표에 넣기'));
    expect([cell('플레이어 1 과학'), cell('플레이어 2 과학')]).toEqual(['21', '5']);
    fireEvent.click(screen.getByText('되돌리기'));
    expect([cell('플레이어 1 과학'), cell('플레이어 2 과학')]).toEqual(['', '5']);
  });

  it('고르는 기호를 더해 계산하고, 취소하면 점수표는 그대로다', () => {
    open();
    count('플레이어 1 톱니바퀴', '3');
    count('플레이어 1 고르기', '1');
    expect(scoreOf(0)).toBe('16');
    fireEvent.click(screen.getByText('취소'));
    expect(cell('플레이어 1 과학')).toBe('');
  });

  it('도우미가 없는 게임에는 버튼이 없다', () => {
    render(<ScoreSheet {...props} />);
    fireEvent.click(screen.getByText('시작'));
    expect(screen.queryByText('기호로 계산')).toBeNull();
  });
});

describe('낸 카드로 계산', () => {
  const game = (helper: 'lost-cities' | 'flip-seven' | 'rummikub', defaultRounds: number, target?: number) => ({
    ...props,
    scoring: { type: 'rounds' as const, defaultRounds, helper, target },
  });
  const cell = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;
  const start = (scoring: ReturnType<typeof game>) => {
    render(<ScoreSheet {...scoring} />);
    fireEvent.click(screen.getByText('시작'));
  };
  const press = (...names: string[]) => names.forEach((name) => fireEvent.click(screen.getByRole('button', { name })));

  it('로스트 시티: 사람마다 카드를 누르면 라운드 점수가 들어간다', () => {
    start(game('lost-cities', 3));
    press('1라운드 카드로 계산', '노랑 5', '노랑 8', '노랑 10');
    fireEvent.click(screen.getByRole('button', { name: /^플레이어 2/ }));
    // 상대가 낸 카드는 누를 수 없다
    expect(screen.getByRole('button', { name: '노랑 5' }).hasAttribute('disabled')).toBe(true);
    press('초록 연구 1', '초록 3', '점수표에 넣기');
    expect([cell('플레이어 1 1라운드'), cell('플레이어 2 1라운드')]).toEqual(['3', '-34']);
    expect(screen.getByRole('button', { name: '2라운드 카드로 계산' })).toBeTruthy();
    fireEvent.click(screen.getByText('되돌리기'));
    expect([cell('플레이어 1 1라운드'), cell('플레이어 2 1라운드')]).toEqual(['', '']);
  });

  it('카드를 누르지 않은 사람의 점수는 그대로 두고, 취소하면 아무것도 바꾸지 않는다', () => {
    start(game('flip-seven', 3));
    typeScore('플레이어 1 1라운드', '12');
    press('1라운드 카드로 계산', '숫자 9', '취소');
    expect([cell('플레이어 1 1라운드'), cell('플레이어 2 1라운드')]).toEqual(['12', '']);
    press('1라운드 카드로 계산');
    fireEvent.click(screen.getByRole('button', { name: /^플레이어 2/ }));
    press('버스트', '점수표에 넣기');
    expect([cell('플레이어 1 1라운드'), cell('플레이어 2 1라운드')]).toEqual(['12', '0']);
  });

  it('플립7: 라운드를 다 적었을 때 200점이 넘은 사람이 있으면 끝낼 때라고 알려 준다', () => {
    start(game('flip-seven', 2, 200));
    typeScore('플레이어 1 1라운드', '205');
    expect(screen.queryByText(/200점/)).toBeNull(); // 아직 한 사람 점수가 비어 있다
    typeScore('플레이어 2 1라운드', '40');
    expect(screen.getByText(/플레이어 1.*200점/)).toBeTruthy();
  });

  it('플립7: 200점을 넘은 1위가 여럿이면 끝내지 말고 한 라운드 더 하라고 알려 준다', () => {
    start(game('flip-seven', 2, 200));
    typeScore('플레이어 1 1라운드', '210');
    typeScore('플레이어 2 1라운드', '210');
    expect(screen.getByText(/공동 1위.*모두 한 라운드 더/)).toBeTruthy();
    expect(screen.queryByText(/게임 종료를 누르면/)).toBeNull();

    // 다음 라운드에서 승자가 가려지면 끝낼 때라고 알려 준다
    typeScore('플레이어 1 2라운드', '10');
    typeScore('플레이어 2 2라운드', '20');
    expect(screen.queryByText(/한 라운드 더/)).toBeNull();
    expect(screen.getByText(/게임 종료를 누르면/)).toBeTruthy();
  });

  it('루미큐브: 남은 타일을 누르면 승자 점수까지 한 번에 들어간다', () => {
    start(game('rummikub', 2));
    press('1라운드 타일로 계산');
    const save = () => screen.getByRole('button', { name: '점수표에 넣기' });
    // 아무도 누르지 않으면 누가 이겼는지 알 수 없다
    expect(save().hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^플레이어 2/ }));
    press('7', '7', '조커', '4');
    press('4 빼기');
    expect(screen.getByText(/플레이어 1.*\+44점/)).toBeTruthy();
    fireEvent.click(save());
    expect([cell('플레이어 1 1라운드'), cell('플레이어 2 1라운드')]).toEqual(['44', '-44']);
  });

  it('카드 판이 없는 라운드형 게임에는 버튼이 없다', () => {
    render(<ScoreSheet {...props} scoring={{ type: 'rounds', defaultRounds: 2 }} />);
    fireEvent.click(screen.getByText('시작'));
    expect(screen.queryByText(/카드로 계산/)).toBeNull();
  });
});
