// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DecryptoSheet from './DecryptoSheet';

const start = (name: string, color: '흰 가림막' | '검은 가림막') => {
  fireEvent.input(screen.getByLabelText('팀 이름'), { target: { value: name } });
  fireEvent.click(screen.getByText(color));
  fireEvent.click(screen.getByText('시작'));
};

/** 브라우저처럼 input(치는 동안) 다음에 change(칸을 떠날 때)를 보낸다 */
const type = (label: string, value: string) => {
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('confirm', vi.fn(() => true));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('DecryptoSheet', () => {
  it('우리 팀 면에 단서를 적고 정답 번호를 쓰면 아래 키워드 칸에 모인다', () => {
    render(<DecryptoSheet gameName="디크립토" />);
    start('검은 모자', '검은 가림막');

    expect(document.querySelector('.pad-title')?.textContent).toContain('디크립토');
    expect(screen.getByText('우리 팀 단서').getAttribute('aria-pressed')).toBe('true');

    type('1라운드 단서 1', '해골');
    type('1라운드 단서 1 정답', '3');
    const col3 = document.querySelector('[data-keyword="3"]')!;
    expect(col3.textContent).toContain('해골');
  });

  it('번호 칸에는 1~4만 들어간다', () => {
    render(<DecryptoSheet gameName="디크립토" />);
    start('', '흰 가림막');
    type('1라운드 단서 2 추측', '2');
    type('1라운드 단서 2 추측', '7');
    expect((screen.getByLabelText('1라운드 단서 2 추측') as HTMLInputElement).value).toBe('2');
  });

  it('라운드를 마치면 다음 라운드 칸이 열린다', () => {
    render(<DecryptoSheet gameName="디크립토" />);
    start('', '흰 가림막');
    fireEvent.click(screen.getByText('1라운드 마치기'));
    expect(screen.getByLabelText('2라운드 단서 1')).toBeTruthy();
    expect(screen.getByText('2라운드 마치기')).toBeTruthy();
  });

  it('상대 팀이 가로채기 2개를 모은 채 라운드를 마치면 상대 팀 승리', () => {
    render(<DecryptoSheet gameName="디크립토" />);
    start('우리', '흰 가림막');
    fireEvent.click(screen.getByLabelText('상대 팀 가로채기 +1'));
    fireEvent.click(screen.getByLabelText('상대 팀 가로채기 +1'));
    fireEvent.click(screen.getByText('1라운드 마치기'));
    expect(document.querySelector('.decrypto-result')?.textContent).toContain('상대 팀 승리');
  });

  it('토큰은 화면에 보이는 2개까지만 놓인다', () => {
    render(<DecryptoSheet gameName="디크립토" />);
    start('우리', '흰 가림막');
    const plus = () => screen.getByLabelText('우리 팀 가로채기 +1') as HTMLButtonElement;
    fireEvent.click(plus());
    expect(plus().disabled).toBe(false);
    fireEvent.click(plus());
    expect(plus().disabled).toBe(true);
  });

  it('칸을 떠나지 않아도 단서와 번호를 저장한다', () => {
    render(<DecryptoSheet gameName="디크립토" />);
    start('우리', '흰 가림막');
    fireEvent.input(screen.getByLabelText('1라운드 단서 1'), { target: { value: '바다' } });
    fireEvent.input(screen.getByLabelText('1라운드 단서 1 정답'), { target: { value: '3' } });
    const line = JSON.parse(localStorage.getItem('fastboard:v1:notes:decrypto')!).sides.white[0][0];
    expect(line).toEqual({ clue: '바다', guess: null, answer: 3 });
  });

  it('새로고침해도 노트를 복원한다', async () => {
    const first = render(<DecryptoSheet gameName="디크립토" />);
    start('우리', '흰 가림막');
    type('1라운드 단서 3', '양산');
    first.unmount();

    render(<DecryptoSheet gameName="디크립토" />);
    const input = (await screen.findByLabelText('1라운드 단서 3')) as HTMLInputElement;
    expect(input.value).toBe('양산');
  });
});
