// 차례 타이머(루미큐브). 휴대폰 하나를 가운데 두고, 차례를 마친 사람이 큰 단추를 눌러 다음 사람에게 넘긴다.
// 시계 계산은 lib/timer, 설정 저장은 lib/score/storage에만 맡긴다.
import { useEffect, useRef, useState } from 'preact/hooks';
import { browserKV, loadTimer, saveTimer } from '../lib/score/storage';
import {
  WARN_MS,
  clockText,
  cueBetween,
  nextTurn,
  pause,
  remaining,
  resume,
  secondsText,
  startTurn,
  type TurnClock,
} from '../lib/timer';
import { createBeeper } from './beep';
import PlayerNames, { rememberNames } from './PlayerNames';
import { useWakeLock } from './useWakeLock';

interface Props {
  gameId: string;
  /** 공식 제한 시간 */
  seconds: number;
  minPlayers: number;
  maxPlayers: number;
  /** 시간을 넘겼을 때의 규칙 */
  late: string[];
}

const CHOICES = [30, 60, 90, 120];
/** 차례가 바뀐 직후 이 시간 안에 또 눌린 것은 잘못 누른 것으로 본다(ms) */
const DOUBLE_TAP_MS = 600;

export default function TurnTimer({ gameId, seconds: official, minPlayers, maxPlayers, late }: Props) {
  const [names, setNames] = useState<string[]>(() => Array<string>(minPlayers).fill(''));
  const [seconds, setSeconds] = useState(official);
  const [sound, setSound] = useState(true);
  const [clock, setClock] = useState<TurnClock | null>(null);
  /** 잘못 넘겼을 때 돌아갈 앞사람의 시계(멈춘 상태) */
  const [before, setBefore] = useState<TurnClock | null>(null);
  const [left, setLeft] = useState(0);
  const beeper = useRef<ReturnType<typeof createBeeper> | null>(null);
  beeper.current ??= createBeeper();

  const players = names.map((n, i) => n.trim() || `플레이어 ${i + 1}`);
  const running = clock !== null && clock.endsAt !== null;
  const over = clock !== null && left === 0;
  const state = !clock ? 'off' : over ? 'over' : !running ? 'stop' : left <= WARN_MS ? 'warn' : 'run';

  useEffect(() => {
    const kv = browserKV();
    const saved = kv && loadTimer(kv, gameId);
    if (saved) {
      setSeconds(saved.seconds);
      setSound(saved.sound);
    }
    return () => beeper.current?.close();
  }, []);

  const keep = (next: { seconds: number; sound: boolean }) => {
    setSeconds(next.seconds);
    setSound(next.sound);
    const kv = browserKV();
    if (kv) saveTimer(kv, gameId, next);
  };

  // 흐르는 동안 0.2초마다 남은 시간을 다시 구하고, 알릴 시점을 지났으면 알린다
  useEffect(() => {
    if (!clock || clock.endsAt === null) return;
    let last = remaining(clock, Date.now());
    const id = setInterval(() => {
      const now = remaining(clock, Date.now());
      const cue = cueBetween(last, now);
      last = now;
      setLeft(now);
      if (cue && sound) beeper.current?.play(cue);
      if (cue === 'end') navigator.vibrate?.([300, 120, 300]);
      if (now === 0) clearInterval(id);
    }, 200);
    return () => clearInterval(id);
  }, [clock, sound]);

  useWakeLock(clock !== null);

  const run = (next: TurnClock | null) => {
    if (sound) beeper.current?.unlock();
    setClock(next);
    setLeft(next ? remaining(next, Date.now()) : 0);
  };

  const pressTurn = () => {
    if (!clock) return;
    const now = Date.now();
    if (clock.endsAt === null) return run(resume(clock, now));
    if (seconds * 1000 - remaining(clock, now) < DOUBLE_TAP_MS) return;
    setBefore(pause(clock, now));
    run(nextTurn(clock, players.length, seconds, now));
  };

  const soundButton = (
    <button
      aria-pressed={sound}
      onClick={() => {
        if (!sound) beeper.current?.unlock();
        keep({ seconds, sound: !sound });
      }}
    >
      소리 {sound ? '켜짐' : '꺼짐'}
    </button>
  );

  if (!clock) {
    return (
      <section class="sheet pad timer">
        <h2 class="pad-sub">앉은 순서대로 이름</h2>
        <PlayerNames names={names} onNames={setNames} min={minPlayers} max={maxPlayers} />
        <div class="actions">
          <button disabled={names.length <= minPlayers} onClick={() => setNames(names.slice(0, -1))}>
            − 인원
          </button>
          <button disabled={names.length >= maxPlayers} onClick={() => setNames([...names, ''])}>
            + 인원
          </button>
        </div>
        <h2 class="pad-sub" id="turn-seconds">
          한 차례 시간
        </h2>
        <div class="choices-row" role="group" aria-labelledby="turn-seconds">
          {[...new Set([...CHOICES, official])].map((s) => (
            <button key={s} aria-pressed={s === seconds} onClick={() => keep({ seconds: s, sound })}>
              {secondsText(s)}
            </button>
          ))}
        </div>
        <p class="muted">공식 규칙은 {secondsText(official)}입니다.</p>
        <div class="actions">
          <button
            class="primary"
            onClick={() => {
              rememberNames(names);
              setBefore(null);
              run(startTurn(0, seconds, Date.now()));
            }}
          >
            시작
          </button>
          {soundButton}
        </div>
      </section>
    );
  }

  const name = players[clock.player];
  const following = players[(clock.player + 1) % players.length];
  return (
    <section class="sheet pad timer">
      <p class="sr-only" role="status">
        {state === 'over' ? `${name} 시간이 끝났습니다` : state === 'warn' ? '10초 남았습니다' : `${name} 차례`}
      </p>
      <button class="turn" data-state={state} onClick={pressTurn}>
        <span class="turn-name">{name}</span>
        <strong class="turn-left">{clockText(left)}</strong>
        <span class="turn-hint">
          {state === 'stop' ? '멈춤. 누르면 이어서 갑니다' : `다 했으면 누르세요. 다음은 ${following}`}
        </span>
        <span class="turn-bar" aria-hidden="true">
          <span style={`width: ${Math.min(100, (left / (seconds * 1000)) * 100)}%`} />
        </span>
      </button>
      {over && (
        <div class="notice">
          <strong>시간이 끝났습니다</strong>
          <ul>
            {late.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
      <div class="actions">
        <button disabled={over} onClick={() => run(running ? pause(clock, Date.now()) : resume(clock, Date.now()))}>
          {running || over ? '멈추기' : '이어 가기'}
        </button>
        <button
          disabled={!before}
          onClick={() => {
            if (!before) return;
            run(resume(before, Date.now()));
            setBefore(null);
          }}
        >
          되돌리기
        </button>
        {soundButton}
        <button class="ghost" onClick={() => run(null)}>
          끝내기
        </button>
      </div>
    </section>
  );
}
