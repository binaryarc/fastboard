// 가이드 제목용 도현체(Do Hyeon, SIL OFL 1.1)에서 실제로 쓰는 글자만 뽑아 woff2로 만든다.
// 가이드 제목·점수 값을 고쳐 테스트(src/lib/guide.test.ts)가 실패하면 `node scripts/gen-font.mjs`를 다시 실행한다.
// 필요 도구: uv(https://docs.astral.sh/uv/). fonttools는 uvx가 임시로 받아 쓰므로 프로젝트 의존성이 아니다.
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { displayChars } from '../src/lib/guide.ts';

const root = new URL('../', import.meta.url).pathname;
const source = 'https://raw.githubusercontent.com/google/fonts/main/ofl/dohyeon/';
const out = `${root}src/assets/fonts/`;
const dir = `${root}src/data/games/`;

const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
const games = await Promise.all(files.map(async (f) => JSON.parse(await readFile(dir + f, 'utf-8'))));
const chars = [...displayChars(games)].sort().join('');

const get = async (name) => {
  const res = await fetch(source + name);
  if (!res.ok) throw new Error(`${name} 내려받기 실패: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};
const tmp = await mkdtemp(join(tmpdir(), 'fastboard-font-'));
try {
  await mkdir(out, { recursive: true });
  await writeFile(join(tmp, 'font.ttf'), await get('DoHyeon-Regular.ttf'));
  await writeFile(`${out}OFL.txt`, await get('OFL.txt'));
  await writeFile(`${out}dohyeon-guide.chars.txt`, chars);
  execFileSync('uvx', [
    '--from', 'fonttools[woff]', 'pyftsubset', join(tmp, 'font.ttf'),
    `--text-file=${out}dohyeon-guide.chars.txt`, '--flavor=woff2', `--output-file=${out}dohyeon-guide.woff2`,
  ], { stdio: 'inherit' });
} finally {
  await rm(tmp, { recursive: true });
}
console.log(`글자 ${[...chars].length}개, ${(await stat(`${out}dohyeon-guide.woff2`)).size}바이트`);
