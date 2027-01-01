// 타이머 알림음. 소리 파일 없이 만든다. 브라우저는 사람이 누른 동작 안에서 만든 소리만 허락하므로 unlock을 단추에서 부른다.
import type { Cue } from '../lib/timer';

/** [높이 Hz, 길이 초] */
const TONES: Record<Cue, [number, number][]> = {
  warn: [[660, 0.18], [660, 0.18]],
  tick: [[880, 0.09]],
  end: [[520, 0.25], [392, 0.6]],
};

export function createBeeper() {
  let ctx: AudioContext | null = null;
  return {
    /** 단추를 누를 때마다 부른다. 전화가 오거나 화면이 꺼졌다 켜지면 다시 켜야 한다 */
    unlock() {
      if (typeof AudioContext === 'undefined') return;
      ctx ??= new AudioContext();
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    },
    play(cue: Cue) {
      if (ctx?.state !== 'running') return;
      let at = ctx.currentTime;
      for (const [hz, length] of TONES[cue]) {
        const tone = ctx.createOscillator();
        const volume = ctx.createGain();
        tone.frequency.value = hz;
        volume.gain.setValueAtTime(0.25, at);
        volume.gain.exponentialRampToValueAtTime(0.001, at + length);
        tone.connect(volume).connect(ctx.destination);
        tone.start(at);
        tone.stop(at + length);
        at += length + 0.07;
      }
    },
    close() {
      ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
