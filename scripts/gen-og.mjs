// 게임별 공유 미리보기 이미지(og.jpg, 1200×630) 생성: 상자 앞면처럼 상자 색 위에 게임 이름과 아이콘을 놓는다(ADR-015).
// 게임 이름·상자 색·아이콘을 바꾸면 `node scripts/gen-og.mjs` 재실행. 카카오톡 등 webp 미지원 가능성 때문에 JPG로 만든다.
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { sheetNameOf } from '../src/lib/sheet.ts';
import { THEMES } from '../src/lib/themes.ts';

const root = new URL('../', import.meta.url).pathname;
const dataDir = `${root}src/data/games/`;
const res = await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/dohyeon/DoHyeon-Regular.ttf');
if (!res.ok) throw new Error(`글꼴 내려받기 실패: ${res.status}`);
const tmp = await mkdtemp(join(tmpdir(), 'fastboard-og-'));
try {
  const fontfile = join(tmp, 'font.ttf');
  await writeFile(fontfile, Buffer.from(await res.arrayBuffer()));
  // 글자를 폭과 높이에 맞춰 그린다
  const label = (text, color, width, height) =>
    sharp({ text: { text: `<span foreground="${color}">${text}</span>`, font: 'Do Hyeon', fontfile, rgba: true, width, height } }).png().toBuffer();

  for (const file of (await readdir(dataDir)).filter((f) => f.endsWith('.json'))) {
    const id = file.replace(/\.json$/, '');
    const game = JSON.parse(await readFile(`${dataDir}${file}`, 'utf-8'));
    const { box, ink } = THEMES[id];
    const mark = await sharp(`${root}public${game.icon}`, { density: 400 }).resize(430, 430).png().toBuffer();
    const title = await label(game.name, ink, 600, 150);
    const sub = await label(`룰과 세팅, ${sheetNameOf(game.scoring)}`, ink, 480, 50);
    const seam = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="42"><rect width="1200" height="42" opacity=".16"/></svg>');
    const h = (await sharp(title).metadata()).height;
    await sharp({ create: { width: 1200, height: 630, channels: 3, background: box } })
      .composite([
        { input: mark, left: 700, top: 80 },
        { input: title, left: 80, top: 270 - Math.round(h / 2) },
        { input: sub, left: 84, top: 380 },
        { input: seam, left: 0, top: 588 },
      ])
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(`${root}public/images/games/${id}/og.jpg`);
    console.log(`${id}/og.jpg`);
  }
} finally {
  await rm(tmp, { recursive: true });
}
