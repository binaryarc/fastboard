// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { THEMES, boxHeight } from '../lib/themes';
import GameBox from './GameBox';

afterEach(cleanup);

it('상자 옆면에 게임 이름과 인원·시간을 적고 상자 색을 입힌다', () => {
  render(<GameBox id="uno" name="우노" href="/games/uno/" icon="/images/games/uno/icon.svg" meta={['2~10명', '30분']} minutes={30} />);
  const box = screen.getByRole('link') as HTMLAnchorElement;
  expect(box.getAttribute('href')).toBe('/games/uno/');
  // 화면 낭독기가 붙여 읽지 않게 사이를 띄운다
  expect(box.textContent).toBe('우노 2~10명 30분');
  expect(box.getAttribute('style')).toContain(THEMES.uno.box);
  expect(box.getAttribute('style')).toContain(`${boxHeight(30)}px`);
  const img = box.querySelector('img')!;
  expect(img.getAttribute('src')).toBe('/images/games/uno/icon.svg');
  expect(img.getAttribute('alt')).toBe('');
});

it('상자 색이 없는 범용 점수표는 인쇄하지 않은 상자로 그린다', () => {
  render(<GameBox id="free" name="범용 점수표" href="/score/" />);
  expect(screen.getByRole('link').textContent).toBe('범용 점수표');
  expect(document.querySelector('img')).toBeNull();
  expect(document.querySelector('.box.blank')).not.toBeNull();
});
