// 게임 상자 옆면 한 개. 첫 화면·게임 목록·추천·이어하기가 함께 쓴다. 두께는 게임 시간을 나타낸다(lib/themes boxHeight)
import { THEMES, boxHeight, themeStyle } from '../lib/themes';

interface Props {
  id: string;
  name: string;
  href: string;
  icon?: string;
  /** 상자 오른쪽에 적는 짧은 말(인원, 시간) */
  meta?: string[];
  minutes?: number;
}

export default function GameBox({ id, name, href, icon, meta = [], minutes = 30 }: Props) {
  return (
    <a class={id in THEMES ? 'box' : 'box blank'} href={href} style={`${themeStyle(id)};min-height:${boxHeight(minutes)}px`}>
      {icon && <img class="game-icon" src={icon} alt="" width="44" height="44" />}
      <strong class="box-name">{name}</strong>
      {meta.length > 0 && (
        <>
          {' '}
          <span class="box-meta">
            {meta.map((m, i) => (
              <>
                {i > 0 && ' '}
                <span>{m}</span>
              </>
            ))}
          </span>
        </>
      )}
    </a>
  );
}
